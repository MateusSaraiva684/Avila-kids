# Prompt 07 — autenticação e preparação administrativa

**APROVADA COM RESSALVAS.** A implementação está preparada e testada localmente com Better Auth 1.7.27, recuperação de senha, verificação de e-mail, MFA e bootstrap de uso único. **A ativação online continua pendente**: não há provedor/remetente/secrets configurados, ensaio de entrega real, aprovação de navegador ou avaliação remota de CPU. Nenhuma alternativa de recuperação operacional foi presumida como aprovada pelo proprietário.

Data: 23/11/2026. [Resultado estruturado](result.json), [testes HTTP administrativos](admin-http.json), [consulta remota somente leitura](remote-readonly.json), [versão pública preservada](deployment-readonly.json), [procedimento de ativação futura](ACTIVATION.md).

## Diagnóstico e escopo

A Fase 05 já oferecia senha/sessão, TOTP, códigos de recuperação e prova de MFA por sessão. Faltavam callbacks de e-mail/recuperação, verificação de endereço no bootstrap e a possibilidade de ensaiar o dashboard atrás de uma guarda real. A Fase 06 mantém a homologação vinculada ao D1 exclusivo, mas com login/comércio desativados e sem contas. Esta fase reaproveitou esses módulos; não reconstruiu o painel nem introduziu pagamentos.

Foram inspecionados os relatórios 05/06, código do Better Auth instalado, schema, guardas, serviços, formulários, testes e documentação oficial. A conexão Cloudflare foi usada apenas para GETs de metadados e SELECTs de leitura no banco identificado. A API confirmou `rows_written=0`/`changed_db=false` em todas as consultas SQL desta etapa.

## Entregas

| Funcionalidade | Resultado | Limites |
| --- | --- | --- |
| Solicitar recuperação de senha | Better Auth, token aleatório, 15 minutos, respostas genéricas | Sem provedor remoto configurado, retorna 503 |
| Redefinir senha | Token inválido/expirado/usado recusado; concorrência local com um vencedor | Não se declara atomicidade de uma transação interativa inexistente no D1 |
| Revogar sessões | Sessões anteriores e desafios MFA pendentes invalidados; MFA preservado | Ensaiado no D1/workerd local |
| Verificar e-mail | Fluxo nativo Better Auth, link com validade de 15 minutos e confirmação pelo formulário | JWT de verificação segue a semântica da biblioteca; a garantia de uso único se refere ao reset de senha e aos códigos de recuperação |
| Adaptador de e-mail | Resend via fetch, configuração explícita e domínio consultado/verificado antes de enviar | Nenhuma conta, domínio, remetente ou mensagem real foi criado/utilizado |
| Anti-enumeração/rate limit | Mesmo retorno para conta ausente/elegível e falha de transporte; piso de resposta e envio em waitUntil; contadores atômicos D1 | Não é prova formal de ausência de todos os canais laterais; provedor real precisa de ensaio |
| Autorização administrativa | Associação privada + e-mail verificado + TOTP inscrito/verificado + prova recente por sessão, consultados no servidor | ADMIN_ENABLED ausente/inválido continua 503 |
| Bootstrap inicial | Uso único imutável, candidato verificado, ator operador, auditoria e revogação de todas as sessões | Somente D1 descartável local; remoto não executado |
| Dashboard | SSR real/API acessíveis localmente somente após login completo, com seções existentes | Interação visual/mobile/desktop não validada por indisponibilidade do navegador |
| Isolamento do cliente | Leituras da própria conta; endereço de outra conta recusado com 403 | Endereço inexistente também retorna 403 para não distinguir existência |

## Recuperação e integração de e-mail

`createStoreAuth` recebe um `AuthMailTransport` opcional. Os callbacks Better Auth só são configurados quando esse transportador existe; a configuração remota está ausente e a recuperação permanece fechada. A URL enviada sempre usa a origem confiável configurada e as páginas `/redefinir-senha` ou `/verificar-email`.

Os tokens vão no fragmento da URL, que não acompanha a requisição HTTP nem o Referrer. O cliente copia o token apenas para memória, remove o fragmento e faz POST JSON com proteção de origem; não usa localStorage/useState para tokens. As páginas têm noindex/no-referrer. O endpoint público não aceita token de recuperação na query string. Não há endpoint de caixa de e-mail de teste, nem registro de tokens em logs.

A solicitação retorna a mesma mensagem genérica para endereço ausente, conta elegível ou falha do transportador. HTTP 429 de rate limit é preservado. O envio Workers é anexado ao `context.waitUntil`, sem depender de uma Promise solta; a resposta não aguarda a latência externa do provedor. Falhas de entrega geram somente auditoria mínima (`auth.email.delivery_failed`, usuário, reason_code constante), sem endereço completo, token, URL ou corpo do provedor. Fora de Workers, a injeção local pode aguardar o transportador para tornar os testes determinísticos.

O adaptador não inventa remetente. Exige `AUTH_EMAIL_ENABLED=true`, `AUTH_EMAIL_PROVIDER=resend`, `AUTH_EMAIL_FROM`, `RESEND_DOMAIN_ID` e `RESEND_API_KEY`. Antes de cada envio, consulta o domínio na API do Resend, exige o nome correspondente ao domínio do remetente e status de envio verificado. Falha de domínio, HTTP ou timeout recusa o envio. O teste usa fetch substituído e um transportador em memória, sem chamada real de envio ou domínio real de teste.

Better Auth consome o token de reset de forma que a repetição/concorrência local testada resulta em apenas uma alteração aceita. A opção `revokeSessionsOnPasswordReset` está ativa. A migração local também revoga sessões e desafios pendentes em trigger de alteração de senha e registra evento de credencial. A admissão de uma sessão observa mudanças concorrentes de credenciais e recusa uma sessão produzida durante essa janela. A recuperação de senha não desabilita TOTP nem apaga códigos de recuperação para facilitar acesso.

D1 não oferece a transação interativa do adapter SQL tradicional: uma falha de infraestrutura pode consumir um token/revogar sessões antes de concluir o restante do fluxo; deve-se solicitar novo link, e não reutilizar um token gasto. Não foi apresentada garantia distribuída ou atomicidade de todo o callback além dos cenários locais testados. A camada de estoque anterior foi preservada.

## Segurança administrativa e chave de ativação

Auth e administração agora podem ser testados com `STORE_ENABLED=false`; não é preciso ativar catálogo ou solicitação comercial para fazer login. `authDB` depende de AUTH_ENABLED e binding real; `storeDB` mantém sua própria fronteira comercial.

A guarda HTTP permanece no servidor. Sem `ADMIN_ENABLED` exatamente igual à string `true`, retorna 503 com no-store/noindex. Quando habilitada no emulador, ela executa a mesma verificação de sessão/permissão/MFA usada pelas APIs. A guarda Vue consulta uma API protegida para navegação e não é usada como única autorização. `/api/admin/access` retorna somente uma confirmação de autorização, nunca promove usuários. Nenhuma rota pública de bootstrap foi criada.

| Situação com ADMIN_ENABLED=true no ensaio local | Resultado |
| --- | --- |
| Sem sessão | HTTP 401 no servidor; navegação Vue pode encaminhar para login |
| Cliente com sessão | HTTP 403 |
| Administrador com senha aceita, MFA ainda pendente | Acesso recusado, sem sessão administrativa válida |
| Administrador com e-mail/TOTP verificados e prova por sessão | HTTP 200, SSR do dashboard e APIs |
| Sessão expirada/revogada | HTTP 401 |
| Permissão administrativa removida | HTTP 403 imediatamente |
| POST administrativo com origem atacante | HTTP 403 |
| Cliente tentando remover endereço alheio | HTTP 403, sem alteração |

Uma claim, header, role no corpo, emailVerified/twoFactorEnabled enviados no cadastro ou a flag Vue não concedem permissão. A verificação do servidor consulta as tabelas privadas. Administrador não pode desabilitar MFA pela API. Dispositivo confiável é recusado pelo wrapper para exigir MFA em cada novo login. O fluxo de recuperação mantém a exigência do segundo fator.

Cookies seguem HttpOnly/SameSite=Lax e Secure em HTTPS; somente origens exatas HTTP de loopback são permitidas para desenvolvimento. Sessões ficam em D1, duram uma hora e não usam cache de sessão em cookie. O rate limit existente do Better Auth foi mantido, com um contador atômico adicional por caminho/IP e, onde aplicável, hash do e-mail. Senhas, tokens e e-mails não são gravados no contador. CF-Connecting-IP é o único header de IP confiado no Worker; em loopback ele é fixture, não identidade de usuário.

## Bootstrap local e migração pendente

A nova `0006_admin_bootstrap.sql` foi aplicada **somente em bancos emulados descartáveis**. Cria `admin_bootstrap_claims`, reforça a trigger de associação administrativa e adiciona a defesa de revogação/auditoria em alterações de senha. O uso único fica registrado em singleton imutável; duas tentativas simultâneas resultaram em um único sucesso. Candidato sem e-mail verificado ou TOTP verificado não consome o bootstrap. A promoção dispara a revogação já existente, e o primeiro acesso posterior exige senha e MFA novamente.

As cinco migrações históricas permaneceram byte a byte intactas. Localmente, o schema atual tem seis migrações, 29 tabelas STRICT, 53 triggers e 26 índices explícitos; a homologação continua com cinco migrações e 28 tabelas de domínio. [Resumo local](local-schema.json).

O comando existente `npm run admin:grant:local -- USER_ID` foi restrito ao primeiro bootstrap, valida a configuração de destino conhecido e aceita apenas ID, nunca senha. Ele escreve exclusivamente no emulador usando o wrapper que proíbe `--remote`; a marca permanente impede repetir a promoção inicial mesmo após remoção da permissão. Não substitui um procedimento futuro para adicionar outros operadores. O serviço de bootstrap não é importado por nenhum handler público.

A criação e a verificação de e-mail completas foram ensaiadas com Better Auth no D1/workerd e transportador local em memória. O teste HTTP do Nuxt usa uma fixture local de e-mail já verificado para poder ensaiar a página/guarda sem colocar um transportador de captura no servidor de produção; em seguida, inscreve e verifica TOTP real, executa a trigger de bootstrap, faz novo login e acessa o dashboard. Esse detalhe não foi apresentado como envio real de e-mail.

## Testes

- `npm run check`: aprovado, lint/TypeScript, **75 testes unitários** e build Node SSR.
- `npm run test:d1`: aprovado, **45 grupos** no workerd/D1 real: 19 estoque/schema, 11 comerciais, 8 administrativos/recuperação e 7 de autenticação anteriores.
- `npm run check:cloudflare`: aprovado, build Workers e smoke anterior; SSR, 13 rotas públicas, 30 requisições administrativas em estado desativado, assets/erros/cache e dez imagens demonstrativas excluídas.
- `npm run test:commerce:http`: aprovado, integração existente preservada, contas isoladas e pedidos em draft sem presumir envio WhatsApp.
- `npm run test:admin:http`: aprovado, build Nuxt/Workers com D1 descartável e opt-in local. Cobre visitante/cliente/admin, senha + TOTP real, revogação após bootstrap, SSR, seções existentes, validação de formulário/API, CSRF, ator de auditoria, endereço alheio, sessão expirada e revogação de papel. Comércio e e-mail não configurado continuam indisponíveis nesse ensaio.
- Tokens inválido, expirado e reutilizado retornaram erro de token/400, sem confundir esse resultado com 429 de throttling. Duas redefinições concorrentes com o mesmo token tiveram um sucesso e uma rejeição. Senha curta não consome um token válido.
- Nenhum teste anterior foi removido. A fixture legada de administrador foi atualizada para e-mail verificado, e a contagem de migrations/tabelas reflete a migração local nova; o fluxo real de verificação por Better Auth tem suíte própria.
- O inventário de navegador retornou `The browser access host is unavailable`. Não foram aprovados screenshots, mobile/desktop, cliques, hidratação real, teclado ou leitor de tela. SSR/HTTP não substituem esses testes.

Foram corrigidos no painel, sem redesenho: falsa indicação de falha quando a gravação já tinha sido concluída e somente o refresh falhou, erro não tratado ao carregar comprovante/período e associação inválida de variação a produto. A API recusa variação de outro produto em vez de anunciar sucesso. Formulários continuam usando as classes Playful Premium, sem alteração de CSS/marca/imagens. Não houve implementação ou mudança no processamento de pagamentos.

## Estado remoto e requisitos

A consulta final de leitura confirmou somente ASSETS, DB correto e AUTH_ENABLED/STORE_ENABLED false, sem secrets de autenticação/e-mail. O vínculo D1 continua `0ec0119b-55c5-4f60-87d4-75b07d5c1607`, Worker `avila-kids-homologacao`. As consultas mostraram cinco migrations, zero usuários e zero administradores. ADMIN_ENABLED ainda não foi configurado remotamente. O Worker segue a versão da Fase 06; nenhuma atualização desta fase foi publicada.

Faltam: provedor/conta autorizados, domínio de envio e remetente reais verificados, chave com acesso a leitura do domínio/envio necessário no provedor, secret Better Auth, origem HTTPS exata, aplicação autorizada da migração 0006 após backup, ensaio de entrega/recuperação reais e bootstrap remoto pelo operador. Nenhum e-mail/senha/código foi inventado para o proprietário ou incluído neste relatório.

O plano Free tem limite documentado de 10 ms de CPU por request e 128 MB por isolate; hashing scrypt e SSR exigem avaliação remota de CPU/memória/concorrência antes da liberação. Teste local aprovado não valida cabimento no Free. Não foram reduzidos os parâmetros de segurança do hash para acomodar limites nem contratado plano pago. [Limites oficiais Workers](https://developers.cloudflare.com/workers/platform/limits/).

A perda simultânea do autenticador e de todos os códigos de recuperação não dá direito a desabilitar MFA por um simples reset de senha. Qualquer procedimento excepcional de recuperação/operador precisa ser definido, ensaiado e aprovado pelo proprietário; esta fase não inventou essa aprovação.

## Arquivos e dependências

Criados:

- `server/services/auth-mail.ts`, `auth-rate-limit.ts`, `admin-bootstrap.ts`.
- `server/database/migrations/0006_admin_bootstrap.sql` (somente local).
- `server/api/auth-status.get.ts`, `server/api/admin/access.get.ts`.
- `app/composables/useAuthLinkToken.ts`, páginas `recuperar-senha.vue`, `redefinir-senha.vue`, `verificar-email.vue`.
- `tests/helpers/auth-runtime.mjs`, `tests/d1/admin-auth.mjs`, `tests/unit/auth-mail.test.ts`, `tests/admin-http.mjs`.
- Relatórios/evidências em `docs/07/`.

Modificados:

- `server/services/{auth,identity-context,store-context,admin,customer}.ts`, handler `server/api/auth/[...path].ts`, `server/api/store/config.get.ts` e guarda HTTP administrativa.
- Guarda Vue administrativa, `AccountAuthForm.vue`, `AdminWorkspace.vue`, `minha-conta/index.vue`.
- Scripts locais de bootstrap/preview, `package.json` (novo comando de teste), `.env.example`, testes D1 de schema/autenticação/harness e testes de ativação do servidor.
- README e notas de arquitetura/validação.

Nenhuma dependência foi instalada ou atualizada; Better Auth permanece exatamente 1.7.27 e package-lock preservado. Não houve API acadêmica, R2, DNS, cobrança, secrets remotos, usuário remoto, migração remota, deploy, commit ou push.

Fontes conferidas: código da versão instalada; [Better Auth e-mail/senha](https://better-auth.com/docs/authentication/email-password), [verificação de e-mail](https://better-auth.com/docs/concepts/email), [API Resend de domínio](https://resend.com/docs/api-reference/domains/get-domain), [envio Resend](https://resend.com/docs/api-reference/emails/send-email). Os testes de recuperação usam a biblioteca instalada, não uma autenticação simulada.
