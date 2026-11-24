# Cloudflare — preparação local (Prompt 04A)

Inspeção em 17/11/2026. Esta etapa prepara o Nuxt existente; não representa liberação para produção. A API acadêmica em `api/` é independente, possui infraestrutura anterior e permanece intocada. Nenhuma tela da loja foi conectada a ela.

## Decisão e versões

Nuxt 4.6.4 usa **Nitro 2.13.6** (`nitropack`), Vue 3.5.45, Vite 8.3.8, Node 24.22.3 e npm 11.19.1. Wrangler 4.164.0 foi escolhido como dependência de desenvolvimento estável: requer Node >=22.12 e resolve sem conflito no Node 24 adotado. O lock fixa a árvore, inclusive workerd/Miniflare transitivos; estes não foram instalados como dependências diretas adicionais. A árvore do Wrangler inclui versões preliminares transitivas de Miniflare/unenv, apesar do CLI ser estável.

A estratégia manual usa override Nuxt `$env.cloudflare` selecionado por `nuxt build --envName cloudflare`, preset `cloudflare_module`, SSR e Workers Static Assets. O Nitro gera `.output-cloudflare/server/index.mjs`, módulos e `wrangler.json`, mais `.output-cloudflare/public/`. Não se usa `cloudflare_pages`, SPA fallback nem geração estática como substituto do SSR. O build Node continua em `.output/`.

A alternativa oficial de detecção automática pode gerar configuração e publicar em uma única operação; não foi utilizada por exceder esta autorização. A documentação atual do Nitro 3 não é intercambiável com Nitro 2. Não são necessários outro framework, `create-cloudflare`, NuxtHub ou plugin de desenvolvimento Cloudflare adicional.

Fontes: [guia Cloudflare específico para Nuxt 3/4 e Nitro 2](https://developers.cloudflare.com/workers/static-assets/migration-guides/vercel-to-workers/nuxt/), [deploy Nuxt 4](https://nuxt.com/docs/4.x/getting-started/deployment), código instalado de `nitropack/dist/presets/cloudflare/{preset,utils}.mjs` (2.13.6), [overrides oficiais Nuxt](https://nuxt.com/docs/4.x/api/kit/programmatic).

## Configuração implementada

- `wrangler.jsonc`: nome **local** `avila-kids-local`, data Workers `2026-11-17`, observabilidade habilitada, sem domínio/rotas, publicação workers.dev e preview URLs desabilitadas. Isso não cria ou reserva um Worker.
- `main`, `assets.directory` e binding `ASSETS` são gerados pelo Nitro. Não editar o JSON gerado. `assets.run_worker_first=true` faz as requisições atravessarem o Worker; o handler Nitro delega assets conhecidos a ASSETS. Não se atribui autenticação a arquivos estáticos: material sensível nunca deve entrar em `public/`.
- `nitro.cloudflare.nodeCompat=true` somente no opt-in Workers. As flags efetivas são determinadas pelo Nitro instalado e registradas no JSON gerado. Não se força `nodejs_compat`: nessa data a compatibilidade Node base é automática e o Nitro 2 adiciona `no_nodejs_compat_v2` para sua integração unenv. A `compatibilityDate` geral anterior do Nuxt permanece intacta.
- Sem `account_id`, bancos, buckets, chaves, bindings de serviços remotos ou `remote:true`. A prévia fixa `--local` e loopback; não oferece argumento para execução remota.
- `.output-cloudflare/` e `.wrangler/` são ignorados por Git/lint. `.env*` e `.dev.vars*` já são ignorados, exceto o exemplo público. Não colocar segredos em `runtimeConfig.public`, `NUXT_PUBLIC_*`, `shared/`, HTML ou logs.

## Comandos

Executar na raiz da loja, **não em `api/`**:

```bash
npm ci
npm run dev                 # Nuxt/HMR Node; preservado
npm run check               # lint + tipos + 37 unitários + build Node
npm run build:cloudflare    # saída independente
npm run preview:cloudflare  # Wrangler local em 127.0.0.1:8787
# Porta alternativa, se 8787 estiver ocupada:
npm run preview:cloudflare -- --port 8788
npm run check:cloudflare    # build e smoke Workers com porta livre e encerramento próprio
```

O smoke usa o teste HTTP existente sem modificações. Acrescenta SSR no HTML, assets CSS/JS/fonte/marca com comparação de bytes e MIME, erro 404, erros HTML/JSON sem caminhos internos, cache privado e exclusão por SHA-256 de todas as dez imagens WebP demo. A flag pública demo é deliberadamente `true` no smoke para comprovar que o bloqueio de produção independe dela. Isso não habilita a demonstração: o limite `import.meta.dev` é preservado.

Wrangler executa workerd/Miniflare, não apenas Node. Nenhuma chamada de publicação faz parte dos scripts. O verificador escolhe porta efêmera e encerra apenas seu filho; um processo já existente nunca é encerrado para liberar porta. Reexecutar build antes de preview após mudanças. O arquivo raiz é entrada do Nitro, não um Worker executável isolado.

## Conexão inspecionada (somente leitura)

O conector Cloudflare oferece `whoami`, pesquisa do contrato OpenAPI, documentação e executor HTTP com métodos de leitura e escrita. Foram usados apenas identidade e **GET** de contas, memberships, Workers, D1 e buckets R2. Uma conta foi identificada, com associação `Super Administrator - All Privileges`; listas de Workers e D1 responderam com dois itens cada. Não foram lidos dados de bancos, segredos ou código remoto.

A conexão **não é comprovadamente somente leitura**: a ferramenta suporta mutações e o papel de conta é amplo. O papel não equivale a uma auditoria dos escopos efetivos do token; criação/alteração não foram testadas. Nenhum token foi solicitado, exibido ou armazenado. Não foi feito login CLI nem presumido que a sessão do conector autentica o Wrangler.

A listagem R2 retornou HTTP 403, código 10042, solicitando habilitar R2 pelo painel. A investigação dessa parte foi interrompida. R2 permanece bloqueado para inspeção remota nesta conta; habilitação e eventual cobrança exigem uma fase autorizada. Nenhuma tentativa de ampliar permissões ou ativar serviços foi feita.

## D1 — somente planejamento

`docs/DATABASE_PLAN.md` é a proposta histórica PostgreSQL/Supabase, preservada integralmente. D1 é SQLite: RLS, roles SQL Supabase, funções PostgreSQL e `SELECT FOR UPDATE` não podem ser copiados. A decisão final de persistência e a revisão da modelagem precedem qualquer migração.

Uma futura requisição Nitro 2 acessará `event.context.cloudflare.env.DB` dentro de um handler servidor. Não usar a forma de acesso do Nitro 3. Gerar tipos a partir da configuração efetiva com `wrangler types`, incluindo `D1Database`, depois integrar a declaração em `server/types/` e verificar o typecheck. Não declarar um binding operacional antes de existir. Nesta fase não há DB nem arquivo de tipos de banco.

Separar `server/api/` (validação/autorização), `server/services/` (invariantes) e `server/repositories/` (prepared statements e projeções explícitas) quando houver consumidores reais. Leitura pública só de campos de catálogo publicado; cliente só de seus registros; administração exige sessão, papel e MFA verificados no servidor em toda operação. SQLite/D1 não oferece a RLS do plano anterior: a autorização do servidor precisa ser obrigatória, centralizada e testada por objeto. Não enviar linhas completas ou PII ao cliente por conveniência.

Revisar produtos, categorias, variantes de tamanho/cor, SKUs únicos, saldos, movimentações, reservas, pedidos/itens, clientes, vendas físicas, registros de pagamentos/estornos, cupons, despesas e auditoria. Definir dinheiro em centavos, IDs, UTC/fuso de exibição, unicidade, foreign keys, índices, retenção e minimização. Não existe schema SQLite pronto nesta entrega.

Migrações futuras: SQL versionado exclusivo da loja (ex.: `server/database/migrations/`), sem reutilizar migrações acadêmicas. Gerar/revisar SQL offline, aplicar primeiro em D1 emulado local com comando explicitamente `--local`, testar banco vazio e upgrades com fixtures descartáveis. IDs e recursos remotos só após autorização específica. Nunca migrar automaticamente em uma requisição ou no build.

Estoque exige decisão transacional antes da implementação. Propor débito condicional atômico com saldo suficiente e chaves idempotentes únicas; pedido, movimento e reserva devem permanecer consistentes com o saldo. `DB.batch()` oferece rollback quando uma instrução falha, mas um UPDATE que afeta zero linhas **não é erro**: não basta encadear UPDATE e INSERT e presumir sucesso. Definir constraints/triggers ou outra coordenação atômica comprovada para falhar a operação inteira, inclusive pedidos com múltiplos SKUs. Não usar leitura seguida de escrita em chamadas separadas nem transação interativa Node como se fosse suportada por D1. Testar última unidade concorrente entre caixa e online, duplicação, cancelamento, expiração idempotente e falha parcial. Réplicas de leitura não decidem disponibilidade; definir consistência/read-after-write com Sessions/bookmarks se adotadas.

Backups: D1 Time Travel oferece janela de 7 dias Free/30 Paid; estabelecer RPO/RTO, exportação periódica cifrada fora do recurso principal, acesso mínimo e restauração ensaiada. Backups e logs podem conter PII. Time Travel não substitui backup de longo prazo nem restaura imagens R2 junto com banco.

Fontes: [binding e batch D1](https://developers.cloudflare.com/d1/worker-api/d1-database/), [migrações](https://developers.cloudflare.com/d1/reference/migrations/), [desenvolvimento local](https://developers.cloudflare.com/d1/best-practices/local-development/), [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/).

## R2 — somente planejamento

Futuro binding `IMAGES` acessível apenas pelo servidor, tipado com Wrangler como `R2Bucket`; nenhuma credencial S3 no navegador. Originais privados e imutáveis, variantes identificadas por hash/versão, metadados no D1. Para publicar fotos de produtos, definir endpoint de leitura/cache ou domínio público apenas para variantes aprovadas; nunca tornar originais/comprovantes públicos por padrão.

Upload futuro exige sessão administrativa + MFA, CSRF/origem, rate limit, limite explícito de bytes, inspeção de assinatura real/MIME e dimensões, rejeição de SVG/arquivos ativos e nomes gerados no servidor. Descartar EXIF sensível e reencodar. URL assinada, se escolhida, deverá ter duração curta, chave limitada, CORS restrito e confirmação/validação no servidor antes de publicar; ela não torna o objeto permanente público. Avaliar upload streaming para poupar memória.

Transformações serão serviço/job separado ou Cloudflare Images após estimativa própria; não presumir que `sharp` nativo funciona em Workers porque está transitivamente instalado no tooling. Manter originais, gerar WebP/AVIF e tamanhos adequados; servir Content-Type e cache corretos. Evitar reprocessar a cada leitura.

D1 e R2 não compartilham transação: usar estados pendente/publicado, idempotência, reconciliação e limpeza de órfãos. Exclusão lógica primeiro; apagar somente objetos sem referências após prazo e auditoria, com retries. Usar chaves versionadas e backup independente com inventário e testes de restauração. R2 não oferece implicitamente o mesmo Time Travel do D1. Definir política de retenção/lifecycle sem apagar a única cópia.

Fontes: [R2 em Workers](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/), [URLs assinadas](https://developers.cloudflare.com/r2/api/s3/presigned-urls/), [preços](https://developers.cloudflare.com/r2/pricing/).

## Autenticação — avaliação, sem decisão final

**Better Auth** é a candidata prioritária para prova de conceito futura: integração Nuxt com handler Nitro, cliente Vue/TypeScript, cadastro/login por e-mail e senha, sessões e recuperação com callback de envio de e-mail. A documentação prevê SQLite/D1; verificar a versão estável e seu adaptador efetivo no momento da implementação. Não instalar adaptadores comunitários automaticamente. Instanciar integração com binding dentro do contexto da requisição, sem compartilhar objetos de I/O entre requests Workers.

O plugin 2FA oferece TOTP/OTP e códigos de recuperação. MFA administrativo precisará ser obrigatório por política de servidor, com recuperação segura, revogação de sessões/dispositivos e step-up em operações críticas. Permissões continuam específicas do domínio, sem aceitar papel fornecido pelo cliente. Confirmar suporte dos plugins escolhidos a D1/batch e custo de hashing no runtime; não assumir transações nativas de SQLite local. A compatibilidade Nuxt/D1/Workers é documental, ainda não foi validada com autenticação executando.

Alternativa: Auth.js possui adaptador oficial D1, mas integração Nuxt, cadastro/password reset e MFA exigem avaliar camada adicional e manutenção. Não proporciona automaticamente toda a cadeia administrativa. Um provedor gerenciado é outra decisão possível, com mensalidade/MAU, MFA/e-mail e dependência externa; nenhum foi contratado ou escolhido.

Custos indiretos: provedor de e-mail transacional (verificação/reset), domínio/remetente e entregabilidade, filas/retries, banco de sessões, rate limit e prevenção de abuso, observabilidade e manutenção. TOTP evita custo de SMS por autenticação, mas não o de recuperação e suporte. Testar cookies HttpOnly/Secure/SameSite, SSR, origem/CSRF, expiração, revogação, enumeração de usuários e autorização por objeto. **Manter 503 até aprovação de toda a cadeia.**

Fontes: [Nuxt](https://better-auth.com/docs/integrations/nuxt), [banco](https://better-auth.com/docs/concepts/database), [e-mail/senha](https://better-auth.com/docs/authentication/email-password), [2FA](https://better-auth.com/docs/plugins/2fa), [Auth.js D1](https://authjs.dev/getting-started/adapters/d1).

## Limites e orçamento preliminar

Valores públicos consultados em 17/11/2026, em USD, sem impostos, câmbio ou garantia de plano habilitado. Não houve consulta/alteração de cobrança nem medição de tráfego real.

| Serviço | Referência de capacidade/preço | Implicação |
| --- | --- | --- |
| Workers Free | 100 mil requests/dia; CPU 10ms/invocação, memória 128MB | SSR e hashing precisam de medição; localhost não comprova adequação ao Free |
| Workers Paid | mínimo US$5/mês; 10 milhões requests e 30 milhões CPU-ms incluídos; excedentes US$0,30/milhão requests e US$0,02/milhão CPU-ms | Definir orçamento/alertas em fase autorizada; outros serviços separados |
| D1 Free | 5 milhões linhas lidas/dia, 100 mil escritas/dia, 5GB por conta, 500MB por banco | Índices evitam varreduras; limites diários não são franquia mensal |
| D1 Paid | 25 bilhões leituras/mês, 50 milhões escritas/mês e 5GB incluídos; excedentes US$0,001/milhão leituras, US$1/milhão escritas, US$0,75/GB-mês; 10GB/banco | Índices também custam escritas; estimar por operações reais |
| R2 Standard | 10GB-mês, 1 milhão operações A e 10 milhões B gratuitos/mês; excedentes US$0,015/GB-mês, US$4,50/milhão A e US$0,36/milhão B; egress sem cobrança R2 | Variantes/backups contam; armazenamento e operações têm arredondamento |

Cenário ilustrativo para planejamento: Workers Paid + uso dentro das franquias D1/R2 ≈ US$5/mês **mais** e-mail, imagens/processamento, logs excedentes, backups externos e impostos. Não é cotação nem estimativa de demanda da loja. Com 20GB-mês R2 Standard, armazenamento excedente seria aproximadamente US$0,15/mês antes de operações/arredondamento. O plano Free pode custar US$0 em serviços dentro das franquias, mas não está aprovado para o SSR desta loja.

Assets estáticos podem ser gratuitos quando servidos sem invocar o Worker; `run_worker_first=true` invoca o Worker também nesse fluxo, portanto considerar requests/CPU. Medir antes de otimizar o roteamento para não contornar fronteiras de segurança. Não usar filesystem persistente, `child_process` ou estado em memória como banco/lock; APIs Node são um subconjunto e dependências futuras precisam de teste workerd.

Fontes: [Workers preços](https://developers.cloudflare.com/workers/platform/pricing/), [Workers limites](https://developers.cloudflare.com/workers/platform/limits/), [D1 preços](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limites](https://developers.cloudflare.com/d1/platform/limits/), [R2 preços](https://developers.cloudflare.com/r2/pricing/).

## Resultado e pendências

Implementado e testado: `npm run check` (37 unitários + build Node), smoke HTTP Node e `npm run check:cloudflare` com workerd real; 13 rotas/30 requisições admin/404 em ambos, 16 assets Workers com bytes e MIME, SSR, erros sanitizados e dez imagens demo excluídas. Tipos ASSETS/runtime gerados localmente; nenhuma declaração fictícia D1/R2. Evidências, falhas corrigidas e audit (56 alertas, 7 moderados/49 altos) em [VALIDATION.md](VALIDATION.md). Navegador/hidratação estão bloqueados por host indisponível. D1/R2/auth estão planejados; consulta remota R2 bloqueada por 403. A configuração local não autoriza deploy e não configura produção. Antes de implantação: revisão de schema e invariantes D1; prova de conceito auth/MFA; política R2 e habilitação autorizada; segredos por ambiente; matriz de autorização; restauração; rate limits; limites/alertas de custo; medição CPU/memória/tamanho/startup; validação navegador e homologação remota expressamente autorizada. Nenhum recurso remoto foi criado ou alterado.

### Atualização de segurança — 04A-S

A [auditoria posterior de dependências](DEPENDENCY_SECURITY_AUDIT.md), também em 17/11/2026, atualizou dez pacotes transitivos @typescript-eslint para 8.73.0 e removeu uma cópia vulnerável de minimatch. O audit completo atual reporta **58 alertas (55 altos/3 moderados)**, com 46 (43/3) em omit=dev. O aumento reflete a propagação do aviso picomatch no relatório das novas versões e não foi ocultado. O estado histórico de 56 da etapa 04A permanece registrado acima.

Check Nuxt e check:cloudflare foram reexecutados e passaram. Os matchers vulneráveis não foram encontrados nos 36 módulos/193 fontes do artefato Workers atual; permanecem riscos no tooling e o peer crossws/H3 preexistente retornado por npm ls. Resultado **Aprovado com ressalvas**, sem aprovação de produção. A configuração Workers e a interface permaneceram intactas; detalhes, limites e decisões não aplicadas estão no relatório.

## D1 local — atualização 04B

Implementado e testado um banco lógico exclusivamente local, separado da configuração executável Nuxt. `wrangler.d1.local.jsonc` omite database_id e contém somente DB local, remote false e migrations_dir da loja. Duas migrações, 17 tabelas STRICT, tipos gerados pelo Wrangler e acesso servidor Nitro 2 preparados; nenhum binding D1 foi acrescentado ao Worker público. A API acadêmica permanece independente e intacta.

`npm run db:migrate:local`, `npm run db:types` e `npm run test:d1` foram executados. Migrações aplicadas e reaplicadas em vazio, 19 grupos D1 aprovados no workerd, banco persistente local sem seeds. Nuxt check e check:cloudflare aprovados, com SSR/503/404/assets/demo preservados. Não se considera validação de schema suficiente: foram exercitadas operações reais, falhas intermediárias, rollback de batch e última unidade concorrente no runtime local. Isso não comprova comportamento distribuído, carga, replicas ou todos os workflows.

O planejamento D1 anterior agora tem implementação parcial local descrita em [D1_SCHEMA.md](D1_SCHEMA.md). R2 e autenticação/MFA continuam planejados; não houve nova consulta da conta nem recursos remotos. Contabilidade, estornos acumulados, cupons funcionais, permissões, backup/restauração, performance e fluxos comerciais completos permanecem pendentes. Ressalvas da auditoria 04A-S preservadas.

## Homologação real — atualização 04D

Publicado somente o Worker novo `avila-kids-homologacao`: https://avila-kids-homologacao.mateussaraiva684.workers.dev. Configuração dedicada, SSR/ASSETS, noindex em HTML, URL principal habilitada e previews adicionais desabilitados. Sem D1/R2/secrets/domínios. Workers anteriores e configurações locais preservados. Os registros anteriores de ausência de deploy representam fases históricas; o estado atual é esta homologação pública.

Plano Free informado e confirmado pelo proprietário; billing API retornou 403, sem contratação ou alteração de cobrança. Check, 19 grupos D1 locais, check:cloudflare, dry-run e smoke público aprovados. Amostra de 34 logs ok/sem exceções, com cpuTime até 101 ms; adequação sustentada ao orçamento Free e navegador permanecem ressalvas, junto da auditoria 04A-S. [HOMOLOGACAO.md](HOMOLOGACAO.md) contém configuração efetiva, versão/hash, comando, evidências e limites. A loja continua sem funcionalidades comerciais.
