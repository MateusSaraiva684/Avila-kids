import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium, expect } from '@playwright/test'
import { hashPassword } from 'better-auth/crypto'
import { migrateLocal, runLocalWrangler } from '../scripts/d1-local.mjs'
import { totp } from './helpers/auth-runtime.mjs'
await mkdir('.cache/15',{recursive:true})
const dir=await mkdtemp('.cache/15/visual-'),state=dir+'/state',checked=[]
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
  await page.goto(origin+'/entrar?destino=admin');await page.getByLabel('E-mail',{exact:true}).fill('visual@example.invalid');await page.getByLabel('Senha',{exact:true}).fill(password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByLabel('Código do autenticador',{exact:true}).fill(await totp(factor));await page.getByRole('button',{name:'Verificar código',exact:true}).click();await page.waitForURL('**/admin');checked.push('Login administrativo e MFA pela interface Chromium')
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  const action=async(action,payload)=>{const r=await post('/api/admin/action',{action,payload});assert.equal(r.status(),200,await r.text());return r.json()}
  const cat=await action('category',{name:'Pedidos visuais locais',slug:'pedidos-visuais',status:'active'})
  const image='https://hering.vtexassets.com/arquivos/ids/6408233/5CMU-N10EN-C1.jpg?v=639154211459430000'
  await page.route('https://hering.vtexassets.com/**',route=>route.fulfill({status:200,contentType:'image/jpeg',body:photo}))
  const products=[]
  for(const [index,name] of ['Camiseta São João & Ávila','Vestido Rosa sem fotografia'].entries()){
    const p=await action('product',{categoryId:cat.id,name,slug:'visual-pedido-'+index,priceCents:2500,promotionalPriceCents:index===0?1999:null,status:'published',...(index===0?{imageUrl:image,imageWidth:1920,imageHeight:2720,imageAlt:'Camiseta infantil preta'}:{})})
    const v=await action('variant',{productId:p.id,sku:'VISUAL-PEDIDO-'+index,size:index===0?'4':'6',color:index===0?'Preta':'Rosa',status:'active'})
    await action('stock',{variantId:v.id,quantity:20,kind:'receipt',operationRef:'visual-local',idempotencyKey:crypto.randomUUID(),reason:'Fixture apenas local'})
    products.push({p,v})
  }
  const now=Math.floor(Date.now()/1000);await action('coupon',{code:'VISUAL10',type:'percentage',value:10,startsAt:now-10,expiresAt:now+3600,status:'active',allowStacking:true})
  const photo=await readFile('.cache/15/legacy-image.jpg').catch(async()=>{const response=await fetch(image,{signal:AbortSignal.timeout(30000)});assert.equal(response.status,200);const bytes=Buffer.from(await response.arrayBuffer());await writeFile('.cache/15/legacy-image.jpg',bytes);return bytes})
  for(const [index,{v}] of products.entries()){
    await page.goto(origin+'/produtos/visual-pedido-'+index)
    await page.getByRole('combobox',{name:/Tamanho e cor/}).selectOption(v.id)
    await page.getByLabel('Quantidade',{exact:true}).fill(index===0?'2':'1')
    await page.getByRole('button',{name:'Adicionar ao carrinho',exact:true}).click()
    await expect(page.getByText('Peça adicionada ao carrinho. Disponibilidade e preço serão conferidos na solicitação.',{exact:true})).toBeVisible()
  }
  checked.push('Dois produtos, variações distintas, promoção, múltiplas unidades e peça sem foto adicionados pela interface')
  await page.goto(origin+'/carrinho')
  await page.getByLabel('Seu nome',{exact:true}).fill('Júlia & André')
  await page.getByLabel('Telefone com DDD',{exact:true}).fill('(88) 99293-4643')
  await page.getByRole('combobox',{name:/Recebimento/}).selectOption('delivery')
  await page.getByRole('combobox',{name:/Pagamento pretendido/}).selectOption('card_external')
  await page.getByLabel('Cupom (opcional)',{exact:true}).fill('VISUAL10')
  await page.getByLabel('Observações (opcional)',{exact:true}).fill('Presente de São João: André & Júlia? #2 + ❤️')
  await page.getByRole('button',{name:'Confirmar solicitação',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Solicitação registrada',exact:true})).toBeVisible()
  const href=await page.getByRole('link',{name:'Abrir atendimento no WhatsApp',exact:true}).getAttribute('href'),message=new URL(href).searchParams.get('text'),code=message.match(/AK-\d{6,}/)[0]
  for(const text of ['Camiseta São João & Ávila','Vestido Rosa sem fotografia','2 × R$ 19,99','Rosa · Tam. 6','Cupom: VISUAL10','R$ 58,49','Presente de São João: André & Júlia? #2 + ❤️','Aguardo a confirmação'])assert.ok(message.includes(text),text)
  assert.equal((message.match(/https?:\/\//g)||[]).length,1)
  await expect(page.getByText('Pedido: '+code,{exact:true})).toBeVisible()
  await page.screenshot({path:'.cache/15/cart-result.png',fullPage:true,animations:'disabled'})
  checked.push('Carrinho → POST → D1 → código e wa.me codificado com resumo completo; link externo não aberto')
  const html=await (await context.request.get(origin+'/produtos/visual-pedido-0')).text()
  for(const tag of ['title','description','image','image:width','image:height','image:alt','url','site_name'])assert.match(html,new RegExp('property="og:'+tag+'" content="[^" ]'))
  assert.ok(html.includes('content="1920"'));assert.ok(html.includes('content="2720"'));assert.ok(!html.includes('Júlia &amp; André'))
  const missingPhoto=await (await context.request.get(origin+'/produtos/visual-pedido-1')).text();assert.ok(missingPhoto.includes('/images/brand/logo-avila-kids.jpg'));assert.equal((await context.request.get(origin+'/images/brand/logo-avila-kids.jpg')).status(),200)
  checked.push('Oito metadados OG no HTML SSR inicial, dimensões reais e alternativa para peça sem foto; sem dados do pedido')
  await page.goto(origin+'/admin/pedidos')
  const search=page.getByLabel('Buscar pedido por código, cliente, peça ou SKU',{exact:true})
  await search.fill('AK-999999');await expect(page.getByText('Nenhum pedido encontrado.',{exact:true})).toBeVisible()
  await search.fill(code);await expect(page.locator('.order-card')).toHaveCount(1)
  await expect(page.locator('.order-card')).toContainText('Júlia & André');await expect(page.locator('.order-card')).toContainText('Cupom VISUAL10')
  await page.getByRole('button',{name:'Copiar resumo do pedido',exact:true}).click();await expect(page.getByRole('button',{name:'Resumo copiado',exact:true})).toBeVisible()
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),message)
  const found=await (await context.request.get(origin+'/api/admin/orders?q='+code)).json();assert.equal(found.total,1);const id=found.orders[0].id
  assert.equal((await context.request.get(origin+'/api/admin/orders/'+code)).status(),404)
  const detail=await (await context.request.get(origin+'/api/admin/orders/'+id)).json();assert.equal(detail.order.status,'draft');assert.equal(detail.payments.length,0);assert.equal(detail.summaryText,message)
  const overview=await (await context.request.get(origin+'/api/admin')).json();for(const {v} of products){const stock=overview.stock.find(s=>s.id===v.id);assert.equal(stock.reserved_quantity,0);assert.equal(stock.physical_quantity,20)}
  checked.push('Busca por código, cliente e snapshots; cópia igual ao wa.me; código não abre detalhes como credencial; estoque e pagamentos intactos')
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:1000});await page.evaluate(()=>document.activeElement?.blur())
    await page.screenshot({path:'.cache/15/orders-'+width+'.png',fullPage:true,animations:'disabled'})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Overflow '+width)
  }
  await page.getByRole('button',{name:'Abrir detalhes',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();await expect(page.getByRole('dialog')).toContainText(code);assert.ok(!(await page.getByRole('dialog').innerText()).includes(id))
  await page.screenshot({path:'.cache/15/order-detail-desktop.png',fullPage:true,animations:'disabled'})
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:'.cache/15/order-detail-mobile.png',fullPage:true,animations:'disabled'})
  await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('Denied locally'))}})})
  await page.getByRole('dialog').getByRole('button',{name:'Copiar resumo do pedido',exact:true}).click();await expect(page.getByLabel('Selecione e copie o resumo',{exact:true})).toHaveValue(message)
  checked.push('Cartões e detalhes em Chromium desktop/mobile; cópia manual alternativa quando área de transferência nega acesso')
  await page.getByRole('button',{name:'Fechar detalhes',exact:true}).last().click()
  await search.fill('Camiseta São João');await expect(page.locator('.order-card')).toHaveCount(1)
  await search.fill('Júlia');await expect(page.locator('.order-card')).toHaveCount(1)
  assert.deepEqual(runtimeErrors,[])
  const guest=await browser.newContext();for(const path of ['/api/admin/orders?q='+code,'/api/admin/orders/'+id,'/api/admin/orders/'+code])assert.equal((await guest.request.get(origin+path)).status(),401);await guest.close()
  checked.push('APIs privadas recusam consultas anônimas mesmo com código ou UUID conhecido')
  await writeFile('.cache/15/visual-results.json',JSON.stringify({runtime:'Chromium real + Nuxt workerd + D1 local',checked,widths:[320,390,768,1440],remoteWrites:false,whatsappOpened:false,pageErrors:runtimeErrors},null,2));console.log(JSON.stringify({passed:checked.length,checked}))
}catch(error){await writeFile('.cache/15/visual-errors.json',JSON.stringify({runtimeErrors,consoleErrors},null,2));await writeFile('.cache/15/visual-worker.log',log);if(page)await page.screenshot({path:'.cache/15/visual-failure.png',fullPage:true,animations:'disabled'}).catch(()=>{});throw error}
finally{await browser?.close();if(worker&&worker.exitCode===null){worker.kill('SIGINT');const timer=setTimeout(()=>worker.kill('SIGKILL'),5000);await exited;clearTimeout(timer)}await rm(dir,{recursive:true,force:true})}
