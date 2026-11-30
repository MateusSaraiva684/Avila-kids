# Fase 14 — cadastro rápido de produtos

## Entrega

Cadastro concentrado em uma tela, mantendo a identidade visual do painel. Produto, fotos, preços, variações e estoque inicial não exigem navegar entre seções.

- Informações: nome, categoria e descrição opcional. Categoria criada no próprio formulário; opção de lembrar a última categoria neste navegador.
- Fotos: seleção antes de preencher/salvar o produto, galeria, câmera, múltiplas imagens, prévia, principal, ordem, remoção, progresso e repetição. O rascunho necessário ao upload é preparado automaticamente quando o envio começa. A mesma integração Cloudinary assinada é reutilizada, com autenticação/MFA e consulta autenticada dos metadados.
- Preços: entrada brasileira em reais, custo, venda e promoção opcional; margem **bruta sobre o preço padrão** (ou promocional) calculada quando há custo, com indicação de que despesas não foram descontadas. Preço padrão aplicado às combinações; preços específicos disponíveis nas opções avançadas.
- Variações: botões de tamanhos bebê/infantil/juvenil, cores e opções personalizadas; combinações automáticas, quantidade padrão e ajustes individuais. Sem seleção, utiliza opção única. Combinações inexistentes podem ser desabilitadas; novas combinações desabilitadas não recebem estoque. Total físico das combinações ativas atualizado na tela.
- Avançado recolhido: SKU manual, preço específico, estoque baixo por produto, notas internas, imagem/descrição por URL legada, situação e acesso às regras de cupons existentes.
- Produtividade: Salvar e publicar, Salvar e cadastrar outro (publica o atual e limpa o próximo), Salvar rascunho, duplicação, busca por nome/SKU, filtros por categoria/situação e paginação de 24 produtos. Edição rápida de preço e estoque dentro da lista.

Slug não aparece no formulário e é gerado pelo servidor normalizando o nome. A resolução de nomes repetidos acontece na própria escrita SQLite, sob o índice único, inclusive com operações concorrentes. Edições preservam o slug existente, inclusive pelo endpoint anterior. SKU automático distinto por variação, com preservação dos existentes e edição manual opcional. Nenhum UUID é apresentado como campo de cadastro ou coluna da nova lista.

Duplicação cria outro produto em rascunho, com novos IDs/SKUs e estoque zero. Não copia fotografias Cloudinary nem URLs externas; o proprietário escolhe as fotos da cópia, sem compartilhar referências sujeitas à exclusão.

O cadastro de produtos passou a carregar sua própria consulta. Abrir essa área não carrega os agregados financeiros e de relatórios da visão geral.

## Integridade e segurança

Migração incremental **0010_quick_products.sql**; as nove migrações anteriores foram mantidas. Acrescenta revisão, limite opcional de estoque baixo e notas internas em produtos; tabela de operações para idempotência e marcadores de rascunhos automáticos. Não remove dados ou modifica slugs/SKUs anteriores.

Produto, variações, movimentações iniciais/ajustes, auditoria e idempotência são gravados em um único batch transacional D1. Falhas de SKU, estoque, revisão ou upload pendente revertem o batch. Edição concorrente é detectada pela revisão; endpoints antigos de produtos/variações também a atualizam. Repetir uma operação confirmada retorna seu resultado sem inserir produto ou movimentação novamente. O mesmo identificador de operação não aceita payload ou ator diferentes.

O estoque físico é alterado por movimentações existentes. Reservas não são sobrescritas. Preço editado com uma tela antiga não restaura um saldo antigo; mudanças explícitas de quantidade com saldo desatualizado são recusadas. Redução abaixo das reservas é recusada pelas garantias do banco. Nenhuma variação ou movimentação histórica é apagada; combinações existentes são desabilitadas.

Fotos são enviadas e verificadas antes da publicação final. Falha parcial mantém campos/previews e o rascunho, permitindo repetir sem reenviar fotos já concluídas. O servidor também recusa publicar com upload pendente. Fotos e suas referências externas não integram uma transação distribuída com Cloudinary; os estados e a limpeza continuam tratando essa fronteira.

Rascunhos **automáticos**, ainda sem variações e sem salvamento explícito, expiram após sete dias: são arquivados, auditados e suas fotos entram na limpeza existente. Um rascunho salvo pelo administrador deixa de ser automático e não sofre essa expiração. A manutenção mantém o cron diário e lotes limitados, sem exigir trabalho manual do proprietário.

Better Auth, conta administrativa, MFA, sessões, CSRF, APIs existentes, Cloudinary, credenciais, pedidos, estoque compartilhado, promoções, cupons, vendas e relatórios preservados. Notas internas/custos não entram na projeção pública do catálogo. Novas APIs administrativas exigem a mesma identidade com MFA; mutações exigem origem correta e JSON limitado a 64 KB, com até 80 combinações por produto.

## Backup e destino

Worker exclusivo: `avila-kids-homologacao`, conta `877afdf90675948785f376de59d90ad9`. D1 `avila-kids-db`, UUID `0ec0119b-55c5-4f60-87d4-75b07d5c1607`. Publicação por `wrangler.owner-ready.jsonc`, preservando DB, ASSETS e variáveis/secrets existentes.

Antes da intervenção: versão `b5a335e4-fdf9-4afd-93e9-49433d55732b` a 100%, nove migrações, um produto de referência existente, zero pedidos/pagamentos e um proprietário/administrador com MFA verificado. Integridade/FKs aprovadas. Esse produto anterior foi preservado; **nenhum produto fictício foi cadastrado remotamente nesta fase**.

Backup privado em `.cache/14/backup-before.sql`, ignorado pelo Git, restaurado em SQLite descartável e submetido à migração 0010 com produto, integridade e FKs preservados. Hash e resultados em `.cache/14/backup-validation.json`. Nenhum restore foi executado no banco remoto.

## Testes

| Verificação | Resultado / evidência |
| --- | --- |
| ESLint / TypeScript | `.cache/14/lint.log`, `typecheck.log` |
| Unitários | 96 testes; normalização, SKU, moeda brasileira e margem bruta, além da suíte anterior; `unit-final.log` |
| D1/workerd | 83 grupos: 69 anteriores e 14 de cadastro rápido; `d1-final.log`; também emulador compartilhado e recusa de CLI privado sem TTY |
| Cadastro D1 | Transação de produto/variações/estoque, preços padrão/específicos, colisão de slug concorrente, repetição concorrente, SKU manual duplicado com rollback, ID de variação de outro produto recusado, preservação de URL/SKU/histórico, cópia em rascunho, publicação com upload pendente recusada, revisão antiga, estoque concorrente, reservas/cancelamento, combinações desabilitadas, expiração auditada e rascunho manual preservado |
| HTTP administrativo | Login/MFA, sessão/revogação, CSRF, novos endpoints anônimos/sem MFA/origem externa recusados e operações anteriores; `admin-http-final.log` |
| HTTP comercial | Catálogo/filtros, carrinho/solicitação WhatsApp, idempotência, sessão e isolamento em banco local; `commerce-http.log` |
| Playwright/Chromium | Dez grupos visuais com Nuxt/workerd e D1 descartável; `visual-final.log`, `visual-results.json` |
| Responsividade | Capturas em 320, 375, 390, 430, 768, 1024, 1440 e 1920 px; nenhuma rolagem horizontal; `.cache/14/form-*.png` |
| Builds / empacotamento | Node, Cloudflare, smoke e dry-run; `build-node.log`, `build.log`, `cloudflare-smoke-final.log`, `dry-run.log` |

O teste Chromium fez login e MFA pela interface; selecionou fotos antes do nome/categoria; criou categoria; preencheu preços/margem, tamanhos/cores, quantidades e SKU/preço específicos; escolheu principal; injetou falha de upload e de gravação; retomou e publicou; conferiu fotos/estoque no D1; usou Salvar e cadastrar outro, memória opcional da categoria, busca SKU, filtros, duplicação, rascunho e edição rápida; abriu produto/galeria públicos. Também verificou que uma combinação desabilitada continua desabilitada ao alterar seletores.

**No teste visual local, somente a fronteira externa Cloudinary foi simulada** para produzir falhas determinísticas sem usar a conta real; autenticação, MFA, serviço administrativo e D1 foram reais no workerd local. Isso não é evidência de novo upload remoto nesta fase. A integração real foi validada na Fase 13 e foi preservada.

Capturas 390/1440 px inspecionadas visualmente, com controles, fotos, preços, grade e ações no padrão existente. O teste também impediu interação antes da hidratação e verificou ausência de erros JavaScript de página. Os arquivos usam o logotipo apenas como fixture local; não criam mercadoria remota.

## Publicação

Versão publicada **31f5be27-e8fa-4603-b82a-0c4bd2703b75**, confirmada com **100% do tráfego**.

| Configuração | Estado confirmado |
| --- | --- |
| AUTH_ENABLED | true |
| ADMIN_ENABLED | true |
| STORE_ENABLED | true |
| AUTH_EMAIL_ENABLED | false |
| D1 | UUID autorizado, dez migrações, integridade aprovada, nenhuma violação de FK |
| Identidade | Um proprietário, um administrador e um fator MFA verificado |
| Cloudinary / autenticação | Configurações e secrets presentes; valores privados não consultados nem sobrescritos |
| Manutenção | Cron existente `0 6 * * *`, sem cron adicional |

**52 verificações HTTP/asset remotas aprovadas**, incluindo rotas públicas, catálogo ativo, WhatsApp oficial, proteção de lista/detalhe/ações do cadastro para anônimos e recusa de origem externa. Assets públicos comparados byte a byte com o build. Evidências em `.cache/14/remote-http-active.json` e `remote-final-state.json`.

Banco remoto continua com **um produto existente, zero pedidos e zero pagamentos**; zero operações de cadastro rápido e zero rascunhos automáticos foram criados pela validação remota. O produto anterior mantém `teste-camiseta-infantil-hering-preta`, SKU `TESTE-HERING-71994`, status publicado e estoque físico 8/reservado 0, exatamente como constavam no backup anterior à migração. Nenhuma fixture foi inserida remotamente.

[Abrir cadastro publicado](https://avila-kids-homologacao.mateussaraiva684.workers.dev/admin/produtos). Atualize a página para carregar a nova interface.

Conferência adicional com Chromium na publicação: home e catálogo em **390 e 1440 px**, sem erros JavaScript de página ou rolagem horizontal. Somente leitura; evidência em `.cache/14/published-visual.json` e capturas `published-home-*.png` / `published-catalog-*.png`.

O produto de referência tem categoria **Camisetas — teste desativada**, como já constava no banco. Por essa regra existente, ele não aparece no catálogo e seu endereço público responde 404, mesmo com status do produto publicado e estoque 8. A validação confirmou essa condição; a categoria não foi ativada automaticamente. Para exibir um produto, sua categoria também deve estar ativa.

Capturas locais: [mobile 390 px](../../.cache/14/form-390.png) · [desktop 1440 px](../../.cache/14/form-1440.png).

## Limites

Câmera física, galeria do aparelho e Safari/iPhone não são validados pelo Chromium emulado; precisam da conferência em aparelho real. A revisão autenticada publicada depende do login/MFA privado do proprietário; o fluxo visual autenticado foi exercitado no ambiente local descartável.

Campos digitados e fotos selecionadas permanecem na tela em falhas durante a sessão. Arquivos selecionados não são persistidos após fechar/recarregar o navegador. A lembrança opcional da categoria é local ao navegador; bloqueio de armazenamento local não impede salvar produto.

A redução das consultas no cadastro não certifica o orçamento de CPU do Workers Free nem resolve, por si, a limitação histórica de Better Auth/SSR registrada nas fases anteriores.

Até 80 combinações por produto; fotos seguem os limites existentes de oito por produto e imagem final até 1600 pixels/5 MB. Não houve contratação, mudança de plano ou novas credenciais. Playwright é dependência apenas de desenvolvimento; Chromium foi baixado em `/tmp/avila-playwright`, fora do bundle publicado. Para repetir: instalar Chromium com `PLAYWRIGHT_BROWSERS_PATH=/tmp/avila-playwright npx playwright install chromium`, gerar build Cloudflare e executar `npm run test:visual`.

Documentação oficial consultada: [transações batch D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch), [Playwright](https://playwright.dev/docs/intro) e [Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/).
