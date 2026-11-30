## Fase 15 publicada

Códigos comerciais, resumo WhatsApp persistido, Open Graph SSR e cartões/busca/cópia de pedidos publicados no Worker existente. Onze migrações; 106 testes unitários, 87 grupos D1, testes HTTP/Chromium locais e 57 verificações HTTP remotas. Backup e preservação de conta/MFA/estoque/pedidos conferidos. [Relatório atual, evidências e limites](15/REPORT.md). As seções abaixo são históricas.

## Estado atual — Fase 14

Worker existente publicado na versão `31f5be27-e8fa-4603-b82a-0c4bd2703b75`, com 100% do tráfego. AUTH/ADMIN/STORE=true e e-mail=false; dez migrações e integridade aprovada. Conta/MFA/Cloudinary/secrets/dados anteriores preservados, sem fixtures remotas. Configuração: `wrangler.owner-ready.jsonc`. [Relatório, evidências e limitações](14/REPORT.md). As seções abaixo são históricas.

## Estado atual — Fase 13

Loja comercial habilitada na URL workers.dev existente, versão `b5a335e4-fdf9-4afd-93e9-49433d55732b` a 100%. AUTH/ADMIN/STORE=true; AUTH_EMAIL_ENABLED=false. WhatsApp oficial confirmado e Cloudinary real validado, com upload assinado e exclusão. Nove migrações; DB `0ec0119b-55c5-4f60-87d4-75b07d5c1607`, conta/MFA/secrets preservados. Publicar usando `wrangler.owner-ready.jsonc`.

O catálogo aguarda a primeira roupa real; nenhum produto, pedido ou pagamento fictício foi inserido remotamente. [Relatório da Fase 13](13/REPORT.md). As demais seções abaixo registram o histórico.

## Estado — Fase 10B

Versão e configurações da 10A preservadas, secret ausente, zero usuários/admins e admin/auth 503. Procedimento excepcional aceito pelo proprietário; execução depende de ação privada e prova independente. Access não habilitado, previews desativados, plano protegido apenas preparado. [Relatório](10b/REPORT.md), [participação privada](10b/PRIVATE_SESSION.md).

## Estado atual — Fase 10A

D1 remoto atualizado para sete migrações/31 tabelas vazias e homologação em 08e517cf-9495-430e-b4c5-c038444e9c33. Quatro flags false, origem HTTPS exata, admin/auth 503; sem secret/contas/admins. Artefato publicado conferido byte a byte. [Relatório](10a/REPORT.md), [ação privada pendente](10a/PRIVATE_SECRET.md). Os registros abaixo são históricos.

## Estado atual — Fase 09

A homologação pública permanece intacta na versão da Fase 06, auth/admin 503 e comércio false, com seis migrações no D1. A estratégia sem domínio/Resend, migração 0007 e configuração candidata foram apenas preparadas/testadas localmente. Ativação requer participação privada do proprietário e aprovação expressa do procedimento excepcional. [Relatório atual](09/REPORT.md), [ativação proposta](09/ACTIVATION_WITHOUT_DOMAIN.md).

## Estado atual — Fase 08

D1 remoto atualizado para seis migrações/29 tabelas de domínio após backup oficial e aplicação exclusiva da 0006. Worker e versão pública preservados, admin/auth 503 e comércio false. Sem bootstrap, secrets ou deploy. [Relatório atual](08/REPORT.md), [conclusão segura](08/FINISH.md). Os registros abaixo são históricos.

# Atualização de homologação — Prompt 06

Em 23/11/2026, o Worker existente foi atualizado com o binding `DB` para o D1 exclusivo `avila-kids-db` (`0ec0119b-55c5-4f60-87d4-75b07d5c1607`). Cinco migrações, 28 tabelas de domínio vazias e integridade verificadas. AUTH_ENABLED/STORE_ENABLED continuam false e admin 503. Versão ativa: `c12dc36a-49bb-43dc-ab44-52bc213324f0`. [Relatório/evidências](06/REPORT.md), [backup](06/BACKUP_RECOVERY.md).

A seguir, registro histórico da primeira publicação (04D); seus dados de versão, tamanho de pacote e ausência de D1 descrevem aquele momento.

# Homologação Cloudflare — Prompt 04D

**Resultado: Publicado com ressalvas.** Publicação em 17/11/2026, aproximadamente 21:23 BRT (18/11/2026 00:23 UTC). Ambiente público para revisão, sem funcionalidades comerciais; não está pronto para vendas.

- Worker novo: `avila-kids-homologacao`.
- URL real retornada pela Cloudflare: https://avila-kids-homologacao.mateussaraiva684.workers.dev
- Versão 1: `aba3d439-b663-47ba-92d9-3045b11a9dde`.
- Conta: a mesma já conectada ao Codex/CLI e usada pela API acadêmica, identificada pelo subdomínio `mateussaraiva684`; sem credenciais neste relatório.
- Plano: **Workers Free confirmado pelo proprietário durante a execução**. Não houve upgrade, contratação ou alteração de cobrança. A verificação independente de assinaturas retornou 403 por falta de acesso Billing Read na conexão OAuth; `default_usage_model: standard` não foi tratado como prova do plano.

## Destino e configuração efetiva

Consultada a lista antes de preparar a publicação e novamente imediatamente antes do deploy: o nome não existia. Havia somente `aula-deploy` e `avila-kids-api`. Foi criado apenas o Worker de homologação. Depois da publicação, ambos os anteriores mantiveram exatamente suas datas de modificação (09/11 e 16/11, respectivamente). Nenhum Worker existente foi sobrescrito.

`wrangler.homologacao.jsonc` é separado das configurações local/Nitro e D1. Fixa nome/conta, entrada `homologacao/entry.mjs`, data 2026-11-17 e flag `no_nodejs_compat_v2`, iguais à saída Nitro validada. Assets em `.output-cloudflare/public`, binding ASSETS e run_worker_first true. A configuração remota foi consultada após o deploy e confirmou somente esse binding, sem D1, R2, KV, serviços externos ou secrets. Não há domínios, rotas de zona, cron ou integrações comerciais.

O wrapper importa o Worker Nitro já compilado e adiciona `X-Robots-Tag: noindex, nofollow` somente às respostas HTML. Não altera os middlewares nem o comportamento da futura produção; só é usado por essa configuração. O endereço é público: noindex não constitui autenticação ou restrição de acesso.

Workers.dev habilitado somente para o Worker novo; previews adicionais desabilitados, confirmado pelo endpoint remoto `subdomain` (`enabled: true`, `previews_enabled: false`). Source maps desabilitados no upload. Observabilidade habilitada no próprio Worker para diagnóstico, sem Tail Worker, Logpush, bucket ou serviço adicional provisionado.

## Build, empacotamento e publicação

Nuxt 4.6.4, Nitro instalado 2.13.6, Wrangler 4.164.0; sem atualizações de dependências. Build existente:

```bash
npm run check
npm run test:d1
npm run check:cloudflare
```

Foi executado dry-run oficial, com configuração explícita e autoconfig desativado. Pacote: 627,47 KiB, comprimido 164,02 KiB. A Cloudflare informou startup de 32 ms e upload de 46 arquivos distintos de assets; o diretório público contém 55 arquivos, com deduplicação no upload.

Registro histórico do comando efetivamente executado — **não repetir como criação: o nome agora existe e nova alteração requer autorização**:

```bash
CI=true WRANGLER_LOG_PATH=.wrangler/logs WRANGLER_SEND_METRICS=false \
node node_modules/wrangler/bin/wrangler.js deploy \
  --config wrangler.homologacao.jsonc --strict --no-autoconfig \
  --message '04D SHA256 1f4eed8110137d079327387b6a909e4b3ee1987059843aabd792524bb95c1f2d' \
  --outdir .cache/homologacao/deployed-package \
  --metafile .cache/homologacao/deployed-meta.json
```

O entry.js produzido no deploy tem SHA-256 **1f4eed8110137d079327387b6a909e4b3ee1987059843aabd792524bb95c1f2d**, idêntico ao empacotamento validado no dry-run. O ID e a anotação de versão remotos conferem com o resultado do Wrangler; os logs observados referem-se ao mesmo ID. Manifesto de 122 artefatos preservado em `.cache/homologacao/build-manifest.json`. Comparados ainda 16 assets públicos byte a byte com os arquivos locais.

## Segurança e testes

| Verificação | Resultado executado |
| --- | --- |
| `npm run check` | Aprovado: lint, tipos, 37 unitários; build Node 3,85s |
| `npm run test:d1` | Aprovado: 19 grupos no D1 local descartável; nenhuma migração remota |
| `npm run check:cloudflare` | Aprovado: build 5,55s e workerd local; smoke existente, SSR, assets e demo |
| Configuração exata de homologação local | Aprovada em porta efêmera 38667; SSR, noindex inclusive erros HTML, 503/404, formulários e assets |
| Dry-run Wrangler | Aprovado; só ASSETS, pacote sem .env, banco ou source maps |
| URL pública | 13 rotas públicas/cliente e 30 requisições admin GET/POST aprovadas; 404 preservado |
| SSR remoto | Home com conteúdo/h1 no HTML, sem depender de JS para obter conteúdo inicial |
| Assets remotos | 16 arquivos CSS/JS/marca/fonte com HTTP 200, MIME correto e igualdade de bytes |
| Administração | `/admin`, descendentes, variantes codificadas e `/api/admin` mantêm 503/no-store/noindex |
| Cache e indexação | Conta mantém no-store; noindex/nofollow em todas as respostas HTML examinadas, inclusive 404 |
| Formulários | E-mail/senha de entrar/cadastro continuam desabilitados; carrinho/checkout indisponíveis |
| Erros | Respostas examinadas sem stack ou caminhos internos |
| Demonstração | Dez imagens excluídas por hash; fixtures D1 e conteúdo demo ausentes; nenhum produto real cadastrado |
| Preservação | 98 arquivos preexistentes intactos por SHA-256; 122 artefatos compilados intactos desde a validação |
| Logs remotos | 34 eventos observados, todos outcome ok, sem exceções; mesmo ID de versão |
| Navegador | Indisponível: The browser access host is unavailable; 390px/1366px e hidratação/interação não executados |

A varredura cobriu nomes de arquivos .env/.dev.vars/SQLite, fixtures descartáveis, imagens demonstrativas e padrões fortes de chave privada/Bearer/JWT. Não foram encontrados nesses artefatos. A inspeção da marca não encontrou tags EXIF de GPS/autor/serial. Isso não é garantia absoluta de ausência de qualquer dado sensível, mas não houve uso de dados reais, banco remoto, secrets ou coleta de formulários.

Durante a varredura inicial apareceram arquivos SQLite transitórios do Miniflare em `.output-cloudflare/server/.wrangler`, gerados pelo check local. Não pertenciam aos assets ou ao grafo de empacotamento; antes de publicar, esse estado foi movido para `.wrangler/homologacao-validation-state` e a varredura foi refeita. O pacote final contém entry.js e README do empacotamento; nenhuma base local foi enviada.

Evidência resumida sem IPs/headers de visitantes: [homologacao/result.json](homologacao/result.json). Logs completos de testes, dry-run, deploy e observação ficam em `.cache/homologacao/`, ignorados por Git. Não publicar logs brutos.

## Ressalvas, limites e custos

Os 34 eventos amostrados não tiveram erro de inicialização, exceção, exceededCpu ou HTTP 1102. O campo cpuTime reportado variou de 0 a 101 ms, média 15 ms na amostra. Isso não aprova desempenho sob carga. A documentação do Free indica 10 ms por request, com flexibilidade para picos ocasionais; portanto, o sucesso observado não garante adequação sustentada ao Free. Medir/otimizar SSR antes de ampliar tráfego, sem ativar plano pago automaticamente. [Limites oficiais](https://developers.cloudflare.com/workers/platform/limits/).

A confirmação do plano veio do proprietário, não de uma leitura independente de billing. O deploy não exigiu contratação, não alterou assinatura ou cobrança e não criou serviço pago adicional. Não é uma auditoria de fatura ou garantia de custo zero sob qualquer uso; franquias/limites de requests e logs continuam aplicáveis. Não configurar gastos, upgrade ou alertas que alterem a conta sem autorização. [Preços oficiais](https://developers.cloudflare.com/workers/platform/pricing/).

As ressalvas de dependências 04A-S (58 alertas completos/46 omit=dev e peer crossws/H3) continuam registradas, sem alterações nesta fase. R2, autenticação/MFA, banco remoto, vendas e pagamentos não foram habilitados. Não houve DNS, domínio personalizado, mudança de Workers anteriores, schema/migração/estoque, API acadêmica, commit ou push. Autorização desta fase cobriu o primeiro Worker de homologação e sua observação; não cria autorização permanente para futuras publicações.
