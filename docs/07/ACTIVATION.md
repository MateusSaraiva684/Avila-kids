# Preparação para ativação administrativa — não executada

A implementação é aprovada localmente com ressalvas. **Este documento não autoriza novas operações remotas.** A autorização da Fase 07 limita a Cloudflare a leitura; login e painel não foram publicados/ativados. A origem do ambiente é `https://avila-kids-homologacao.mateussaraiva684.workers.dev`, o banco exclusivo é `avila-kids-db` (`0ec0119b-55c5-4f60-87d4-75b07d5c1607`) e a conta é `877afdf90675948785f376de59d90ad9`.

## Configuração futura exclusiva do servidor

| Nome | Tipo | Finalidade |
| --- | --- | --- |
| DB | Binding D1 | Somente o UUID acima |
| BETTER_AUTH_SECRET | Secret privado criptográfico | Sessões/assinaturas e criptografia MFA; persistir com backup seguro, nunca em NUXT_PUBLIC_* ou argumento de terminal |
| STORE_ORIGIN | Variável | Origem HTTPS exata acima; sem caminho, credenciais, query ou barra final |
| AUTH_ENABLED | Variável, default false/ausente | Permite APIs e tela de autenticação, independentemente do comércio |
| ADMIN_ENABLED | Variável, default false/ausente | Permite verificar a cadeia real de autorização administrativa; não concede papel ou MFA |
| STORE_ENABLED | Variável | Continuar false durante ativação administrativa |
| AUTH_EMAIL_ENABLED | Variável, default false/ausente | Habilita transportador somente quando as demais configurações estiverem válidas |
| AUTH_EMAIL_PROVIDER | Variável | `resend`, adaptador preparado via HTTPS |
| AUTH_EMAIL_FROM | Variável | Endereço real escolhido pelo proprietário em domínio de envio verificado; nenhum valor padrão |
| RESEND_DOMAIN_ID | Variável | Domínio real correspondente ao remetente; o código consulta seu status antes do envio |
| RESEND_API_KEY | Secret privado | Permissão de envio e consulta do domínio exigidas pela API; nunca fornecer no chat/código/argumentos de terminal |

Sem provedor configurado, `/api/auth-status` retorna recovery false e as rotas de recuperação/verificação recusam com 503. `workers.dev` não é um remetente verificado da loja. Não inventar um endereço, não usar domínio de exemplo nem ativar serviço/assinatura pago por inferência. O adaptador pode ser substituído por outro `AuthMailTransport` sem refazer Better Auth.

## Sequência que exige autorização posterior

1. Completar a validação visual e de interação em navegador (mobile/desktop, hidratação, foco, formulários, login → TOTP → painel) e revisar os fluxos de recuperação de conta. A ferramenta desta tarefa não tinha navegador disponível.
2. Escolher provedor/remetente reais e verificar o domínio com autorização do proprietário. A configuração pode exigir ações de DNS/conta externas; nenhuma foi autorizada/executada nesta fase. Conferir capacidade/custos e permissões da chave antes de provisionar secrets por canal privado.
3. Rever CPU/memória de scrypt/SSR no Workers Free. Não trocar para hash fraco para caber no plano. Se limites exigirem outra arquitetura/plano, apresentar a decisão/custo ao proprietário antes de qualquer mudança.
4. Fazer backup/export e registrar Time Travel do banco identificado conforme [procedimento da Fase 06](../06/BACKUP_RECOVERY.md). Ensaiar upgrade/restauração com dados representativos. Solicitar autorização específica antes de aplicar `0006_admin_bootstrap.sql` remotamente; preservar 0001–0005 e não migrar outros bancos.
5. Solicitar configuração privada dos secrets e aprovação de um deploy de autenticação controlada. Manter ADMIN_ENABLED=false e STORE_ENABLED=false enquanto verifica entrega real, e-mail, reset de token único, revogação de sessões e cookies HTTPS. Somente depois de validação completa liberar o cadastro/login para o proprietário conforme plano aprovado; não coletar credenciais no chat nem em argumentos CLI.
6. O proprietário escolhe sua senha na tela e cria sua conta. Solicita/recebe e confirma o e-mail pelo fluxo do provedor real, inscreve TOTP, verifica o código e guarda os códigos de recuperação fora do navegador. Senha, URI TOTP e códigos não devem constar de relatório/log.
7. Com autorização específica para o bootstrap remoto, o operador confere conta, UUID, usuário candidato, e-mail/TOTP verificados, ausência de membros e ausência de claim. A operação de primeiro bootstrap é uma única inserção parametrizada em `admin_bootstrap_claims` com singleton 1, ID do candidato e referência do operador. Ela aciona associação/auditoria e revoga todas as sessões na mesma instrução do banco. Não existe endpoint HTTP de promoção e o script atual aceita somente emulador local.
8. Exigir novo login com senha e MFA após promoção. Verificar 401/403 para visitante/cliente/sessão expirada, CSRF e isolamento de dados; confirmar negação sem prova de MFA da sessão. Não considerar apenas `twoFactorEnabled=true` suficiente.
9. Somente após cumprir os critérios e obter autorização de deploy/ativação, configurar ADMIN_ENABLED=true. Manter STORE_ENABLED=false, WhatsApp e uploads indisponíveis. Revalidar por HTTP/Cloudflare a versão e os bindings/flags efetivos; monitorar falhas de envio e CPU sem logar tokens.

Nenhum passo acima foi executado remotamente nesta fase. Não há aprovação implícita de alternativa manual de recuperação. Se o proprietário perder autenticador e códigos, é necessário procedimento excepcional separado, seguro, testado e expressamente aprovado; não remover MFA por conveniência.

## Ensaios locais disponíveis

```bash
npm run check
npm run test:d1
npm run check:cloudflare
npm run test:commerce:http
npm run test:admin:http
```

`test:d1` cobre o fluxo real Better Auth de verificação/reset com um transportador em memória que não envia mensagens. `test:admin:http` levanta o build Nuxt no workerd com DB descartável, AUTH_ENABLED/ADMIN_ENABLED true e STORE_ENABLED false. Usa fixture local de e-mail verificado para ensaiar a página; inscrição/login TOTP e bootstrap são reais no banco emulado. Não confundir a fixture do ensaio HTTP com prova de entrega externa.

Para prévia manual: `npm run build:cloudflare` e `AVILA_LOCAL_AUTH=true AVILA_LOCAL_ADMIN=true npm run dev:commerce`. O emulador começa sem conta/admin e não possui transportador de captura exposto por HTTP. Sem e-mail configurado/verificado, bootstrap continua recusado; usar a suíte descartável para ensaiar esse fluxo sem envio real. Não editar a flag de e-mail verificado de uma conta real para contornar o procedimento.

O comando `npm run admin:grant:local -- USER_ID` é somente local e de uso único. Aceita ID validado, exige e-mail/TOTP verificados no banco e não aceita senha/--remote. Um segundo uso falha; remover a permissão não apaga a claim imutável. Ele valida a identificação conhecida do projeto antes da escrita. Não promover usuários por uma API de cliente nem criar senha padrão.
