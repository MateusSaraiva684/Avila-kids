# Fase 09 — APROVADO COM RESSALVAS

Executada em 23/11/2026 (America/Fortaleza). A estratégia sem domínio/Resend está implementada e validada localmente. A ativação pública permanece bloqueada: faltam participação e credenciais privadas do proprietário, aprovação expressa da comprovação/recuperação excepcionais, autorização da migração 0007 e validações remotas/visuais. Nenhum commit/push.

## Implementação

- Cadastro público fechado na homologação, inclusive tentativas diretas na API Better Auth. UI não oferece cadastro quando fechado. A exceção existente de cadastro para testes comerciais fica restrita a loopback HTTP com opt-in de comércio.
- Origem de autenticação restrita à homologação HTTPS exata e loopback HTTP dos ensaios; sem curingas ou domínios arbitrários. Guardas administrativas reais no servidor/SSR/APIs, CSRF, rate limiting, sessão D1 de uma hora, cookies seguros e prova MFA por sessão preservados. Leituras administrativas também recusam Origin inválido/cross-site.
- CLI privado `admin:provision:operator`, `admin:bootstrap:operator` e `admin:recover:operator`. Destino Cloudflare fixo e validado, token ativo do operador, aprovação independente curta, backup recente validado em memória, TTY sem redirecionamento e entradas ocultas. Sem senha/token/TOTP em argv/env/URL/log/chat; erros remotos sanitizados e sem retries automáticos de escrita.
- Hash da biblioteca Better Auth 1.7.27, parâmetros preservados. MFA inscrito/verificado pelo plugin existente; códigos somente no terminal privado do proprietário. Sem endpoint público de provisionamento/bootstrap/recuperação operacional.
- Comprovação excepcional separada e auditável: `emailVerified` permanece 0. Atestação imutável de controle independente de caixa postal/infraestrutura e consentimento do proprietário; associação privada/claim de uso único e revogação das sessões anteriores. O CLI valida o registro, mas a comprovação externa deve ser efetivamente feita pelo operador; ainda não foi aprovada/executada sobre o proprietário.
- Recuperação A exige administrador original, autorização independente e TOTP atual; altera só a senha, preserva fator/backups, revoga sessões/desafios/tokens e audita. Aprovação de uso único, proteção contra snapshot obsoleto e lockout por falhas. Cenário B (perda de MFA e backups) continua bloqueado, sem reset automático; procedimento reforçado documentado para avaliação/aprovação específica futura.

Cada escrita crítica é uma única instrução SQLite com triggers. A migração local 0007 inclui atestação e envelope efêmero do operador; cria/recupera/audita e remove o envelope antes do commit. Não fica senha em texto ou hash no envelope após a instrução. Lotes REST de escrita são recusados: não se presume a garantia documentada do binding D1 para o formato batch REST. Os testes comprovam rollback/repetição, preservação de MFA e envelope vazio. [Estratégia e referências](ACTIVATION_WITHOUT_DOMAIN.md).

## Arquivos

Novos mecanismos: [CLI](../../scripts/admin-operator.mjs), [operações privadas](../../scripts/lib/admin-operations.mjs), [transporte Cloudflare](../../scripts/lib/cloudflare-operator.mjs), [migração 0007 local](../../server/database/migrations/0007_operator_identity.sql), [configuração candidata fechada](../../wrangler.admin-candidate.jsonc). Comandos registrados no package.json; nenhuma dependência ou lockfile alterado.

Adaptados auth.ts, auth-mail.ts, store-context.ts, identity-context.ts, wrapper /api/auth e /api/store/config. UI existente ajustada somente nas mensagens/links de login, cadastro fechado e recuperação sem e-mail; nenhum redesenho ou módulo do dashboard reconstruído. O payload de /api/store/config acrescenta registration; na homologação será false. Nenhuma função comercial pública liberada.

Testes novos em tests/d1/operator.mjs, tests/unit/operator-boundary.test.ts e tests/operator-cli.mjs; runner D1 atualizado para executar o novo conjunto em outro banco descartável. A suíte anterior de 45 grupos foi preservada. O HTTP administrativo substitui a fixture emailVerified=1 por atestação excepcional local após TOTP real, fecha signup e acrescenta negativas de origem/endpoints operacionais. Nenhuma fixture foi enviada ao remoto.

## Testes finais

| Comando | Resultado |
| --- | --- |
| npm run check | Exit 0: lint, tipos, 81 testes unitários, build Nuxt |
| npm run test:d1 | Exit 0: 45 grupos anteriores + 9 operacionais = 54; smoke CLI sem TTY aprovado |
| npm run check:cloudflare | Exit 0: build Workers, 13 rotas públicas, 30 requisições admin, SSR/19 assets; 10 imagens demo excluídas |
| npm run test:commerce:http | Exit 0: regressão Nuxt → API → D1 descartável |
| npm run test:admin:http | Exit 0: 8 grupos HTTP, cadastro fechado, senha/TOTP, todas as seções SSR, isolamento, revogação, origem inválida e ausência de endpoints privados |

Provisionamento recusado sem aprovação/identidade/destino/prazo/senha adequados; conta inicial única e hash compatível comprovados. Bootstrap repetido/atestado alterado recusados. Recuperação negada sem aprovação, para cliente, com fator incorreto ou bloqueado. Nova senha mantém MFA; sessões antigas revogadas; repetição da aprovação não altera senha; backup code de uso único e revogação de códigos antigos por regeneração comprovadas. CLI não interativo recusado antes de arquivos/credenciais/rede. Transporte sem retry, destino divergente, erro sanitizado e bloqueio de lote REST de escrita testados com mocks.

As escritas do transporte REST **não foram testadas remotamente**; o núcleo usa D1/workerd real local e o transporte usa mocks nos testes unitários. O dashboard foi validado por SSR/HTTP, não por cliques em formulários. Navegador indisponível: `The browser access host is unavailable`. Sem aprovação visual, mobile/desktop, hidratação ou acessibilidade interativa. Não se declara operação comercial completa de cada módulo; STORE_ENABLED=false.

## Workers e recursos

Build Workers com compatibility_date 2026-11-17 e no_nodejs_compat_v2, alinhado à homologação existente. Nenhuma mudança de runtime, hash ou plano. O CLI privado exige Node 24 com SQLite em memória; o servidor público não inclui o CLI nem seu transporte de plano de controle. Ambiente usado: Node 24.22.3/npm 12.2.3; o projeto recomenda npm 11.

19 requisições administrativas/auth sequenciais medidas no workerd do build completo: CPU do processo observada 0–10 ms por amostra, resolução de 10 ms; pico RSS observado **96,05 MiB**. Zero significa abaixo da resolução, não custo nulo. Medição inclui emulação D1/isolações internas e não mede CPU faturada ou heap por isolate; tampouco captura picos entre amostras. **Workers Free não está aprovado para autenticação remota**. [Dados e método](local-resources.json). O perfil remoto controlado continua pendente, sem abrir acesso público ou diminuir hashing. [Limites oficiais](https://developers.cloudflare.com/workers/platform/limits/).

Artefato candidato apenas local, deploy --dry-run, DB correto e AUTH_ENABLED/ADMIN_ENABLED/STORE_ENABLED/AUTH_EMAIL_ENABLED false. Manifesto/metafile confirmam ausência de inputs scripts/testes/docs/cache/env/SQL/banco; código do operador excluído. Nenhum valor real de secret estava disponível ao build. [Hashes e validação](artifact.json). Logs ativos preservados e tracing remoto continua não habilitado; revisar amostragem/observabilidade no plano de validação remota, sem logar dados privados.

## Estado remoto preservado

Conta `877afdf90675948785f376de59d90ad9`, D1 `avila-kids-db` / `0ec0119b-55c5-4f60-87d4-75b07d5c1607`. Permanecem **seis migrações**, 29 tabelas de domínio e zero usuários/admins/claims; quick_check=ok, foreign_key_check vazio. 0007 **não aplicada remotamente**. O schema local agora tem sete migrações, 31 tabelas STRICT, 59 triggers e 26 índices explícitos. [Schema local/hash da nova migração](local-schema.json).

Novo backup oficial do remoto com as seis migrações: 39.205 bytes, arquivo novo ignorado pelo Git, modo 0600, leitura/restauração somente em SQLite em memória aprovada. SHA-256 `610597bb0369a932e35db487ce0c44059e57553cdfb52777cba27db9027cf412`. Bookmark em [backup.json](backup.json). Nenhuma restauração remota.

Worker permanece em `c12dc36a-49bb-43dc-ab44-52bc213324f0`, 100% do tráfego, da Fase 06. AUTH_ENABLED=false, STORE_ENABLED=false, ADMIN_ENABLED/STORE_ORIGIN/BETTER_AUTH_SECRET ausentes no deployment ativo. Sem Resend/envio de e-mail. Settings, deployment e etags/datas dos outros Workers iguais no início/fim. [Antes](remote-before.json), [depois](remote-final.json).

HTTP público confirmado: home 200, /admin 503, /api/admin 503, /api/auth/get-session 503. [Evidência](public-http.json). **O dashboard novo não está online.** Nenhum deploy/upload de versão, secret, usuário, permissão ou flag alterado remotamente; somente leituras e export oficial.

## Conclusão pendente do proprietário

Aprovar e executar a comprovação independente/recuperação excepcionais, gerar/guardar secret e senha fora do chat, autorizar migração 0007 e eventual publicação da versão candidata fechada, participar do provisionamento e MFA privados; depois validar recursos/fluxos remotos em ambiente protegido e navegador. Ativação AUTH_ENABLED/ADMIN_ENABLED exige aprovação específica após esses testes. STORE_ENABLED e envio por e-mail permanecem false. Não há necessidade de domínio/Resend nesta estratégia.

Procedimentos, formato da aprovação, comandos seguros de secrets, bootstrap, recuperação, pacote, ativação e futura migração de domínio: [ACTIVATION_WITHOUT_DOMAIN.md](ACTIVATION_WITHOUT_DOMAIN.md). Nenhuma alteração em outros Workers/bancos, DNS, R2, pagamentos, checkout ou cobrança; nenhuma conta fictícia remota. [Preservação](preservation.json).
