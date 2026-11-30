# Fase 15 — experiência de pedidos pelo WhatsApp

## Entrega

Pedido recebe uma referência permanente `AK-000001`, mantendo o UUID interno e os relacionamentos. A sequência é atribuída pelo D1 dentro da inserção do pedido, com unicidade, incremento persistente e proteção contra edição/exclusão. Repetir uma solicitação idempotente conserva o código. Cancelar/expirar não o libera para reutilização. Os pedidos anteriores recebem códigos por data e ID, sem alteração dos registros financeiros.

A mensagem usa os snapshots persistidos: nome, tamanho, cor, quantidade, preço unitário, total de cada linha, subtotal, desconto, cupom, quantidade de peças e total financeiro. Inclui cliente, recebimento, pagamento pretendido, frete a combinar e observações preenchidas. Formatação brasileira e negrito de WhatsApp; sem UUID, custo ou dados administrativos. A solicitação informa que aguarda confirmação da loja. O link `wa.me` mantém o envio sob controle do cliente; abrir ou copiar não confirma mensagem, pagamento, disponibilidade ou reserva.

Para várias peças, há uma única URL pública, priorizando uma peça com fotografia. Não se cria página pública do pedido. Os dados pessoais e comerciais privados não entram no Open Graph. Depois da confirmação, copiar um pedido apresenta a situação atual e o frete efetivamente registrado, sem declarar aprovação de pagamento.

O painel apresenta cartões com código, cliente, fotografias pequenas, snapshots das peças/variações, quantidades, valores, desconto/cupom, pagamento pretendido, recebimento, status e data/hora de Fortaleza. Busca no servidor por código, cliente, nome ou SKU, com paginação de 24; não depende da antiga lista de cem pedidos. Detalhes e cópia do mesmo resumo; alternativa de seleção manual se a área de transferência for recusada. Abrir detalhes também seleciona o pedido nos formulários existentes de atendimento/pagamento, incluindo resultados antigos da busca. Códigos aparecem ainda no carrinho, conta do cliente, visão geral e comprovante presencial.

Foi corrigida uma condição de carregamento encontrada no Chromium: adicionar ao carrinho aguardará sua restauração local, evitando perder a primeira peça ao navegar rapidamente. A busca de pedidos também aguarda a montagem antes de aceitar texto.

## Fotografias e Open Graph

As páginas de produto incluem no HTML inicial SSR os oito campos solicitados: título, descrição, imagem, largura, altura, texto alternativo, URL canônica e nome da loja. Nome e preço vêm da projeção pública; a foto principal Cloudinary vem dos metadados já verificados pelo servidor. O derivado usa largura fixa máxima de 640 px, proporção preservada e JPEG, reaproveitando a entrega Cloudinary. A galeria continua usando seus formatos/larguras anteriores.

A fotografia externa já existente na loja foi preservada; suas dimensões foram medidas no JPEG original: **1920 × 2720**. Somente as novas colunas de dimensões foram preenchidas, condicionadas ao produto e à URL exatos. Para produtos sem foto, usa-se a imagem JPEG da marca, **445 × 400**, com descrição de alternativa. URLs externas futuras podem ter dimensões obtidas pelo navegador no editor; se a origem não responder ou a API antiga fornecer apenas URL, as dimensões permanecem desconhecidas até atualização. Não se inventam medidas.

## Migração e preservação

`0011_order_experience.sql` é incremental; mantém as dez migrações anteriores. Acrescenta três tabelas STRICT: códigos comerciais, referências públicas das peças e rótulos de cupons. As novas referências/rótulos são imutáveis. O preenchimento histórico usa os slugs e rótulos disponíveis no momento da migração, pois versões históricas anteriores desses campos não existiam. Os snapshots financeiros e das peças continuam intactos.

Backup exportado antes da mudança, protegido com permissão 600, restaurado em SQLite e validado com integridade/chaves estrangeiras. A migração foi aplicada nessa restauração, preservando os dois pedidos, seus UUIDs, valores e status. Evidência privada em `.cache/15/backup-validation.json`. O SQL do backup contém dados privados e não integra o Git.

Carrinho, transações, estoque compartilhado, confirmação/reserva por 24 horas, cancelamentos, pagamentos manuais, vendas, promoções/cupons, relatórios, autenticação/MFA, Cloudinary e D1 seguem as regras existentes. Novas consultas administrativas exigem sessão/MFA e retornam `no-store`. Código comercial não autentica ninguém; detalhes continuam consultados por UUID dentro da área autorizada. Credenciais não foram regravadas. Nenhum recurso/serviço adicional contratado.

## Verificação

- ESLint e TypeScript estrito aprovados; builds Node e Cloudflare aprovados; **106 testes unitários** e **87 grupos D1** aprovados (70 principais, nove de operador e oito de proprietário), além das verificações de CLI/emulador.
- D1/workerd descartável: doze solicitações concorrentes distintas, repetição concorrente da mesma solicitação, códigos únicos e estáveis; imutabilidade; promoções/cupons e várias variações; alterações posteriores de catálogo/cupom sem mudar o resumo; manutenção de dimensões apenas para a mesma URL; regras comerciais/autenticação anteriores.
- HTTP real Nuxt → D1: comércio, proteção de origem/corpo, idempotência, isolamento entre clientes, autenticação/MFA e painel. Smoke Cloudflare: SSR, arquivos estáticos/MIME, páginas administrativas fechadas quando flags desativadas e erros sem detalhes internos.
- Playwright/Chromium real com D1 local e MFA: carrinho com duas peças, tamanhos/cores, quantidade dois, promoção, cupom, entrega, acentos/caracteres especiais/observações e produto sem foto; resumo e codificação `wa.me`; OG em HTML sem executar JavaScript; busca, detalhes, cópia e alternativa manual. Comprova estoque físico inalterado, reserva zero e ausência de pagamento após solicitar/copiar. APIs recusam visitantes mesmo conhecendo código/UUID. Sem erros de página JavaScript.
- Capturas e ausência de rolagem horizontal em 320, 390, 768 e 1440 px; inspeção visual de cartões e detalhes mobile/desktop. Regressão do cadastro rápido: dez grupos Chromium, oito larguras de 320 a 1920 px, incluindo upload Cloudinary simulado exclusivamente no teste local.

Evidências ignoradas pelo Git: `.cache/15/`, testes reproduzíveis em `tests/order-visual.mjs`, `tests/d1/order-experience.mjs` e `tests/unit/order-summary.test.ts`.

## Publicação

Versão **f6ab64b0-e0bb-42a2-b7ee-03563b93e278**, com **100% do tráfego**, publicada no [Worker existente](https://avila-kids-homologacao.mateussaraiva684.workers.dev). [Painel de pedidos](https://avila-kids-homologacao.mateussaraiva684.workers.dev/admin/pedidos).

Onze migrações aplicadas, integridade `ok` e nenhuma violação de chave estrangeira. Os dois pedidos anteriores, seus dois itens e UUIDs foram preservados; dois códigos únicos e duas referências públicas preenchidas. Um produto, zero pagamentos, um administrador e um fator verificado, como antes. AUTH/ADMIN/STORE=true; e-mail=false; DB, nomes/tipos de bindings, secrets, configuração Cloudinary e cron `0 6 * * *` preservados.

Após a publicação, outro backup foi exportado e restaurado: **21 tabelas comparadas**, com todos os campos anteriores idênticos, incluindo pedidos/itens/solicitações, estoque/movimentações/reservas, produtos/variações/imagens, cupons, clientes, configurações, conta, credenciais e MFA. Os dez registros anteriores de migração são idênticos. As dimensões acrescentadas à foto são o único preenchimento técnico fora da migração. Evidência privada em `.cache/15/preservation-validation.json`.

**57 verificações HTTP publicadas** aprovadas, incluindo recusas de acesso anônimo/cross-origin, arquivos do bundle atual, catálogo e os oito metadados OG no HTML SSR do produto existente. Fotografia externa acessível: HTTP 200, `image/jpeg`, 300.377 bytes. URL da imagem e dimensões reais conferidas; nenhuma página pública de pedido criada. Evidências em `.cache/15/published-og.json` e `.cache/15/remote-http-active.json`. Nenhum novo produto/pedido comercial, pagamento ou mensagem de teste foi criado no remoto nesta fase.

Para repetir o teste visual de pedidos: gerar `npm run build:cloudflare`, instalar Chromium conforme o README e executar `npm run test:visual:orders`. O teste cria banco e conta/MFA descartáveis locais; pode baixar a fotografia pública de referência se ela não estiver no cache. Não abre o WhatsApp nem usa o D1 remoto.

## Limitações

Nenhuma mensagem foi enviada automaticamente e o aplicativo WhatsApp não foi aberto nos testes. Metadados e acesso HTTP à imagem comprovam a preparação da prévia; **a miniatura efetiva no WhatsApp não foi verificada**. O aplicativo controla a exibição e pode manter cache. Uma mensagem de texto não promete várias miniaturas.

No remoto há uma foto legada externa e nenhuma foto Cloudinary publicada no momento da validação. A transformação de compartilhamento Cloudinary foi coberta localmente; o fluxo de upload verificado da fase anterior foi preservado. Imagens externas dependem da disponibilidade do fornecedor. Não foi certificado um limite de CPU para todos os fluxos de autenticação/SSR do plano Free, limitação anterior que permanece.

Referências técnicas: [Open Graph](https://ogp.me/), [Nuxt useSeoMeta](https://nuxt.com/docs/4.x/api/composables/use-seo-meta), [Cloudinary — formatos](https://cloudinary.com/documentation/image_transformations#delivery_image_format), [D1 batch transacional](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) e [WhatsApp click to chat](https://faq.whatsapp.com/5913398998672934/?locale=pt_BR).
