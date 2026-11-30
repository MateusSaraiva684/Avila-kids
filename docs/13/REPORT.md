# Fase 13 — ativação comercial e fotografias

## Atualização — produto de referência autorizado posteriormente

Após a entrega, o proprietário solicitou explicitamente cadastrar qualquer produto da internet para removê-lo depois. Foi criado **TESTE — Camiseta infantil Hering Kids preta**, ID `example-hering-product-20261128`, em **rascunho**, na categoria **Camisetas — teste** (arquivada para não aparecer publicamente). Fonte oficial: https://www.hering.com.br/camiseta-basica-infantil-unissex-regular-5cmun10en/p?idsku=71994&pp=0. Preço de referência consultado: R$ 49,99; tamanho 002, cor preto, SKU interno `TESTE-HERING-71994`. Custo permanece vazio e estoque zero. A descrição identifica o teste e a origem; não representa mercadoria disponível na Ávila Kids.

Foi cadastrada uma fotografia pela URL pública oficial, usando a compatibilidade legada; este cadastro não é evidência de upload pelo navegador/Cloudinary. Criação registrada na auditoria como solicitação do proprietário. Nenhum pedido, pagamento ou receita foi criado. Rascunho confirmado fora do catálogo público e integridade/FKs reconferidas. A versão do Worker e as flags não precisaram mudar. No painel, o proprietário pode editar o registro ou mudar sua situação para Desativado para arquivá-lo.

Os números de zero produtos registrados no restante deste relatório descrevem o encerramento inicial da entrega, anterior a essa autorização adicional.

## Destino e preservação

Destino exclusivo: Worker `avila-kids-homologacao`, conta `877afdf90675948785f376de59d90ad9`, D1 `avila-kids-db`, UUID `0ec0119b-55c5-4f60-87d4-75b07d5c1607`. Versão encontrada antes do trabalho: `f2c0935d-1c94-42aa-8dad-33ff0784b737`, a 100% do tráfego. Foram encontrados oito registros de migração, um proprietário, um administrador e um fator MFA verificado; quick_check aprovado e nenhuma violação de FK. Nenhum produto, fotografia comercial ou pedido remoto existia.

`BETTER_AUTH_SECRET`, `CLOUDINARY_API_KEY` e `CLOUDINARY_API_SECRET` presentes como secrets; `CLOUDINARY_CLOUD_NAME` presente como variável do Worker. Valores privados não foram solicitados ao proprietário nem transferidos para arquivos de configuração/frontend. Não houve rotação ou substituição de secrets. Better Auth, MFA, CSRF, sessões, autorização, banco, assets e design público preservados. Alterações de fases anteriores já presentes na árvore de trabalho foram mantidas; nenhum commit/push.

WhatsApp oficial confirmado pelo proprietário: **+55 (88) 99293-4643**. Coincide com a configuração real já existente no D1; não foi necessário substituir o cadastro da loja.

## Fotografias

Upload direto do navegador para a API REST Cloudinary, sem passar os arquivos pelo Worker e sem dependências novas. API de assinatura exige sessão administrativa com MFA e origem JSON válida. Parâmetros são escolhidos pelo servidor: `public_id` exclusivo UUID sob `avila-kids/products/`, `overwrite=false`, JPEG/PNG/WebP, tag/contexto, transformação de entrada e timestamp. Modo de pastas consultado em `/config?settings=true`: em modo dinâmico usa `asset_folder`; em modo fixo o caminho completo do public ID determina a pasta.

Assinatura SHA-256 por Web Crypto. Na conclusão, valida a assinatura de resposta de `public_id/version` (SHA-1 ou SHA-256), consulta o recurso pela Admin API autenticada e valida tipo image/upload, formato estático, asset ID, versão, URL segura canônica, bytes e dimensões. Metadados de tamanho/URL enviados pelo navegador são ignorados. O API secret nunca entra na resposta pública. API key e assinatura temporária são os campos públicos necessários ao upload assinado; não há preset anônimo.

Limites da aplicação: oito fotos por produto; 40 autorizações por administrador por hora; arquivo inicial até 20 MB no cliente; imagem persistida de até 5 MB e 1600 pixels no lado maior. O navegador decodifica a orientação, preserva proporção, redesenha em canvas e gera WebP com qualidade 0,85, removendo metadados EXIF/GPS. O servidor também exige transformação de entrada com redimensionamento. HEIC/HEIF só é convertido quando o navegador consegue decodificá-lo; caso contrário, apresenta instrução para exportar em JPEG. Não há conversor HEIC pesado nem garantia universal de suporte do iPhone.

Painel existente: seleção múltipla/galeria, botão de câmera, arrastar e soltar, prévia, progresso individual, cancelamento, repetição, principal, ordem e exclusão. Salve primeiro o produto; a área de fotos fica vinculada ao produto selecionado. Para substituir: envie a nova, selecione como principal e exclua a anterior. O botão Novo registro encerra a seleção anterior. Formulário por URL continua compatível e independente: o thumbnail Cloudinary não é copiado para o campo de URL legado ao editar preços.

A primeira imagem na ordenação é a principal. Catálogo/home/categorias/busca/favoritos usam a mesma projeção; detalhe tem galeria; carrinho guarda referência opcional da foto; painel, estoque, alertas, detalhes administrativos de pedidos e lista de pedidos do cliente usam miniaturas atuais. Fotografias dos pedidos são referências atuais de apresentação; valores e variações comerciais continuam nos snapshots existentes. URLs Cloudinary usam apenas larguras 320/640/1280 com `c_limit,f_auto,q_auto`, srcset/sizes, lazy loading e cache da CDN com versão. Há fallback para indisponibilidade. Fotos antigas por URL conservam suas URLs e não são destruídas pela integração.

## D1 e falhas parciais

As oito migrações anteriores permanecem intactas. A migração **0009_cloudinary_images.sql** adiciona colunas opcionais à tabela existente `product_images` (public ID, asset ID, secure URL, versão e formato), reaproveitando produto, MIME, bytes, dimensões, alt e ordem. Não há Base64/BLOB de imagens no D1. `image_uploads` registra intenções e estados pending/active/deleting/deleted, ator e vencimento. Trigger exige intenção válida e limita associações a oito fotos.

A referência é persistida junto com a transição da intenção em batch D1. Se o banco falha após o upload, a intenção permanece e o cliente repete apenas a conclusão, reutilizando o resultado. Repetição após conclusão é idempotente. Falha na exclusão mantém estado deleting para nova tentativa; referências externas ao upload impedem a destruição. Cancelamentos e envios interrompidos aguardam a expiração da assinatura: janela conservadora de duas horas antes de destruir um upload ainda pendente. As limpezas são limitadas em lote e executadas ao abrir/enviar fotos e por manutenção diária do Worker; falhas são retomadas. Registros arquivados e intenções preservam rastreabilidade.

Backup remoto antes da migração: `.cache/13/backup-before.sql`, arquivo privado ignorado pelo Git. SHA-256 `198604797395135b9223453c2136ddada8d6b088d015f2dae55d1f2c9d4bc97b`. Exportação restaurada em SQLite descartável: integridade, FK, oito migrações e proprietário aprovados. A migração 0009 também foi aplicada a essa cópia exata com integridade/FK aprovadas. Não foi feito restore sobre o remoto.

## Validações executadas

| Verificação | Evidência |
| --- | --- |
| ESLint / TypeScript | `.cache/13/lint-final.log`, `typecheck-final.log` |
| 92 testes unitários | `unit-final.log`: assinaturas, adulteração, formatos/dimensões/bytes, erros externos, derivatives e testes anteriores |
| 69 grupos D1/workerd | `d1-final.log`: 19 estoque, 11 comércio, 7 imagens, 8 autorização administrativa, 7 auth, 9 operador e 8 proprietário; emulador compartilhado e CLI privado também aprovados |
| Imagens em D1 | Pastas dinâmicas/fixas, IDs/overwrite, múltiplas imagens, principal/ordem/catálogo, assinatura inválida, ator diferente, metadados adulterados, falhas Cloudinary/D1, conclusão repetida, referência em uso, exclusão falha/repetida, cancelamento e limpeza após expiração, limites e produto inexistente |
| Estoque e financeiro | Solicitação sem reserva, confirmação com reserva, prorrogação, cancelamento/devolução, vencimento, concorrência, venda presencial, pagamentos manuais e relatórios exercitados somente em banco descartável |
| HTTP administrativo | `admin-http-final.log`: login, MFA, CSRF, bloqueios de upload anônimo/sem MFA/origem externa, cadastro/edição, fotografias e detalhes de pedido, sessão/revogação, SSR das seções |
| HTTP comercial local | `commerce-http-final.log`: catálogo e filtros, variantes, carrinho/solicitação WhatsApp, idempotência, cadastro/sessão e isolamento; nenhuma mensagem enviada |
| Builds Node / Cloudflare | `build-node.log`, `build-final.log`; empacotamento dry-run em `dry-run.log` |
| Smoke Workers | `smoke-final.log`: rotas públicas/administrativas, assets/MIME/bytes, erros sanitizados e ausência de imagens demonstrativas |

O host do navegador retornou indisponível. Não houve cliques, captura de câmera, upload por interface, hidratação ou inspeção visual em celular/desktop. A validação HTTP e os testes D1 não substituem essa verificação. As fixtures comerciais são exclusivamente locais; nenhum pagamento, receita, cliente, roupa ou pedido fictício foi inserido no remoto.

## Publicação e integração real

Versão final **b5a335e4-fdf9-4afd-93e9-49433d55732b**, confirmada com **100% do tráfego**. Configuração de publicação: `wrangler.owner-ready.jsonc`.

| Flag | Valor remoto confirmado |
| --- | --- |
| AUTH_ENABLED | true |
| ADMIN_ENABLED | true |
| STORE_ENABLED | true |
| AUTH_EMAIL_ENABLED | false |

Upload real aprovado em **28/11/2026, 20:10:41 (Fortaleza)**: evento `cloudinary_integration_verified`, modo de pastas **dynamic**, `signedUpload`, `responseSignature`, `authoritativeMetadata`, `delivery` e `deleted` verdadeiros. Confirmado pela telemetria da Cloudflare e por `cloudinary.verified` na auditoria D1. Evidência sanitizada em `.cache/13/cloudinary-real-verification.json`; versão de execução do diagnóstico `a99b7f1f-d316-4a0a-9d8c-08bbd8232e79`. Nenhuma roupa, categoria ou venda fictícia foi criada para esse teste.

Foi encontrada e corrigida uma incompatibilidade de `redirect:error` com Workers; usa-se `redirect:manual` com recusa de respostas 3xx. O teste de D1 agora constrói o `Request` real de workerd antes de simular a resposta externa, cobrindo essa diferença em relação ao Node. [Comportamento documentado do Request](https://developers.cloudflare.com/workers/runtime-apis/request/).

Após a publicação final: **45 verificações HTTP/asset aprovadas**, incluindo catálogo ativo, contato WhatsApp correto, carrinho, categorias, slug inexistente 404, proteção das cinco operações de imagem para anônimos, CSRF e 23 assets idênticos byte a byte ao build. Evidência em `.cache/13/remote-http-active.json`. Quick_check aprovado, nenhuma violação de FK, nove migrações, um proprietário, um administrador e um fator verificado. Três configurações Cloudinary, secret de autenticação, DB e ASSETS reconferidos por presença. Remoto permanece com **zero produtos, zero pedidos e zero pagamentos**.

A instrumentação de verificação não está no bundle ativo. O cron transitório por minuto foi substituído por limpeza diária **06:00 UTC / 03:00 Fortaleza** (`0 6 * * *`), mantendo lotes limitados. Evidência de versão, flags, bindings e cron em `.cache/13/remote-final-state.json`.

Loja: https://avila-kids-homologacao.mateussaraiva684.workers.dev · Painel: https://avila-kids-homologacao.mateussaraiva684.workers.dev/admin/produtos

A verificação remota utilizou temporariamente um evento interno do agendador Cloudflare, sem rota HTTP/bypass de autenticação: envia o logotipo real já publicado, verifica assinatura, consulta os metadados na Admin API, testa entrega transformada e destrói apenas o UUID criado pelo diagnóstico. O registro de auditoria atesta o resultado. A instrumentação transitória foi removida da versão final; permanece apenas a manutenção diária de imagens.

## Condições comerciais e participação real

As funcionalidades existentes permanecem: categorias, busca/filtros, variantes/SKU manual, custo/venda/promoção, estoque compartilhado, carrinho, solicitação por WhatsApp sem login obrigatório, cadastro opcional, atendimento/reserva, prorrogação, pagamento manual Pix/dinheiro/cartão, conclusão, cancelamento, venda presencial, cupons e relatórios. Não foi implementado gateway, envio de e-mails, domínio próprio, PWA, tema ou redesign adicional.

Para o primeiro cadastro real: criar categoria; salvar produto em rascunho com nome/descrição/slug/categoria/custo/venda; enviar fotos e escolher principal; criar variantes com SKU/tamanho/cor; registrar entradas de estoque por variação; editar produto para Publicado. Localizar no catálogo, escolher variação e adicionar ao carrinho; registrar solicitação e abrir o WhatsApp oficial. A mensagem precisa ser enviada pelo cliente; o aplicativo não comprova envio. Confirmar no painel somente quando a loja aceitar: a reserva é de 24 horas e prorrogável. Cancelar libera a reserva. Registrar pagamento apenas quando recebido; concluir apenas uma venda efetiva.

O proprietário ainda precisa fornecer os dados e fotografias da primeira roupa. Sem esses dados, não há produto real publicado nem venda real comprovada. O fluxo remoto comercial completo, incluindo recebimento no WhatsApp e confirmação de estoque/pagamento real, depende dessas ações. Reservas/pagamentos/conclusão/cancelamento já foram validados em ambiente descartável; não há receitas fabricadas para demonstrar relatórios.

## Custos e limites

Nenhuma contratação ou mudança de plano. Previsão de custo adicional **R$ 0 enquanto o uso permanecer nas franquias gratuitas**, sem promessa de capacidade ilimitada. O [Cloudinary Free](https://cloudinary.com/pricing) oferece 25 créditos mensais compartilhados por armazenamento, transformações e tráfego; não são três franquias independentes. Três larguras fixas, compressão anterior ao upload, ausência de eager/add-ons e limpeza de pendências reduzem consumo. A Admin API usada para conferir metadados tem rate limit: erros 429 pedem aguardar e não promovem a imagem a publicada.

Os [limites do Workers](https://developers.cloudflare.com/workers/platform/limits/) e [D1](https://developers.cloudflare.com/d1/platform/limits/) continuam aplicáveis. Não houve confirmação de billing da conta nesta fase. A pendência histórica de CPU do Better Auth/SSR não é declarada resolvida por esta integração; não houve redução do hash ou enfraquecimento de autenticação.

Documentação oficial consultada em 28/11/2026: [upload e assinatura](https://cloudinary.com/documentation/upload_images), [Upload API](https://cloudinary.com/documentation/image_upload_api_reference), [assinatura de resposta](https://cloudinary.com/documentation/response_signatures), [Admin API / metadados / modo de pastas](https://cloudinary.com/documentation/admin_api), [transformações](https://cloudinary.com/documentation/transformation_reference), [Nuxt no Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/nuxt/) e [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/).
