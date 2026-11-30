import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium, expect } from '@playwright/test'
import { hashPassword } from 'better-auth/crypto'
import { migrateLocal, runLocalWrangler } from '../scripts/d1-local.mjs'
import { totp } from './helpers/auth-runtime.mjs'
await mkdir('.cache/14',{recursive:true})
const dir=await mkdtemp('.cache/14/visual-'),state=dir+'/state',checked=[]
let worker,exited,browser,log='',page
const runtimeErrors=[],consoleErrors=[]
try {
  await migrateLocal(state)
  const userId=crypto.randomUUID(),password=randomBytes(24).toString('base64url'),hash=await hashPassword(password),secret=randomBytes(48).toString('base64url')
  await writeFile(dir+'/seed.sql',`INSERT INTO admin_owner_commands(id,action,user_id,account_id,name,email,password_hash,operator_ref) VALUES('${crypto.randomUUID()}','create','${userId}','${crypto.randomUUID()}','Teste visual local','visual@example.invalid','${hash}','operator:local-visual');`,{mode:0o600})
  await runLocalWrangler(['d1','execute','DB','--local','--persist-to',state,'--file',dir+'/seed.sql'])
  const socket=createServer();socket.listen(0,'127.0.0.1');await once(socket,'listening');const port=socket.address().port;await new Promise(r=>socket.close(r))
  const origin=`http://127.0.0.1:${port}`
  const config=JSON.parse(await readFile('.output-cloudflare/server/wrangler.json','utf8'))
  assert.ok(!config.d1_databases&&!config.services&&!config.r2_buckets)
  config.main=resolve('tests/helpers/visual-image-runtime.mjs');config.assets.directory=resolve('.output-cloudflare/public');config.d1_databases=[{binding:'DB',database_name:'avila-visual-local',remote:false}];config.workers_dev=false;config.preview_urls=false
  await writeFile(dir+'/wrangler.json',JSON.stringify(config))
  const vars={STORE_ORIGIN:origin,AUTH_ENABLED:'true',ADMIN_ENABLED:'true',STORE_ENABLED:'true',AUTH_EMAIL_ENABLED:'false',BETTER_AUTH_SECRET:secret,WHATSAPP_PHONE:'5585999999999',CLOUDINARY_CLOUD_NAME:'local-visual',CLOUDINARY_API_KEY:'local-visual-key',CLOUDINARY_API_SECRET:'local-visual-secret'}
  await writeFile(dir+'/.dev.vars',Object.entries(vars).map(([k,v])=>`${k}=${JSON.stringify(v)}`).join('\n'),{mode:0o600})
  worker=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js','dev','--config',dir+'/wrangler.json','--local','--persist-to',state,'--ip','127.0.0.1','--port',String(port),'--inspector-port','0','--no-show-interactive-dev-session'],{stdio:['ignore','pipe','pipe'],env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:resolve('.wrangler/logs')}});exited=once(worker,'exit')
  worker.stdout.on('data',c=>{log=(log+c).slice(-12000)});worker.stderr.on('data',c=>{log=(log+c).slice(-12000)})
  let ready=false;for(let i=0;i<120;i++){if(worker.exitCode!==null)throw new Error(log);try{if((await fetch(origin+'/api/store/config')).ok){ready=true;break}}catch{ /* Aguarda apenas o Worker local próprio. */ }await delay(250)}assert.ok(ready,log)
  browser=await chromium.launch({headless:true,args:['--no-sandbox']})
  const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'pt-BR',reducedMotion:'reduce'})
  const post=(path,data)=>context.request.post(origin+path,{headers:{origin},data})
  assert.equal((await post('/api/auth/sign-in/email',{email:'visual@example.invalid',password})).status(),200)
  const enable=await post('/api/auth/two-factor/enable',{password});assert.equal(enable.status(),200);const enrollment=await enable.json(),factor=new URL(enrollment.totpURI).searchParams.get('secret')
  assert.equal((await post('/api/auth/two-factor/verify-totp',{code:await totp(factor)})).status(),200);await post('/api/auth/sign-out',{})
  page=await context.newPage()
  page.on('pageerror',e=>runtimeErrors.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')consoleErrors.push(m.text())})
  const brand=await readFile('public/images/brand/logo-avila-kids-224.webp')
  let failUpload=true,failSave=true
  const uploadedIds=[]
  await page.route('https://res.cloudinary.com/**',route=>route.fulfill({status:200,contentType:'image/webp',body:brand}))
  await page.route('https://api.cloudinary.com/**',async route=>{
    if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers:{'access-control-allow-origin':origin,'access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'content-type'}});return}
    if(failUpload){failUpload=false;await route.fulfill({status:503,headers:{'access-control-allow-origin':origin},body:'local upload failure'});return}
    const body=route.request().postDataBuffer().toString('latin1'),publicId=body.match(/name="public_id"\r\n\r\n([^\r]+)/)?.[1];assert.ok(publicId)
    uploadedIds.push(publicId)
    const signature=createHash('sha1').update(`public_id=${publicId}&version=123local-visual-secret`).digest('hex')
    await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':origin},body:JSON.stringify({public_id:publicId,version:123,signature})})
  })
  await page.route('**/api/admin/products/action',async route=>{
    const data=route.request().postDataJSON()
    if(data.action==='save'&&failSave){failSave=false;await route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({statusMessage:'Falha local de persistência simulada. Tente novamente.'})});return}
    await route.continue()
  })
  await page.goto(origin+'/entrar?destino=admin');await page.getByLabel('E-mail',{exact:true}).fill('visual@example.invalid');await page.getByLabel('Senha',{exact:true}).fill(password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByLabel('Código do autenticador',{exact:true}).fill(await totp(factor));await page.getByRole('button',{name:'Verificar código',exact:true}).click();await page.waitForURL('**/admin');checked.push('Login administrativo e MFA pela interface Chromium')
  await page.goto(origin+'/admin/produtos');await expect(page.getByRole('form',{name:'Cadastro rápido de produto'})).toHaveAttribute('data-ready','true')
  await page.getByLabel('Selecionar fotografias',{exact:true}).setInputFiles([{name:'foto-1.webp',mimeType:'image/webp',buffer:brand},{name:'foto-2.webp',mimeType:'image/webp',buffer:brand}]);await expect(page.getByText('foto-1.webp',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Definir principal',exact:true}).nth(1).click();checked.push('Seleção múltipla, prévia e principal antes de preencher ou salvar produto')
  await page.getByLabel('Nome do produto',{exact:true}).fill('Conjunto Ávila visual local')
  await page.getByText('Criar categoria aqui',{exact:true}).click();await page.getByLabel('Nome da nova categoria',{exact:true}).fill('Categoria visual local');await page.getByRole('button',{name:'Criar categoria',exact:true}).click();await expect(page.getByRole('combobox',{name:'Categoria',exact:true})).not.toHaveValue('')
  await page.getByLabel('Preço de custo',{exact:true}).fill('30,00');await page.getByLabel('Preço de venda',{exact:true}).fill('60,00');await expect(page.getByText('50%',{exact:true})).toBeVisible();await page.getByText('Lembrar esta categoria nos próximos cadastros',{exact:true}).check()
  for(const name of ['2','4','Azul','Rosa'])await page.getByRole('button',{name,exact:true}).click()
  await page.getByLabel('Quantidade padrão',{exact:true}).fill('3');await page.getByRole('button',{name:'Aplicar às combinações',exact:true}).click();await page.getByLabel('Estoque 4 Rosa',{exact:true}).fill('1');await page.locator('.quick-combination').filter({hasText:'4 · Rosa'}).getByRole('checkbox').uncheck();await page.getByRole('button',{name:'6',exact:true}).click();await page.getByRole('button',{name:'6',exact:true}).click();await expect(page.locator('.quick-combination').filter({hasText:'4 · Rosa'}).getByRole('checkbox')).not.toBeChecked()
  await page.getByText('Opções avançadas',{exact:true}).click();await page.getByLabel('Preço específico 4 Azul',{exact:true}).fill('65,00');await page.getByLabel('SKU 2 Azul',{exact:true}).fill('VISUAL-MANUAL');await page.getByLabel('Avisar estoque baixo com até',{exact:false}).fill('1');await page.getByText('Opções avançadas',{exact:true}).click()
  await page.getByRole('button',{name:'Salvar e publicar',exact:true}).click();await expect(page.getByText(/Algumas fotos não foram enviadas/)).toBeVisible();await expect(page.getByLabel('Nome do produto',{exact:true})).toHaveValue('Conjunto Ávila visual local');checked.push('Falha de upload preserva formulário e cria somente rascunho automático')
  await page.getByRole('button',{name:'Salvar e publicar',exact:true}).click();await expect(page.getByText(/Falha local de persistência simulada/)).toBeVisible();await expect(page.getByLabel('Nome do produto',{exact:true})).toHaveValue('Conjunto Ávila visual local');checked.push('Retomada de fotos e falha de gravação preservam os dados')
  await page.getByRole('button',{name:'Salvar e publicar',exact:true}).click();await expect(page.getByText('Produto salvo e publicado.',{exact:true})).toBeVisible();checked.push('Gravação unificada e publicação após retomada, sem duplicar fotos ou estoque')
  const records=await (await context.request.get(origin+'/api/admin/products?q=Conjunto')).json();assert.equal(records.products.length,1)
  const product=await (await context.request.get(origin+'/api/admin/products/'+records.products[0].id)).json();assert.equal(product.variants.length,4);assert.equal(product.variants.find(r=>r.size==='4'&&r.color==='Rosa').physical_quantity,0);assert.equal(product.variants.reduce((s,r)=>s+r.physical_quantity,0),9);assert.equal(product.variants.find(r=>r.size==='4'&&r.color==='Azul').price_cents,6500)
  const photos=await (await context.request.get(origin+'/api/admin/images?productId='+product.product.id)).json();assert.equal(photos.images.length,2);assert.equal(photos.images[0].publicId,uploadedIds[0])
  const publicCatalog=await (await context.request.get(origin+'/api/catalog?q=Conjunto')).json();assert.equal(publicCatalog.products.length,1);assert.equal(publicCatalog.products[0].images.length,2)
  const widths=[320,375,390,430,768,1024,1440,1920]
  for(const width of widths){await page.setViewportSize({width,height:1000});await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:0,behavior:'instant'})});await page.screenshot({path:`.cache/14/form-${width}.png`,fullPage:true,animations:'disabled'});const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(overflow,false,`Horizontal overflow at ${width}`)}checked.push('Capturas e ausência de rolagem horizontal em 320/375/390/430/768/1024/1440/1920 px')
  await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Salvar e cadastrar outro',exact:true}).click();await expect(page.getByLabel('Nome do produto',{exact:true})).toHaveValue('');await expect(page.getByRole('combobox',{name:'Categoria',exact:true})).not.toHaveValue('');checked.push('Salvar e cadastrar outro limpa dados e lembra categoria opcional')
  await page.getByLabel('Buscar por nome ou SKU',{exact:true}).fill('VISUAL-MANUAL');await expect(page.locator('.quick-product-card')).toHaveCount(1)
  await page.getByRole('button',{name:'Duplicar produto',exact:true}).click();await expect(page.getByLabel('Nome do produto',{exact:true})).toHaveValue('Conjunto Ávila visual local (cópia)');for(const input of await page.getByRole('spinbutton',{name:/^Estoque /}).all())await expect(input).toHaveValue('0');checked.push('Busca por SKU e duplicação com estoque zerado')
  await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click();await expect(page.getByText('Rascunho salvo.',{exact:true})).toBeVisible()
  await page.getByLabel('Buscar por nome ou SKU',{exact:true}).fill('Conjunto');await page.getByRole('combobox',{name:'Filtrar situação',exact:true}).selectOption('published');await expect(page.locator('.quick-product-card')).toHaveCount(1)
  await page.getByRole('button',{name:'Preço e estoque',exact:true}).click();const quick=page.getByRole('form',{name:'Edição rápida de preço e estoque'});await quick.getByLabel('Preço de venda',{exact:true}).fill('62,00');await quick.getByLabel('Quantidade 2 Azul',{exact:true}).fill('4');await quick.getByRole('button',{name:'Salvar preço e estoque',exact:true}).click();await expect(page.getByText('Preço e estoque atualizados.',{exact:true})).toBeVisible();checked.push('Filtros e edição rápida de preço/estoque na lista')
  await page.goto(origin+'/produtos/'+publicCatalog.products[0].slug);await expect(page.getByRole('heading',{name:'Conjunto Ávila visual local',exact:true})).toBeVisible();await page.screenshot({path:'.cache/14/public-product-mobile.png',fullPage:true,animations:'disabled'});checked.push('Produto e galeria renderizados no catálogo público mobile local')
  assert.deepEqual(runtimeErrors,[])
  await writeFile('.cache/14/visual-results.json',JSON.stringify({runtime:'Chromium real + Nuxt workerd + D1 local',externalCloudinary:'simulado apenas no teste local',checked,widths,remoteWrites:false,pageErrors:runtimeErrors},null,2))
  console.log(JSON.stringify({passed:checked.length,checked,remoteWrites:false}))
}catch(error){await writeFile('.cache/14/visual-errors.json',JSON.stringify({runtimeErrors,consoleErrors,dom:page?await page.evaluate(()=>['.admin-shell','.admin-body','.admin-content'].map(s=>{const e=document.querySelector(s),r=e?.getBoundingClientRect(),c=e?getComputedStyle(e):null;return {selector:s,parent:e?.parentElement?.className,left:r?.left,width:r?.width,margin:c?.marginLeft,cssWidth:c?.width}})).catch(()=>[]):null},null,2));await writeFile('.cache/14/visual-worker.log',log);if(page)await page.screenshot({path:'.cache/14/visual-failure.png',fullPage:true,animations:'disabled'}).catch(()=>{});throw error}
finally{await browser?.close();if(worker&&worker.exitCode===null){worker.kill('SIGINT');const timer=setTimeout(()=>worker.kill('SIGKILL'),5000);await exited;clearTimeout(timer)}await rm(dir,{recursive:true,force:true})}
