# Primeira conta real — execução no terminal privado

Verificação atual: versão **9b68df8f-f0f3-40bc-81b5-0f0e88323ad6**, 100% do tráfego; BETTER_AUTH_SECRET presente como secret_text, sem leitura do valor; DB **avila-kids-db / 0ec0119b-55c5-4f60-87d4-75b07d5c1607**, conta **877afdf90675948785f376de59d90ad9**. Origem exata e quatro flags false. Sete migrações, 31 tabelas de domínio, 59 triggers, 26 índices; quick_check ok, FKs habilitadas/sem violações. **Zero usuários, administradores, claims, atestações, comandos e registros de provisionamento.** [Evidência sem dados pessoais](readiness.json).

A aceitação geral já está registrada; não repeti-la. Ainda é necessário o registro privado da aprovação **desta ação/candidato/versão**, com evidências independentes reais. Nada abaixo foi executado em seu nome. Não alterar código de autenticação, publicar versões ou ativar flags.

## 1. Operador e comprovação real

O backup usa a sessão autenticada do Wrangler. O CLI de provisionamento **não reutiliza automaticamente o login OAuth do Wrangler**: ele solicita em entrada oculta um **API token pessoal de usuário Cloudflare** e verifica GET /user/tokens/verify. Não usar BETTER_AUTH_SECRET, Global API Key, token Access ou senha Cloudflare nesse campo. O token deve permitir D1 Edit e Workers Scripts Read na conta acima, para consultar DB/settings/deployments e executar a operação D1. Restringir recursos à conta correta. Não fornecer o token ao assistente, em argv ou em arquivo de aprovação. Um token account-owned usa mecanismo de verificação diferente e não deve ser presumido compatível com este CLI.

Fora do chat, o operador autorizado deve verificar: controle atual da caixa postal real do candidato, vínculo da pessoa ao projeto por outro canal independente previamente estabelecido e controle administrativo da conta Cloudflare correta. Conhecer o e-mail, ter um arquivo ou possuir o token não comprova sozinho todos esses controles. Se o procedimento independente não foi realizado satisfatoriamente, **parar aqui**. O assistente não recebeu evidências privadas e não declara esses controles concluídos.

Guardar dois registros privados reais, fora do checkout/cofre com acesso restrito, modo 0600:

- Registro da comprovação: quem verificou, quando, canais independentes usados, candidato exato, controle do identificador e da infraestrutura; referências suficientes para auditoria, sem senhas/cookies/tokens/URI TOTP.
- Aprovação operacional do proprietário: ação **provision**, identificador real do candidato, banco/conta/Worker, versão acima, autorização concreta da criação sem e-mail verificado artificialmente, escopo e data. Para bootstrap, emitir outro registro que autorize **bootstrap** do ID real retornado, inscrição TOTP, guarda dos códigos e promoção única. Não usar apenas o aceite geral como se ele identificasse o candidato.

O helper documental abaixo calcula hashes desses registros; **não verifica sua veracidade**, não os fabrica e não altera permissões para fazê-los parecer válidos. Confirmações no terminal devem corresponder às verificações que efetivamente ocorreram. A aprovação perde validade em até 15 minutos.

## 2. Preparar backup e JSON, sem executar provisionamento

Executar este bloco **somente no terminal privado do proprietário**, da raiz `/home/mateus/Projetos/avila-kids`. Ele pede e-mail/ID/referências/caminhos em entrada oculta; nunca pede senha, token ou chave. Usa apenas export oficial remoto e consultas SELECT/PRAGMA no SQLite descartável; a única escrita real de conta continuará sendo o CLI existente. Não executar pelo terminal do assistente nem enviar a saída privada ao chat.

Para a primeira execução, escolher `provision`. No diretório, pressionar Enter usa `~/.local/share/avila-kids-private/primeiro-admin/provision`; também é possível escolher um **diretório novo absoluto fora do repositório**. O bloco recusa sobrescrita; imprime somente o comando final com caminhos locais. O backup é gerado agora, não copiado de uma fase anterior. Logs de disco Wrangler são desativados e sua saída é capturada em memória para não registrar identidade ou link assinado do export.

```bash
set +x
umask 077
python3 - <<'PY'
import datetime as dt, getpass, hashlib, json, os, pathlib
import re, shlex, sqlite3, stat, subprocess, sys, uuid

if not sys.stdin.isatty():
    # stdin contém o heredoc; getpass usa /dev/tty para todas as entradas privadas.
    try:
        fd = os.open('/dev/tty', os.O_RDWR)
        try:
            if not os.isatty(fd):
                raise OSError('Terminal não interativo')
        finally:
            os.close(fd)
    except OSError:
        raise SystemExit('Exige terminal privado real; não usar automação do assistente.')

cwd = pathlib.Path.cwd().resolve()
account = '877afdf90675948785f376de59d90ad9'
database = '0ec0119b-55c5-4f60-87d4-75b07d5c1607'
worker = 'avila-kids-homologacao'
version = '9b68df8f-f0f3-40bc-81b5-0f0e88323ad6'
config = json.loads((cwd / 'wrangler.admin-candidate.jsonc').read_text())
if config['account_id'] != account or config['name'] != worker or config['d1_databases'][0]['database_id'] != database:
    raise SystemExit('Configuração de destino divergente.')

def ask(label):
    return getpass.getpass(label + ': ')

def private_record(label):
    value = pathlib.Path(ask(label)).expanduser()
    if not value.is_absolute():
        raise SystemExit('Usar caminho absoluto privado.')
    info = value.lstat()
    resolved = value.resolve()
    if not stat.S_ISREG(info.st_mode) or stat.S_IMODE(info.st_mode) != 0o600 or info.st_uid != os.getuid() or resolved.is_relative_to(cwd):
        raise SystemExit('Registro deve ser real, do operador, 0600 e fora do checkout, sem symlink.')
    data = value.read_bytes()
    if not data.strip():
        raise SystemExit('Registro privado vazio não é evidência.')
    return hashlib.sha256(data).hexdigest()

action = ask('Ação: provision ou bootstrap').strip()
if action not in ('provision', 'bootstrap'):
    raise SystemExit('Ação inválida.')
identity = ask('E-mail comprovado (provision) ou ID real retornado (bootstrap)').strip()
if action == 'provision':
    identity = identity.lower()
    if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', identity):
        raise SystemExit('Identificador inválido.')
    subject = hashlib.sha256(identity.encode()).hexdigest()
else:
    if not re.fullmatch(r'[a-zA-Z0-9_-]{1,128}', identity):
        raise SystemExit('ID inválido.')
    subject = identity
evidence = private_record('Caminho do registro REAL de comprovação independente')
owner_record = private_record('Caminho da aprovação REAL desta ação/candidato/versão')
operator = ask('Referência operacional real, sem espaços (não token)')
if not re.fullmatch(r'[a-zA-Z0-9:_-]{1,128}', operator):
    raise SystemExit('Referência inválida.')
if ask('Somente após verificar controles independentes, digite CONTROLES_VERIFICADOS') != 'CONTROLES_VERIFICADOS':
    raise SystemExit('Sem confirmação; nenhuma operação preparada.')
if ask('Confirme a operação concreta digitando AUTORIZO_' + action.upper()) != 'AUTORIZO_' + action.upper():
    raise SystemExit('Operação não autorizada.')

folder_text = ask('Diretório NOVO absoluto privado; Enter usa ~/.local/share/avila-kids-private/primeiro-admin/' + action)
folder_input = pathlib.Path(folder_text).expanduser() if folder_text else pathlib.Path.home() / '.local/share/avila-kids-private/primeiro-admin' / action
if not folder_input.is_absolute() or folder_input.resolve().is_relative_to(cwd):
    raise SystemExit('Diretório precisa estar fora do checkout.')
folder_input.mkdir(parents=True, mode=0o700, exist_ok=False)
folder = folder_input.resolve()
os.chmod(folder, 0o700)
backup = folder / ('backup-' + action + '.sql')
approval_path = folder / ('aprovacao-' + action + '.json')
env = dict(os.environ, CI='true', WRANGLER_SEND_METRICS='false', WRANGLER_WRITE_LOGS='false')

def wrangler(args):
    result = subprocess.run(['node_modules/.bin/wrangler', *args], env=env, capture_output=True, text=True)
    if result.returncode:
        raise SystemExit('Wrangler recusou a operação. Nenhuma aprovação emitida; não imprimir saída privada nem repetir provisionamento cegamente.')
    return result.stdout

if account not in wrangler(['whoami']):
    raise SystemExit('Sessão Wrangler sem a conta autorizada.')
wrangler(['d1', 'export', 'avila-kids-db', '--remote', '--config', 'wrangler.admin-candidate.jsonc', '--output', str(backup)])
os.chmod(backup, 0o600)
backup_created = dt.datetime.now(dt.timezone.utc)
data = backup.read_bytes()
db = sqlite3.connect(':memory:')
try:
    db.executescript(data.decode())
    if db.execute('PRAGMA quick_check').fetchone()[0] != 'ok' or db.execute('PRAGMA foreign_key_check').fetchall():
        raise SystemExit('Backup sem integridade; parar.')
    local_migrations = sorted((cwd / 'server/database/migrations').glob('*.sql'))
    names = [row[0] for row in db.execute('SELECT name FROM d1_migrations ORDER BY id')]
    if len(names) != 7 or names != [p.name for p in local_migrations]:
        raise SystemExit('Histórico divergente.')
    if db.execute('SELECT count(*) FROM admin_memberships').fetchone()[0] or db.execute('SELECT count(*) FROM admin_bootstrap_claims').fetchone()[0]:
        raise SystemExit('Administrador/claim já existe: não repetir bootstrap ou criar outra conta.')
    if action == 'provision':
        if db.execute('SELECT count(*) FROM auth_user').fetchone()[0] or db.execute("SELECT count(*) FROM audit_logs WHERE id='admin:operator-provision'").fetchone()[0]:
            raise SystemExit('Conta/provisionamento já existe: parar e conferir o estado, sem criar segunda conta.')
    else:
        if db.execute("SELECT count(*) FROM audit_logs WHERE id='admin:operator-provision' AND entity_id=?", (subject,)).fetchone()[0] != 1 or db.execute('SELECT count(*) FROM auth_user WHERE id=?', (subject,)).fetchone()[0] != 1:
            raise SystemExit('ID não corresponde ao candidato provisionado; parar.')
finally:
    db.close()
issued = dt.datetime.now(dt.timezone.utc)
if (issued - backup_created).total_seconds() >= 900:
    raise SystemExit('Backup expirou; não emitir aprovação.')
payload = {
    'action': action, 'subject': subject, 'accountId': account,
    'databaseId': database, 'worker': worker, 'expectedVersionId': version,
    'method': 'independent-mailbox-and-cloudflare-control-v1',
    'ownerApproved': True, 'infrastructureConfirmed': True,
    'operatorRef': operator, 'approvalId': str(uuid.uuid4()),
    'evidenceSha256': evidence, 'ownerApprovalSha256': owner_record,
    'issuedAt': issued.isoformat(), 'expiresAt': (issued + dt.timedelta(minutes=15)).isoformat(),
    'backupSha256': hashlib.sha256(data).hexdigest(), 'backupCreatedAt': backup_created.isoformat(),
}
with os.fdopen(os.open(approval_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), 'w') as file:
    json.dump(payload, file, indent=2)
command = ['npm', 'run', 'admin:' + action + ':operator', '--', '--approval', str(approval_path), '--backup', str(backup), '--remote']
print('Backup oficial validado; aprovação emitida após suas confirmações. Executar em seguida neste terminal privado, sem redirecionar:')
print(shlex.join(command))
PY
```

O código acima é apenas preparação documental privada: não foi executado pelo assistente e não comprova os registros que você selecionar. Antes de usar, o operador deve revisar se eles autorizam efetivamente a ação/candidato/versão. Se qualquer verificação falhar, não usar aprovação incompleta. Se a versão ativa mudar, o CLI bloqueará a escrita: solicitar nova conferência e aprovação, não trocar o ID para passar a validação sem revisão.

## 3. Comando definitivo de provisionamento

O bloco imprime o comando **com os caminhos absolutos reais que você escolheu**. Se usou o diretório padrão, o comando definitivo é:

```bash
AVILA_PRIVATE_OPERATION="$HOME/.local/share/avila-kids-private/primeiro-admin/provision"
npm run admin:provision:operator -- --approval "$AVILA_PRIVATE_OPERATION/aprovacao-provision.json" --backup "$AVILA_PRIVATE_OPERATION/backup-provision.sql" --remote
```

Se escolheu outro diretório, usar o comando real emitido pelo bloco. Executar somente após o bloco confirmar o backup validado e emitir a aprovação real válida. Ele pedirá confirmação do banco, API token pessoal, e-mail real, nome e senha forte com confirmação. Tudo no seu TTY; senha 16–128 caracteres, sem senha em texto no D1. BETTER_AUTH_SECRET não é solicitado para criar a conta; será necessário no bootstrap. Não redirecionar stdout/stderr, usar tee ou compartilhar saída. Guardar apenas no cofre o ID do candidato retornado.

**Depois, informar ao assistente somente “provisionamento executado” ou “houve erro”, sem colar output.** O assistente conferirá contagens/auditoria por leitura. Se houver erro, não repetir, criar segunda conta ou apagar auditoria: primeiro conferir se o INSERT foi efetivado apesar de falha de resposta.

## 4. Somente após confirmar a conta: bootstrap

Não executar agora em sequência automática. Primeiro confirmar remotamente um usuário, um registro admin:operator-provision e zero admins/claims. O proprietário/operador identifica no canal privado o ID retornado e prepara a aprovação operacional real **bootstrap** desse ID.

Executar novamente o bloco do item 2, escolhendo bootstrap e um diretório novo; ele gera outro backup oficial, confere o candidato e emite aprovação de validade curta. O comando real impresso terá a forma:

```bash
npm run admin:bootstrap:operator -- --approval /NOVO_DIRETORIO_PRIVADO/aprovacao-bootstrap.json --backup /NOVO_DIRETORIO_PRIVADO/backup-bootstrap.sql --remote
```

Usar a mesma chave persistente do Worker, senha do candidato e autenticador no terminal privado. O plugin Better Auth inscreve/exige TOTP real; a URI e os códigos aparecem somente para você. Guardar os códigos em cofre fora do navegador e confirmar isso no terminal. O bootstrap cria atestação imutável, associação/claim únicos, audita e revoga sessões anteriores; emailVerified não é marcado artificialmente.

Informar somente “bootstrap executado” ou “houve erro”, sem ID pessoal/códigos/URI/saída. Depois serão conferidos por leitura: uma associação e claim vinculados ao candidato/auditoria, fator verificado, registros de auditoria, zero sessões anteriores e nenhum envelope de comando persistido. A inspeção de segredos/códigos/hashes não é necessária. Novo login senha+MFA é exigido; com flags false, isso não autoriza abrir o painel nem comprova um teste HTTP remoto de autenticação.

## Estado desta entrega

Chave confirmada por presença, sem valor lido. Nenhuma conta criada pelo assistente, nenhuma aprovação operacional ou evidência fabricada e nenhum bootstrap executado. Código funcional/configurações/flags não foram modificados; sem deploy, commit ou push. A aceitação geral anterior permanece válida. Este é o ponto de interação privada exigido pelo procedimento existente, não uma declaração de provisionamento concluído.
