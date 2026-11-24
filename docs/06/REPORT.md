# Prompt 06 — D1 remoto e homologação

**CONCLUÍDO COM RESSALVAS.** Um único D1 foi criado, recebeu as cinco migrações e foi vinculado à versão ativa da homologação. Integridade, configuração publicada e testes HTTP aprovados. A ressalva é a leitura independente do plano/assinaturas: a API de billing retornou 403 por falta de permissão, sem impedir a criação dentro dos limites conservadores Free. Não houve alteração de cobrança. A loja continua indisponível para operações comerciais.

Data: 23/11/2026. Evidência consolidada: [result.json](result.json).

## Conta e recursos

| Item | Resultado |
| --- | --- |
| Identidade | `mateussaraiva684@gmail.com`, conferida pelo MCP e Wrangler |
| Conta proprietária | `877afdf90675948785f376de59d90ad9` — Mateussaraiva684@gmail.com's Account |
| D1 exclusivo | `avila-kids-db` |
| UUID oficial | `0ec0119b-55c5-4f60-87d4-75b07d5c1607` |
| Criação | `2026-11-23T22:57:27.868Z` — 19:57:27 em Fortaleza |
| Estado/backend | Operacional, `version: production` (nome técnico do backend D1, não liberação comercial) |
| Localização | WEUR, escolhida automaticamente pela Cloudflare; sem jurisdiction ou replicação |
| Tamanho após migrações | 495.616 bytes, cerca de 484 KiB |
| Worker atualizado | Somente `avila-kids-homologacao` |
| Versão ativa | `c12dc36a-49bb-43dc-ab44-52bc213324f0` — 100% do tráfego |
| Deployment | `08c40c05-78e3-41a6-8cde-2cf9f40a8103` |
| Horário do deployment | `2026-11-23T23:03:01.524591Z` — 20:03:01 em Fortaleza |
| URL | https://avila-kids-homologacao.mateussaraiva684.workers.dev |
| Binding | `DB → 0ec0119b-55c5-4f60-87d4-75b07d5c1607` |
| Flags publicadas | `AUTH_ENABLED="false"`, `STORE_ENABLED="false"` |

Os bancos preexistentes `avila-kids-api` e `biblioteca-db` não foram reutilizados, migrados ou consultados por SQL. Seus metadados finais permaneceram iguais aos iniciais. Os Workers `avila-kids-api` e `aula-deploy` conservaram os mesmos etags e horários de modificação. Não houve R2, DNS, domínio, criação de usuário administrativo ou outra assinatura. O inventário passou de dois para três bancos. O nome desejado foi conferido duas vezes antes da única chamada de criação; não havia conflito.

Evidências: [inventário inicial](remote-before.json), [resposta de criação](database-created.json), [pré-deploy](predeploy-remote.json), [versão efetivamente publicada](remote-published.json).

## Migrações e integridade

A consulta anterior à migração confirmou banco vazio e UUID/nome corretos. O Wrangler instalado, 4.164.0, recebeu configuração explícita e somente o nome `avila-kids-db` com `--remote`:

```bash
CI=true WRANGLER_LOG_PATH=.wrangler/logs WRANGLER_SEND_METRICS=false \
node node_modules/wrangler/bin/wrangler.js d1 migrations apply avila-kids-db \
  --remote --config wrangler.homologacao.jsonc
```

Registro histórico do comando executado; não é um convite para repetir migrações futuras sem revisão. Foram aplicadas na ordem, sem falhas e sem editar arquivos históricos:

1. `0001_initial_schema.sql`
2. `0002_stock_invariants.sql`
3. `0003_commerce.sql`
4. `0004_auth.sql`
5. `0005_reservation_extension.sql`

A validação posterior usou exclusivamente SELECT/PRAGMA de leitura no banco recém-criado:

- Cinco registros corretos em `d1_migrations`.
- 28 tabelas de domínio, todas STRICT, incluindo as seis tabelas Better Auth, associações administrativas e prova de MFA.
- 48 triggers e 25 índices explícitos. Índices automáticos de PK/UNIQUE não estão incluídos nessa contagem de 25.
- Schema SQL comparado integralmente com a aplicação local das cinco migrações, incluindo SQL de tabelas, índices e triggers; corresponde após normalização de whitespace/ponto e vírgula final.
- `foreign_keys=1`; os mesmos 28 registros de definição de FKs do schema local (incluem linhas de FKs compostas).
- `PRAGMA foreign_key_check` sem violações; `PRAGMA quick_check` = `ok`.
- Todas as 28 tabelas de domínio vazias, antes e depois dos testes online. Não há clientes, administradores, produtos, sessões, movimentos ou pedidos fictícios. A API informa 29 tabelas ao incluir `d1_migrations`; isso não muda a contagem de 28 de domínio.
- SHA-256 dos cinco arquivos de migração preservados e registrados na [comparação](schema-comparison.json).

Evidências completas: [banco vazio](database-before-migrations.json), [schema remoto](remote-schema-validation.json), [comparação](schema-comparison.json), [banco após os testes online](database-after-online.json).

## Configuração e publicação

Somente `wrangler.homologacao.jsonc` recebeu DB/UUID real, diretório de migrations, `remote:false` para eventual emulação local e duas flags explícitas em `false`. `keep_vars:true` preserva variáveis remotas; o pré-deploy confirmou que não existiam bindings/secrets desconhecidos. O deploy usou `--strict --no-autoconfig --keep-vars`, mantendo a sessão Cloudflare existente.

A configuração gerada pelo Nitro em `.output-cloudflare/server/wrangler.json` continua sem D1 e sem recurso remoto. A configuração específica de homologação empacota `homologacao/entry.mjs`, que importa o build Nitro validado, preservando SSR, ASSETS, run_worker_first, noindex e domínio workers.dev. A API da versão ativa confirmou o UUID do DB; uma resposta 200 da homepage não foi usada como prova da conexão.

Foram mantidos compatibilidade 2026-11-17, `no_nodejs_compat_v2`, logs ativos, traces desativadas, previews públicos desativados e os demais settings existentes. O artefato publicado foi idêntico ao dry-run: SHA-256 `3c6a9fc9ddbdcf1041251ffd96617aa6131bcc17c6f3f70c5d023e0e0c9f37a7`. Pacote: 1.924,97 KiB, gzip 449,99 KiB, startup informado pela Cloudflare 59 ms. O grafo de empacotamento não contém API acadêmica, testes, banco local, arquivos SQL, `.env`, `.dev.vars` ou fotografias demonstrativas.

Não foram alterados `wrangler.jsonc`, `wrangler.d1.local.jsonc`, `scripts/commerce-local.mjs`, `nuxt.config.ts`, o wrapper ou as guardas administrativas. O manifesto SHA-256 anterior às mudanças confirmou a preservação desses arquivos, das migrações, dos serviços e da API acadêmica. Nenhum novo endpoint foi criado.

## Testes executados

| Verificação | Resultado |
| --- | --- |
| `npm run check` | Aprovado: lint, tipos, 60 testes unitários e build SSR Node |
| `npm run test:d1` | Aprovado: 37 grupos reais em D1/workerd descartável (19 estoque/schema, 11 comércio, 7 autenticação/MFA) |
| `npm run check:cloudflare` | Aprovado: build Workers, SSR/assets, 13 rotas públicas, 30 requisições administrativas e 404 |
| `npm run test:commerce:http` | Aprovado: build Nuxt → APIs → D1 local; cadastro, sessão, isolamento, WhatsApp draft, estoque/pedidos |
| Configuração exata de homologação local | Aprovada com DB simulado, ambas as flags desativadas; sem consultar D1 remoto |
| Limites de ativação | 12 testes novos: STORE_ENABLED ausente/inválido, DB ausente e headers do cliente não habilitam comércio; testes anteriores preservados |
| Dry-run/artefato | Binding correto, flags false, pacote sem fixtures e hash idêntico ao publicado |
| Schema remoto | Correspondência integral, 28 STRICT, 48 triggers, 25 índices explícitos, FKs sem violações, quick_check ok |
| URL pública | Smoke original + 10 verificações adicionais de rota + 4 POST vazios recusados com 503 + 19 assets idênticos por bytes |
| Backup | Exportação oficial, SHA-256 e restauração em SQLite em memória descartável; cinco migrations/28 tabelas vazias e integridade conferidas |
| Time Travel | Bookmark consultado com sucesso, sem restauração |

[Resultados HTTP online](online-http.json). Não foram modificados testes anteriores para obter aprovação. O teste novo `tests/homologacao-d1-http.mjs` verifica o contrato atual de ausência de coleta: campo de senha/e-mail ausente ou desabilitado. O teste histórico `tests/homologacao-http.mjs` continua intacto, com a expectativa visual antiga de dois campos desabilitados; não foi usado como evidência desta versão.

As requisições de segurança POST enviaram apenas `{}` às APIs fechadas. Não foram enviados nomes, telefones, senhas ou dados fictícios ao banco persistente. Uma leitura posterior comprovou todas as tabelas de domínio ainda vazias. Testes de escrita e MFA continuaram nos bancos descartáveis locais.

## Situação pública

Homepage/categorias/páginas de catálogo: HTTP 200 com SSR e estado de indisponibilidade. `/api/catalog` retorna `{"enabled":false,"products":[]}`; categorias retornam lista vazia. Cadastro/login/solicitação não coletam dados e suas APIs retornam 503. `/api/store/config` informa autenticação e pedidos desativados. Query string ou headers enviados pelo visitante não mudam essas flags.

`/admin`, descendentes e `/api/admin` continuam 503 com no-store/noindex, inclusive GET/POST e caminhos codificados cobertos pelo smoke original. MFA e permissão continuam como exigência da implementação, sem remover as guardas nesta fase. Não há administrador padrão, secret de autenticação remoto, WhatsApp configurado, upload ou checkout. Nenhuma consulta administrativa pública foi adicionada para demonstrar conexão.

HTML/erros examinados preservam `X-Robots-Tag: noindex, nofollow`; conta e APIs fechadas preservam cache privado/no-store; CSS/JS/marca/fonte têm MIME correto e bytes do build. Não foram encontrados stack, caminhos internos ou conteúdo demonstrativo nas respostas verificadas. O wrapper preserva cabeçalhos existentes; esta tarefa não adicionou uma política CSP/HSTS nova nem declara auditoria completa de cabeçalhos.

## Custos, recuperação e ressalvas

D1 está disponível no Free e esta conta tinha somente dois bancos antes da criação. O terceiro banco e seu tamanho abaixo de 0,5 MB cabem nos limites conservadores Free. A criação não chamou APIs de assinatura nem modificou plano/cobrança. [Preços D1](https://developers.cloudflare.com/d1/platform/pricing/), [limites D1](https://developers.cloudflare.com/d1/platform/limits/).

Franquias Free consultadas: 10 bancos, 500 MB por banco, 5 GB por conta, 5 milhões de linhas lidas/dia e 100 mil escritas/dia. Atingir franquias pode interromper consultas até o reset, sem apagar dados. As franquias são compartilhadas na conta: esta tarefa não fez uma auditoria do consumo diário dos outros projetos. O plano Free foi informado pelo proprietário na fase 04D; a leitura independente das assinaturas nesta tarefa retornou 403 (OAuth sem Billing Read). `usage_model: standard` não foi tratado como prova de Free. Não há garantia irrestrita de custo zero para qualquer consumo futuro.

Time Travel é automático; a documentação informa janela de 7 dias no Free e 30 dias no Paid, sem cobrança adicional por histórico/restauração. A consulta do bookmark funcionou. O export pode bloquear consultas durante a geração, motivo para planejá-lo antes de futuras operações comerciais. [Time Travel e backups](https://developers.cloudflare.com/d1/reference/time-travel/).

Procedimento detalhado em [BACKUP_RECOVERY.md](BACKUP_RECOVERY.md). A exportação ficou em `.cache/06/backups/`, ignorada pelo Git; nenhum link temporário assinado ou credencial foi incluído nos documentos. A recuperação ensaiada foi somente do banco vazio em SQLite descartável; não se declara validada a restauração de dados comerciais ou uma restauração remota. Nenhuma restauração remota foi executada.

Testes HTTP não equivalem a validar interação/hidratação/responsividade em navegador. O histórico de 8 alertas moderados de dependências da fase 05 permanece documentado; esta fase não instalou/atualizou dependências ou repetiu o audit. CPU/latência sob carga, recuperação de senha, cron de expiração e ensaio de dados reais permanecem pendências antes da liberação comercial.

## Arquivos e próximos passos

Modificados: `wrangler.homologacao.jsonc`, `README.md`, notas em `docs/HOMOLOGACAO.md`, `docs/D1_SCHEMA.md`, `docs/ARCHITECTURE.md` e `docs/VALIDATION.md`. Criados: `tests/unit/homologacao-gates.test.ts`, `tests/homologacao-d1-http.mjs`, este relatório, procedimento de backup e evidências JSON em `docs/06/`. Nenhuma dependência, funcionalidade comercial ou alteração visual nova. Sem commit/push.

Para liberar login/dashboard: concluir recuperação de conta por e-mail, provisionar secret privado, validar cadastro/sessão/MFA e fluxos em navegador, executar bootstrap seguro do proprietário e revisar a substituição das guardas. Para catálogo/comércio: cadastrar dados reais por operação autorizada, validar imagens/estoque, configurar WhatsApp oficial e liberar flags separadamente. Nada disso foi ativado pelo simples vínculo ao D1.
