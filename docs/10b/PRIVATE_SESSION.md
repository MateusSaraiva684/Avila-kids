**Atualização para a criação da primeira conta:** a versão `9b68df8f-f0f3-40bc-81b5-0f0e88323ad6` foi confirmada ativa com BETTER_AUTH_SECRET presente e quatro flags false. Não gerar outra chave nem repetir staging. Ainda há zero usuários/admins. Seguir o [roteiro atual de backup/aprovação/provisionamento](first-admin/RUNBOOK.md); as referências abaixo a chave ainda ausente descrevem a sessão anterior.

# Próxima etapa privada — proprietário e operador

Aceitação do procedimento recebida em 24/11/2026; ver [CONSENT.md](CONSENT.md). Não repetir o pedido de aceitação geral. O proprietário informou que ainda precisa gerar/guardar BETTER_AUTH_SECRET. Nesta etapa não foi criada conta real, secret, aprovação operacional ou associação administrativa. Não cole credenciais, códigos ou saídas privadas no chat.

## 1. Gerar/guardar uma única chave

Executar **no terminal privado do proprietário**, sem gravação, shell tracing ou redirecionar entradas privadas, o gerador existente em [PRIVATE_SECRET.md da 10A](../10a/PRIVATE_SECRET.md#geração-persistente-sem-imprimir-o-valor). Ele gera 48 bytes aleatórios, guarda fora do checkout com diretório 0700/arquivo 0600 e recusa sobrescrita. Alternativamente, usar o gerador criptográfico do cofre privado. Guardar backup seguro e a mesma chave para Worker/CLI. Se descobrir chave preexistente, preservá-la e verificar o estado antes de qualquer operação.

Não execute o gerador no terminal controlado pelo assistente. Não usar NUXT_PUBLIC_*, argv, URL ou arquivo do repositório, mesmo ignorado. O assistente não precisa ler a chave nem seu arquivo.

## 2. Stage sem publicação automática

Da raiz do projeto, no terminal privado, com a chave já no cofre:

```bash
set +x
WRANGLER_LOG_PATH=.cache/10b/secrets-staging.log node_modules/.bin/wrangler versions secret put BETTER_AUTH_SECRET --config wrangler.admin-candidate.jsonc
```

Digitar o valor somente na entrada privada do Wrangler. Se foi usado o gerador em arquivo da 10A, a alternativa de versions secret bulk por stdin já documentada evita mostrar o valor e reutiliza aquele mesmo arquivo. Escolher uma alternativa, sem gerar nova chave. Wrangler instalado 4.164.0: versions secret put/bulk cria versão sem deploy; secret put/bulk comum implanta imediatamente e não deve ser usado aqui.

Confirmar apenas nome/type do binding e ID da versão candidata; verificar que a versão ativa segue bloqueada. Não enviar output completo ao chat. Antes de ativar essa versão **ainda fechada**, apresentar seu ID não secreto para conferência de código/bindings/DB/flags e aprovação da operação concreta. Nenhuma implantação é automática nesta preparação. Stage sozinho não instala a chave na versão ativa e não satisfaz o preflight do CLI.

## 3. Comprovação privada e aprovação operacional

O operador deve comprovar acesso autorizado à conta Cloudflare e suas permissões necessárias. O acesso delegado de leitura desta sessão não substitui a verificação do token pessoal usado pelo CLI. Confirmar o candidato real com o proprietário; não inferir seu e-mail a partir de metadados da conta Cloudflare.

Executar a comprovação independente descrita na Fase 09: controle atual da caixa postal em sessão privada, vinculação da pessoa ao projeto por outro canal já estabelecido e controle da infraestrutura. Não coletar senha/cookies/códigos do provedor de e-mail. Guardar evidências e consentimento no cofre privado, fora do Git; calcular SHA-256 de registros reais. O aceite no chat autoriza o método, mas não prova esses controles e não é um documento de identidade.

Emitir arquivo JSON privado de aprovação apenas depois da comprovação efetiva. Não usar exemplos com evidenceSha256 fictício ou ownerApproved=true apenas para passar a validação. Campos reais e regras conferidos no código atual:

| Campo | Regra |
| --- | --- |
| action | provision, bootstrap ou recover-password; cada operação tem aprovação própria |
| subject | provision: SHA-256 do e-mail real normalizado trim/lowercase; demais: ID interno inequívoco do candidato |
| accountId | 877afdf90675948785f376de59d90ad9 |
| databaseId | 0ec0119b-55c5-4f60-87d4-75b07d5c1607 |
| worker | avila-kids-homologacao |
| expectedVersionId | Versão ativa única de 100% do tráfego novamente conferida, não um ID histórico copiado |
| method | independent-mailbox-and-cloudflare-control-v1 |
| ownerApproved / infrastructureConfirmed | true apenas após verificações/registro reais |
| operatorRef | Referência operacional; CLI registra a referência derivada do token autenticado |
| approvalId | ID aleatório único de 16–128 caracteres, letras/números/underscore/hífen |
| evidenceSha256 / ownerApprovalSha256 | Digests de 64 hexadecimais dos registros privados reais |
| issuedAt / expiresAt | ISO UTC; emissão atual, validade até 15 minutos |
| backupSha256 / backupCreatedAt | Hash do novo export oficial e data ISO UTC de até 15 minutos |

Arquivo de aprovação e backup precisam ser reais, fora do checkout, pertencentes ao operador e modo 0600, sem symlinks. O CLI recusa arquivos em .cache dentro do projeto. Fazer novo backup oficial validado imediatamente antes de executar; se o backup desta sessão ultrapassar 15 minutos, não serve como substituto para o próximo comando. Não reutilizar a mesma aprovação após uma operação bem-sucedida.

O preflight exige DB e origem exatos, sete migrações, integridade, binding de secret na versão ativa, comércio desligado e, para criação/bootstrap, AUTH_ENABLED=false e ADMIN_ENABLED=false. A mesma chave persistente deve estar no cofre e no Worker. Se algo divergir, não contornar a guarda nem mudar o SQL manualmente.

## 4. Comandos existentes, com participação privada

Os únicos parâmetros aceitos são a ação, --approval com caminho absoluto privado, --backup com caminho absoluto privado e --remote, nessa ordem. Senha, nome, e-mail, chave, API token e TOTP não são parâmetros. Os comandos abaixo são instruções para o proprietário/operador; **não foram executados remotamente** nesta sessão.

```bash
set +x
npm run admin:provision:operator -- --approval /CAMINHO_PRIVADO/aprovacao-provision.json --backup /CAMINHO_PRIVADO/backup-atual.sql --remote
```

O proprietário escolhe a senha forte de 16–128 caracteres com confirmação em entrada oculta. O hash é o da biblioteca Better Auth. A conta nasce sem permissão, MFA ou emailVerified artificial. Guardar o ID privado retornado apenas no terminal para a aprovação separada do bootstrap. Se houver falha de transporte, conferir auditoria/estado em canal privado antes de repetir; não apagar o registro para criar outra conta.

Após novo backup/aprovação válidos vinculados ao ID retornado:

```bash
set +x
npm run admin:bootstrap:operator -- --approval /CAMINHO_PRIVADO/aprovacao-bootstrap.json --backup /CAMINHO_PRIVADO/backup-atual.sql --remote
```

O plugin existente faz login/inscrição de TOTP em memória e exige código real. A URI e os códigos aparecem **somente no terminal privado**, nunca no terminal do assistente ou em relatório. O proprietário guarda os códigos em cofre, confirma esse armazenamento e só então se registra a atestação/claim/associação de uso único, com auditoria e revogação das sessões anteriores. O endereço continua emailVerified=0. Se a inscrição foi interrompida, conferir estado e retomar a mesma conta/fator com aprovação nova, sem criar substituto ou remover MFA.

Novo login com senha e MFA é necessário após promoção. Os quatro flags permanecem false: isso não transforma o CLI em prova de login no runtime remoto do Worker. O CLI executa Better Auth em Node e acessa D1 pelo plano de controle; seus resultados não substituem SSR/HTTP remoto nem CPU Cloudflare.

## 5. Recuperação e validação posterior

Cenário A: admin:recover:operator aceita a mesma estrutura de argumentos, exige administrador original, TOTP atual, aprovação independente nova e backup recente. Preserva fator e backups, revoga sessões/desafios e audita. Não executar recuperação real como demonstração. Cenário B: sem autenticador e todos os códigos, manter bloqueio; qualquer redefinição do segundo fator exige procedimento separado, verificação reforçada e nova autorização específica. Não existe comando automático de reset de MFA.

Depois dessas operações privadas, informar ao assistente somente status não secretos, por exemplo “secret staged, ID da versão ...” ou “provisionamento concluído no terminal privado”. Não enviar arquivos de aprovação com identificadores pessoais, URI TOTP, códigos, cookies, output do bootstrap ou capturas de tela privadas. O assistente poderá conferir contagens/metadados sem ler dados pessoais.

Plano do teste remoto: [REMOTE_VALIDATION.md](REMOTE_VALIDATION.md). Não liberar flags ou previews para facilitar a validação. O bloqueio atual é deliberado até a preparação privada e nova autorização necessária.
