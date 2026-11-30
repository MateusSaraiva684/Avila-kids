# BETTER_AUTH_SECRET — ação privada pendente do proprietário

Na verificação final da Fase 10A, o deployment `08e517cf-9495-430e-b4c5-c038444e9c33` não possui binding BETTER_AUTH_SECRET. Nenhum valor foi gerado, lido, enviado ao ChatGPT ou provisionado nesta fase. A origem e as quatro flags fechadas já estão publicadas. A ausência do secret mantém a autenticação indisponível e impede o preflight de provisionamento privado.

Os comandos abaixo são **instruções para o proprietário executar em terminal privado**, sem gravação de sessão, shell tracing ou compartilhamento de tela. Não enviar arquivos/valores ao chat. Antes de executar, conferir novamente pela Cloudflare se o secret continua ausente, se o destino ainda é o Worker correto e se não existe uma chave persistente já guardada. Se existir uma chave, preservá-la: não executar o gerador nem rotacionar por conveniência. Ela protege também o MFA.

## Geração persistente sem imprimir o valor

Preferir o gerador criptográfico e armazenamento seguro do gerenciador de senhas. Se precisar de um comando reproduzível, este exemplo gera 48 bytes aleatórios com secrets, salva fora do checkout em diretório 0700/arquivo 0600 e recusa sobrescrita. Não foi executado nesta tarefa. O arquivo privado deve ser importado e copiado com segurança para o cofre do proprietário antes do provisionamento; não o colocar em Git, nuvem pública ou backups abertos.

```bash
set +x
umask 077
python3 - <<'PY'
import os, pathlib, secrets
folder = pathlib.Path.home() / '.local/share/avila-kids-private'
folder.mkdir(parents=True, exist_ok=True, mode=0o700)
if folder.is_symlink() or folder.stat().st_uid != os.getuid():
    raise SystemExit('Diretório privado inválido; nenhuma chave gerada')
os.chmod(folder, 0o700)
path = folder / 'better-auth.secret'
fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
with os.fdopen(fd, 'w') as file:
    file.write(secrets.token_urlsafe(48) + '\n')
print('Arquivo privado criado sem exibir o valor; preservar em cofre seguro.')
PY
```

O arquivo persistente é necessário porque os CLIs futuros do operador precisam da mesma chave usada pelo Worker para validar o fator criptografado. Guardar backup privado; não usar chave diferente ao retomar uma operação. Não há senha administrativa padrão neste procedimento.

## Stage oficial sem deploy

Wrangler instalado 4.164.0. `secret put/bulk` faz implantação imediata. `versions secret put/bulk` cria versão sem implantação; a versão ativa permanece igual. O comportamento foi conferido no help instalado e na [referência oficial](https://developers.cloudflare.com/workers/wrangler/commands/workers/). Não encadear `versions deploy` automaticamente.

Se a chave já estiver no gerenciador, usar entrada interativa privada:

```bash
set +x
WRANGLER_LOG_PATH=.cache/10a/secrets-staging.log node_modules/.bin/wrangler versions secret put BETTER_AUTH_SECRET --config wrangler.admin-candidate.jsonc
```

Se foi gerado o arquivo privado acima, a alternativa abaixo o envia por stdin ao comando oficial, sem colocar o valor em argumentos/env/logs do operador. **Escolher uma alternativa; não executar ambas como tentativa de rotacionar a chave.**

```bash
set +x
python3 - <<'PY'
import json, os, pathlib, stat, subprocess
path = pathlib.Path.home() / '.local/share/avila-kids-private/better-auth.secret'
info = path.lstat()
if not stat.S_ISREG(info.st_mode) or stat.S_IMODE(info.st_mode) != 0o600 or info.st_uid != os.getuid():
    raise SystemExit('Arquivo privado inválido; nenhum stage executado')
secret = path.read_text().strip()
if len(secret) < 64:
    raise SystemExit('Chave incompleta; não substituir nem imprimir')
env = dict(os.environ, WRANGLER_SEND_METRICS='false',
           WRANGLER_LOG_PATH='.cache/10a/secrets-staging.log')
subprocess.run([
    'node_modules/.bin/wrangler', 'versions', 'secret', 'bulk',
    '--config', 'wrangler.admin-candidate.jsonc',
], input=json.dumps({'BETTER_AUTH_SECRET': secret}), text=True, check=True, env=env)
PY
```

Conferir apenas ID da nova versão e presença do nome/type secret_text; nunca tentar ler o valor pela API ou imprimi-lo. Confirmar que a versão ativa não mudou, DB continua no UUID autorizado, STORE_ORIGIN é exata e AUTH_ENABLED/ADMIN_ENABLED/STORE_ENABLED/AUTH_EMAIL_ENABLED continuam false.

Uma versão com secret apenas staged não satisfaz o preflight enquanto não estiver ativa. A publicação dessa versão ainda fechada deve ser planejada com o proprietário na Fase 10B, preservando bindings e a mesma chave. Não ativar login/painel por causa do stage. Se o comando falhar, conferir o estado das versões antes de repetir; preservar o arquivo/chave existente e não gerar outro valor automaticamente.

## Primeiro administrador — fora do escopo da 10A

A Fase 10B precisa da participação privada do proprietário: aprovar o procedimento excepcional, comprovar controle independente do identificador/infraestrutura, gerar aprovação curta vinculada ao candidato e à **versão ativa então conferida**, novo backup oficial das sete migrações e token Cloudflare do operador com permissões adequadas.

Depois de publicar a chave persistente em versão ainda fechada, usar `admin:provision:operator` e `admin:bootstrap:operator` em TTY privado conforme [procedimento da Fase 09](../09/ACTIVATION_WITHOUT_DOMAIN.md). Ele inscreve/verifica TOTP, apresenta códigos somente ao proprietário, registra atestação sem alterar emailVerified, concede associação/claim uma vez e revoga sessões. Novo login senha+MFA obrigatório. Nenhum desses comandos foi executado remotamente na 10A.

Recuperação A exige TOTP e aprovação independente; recuperação B permanece bloqueada, sem reset automático de fator. Não solicitar senhas, tokens, chaves ou códigos pelo chat. Testes remotos de login/recuperação/CPU e navegador precisam de ambiente controlado e autorização posterior, antes de qualquer liberação pública. STORE_ENABLED e AUTH_EMAIL_ENABLED continuam false.
