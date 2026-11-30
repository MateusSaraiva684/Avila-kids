**Atualização posterior — Fase 10A:** a migração 0007 já foi autorizada/aplicada e o Worker recebeu versão validada ainda bloqueada. As referências a migração pendente abaixo são históricas da Fase 09. Não reaplicá-la manualmente. Secret persistente e participação privada do proprietário continuam pendentes para a 10B; usar o [relatório atual](../10a/REPORT.md) e as [instruções privadas](../10a/PRIVATE_SECRET.md) em conjunto com os procedimentos abaixo.

# Administração sem domínio próprio — Fase 09

**Preparação local; painel público continua fechado.** O proprietário adiou domínio e Resend. Este documento propõe a comprovação excepcional de identidade e a recuperação privada; a solicitação de implementação não equivale à aprovação de executar esses procedimentos sobre sua conta real.

## Estratégia e destino

Usar exclusivamente `https://avila-kids-homologacao.mateussaraiva684.workers.dev` como origem HTTPS de autenticação. `storeAuthOrigin` aceita essa origem exata e loopback HTTP para os ensaios locais explícitos; não aceita curingas, outros domínios HTTPS, caminhos, credenciais ou sufixos. O cadastro público fica fechado na homologação mesmo se alguém alterar STORE_ENABLED. A exceção de cadastro é restrita ao ensaio de comércio em loopback com STORE_ENABLED=true, preservando os testes anteriores.

Better Auth 1.7.27 permanece responsável por hash scrypt, sessões, TOTP e códigos de recuperação. A senha do operador usa o mesmo `hashPassword` exportado pela biblioteca, sem reduzir parâmetros; aceita 16–128 caracteres no provisionamento/recuperação privados. Preferir senha aleatória exclusiva guardada em gerenciador. Nenhuma senha padrão. E-mail funciona como identificador; não representa prova de titularidade.

Sessões D1 de uma hora, cookies HttpOnly/Secure em HTTPS/SameSite Lax e sem cache de identidade no cookie. A autorização consulta associação privada, sessão não expirada, identidade comprovada e prova de MFA dessa sessão no D1. Flags no usuário ou Vue não concedem acesso. Dispositivos confiáveis são recusados. Operações administrativas recusam origem inválida; mutations também exigem JSON e proteção CSRF. Rate limiting e lockout foram preservados.

O envio por e-mail continua desativado. Rotas futuras de verificação/reset permanecem no código e respondem 503 sem transportador; não há e-mail fictício, domínio, remetente ou Resend configurados.

Destino único: conta `877afdf90675948785f376de59d90ad9`, Worker `avila-kids-homologacao`, D1 `avila-kids-db` / `0ec0119b-55c5-4f60-87d4-75b07d5c1607`. O CLI usa endpoint Cloudflare fixo, verifica token ativo, banco/nome/UUID, binding, flags, histórico e integridade antes das escritas. Precisa de API token do operador com D1 Edit e Workers Scripts Read nessa conta, digitado em terminal privado. Não cria recursos nem modifica outros Workers.

## Comprovação excepcional que precisa de aprovação explícita

Proposta `independent-mailbox-and-cloudflare-control-v1`, ainda **não executada sobre o proprietário**:

1. O proprietário aprova expressamente, em registro privado, a ausência de recuperação por e-mail e o procedimento dos cenários A/B abaixo. O registro identifica candidato, ambiente, finalidade, data e limites da autorização. Não basta marcar uma checkbox na aplicação ou enviar um identificador.
2. Um operador autorizado confirma o acesso autenticado à conta Cloudflare correta por canal separado do login da loja. Registrar referência da verificação e permissões, sem copiar tokens ou cookies. A autenticação real do CLI complementa essa conferência; ele não aceita um token apenas por declaração no JSON.
3. Em sessão privada acompanhada pelo operador, o proprietário comprova o controle atual do endereço identificador usando o provedor real da sua caixa postal, com acesso à conta e evidência recente de controle. Não coletar senha, cookies ou códigos do provedor. Confirmar a vinculação da pessoa ao projeto por um segundo canal já estabelecido e independente da solicitação de recuperação. Se isso não puder ser comprovado, **não emitir a aprovação** e manter o bootstrap bloqueado.
4. Guardar as evidências/consentimento em armazenamento privado sob controle do proprietário. Calcular SHA-256 de cada registro; somente referências/digests entram na auditoria. Não incluir documentos pessoais, endereço de e-mail, prints ou credenciais no repositório ou relatório.
5. Emitir aprovação de uso específico, para um único candidato/ação, com ID aleatório e validade máxima de 15 minutos. Repetir a confirmação independente para cada recuperação; não criar autorização permanente.

O programa verifica formato, prazo, destino, candidato, aprovação e confirmação operacional; **não prova sozinho o conteúdo de documentos externos**. Sua validade depende da verificação independente efetiva pelo operador. O proprietário ainda precisa aprovar este procedimento e participar. Sem evidência satisfatória, não há alternativa automática.

`emailVerified` permanece **0**. Uma atestação operacional imutável e separada (`admin_owner_attestations`) registra a exceção aprovada. Não se declara que um e-mail foi verificado por envio. O fluxo futuro de verificação Better Auth continua intacto.

## Migração e atomicidade

O remoto permanece nas seis migrações da Fase 08. A nova **0007_operator_identity.sql está somente local** e precisa de autorização específica, novo backup oficial validado e revisão antes de qualquer aplicação remota. 0001–0006 foram preservadas. Localmente são sete migrações e 31 tabelas de domínio STRICT.

Provisionamento e recuperação são cada um um único INSERT parametrizado em `admin_operator_commands`. Triggers validam o estado atual, aplicam a ação, auditam e apagam o envelope na mesma instrução SQLite. O envelope contém apenas hash Better Auth, nunca senha em texto, e não persiste após o commit. O bootstrap excepcional usa um único INSERT de atestação; triggers criam claim, associação, auditoria e revogam sessões. Uma colisão de auditoria/claim reverte a instrução inteira.

A garantia publicada de rollback de `D1Database.batch()` refere-se ao binding Workers. O transporte REST **recusa lotes de escrita e SQL com múltiplas instruções**; não presume a mesma garantia para o formato batch REST. Consultas múltiplas de leitura são permitidas. [Binding batch](https://developers.cloudflare.com/d1/worker-api/d1-database/), [formato REST](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/query/). A validação funcional das escritas foi feita no D1 local; o transporte remoto não recebeu escritas nesta fase.

## Provisionamento privado do primeiro administrador

Os comandos só funcionam em TTY privado, sem redirecionar stdin/stdout/stderr. Não executá-los por chat, terminal compartilhado, gravação de sessão ou shell com tracing. Senha, API token, BETTER_AUTH_SECRET e TOTP são lidos com entrada oculta e ficam em memória. URI TOTP e códigos são apresentados exclusivamente ao proprietário nesse terminal, no momento da inscrição; guardar no gerenciador/cofre, fora do navegador. Limpar o scrollback ao terminar. Não usar argumentos ou variáveis de ambiente para esses valores.

Preparar fora do checkout dois arquivos privados pertencentes ao operador, modo 0600: aprovação JSON sem credenciais e backup SQL oficial recente. O CLI recusa symlinks, arquivos no checkout, permissões abertas e backup cujo hash não confere. Restaura o SQL somente em SQLite em memória, confere integridade/FKs e sete migrações. Exige um novo backup com a migração 0007 já autorizada/aplicada; o backup remoto desta fase tem seis e não serve como substituto para uma escrita futura.

Campos da aprovação (preencher em ferramenta privada, não usar um modelo com valores fictícios):

| Campo | Conteúdo |
| --- | --- |
| action | provision, bootstrap ou recover-password, conforme operação |
| subject | Em provision, SHA-256 do e-mail real normalizado (trim/lowercase); nos demais, ID interno inequívoco do candidato |
| accountId / databaseId / worker | Destinos exatos acima |
| expectedVersionId | UUID da versão ativa única (100% do tráfego) conferida e aprovada pelo operador |
| method | independent-mailbox-and-cloudflare-control-v1 |
| ownerApproved / infrastructureConfirmed | true somente depois das verificações efetivas |
| approvalId | ID aleatório exclusivo de 16–128 caracteres, letras/números/underscore/hífen |
| operatorRef | Referência operacional sem dados pessoais; o CLI substitui pela referência do token autenticado antes da escrita |
| evidenceSha256 / ownerApprovalSha256 | Digests dos registros privados de verificação e consentimento |
| issuedAt / expiresAt | ISO UTC, emissão atual e validade de até 15 minutos |
| backupSha256 / backupCreatedAt | SHA-256 e data ISO UTC do novo export oficial, com até 15 minutos |

Estes comandos ficam preparados, **não foram executados remotamente**. Os caminhos representam arquivos reais que o operador ainda deve criar; não contêm senhas:

```bash
set +x
npm run admin:provision:operator -- --approval /CAMINHO_PRIVADO/aprovacao-provision.json --backup /CAMINHO_PRIVADO/backup-atual.sql --remote
npm run admin:bootstrap:operator -- --approval /CAMINHO_PRIVADO/aprovacao-bootstrap.json --backup /CAMINHO_PRIVADO/backup-atual.sql --remote
```

Provision cria apenas a conta inicial sem verificação declarada, MFA ou permissão; usa hash da biblioteca e auditoria de ID fixo para impedir um segundo provisionamento inicial. Se houver interrupção, conferir auditoria/conta por canal privado e retomar a inscrição dessa mesma conta; não criar outra ou apagar auditoria. O ID retornado aparece somente no TTY privado para a aprovação separada do bootstrap.

Bootstrap exige destino público fechado (AUTH_ENABLED/ADMIN_ENABLED não true e STORE_ENABLED=false), candidato exato, senha e TOTP reais. Inscreve o autenticador pelo plugin Better Auth em memória usando o D1 autenticado, apresenta os códigos e exige confirmação de armazenamento. Só então registra atestação/claim de uso único. Se a inscrição foi interrompida antes da promoção, retomar com a mesma senha/fator e nova aprovação válida; nunca modificar flags de MFA manualmente.

Sem conta identificada/consentimento/evidência, não provisionar ou promover ninguém. O registro privado do procedimento deve conservar as aprovações e os digests; a auditoria permanente usa operation_id e reason_code, respeitando a whitelist existente. Depois da promoção todas as sessões anteriores são revogadas; é obrigatório novo login com senha e MFA.

## Recuperação administrativa

### Cenário A — senha esquecida, autenticador disponível

`admin:recover:operator` não é endpoint HTTP. Requer terminal privado, token Cloudflare ativo, backup novo, aprovação independente curta vinculada ao ID do administrador original, TOTP atual e nova senha definida pelo proprietário. Não recupera clientes ou candidatos sem associação/claim; não concede permissões. Não revela a senha existente. A chave BETTER_AUTH_SECRET persistente é necessária para validar o fator criptografado usando os mecanismos da biblioteca.

```bash
set +x
npm run admin:recover:operator -- --approval /CAMINHO_PRIVADO/aprovacao-recuperacao.json --backup /CAMINHO_PRIVADO/backup-atual.sql --remote
```

O TOTP operacional exige o passo atual de 30 segundos (sem tolerância de passo anterior/seguinte); manter relógio do operador/autenticador sincronizados. Cinco falhas bloqueiam o fator por 15 minutos, sem desativá-lo. Uma aprovação não pode ser usada novamente com sucesso: ID de auditoria único reverte a escrita repetida. Snapshot de hash/fator impede sobrescrever uma alteração concorrente. A instrução revoga sessões/desafios/provas MFA e tokens associados; preserva o segredo TOTP e os códigos de backup existentes. Novo login senha+MFA obrigatório. Códigos regenerados pelo plugin revogam os anteriores; uso único foi testado.

Se o transporte falhar após uma escrita, não repetir cegamente: consultar auditoria usando o approvalId e conferir o estado por canal privado antes de qualquer nova tentativa. O CLI não faz retries de escrita nem imprime erros remotos que possam carregar parâmetros privados.

### Cenário B — autenticador e todos os códigos perdidos

Não existe recuperação automática, comando de remoção do fator ou promoção alternativa. O CLI de cenário A exige TOTP e recusa esse caso. Manter a conta bloqueada.

Qualquer futura redefinição exige procedimento distinto e aprovação expressa: comprovação reforçada por dois canais independentes previamente estabelecidos, controle atual da infraestrutura, revisão de possível comprometimento, backup validado, validação por outro responsável quando disponível e plano auditado de nova inscrição/revogação completa. Não aceitar apenas acesso ao endereço de e-mail ou uma solicitação pelo chat. Não foi implementada ou executada uma rotina que redefina o segundo fator; a implementação dessa exceção exige revisão e autorização específicas. Sem comprovação satisfatória, o acesso permanece bloqueado.

## Secrets e candidato de implantação

`wrangler.admin-candidate.jsonc` aponta para o mesmo Worker/DB e prepara STORE_ORIGIN exato, AUTH_ENABLED=false, ADMIN_ENABLED=false, STORE_ENABLED=false e AUTH_EMAIL_ENABLED=false. Não foi publicado. A configuração atual de homologação foi preservada. BETTER_AUTH_SECRET continua ausente remotamente.

O proprietário deve gerar uma chave criptograficamente aleatória (recomendado 48 bytes aleatórios), guardá-la com backup no gerenciador de senhas e usá-la persistentemente. Não gravar secrets no repositório, mesmo em arquivo ignorado; não usar NUXT_PUBLIC_*. Não rotacionar sem plano, pois a chave também protege MFA.

Wrangler instalado 4.164.0: secret put/bulk faz deploy; **versions secret put** cria versão sem implantação e solicita o valor interativamente. Não anexar automaticamente versions deploy. Conferir novamente o comportamento se atualizar o CLI. [Comandos oficiais](https://developers.cloudflare.com/workers/wrangler/commands/workers/).

```bash
set +x
WRANGLER_LOG_PATH=.cache/09/secrets-staging.log node_modules/.bin/wrangler versions secret put BETTER_AUTH_SECRET --config wrangler.admin-candidate.jsonc
```

O comando só está documentado: nenhum secret ou versão foi criado nesta fase. Depois de stage, verificar bindings/metadados da versão e que o deployment ativo não mudou. A publicação posterior dessa versão com flags false também precisa ser planejada e aprovada; stage não disponibiliza o secret ao deployment antigo automaticamente. Manter cópia privada persistente para o CLI. Nenhuma configuração Resend é necessária nesta estratégia.

O preflight privado exige secret de autenticação presente no deployment ativo, STORE_ORIGIN exato e versão ativa única igual à aprovação. Para provisionamento/bootstrap, AUTH_ENABLED e ADMIN_ENABLED precisam ser explicitamente false. Isso impede usar a versão antiga sem configuração ou uma versão diferente da que foi conferida. O CLI não pode ler o valor do secret remoto: o proprietário deve usar a mesma chave persistente guardada no gerenciador, sem rotacioná-la.

## Testes e limites

Comandos obrigatórios e evidências finais estão em [REPORT.md](REPORT.md) e [result.json](result.json). Incluem regressão anterior, provisionamento fechado, autorização/expiração, candidato/destino errados, conta única, MFA verdadeiro, atestação imutável, bootstrap repetido, recuperação manual, revogação, códigos de recuperação de uso único/regeneração, lockout, cliente/headers forjados, origem inválida, falha de runtime/transporte e ausência de endpoints operacionais. Nenhum usuário fixture foi criado remotamente.

```bash
npm run check
npm run test:d1
npm run check:cloudflare
npm run test:commerce:http
AVILA_PROFILE_AUTH=true AVILA_PROFILE_OUTPUT=.cache/09/auth-runtime-resources.json npm run test:admin:http
WRANGLER_LOG_PATH=.cache/09/wrangler-dry-run.log node_modules/.bin/wrangler deploy --dry-run --strict --no-autoconfig --config wrangler.admin-candidate.jsonc --outdir .cache/09/package --metafile .cache/09/bundle-meta.json
```

Executar builds Nuxt em sequência: check e check:cloudflare compartilham diretório de geração e não devem rodar simultaneamente. Testes D1 emulam bancos novos e os apagam ao terminar. O smoke de CLI precisa permitir subprocesso local; sua execução sem TTY deve ser recusada antes de arquivos/credenciais/rede.

Workers Free documenta CPU de 10 ms por requisição e memória de 128 MB por isolate. [Limites oficiais](https://developers.cloudflare.com/workers/platform/limits/). A coleta local mede CPU e RSS do processo workerd, incluindo emulação e isolates internos, em ticks de 10 ms; zero não significa custo nulo. Não equivale à CPU faturada/heap de um isolate, não certifica Free e não detecta picos entre amostras. Hashing não foi reduzido e plano não foi alterado. Se o perfil remoto exceder o plano, manter o painel fechado e apresentar revisão de arquitetura/runtime ou plano sujeito a aprovação do proprietário.

Navegador indisponível nesta etapa: não há aprovação visual/mobile/desktop/hidratação. O dashboard existente foi reaproveitado; SSR e todas as seções estão cobertos pelo HTTP local, sem redesenho. Isso não comprova interações de formulários em navegador ou operação comercial completa de cada módulo. STORE_ENABLED=false impede comércio público.

## Sequência para futura ativação online

1. Proprietário aprova expressamente esta exceção e comprova a identidade; configura e guarda credenciais fora do chat. Concluir navegador e planejar teste remoto privado de recursos, sem abrir o dashboard. Não usar fixtures ou e-mail declarado como prova.
2. Após nova autorização específica, export oficial validado e conferência de destino, aplicar **somente a 0007 pendente**. Validar sete migrações, 31 tabelas STRICT, triggers, índices, integridade e zero comandos efêmeros; registrar evidências sem dados pessoais. O remoto desta fase continua em seis.
3. Preparar secret/versão candidata com as flags fechadas, revisar preservação de bindings/observabilidade e obter autorização específica para publicação de código. Sem envio de e-mail, DNS, R2 ou serviços novos.
4. Com o proprietário no terminal privado, backups novos e aprovações específicas, provisionar/inscrever MFA/atestar/promover o único administrador. Conferir associação/claim/auditoria e revogação das sessões. Não publicar credenciais ou IDs pessoais no relatório.
5. Definir teste remoto controlado protegido e obter autorização; não criar uma rota pública de teste. Validar senha, TOTP/backup codes, recuperação operacional, sessões, CPU/memória, banco e dashboard antes de abrir acesso. Uma versão preview sem proteção não constitui ambiente privado seguro. Nenhum teste remoto de autenticação foi feito aqui.
6. Somente depois de satisfazer essas condições e receber autorização específica, preparar mudança de AUTH_ENABLED/ADMIN_ENABLED para true em versão revisada. STORE_ENABLED e AUTH_EMAIL_ENABLED permanecem false. Conferir visitante 401, cliente 403, ausência de prova MFA negada, administrador com MFA 200, sessão expirada 401, permissão revogada 403 e origem inválida 403, tanto SSR quanto APIs. Revalidar versão realmente ativa e HTTP público.

Não há comando único de deploy seguro que substitua essas condições. Se alguma falhar, manter o ambiente protegido. Não apagar claims/atestação/auditoria nem restaurar remotamente por tentativa; uma restauração D1 é operação separada e precisa de avaliação/aprovação próprias.

## Migração futura para domínio próprio

Após decisão e autorização próprias, configurar domínio/DNS e titularidade sem curingas; atualizar explicitamente a allowlist e STORE_ORIGIN, URLs/callbacks e cookie scope HTTPS; planejar revogação de sessões da origem antiga e novo login com MFA. Preservar chave criptográfica/MFA e backup, não copiar cookies entre origens. Revalidar CSRF, links, cookies e isolamento. Se adotar e-mail real, verificar domínio/remetente/API e testar recuperação antes de habilitar envio. Só marcar emailVerified pelo fluxo real Better Auth, sem converter automaticamente a atestação excepcional em verificação de e-mail. Nenhum desses passos foi executado nesta fase.
