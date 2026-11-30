# Ávila Kids

Aplicação web para uma loja de moda infantil e juvenil. Seu propósito é permitir que clientes consultem peças, escolham tamanhos e cores e organizem uma solicitação pelo WhatsApp. Para a loja, oferece um painel que centraliza produtos, fotografias, estoque, pedidos e vendas presenciais.

**Site funcional:** [acessar Ávila Kids](https://avila-kids-homologacao.mateussaraiva684.workers.dev).

**Área administrativa:** [acessar painel](https://avila-kids-homologacao.mateussaraiva684.workers.dev/admin) — requer conta autorizada e autenticação de dois fatores.

**Apresentação:** [roteiro de demonstração e explicação das funcionalidades](docs/APRESENTACAO.md), com duração sugerida de 6 a 8 minutos.

## Framework utilizado e justificativa

O framework principal é o **Nuxt 4**, baseado em **Vue 3**, com **TypeScript**. As versões e dependências estão no [package.json](package.json).

O Nuxt foi escolhido porque reúne a interface e as APIs da loja no mesmo projeto. A organização por arquivos facilita manter as páginas do catálogo, carrinho e painel; os componentes Vue permitem reutilizar cartões de produtos, formulários e galerias. O TypeScript ajuda a verificar os dados usados entre essas partes.

A renderização no servidor entrega o conteúdo inicial das páginas e os metadados de compartilhamento dos produtos antes da execução do JavaScript. Isso atende ao catálogo e à preparação de prévias de links. O servidor Nitro também permite publicar a aplicação no Cloudflare Workers, destino utilizado neste projeto. Referências: [renderização no Nuxt](https://nuxt.com/docs/4.x/guide/concepts/rendering) e [APIs em server/](https://nuxt.com/docs/4.x/directory-structure/server).

## Principais funcionalidades

| Área | Funcionalidades |
| --- | --- |
| Catálogo | Consulta de peças, categorias, busca, fotos, tamanhos e cores. |
| Carrinho e WhatsApp | Quantidades, cupom, recebimento, pagamento pretendido e resumo com código comercial do pedido. |
| Produtos | Cadastro rápido com fotos, preços, variações, SKU e estoque; duplicação e edição rápida. |
| Pedidos e estoque | Busca por código, detalhes, cópia do resumo e reserva por 24 horas após confirmação da loja. |
| Gestão | Vendas presenciais, pagamentos manuais, promoções, cupons e relatórios. |
| Acesso | Conta do cliente e painel administrativo protegido por autenticação e MFA. |

O atendimento pelo WhatsApp depende da confirmação da loja. Abrir o aplicativo não comprova envio, pagamento ou reserva de estoque; os pagamentos são registrados manualmente.

## Tecnologias de apoio

- **Tailwind CSS:** estilos e adaptação da interface a celulares e computadores.
- **Cloudflare Workers e D1:** execução da aplicação e armazenamento dos dados.
- **Cloudinary:** envio e entrega das fotografias cadastradas pelo painel.
- **Better Auth:** autenticação e segundo fator administrativo.
- **Vitest e Playwright/Chromium:** testes de regras e dos fluxos na interface.

## Demonstração do funcionamento

O [roteiro da apresentação](docs/APRESENTACAO.md) indica o que mostrar na tela e o que explicar: propósito, escolha do framework, navegação pelo catálogo, carrinho, resumo do WhatsApp, cadastro de produtos e atendimento de pedidos no painel. Inclui uma alternativa com testes locais para demonstrar o fluxo completo com dados de exemplo.

Verificação de disponibilidade em **30/11/2026**: página inicial, catálogo, carrinho e API pública responderam com HTTP 200; o catálogo estava habilitado. O painel recusou acesso anônimo com HTTP 401, conforme a proteção prevista. Essa consulta foi somente de leitura.

## Execução e validação

Requisitos: **Node.js 24** compatível com `package.json` e **npm 11**.

```bash
npm ci
npm run dev
```

Esse comando inicia o desenvolvimento da interface. A operação completa com autenticação, painel e D1 usa o emulador Cloudflare; veja a preparação no [roteiro de apresentação](docs/APRESENTACAO.md#preparação-da-demonstração).

Para conferir o código e gerar o build:

```bash
npm run check
```

Os resultados da entrega e suas limitações estão no [relatório da fase 15](docs/15/REPORT.md). A miniatura efetiva no aplicativo WhatsApp não foi verificada; os testes não enviam mensagens automaticamente.

## Histórico de implementação

Os registros abaixo descrevem estados anteriores do projeto. Para apresentar a aplicação atual, utilize as seções acima e o roteiro vinculado.

<details>
<summary>Consultar os registros das fases anteriores</summary>

# Ávila Kids — Fase 15 publicada

Pedidos com códigos permanentes **AK-000001**, resumo detalhado para WhatsApp, prévia Open Graph no HTML SSR e [painel com cartões, busca e cópia](https://avila-kids-homologacao.mateussaraiva684.workers.dev/admin/pedidos). UUIDs internos e regras comerciais preservados. Versão **f6ab64b0-e0bb-42a2-b7ee-03563b93e278**, a 100% do tráfego.

**106 testes unitários, 87 grupos D1**, HTTP e Chromium aprovados; inspeção mobile/desktop, concorrência, snapshots, busca e cópia. Onze migrações, backup antes/depois restaurado e 21 tabelas comparadas. Dois pedidos anteriores preservados; nenhum pedido ou pagamento de teste no remoto. **57 verificações HTTP** após publicação e fotografia JPEG pública acessível. AUTH/ADMIN/STORE=true; e-mail=false. [Relatório e limitações](docs/15/REPORT.md).

A miniatura efetiva no aplicativo WhatsApp não foi verificada; nenhuma mensagem foi enviada. Para repetir a validação local: `npm run build:cloudflare` e `npm run test:visual:orders`. Se necessário, instalar o navegador com `PLAYWRIGHT_BROWSERS_PATH=/tmp/avila-playwright npx playwright install chromium`.

As seções abaixo preservam o histórico das fases anteriores.

---

# Ávila Kids — Fase 14 publicada

Cadastro rápido unificado no [painel de produtos](https://avila-kids-homologacao.mateussaraiva684.workers.dev/admin/produtos): informações, fotos, preços, variações e estoque inicial na mesma tela. Slug/SKU automáticos, categoria inline, margem bruta, duplicação com estoque zero, busca/filtros e edição rápida. Versão **31f5be27-e8fa-4603-b82a-0c4bd2703b75** a 100% do tráfego.

96 testes unitários, 83 grupos D1, testes HTTP e dez grupos Playwright/Chromium locais aprovados; capturas em oito larguras de 320 a 1920 px. Dez migrações, backup restaurado, conta/MFA/Cloudinary/dados anteriores preservados. AUTH/ADMIN/STORE=true, e-mail=false. Nenhum produto fictício novo ou pagamento foi registrado no remoto. [Relatório e limitações](docs/14/REPORT.md).

Teste visual local: gerar build Cloudflare, instalar Chromium com `PLAYWRIGHT_BROWSERS_PATH=/tmp/avila-playwright npx playwright install chromium` e executar `npm run test:visual`. As notas abaixo registram o histórico das fases anteriores.

---

# Ávila Kids — Fase 13 publicada

Versão **b5a335e4-fdf9-4afd-93e9-49433d55732b** a 100% do tráfego. Upload Cloudinary assinado validado no Worker real; catálogo e pedidos WhatsApp ativados para **+55 (88) 99293-4643**. AUTH/ADMIN/STORE=true; e-mail=false. Nove migrações, backup restaurado e integridade conferida; conta, MFA, bindings e secrets preservados.

[Abrir loja](https://avila-kids-homologacao.mateussaraiva684.workers.dev) · [Cadastrar produtos e fotos](https://avila-kids-homologacao.mateussaraiva684.workers.dev/admin/produtos) · [Relatório, testes, custos e pendências](docs/13/REPORT.md).

Há um produto de referência da Hering em rascunho no painel, cadastrado posteriormente a pedido do proprietário, com fotografia por URL, custo vazio e estoque zero. O catálogo público ainda está vazio: dados/fotografias da primeira roupa e venda real dependem do proprietário. Nenhum pagamento ou receita fictícia foi criado remotamente. Navegador automatizado indisponível; upload pela interface/câmera e inspeção visual mobile/desktop permanecem pendentes. A configuração atual de publicação é `wrangler.owner-ready.jsonc`; as demais configurações e notas abaixo preservam o histórico de ambientes fechados.

---

# Ávila Kids — painel administrativo redesenhado

Fase 12 publicada no Worker existente: **c82dff31-db05-48ac-8ea0-3274699bed11**, com 100% do tráfego. [Acessar o painel](https://avila-kids-homologacao.mateussaraiva684.workers.dev/admin) · [Relatório e validação](docs/12/REPORT.md).

Layout administrativo independente, navegação mobile/desktop, indicadores e gráfico com dados D1, formulários/listas e perfil redesenhados. Conta, MFA, secret, banco e flags preservados; STORE_ENABLED continua false. A referência foi fornecida posteriormente e aplicada em uma revisão com cards pastel e quatro atalhos mobile; o navegador automatizado segue indisponível, portanto não há capturas ou aprovação visual das larguras solicitadas. As notas anteriores abaixo registram o histórico.

---

# Ávila Kids — Fase 11

Fluxo administrativo simplificado publicado após autorização consolidada. **D1 com oito migrações; autenticação/painel habilitados e protegidos por MFA; loja ainda bloqueada até validar o acesso real do proprietário.** Conta e MFA dependem da execução privada de `npm run admin:create`; não são declarados concluídos pelos testes. [Relatório atual](docs/11/REPORT.md), [validação](docs/11/VALIDATION.md) e [operação remota autorizada](docs/11/DEPLOY_REQUEST.md).

Para iniciar a loja e o painel completos no emulador local:

```bash
cd /home/mateus/Projetos/avila-kids
npm run build:cloudflare
npm run admin:create -- --local
npm run dev:store
```

Abra `http://127.0.0.1:8790/entrar?destino=admin` e configure o autenticador no primeiro acesso. Criação e recuperação pedem credenciais apenas no terminal privado. Após a publicação autorizada, `npm run admin:create` usa a autenticação existente do Wrangler, confirma destino e backup automaticamente. `npm run admin:recover` preserva MFA e revoga sessões. A criação deve ser executada uma vez; contas existentes não são duplicadas.

Para desenvolvimento somente da interface: `npm run dev` (normalmente `http://localhost:3000`). As notas das fases 09/10B abaixo são **históricas**: documentos, operador independente e JSON de aprovação não fazem parte do fluxo atual. A publicação atual é `f52b79ea-2958-4676-9dab-a6d682a64265`, com oito migrações, secret preservado e comércio bloqueado; detalhes no relatório atual.

---

## Preparação privada — Fase 10B

Aceitação específica do procedimento recebida do proprietário; ainda faltam geração/guarda privada da chave, comprovação independente do candidato e execução no terminal privado. Cinco comandos de testes aprovados novamente. **Nenhum provisionamento, deploy ou ativação remota.** Worker segue em 08e517cf-9495-430e-b4c5-c038444e9c33, quatro flags false e zero contas. [Relatório 10B](docs/10b/REPORT.md), [próximo passo privado](docs/10b/PRIVATE_SESSION.md), [aceitação registrada](docs/10b/CONSENT.md).

## Infraestrutura remota — Fase 10A

Migração 0007 aplicada após novo backup oficial validado: D1 remoto com sete migrações, 31 tabelas de domínio vazias, 59 triggers e 26 índices explícitos. Versão bloqueada 08e517cf-9495-430e-b4c5-c038444e9c33 publicada e conferida por hash/API/HTTP; auth/admin/comércio/e-mail continuam false. BETTER_AUTH_SECRET depende de ação privada do proprietário; nenhum usuário/admin criado. [Relatório 10A](docs/10a/REPORT.md), [configuração privada para a 10B](docs/10a/PRIVATE_SECRET.md). Notas anteriores abaixo são históricas.

## Administração sem domínio/e-mail — Fase 09

Cadastro administrativo fechado, CLI privado de provisionamento/bootstrap/recuperação com senha e TOTP, comprovação excepcional auditável sem falsificar emailVerified e configuração candidata fechada preparados/testados localmente. **Sem deploy ou ativação pública.** Remoto segue com seis migrações; a nova 0007 está somente local. Domínio e Resend foram adiados pelo proprietário. [Relatório 09](docs/09/REPORT.md) e [procedimento proposto, aprovações e comandos privados](docs/09/ACTIVATION_WITHOUT_DOMAIN.md). As notas abaixo são históricas.

## Preparação online — Fase 08

Aplicada somente a migração 0006 no D1 autorizado, após novo backup oficial validado. O remoto agora tem seis migrações e 29 tabelas de domínio vazias, sem usuário ou administrador. A versão pública continua a da Fase 06: AUTH_ENABLED/STORE_ENABLED false e admin 503, confirmados por HTTP. Resend, secrets, conta real do proprietário e validações remotas/visuais continuam pendentes. [Relatório 08](docs/08/REPORT.md) e [instruções seguras](docs/08/FINISH.md). As notas de fases anteriores abaixo são históricas.

# Ávila Kids

Loja virtual Ávila Kids em implementação local, preservando Nuxt 4, Vue 3, D1 e a identidade Playful Premium. A fase 05 acrescenta catálogo real, carrinho, solicitações via WhatsApp, Better Auth/TOTP e serviços administrativos testados. **O D1 remoto foi conectado à homologação na fase 06, mantendo autenticação/comércio desativados e painel HTTP 503.**

A fase 06 criou `avila-kids-db`, aplicou as cinco migrações e publicou somente o vínculo `DB` em `avila-kids-homologacao`. Veja [relatório remoto](docs/06/REPORT.md) e [backup/recuperação](docs/06/BACKUP_RECOVERY.md). `AUTH_ENABLED=false` e `STORE_ENABLED=false`; a loja não está liberada para vendas.

O estado da implementação local, os limites e a matriz por funcionalidade estão em [docs/05/IMPLEMENTATION.md](docs/05/IMPLEMENTATION.md). Consulte o [relatório de prontidão](docs/05/READINESS.md) antes de qualquer publicação. As descrições das fases anteriores abaixo são históricas quando indicarem ausência desses módulos ou de D1 remoto.

Para testar a integração inteira em Workers local, sem dados fictícios comerciais:

```bash
npm run build:cloudflare
npm run dev:commerce
```

Esse comando aplica as migrações **somente no emulador** e serve em `http://127.0.0.1:8790`. O banco começa vazio. O Nuxt dev e os builds padrão continuam seguros sem bindings: catálogo indisponível e solicitações desativadas. Opt-ins locais de autenticação e WhatsApp, bootstrap e testes estão no relatório. Nenhum script novo faz deploy ou operações remotas.

## Autenticação administrativa — Fase 07 local

Recuperação de senha/verificação de e-mail, MFA e bootstrap de uso único foram preparados e testados localmente. O dashboard pode ser ensaiado atrás de `ADMIN_ENABLED` exclusivamente do servidor, independente de `STORE_ENABLED`. A homologação permanece na versão da Fase 06, com login/comércio desativados e admin 503; não houve deploy ou migração remota nesta fase.

Leia [relatório 07](docs/07/REPORT.md) e [requisitos para ativação futura](docs/07/ACTIVATION.md). `npm run test:admin:http` executa o painel real em Worker/D1 descartáveis, sem e-mail real. A migração 0006 está somente local: seis migrações/29 tabelas localmente e cinco/28 no remoto. Nenhuma credencial do proprietário é criada pelos testes.

## API da atividade prática

A pasta [`api/`](api/README.md) contém uma API independente em Hono para Cloudflare Workers e D1: CRUD de clientes, consulta à Fake Store API e favoritos. Inclui migração, testes e instruções de execução e publicação. API publicada: https://avila-kids-api.mateussaraiva684.workers.dev. Código da atividade: https://github.com/MateusSaraiva684/avila-kids-api. Ainda não está integrada às telas Nuxt; os limites abaixo referem-se à loja.

## Tecnologias e requisitos

Nuxt 4, Vue 3, TypeScript estrito, Tailwind CSS 4 via Vite, ESLint para Nuxt e Vitest. npm é o gerenciador adotado; `package-lock.json` registra as versões resolvidas. Node 24 LTS, a partir de 24.15.0, e npm 11. Ambiente verificado: Node 24.22.3 / npm 11.19.1.

## Instalação e execução

```bash
nvm use
npm ci
npm run dev
```

Abra o endereço informado pelo Nuxt, normalmente `http://localhost:3000`. Nenhuma credencial ou arquivo `.env` é necessário. `.env.example` documenta a política para integrações futuras; nunca versionar segredos.

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Desenvolvimento local |
| `npm run lint` | ESLint |
| `npm run lint:fix` | Correções automáticas de lint |
| `npm run typecheck` | Tipos de Vue, aplicação, servidor e configuração Nuxt |
| `npm test` | Testes unitários |
| `npm run test:http` | Smoke HTTP com produção local já iniciada; `SMOKE_ORIGIN` opcional |
| `npm run test:watch` | Testes em observação |
| `npm run build` | Build SSR de produção local |
| `npm run preview` | Executar o build localmente |
| `npm run check` | Lint, tipos, testes e build em sequência |
| `npm run build:cloudflare` | Build SSR Workers separado em `.output-cloudflare/` |
| `npm run preview:cloudflare` | Wrangler exclusivamente local em 127.0.0.1:8787; requer build Workers |
| `npm run check:cloudflare` | Build Workers + smoke HTTP/workerd em porta livre, sem recursos remotos |
| `npm run db:migrate:local` | Aplica migrações somente no D1 emulado local, sem seeds |
| `npm run db:types` | Gera tipos oficiais do binding D1 local |
| `npm run test:d1` | Testes de schema e estoque no workerd/D1 descartável |
| `npm run generate` | Geração estática do framework; não é a estratégia de implantação prevista |

## Prévia visual demonstrativa (somente desenvolvimento)

Para avaliar a interface com as cinco imagens geradas por IA, inicie o Nuxt com opt-in explícito:

```bash
NUXT_PUBLIC_ENABLE_DESIGN_DEMO=true npm run dev
```

Remova a variável ou use `false` e reinicie para desativar. Se já houver servidor aberto, reinicie essa instância; não contorne o lock para iniciar outra no mesmo diretório. O padrão é desativado. **Produção nunca exibe a demonstração**, mesmo com a variável `true`: `import.meta.dev` exclui fixtures e imagens do build.

As imagens não são produtos reais, não têm preços comerciais e não possuem compra ou favorito funcional. Há um aviso geral de prévia. Origem, prompts, arquivos preservados e isolamento em [docs/design-demo/README.md](docs/design-demo/README.md).

## Organização

```text
app/
  assets/css/main.css       # Tokens e estilos Tailwind
  components/              # Primitivas, vitrines, placeholders e navegação
  layouts/                 # Navegação pública e sublayout do cliente
  middleware/              # Bloqueio administrativo durante navegação
  pages/                   # Rotas do Nuxt 4
  app.vue                  # Layout, páginas e anúncio de navegação
  error.vue                # Erros acessíveis sem detalhes internos
server/middleware/         # Bloqueio HTTP administrativo
shared/utils/              # Predicado de caminho usado nos dois ambientes
tests/unit/                # Testes da fronteira administrativa
docs/                      # Arquitetura, banco e roadmap
```

Não há stores, repositórios ou clientes Supabase sem uso. Eles serão introduzidos quando existirem dados reais e contratos concretos.

## Rotas

- Públicas: `/`, `/produtos`, `/produtos/[slug]`, `/categorias`, `/carrinho`, `/favoritos`, `/sobre`, `/contato`.
- Autenticação provisória: `/entrar`, `/cadastro` (campos desabilitados, sem coleta).
- Cliente: `/minha-conta`, `/minha-conta/enderecos`, `/minha-conta/pedidos` (estrutura sem sessão ou dados privados).
- Administração: `/admin` e `/admin/{produtos,estoque,pedidos,vendas,clientes,promocoes,financeiro,configuracoes}`. Uma rota catch-all cobre as seções; todas retornam HTTP 503. `/api/admin` e descendentes também são bloqueados, sem endpoints implementados.

O detalhe de produto é uma estrutura provisória: nenhum slug representa um produto real nesta fase. No catálogo real, slugs inexistentes deverão retornar 404.

## Limites desta entrega

Não há autenticação falsa, marca artificial, fotos externas, estoque ou vendas simuladas no Nuxt. A logomarca e a abelhinha originais fornecidas estão integradas, com cópias originais preservadas em `public/images/brand/originals/`. As integrações comerciais da loja seguem planejadas. A API acadêmica em `api/` tem publicação independente no Cloudflare Workers com D1; ela não fornece autenticação ou dados para as telas da loja.

A interface atual segue a direção **Playful Premium**, com cabeçalho compacto, banner responsivo, categorias, vitrine provisória e navegação inferior mobile. Usa Nunito local com licença OFL, sem dependências novas ou fontes remotas na navegação. A implementação e seus limites estão descritos em [design system](docs/DESIGN_SYSTEM.md), incluindo componentes, limitações e arquivos alterados.

Leia [arquitetura](docs/ARCHITECTURE.md), [banco futuro](docs/DATABASE_PLAN.md), [roadmap](docs/ROADMAP.md) e [validações](docs/VALIDATION.md).

## Preparação Cloudflare Workers

O build Node permanece padrão. A preparação opt-in para Workers usa Nitro 2 `cloudflare_module`, Wrangler local e Static Assets, sem banco, bucket ou autenticação. Consulte [arquitetura Cloudflare](docs/CLOUDFLARE_ARCHITECTURE.md) para configuração, comandos, custos e planejamento D1/R2/auth, e [validação](docs/VALIDATION.md) para resultados efetivamente executados. Não executar a configuração da API acadêmica para testar a loja. Nenhum comando novo publica recursos. O projeto não está liberado para produção.

## Schema D1 local e remoto

O schema possui cinco migrações e 28 tabelas de domínio. A configuração `wrangler.d1.local.jsonc` e o comando `dev:commerce` permanecem exclusivamente locais. A fase 06 conectou um D1 remoto separado apenas à homologação, com dados de domínio vazios e funcionalidades desativadas. A API acadêmica não participa desse banco. Consulte [D1_SCHEMA.md](docs/D1_SCHEMA.md) e o [relatório remoto](docs/06/REPORT.md).

## Homologação pública

A interface SSR está publicada para revisão em https://avila-kids-homologacao.mateussaraiva684.workers.dev, com D1 exclusivo vinculado e `AUTH_ENABLED=false`/`STORE_ENABLED=false`. Cadastro, catálogo comercial e checkout continuam indisponíveis; administração permanece HTTP 503. O ambiente aplica noindex, mas a URL é pública. Versão, testes e limites estão em [docs/06/REPORT.md](docs/06/REPORT.md); [HOMOLOGACAO.md](docs/HOMOLOGACAO.md) preserva o histórico. Nenhum comando de deploy foi adicionado aos scripts npm; novas publicações e liberações exigem autorização própria.

</details>
