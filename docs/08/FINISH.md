# Conclusão da configuração — pendente, sem ativação nesta etapa

O D1 já tem as seis migrações: **não reaplicar a operação 0006 por SQL avulso**. Conta `877afdf90675948785f376de59d90ad9`, Worker `avila-kids-homologacao`, D1 `avila-kids-db` / `0ec0119b-55c5-4f60-87d4-75b07d5c1607`. Antes de qualquer operação futura, reconferir esses destinos e a versão ativa. O relatório 07 é histórico: sua pendência de migração foi resolvida na Fase 08.

## O que o proprietário precisa fornecer fora do chat

No Resend, escolher domínio de sua titularidade e remetente real, concluir a verificação de envio e autorizar eventuais alterações DNS separadamente. O código exige que o domínio do remetente corresponda exatamente ao domínio retornado pela API; não presume correspondência por domínio pai. A credencial deve permitir GET /domains/{id} e POST /emails; chave restrita somente a envio não basta se impedir a consulta. Registrar ID do domínio e remetente em configuração privada do operador. Confirmar custo/capacidade antes de contratar algo. Não usar workers.dev como remetente.

Gerar BETTER_AUTH_SECRET forte uma única vez no gerenciador de senhas (pelo menos 32 bytes aleatórios; recomendado 48), guardar backup seguro e preservar seu valor entre versões. MFA usa criptografia dependente dessa chave: não rotacionar por conveniência. Guardar RESEND_API_KEY no mesmo canal privado. Não colar senha, chave, link de recuperação, URI TOTP ou códigos no chat. Não salvar secrets em arquivos do checkout, mesmo ignorados, nem usar NUXT_PUBLIC_*.

Vars de servidor para uma futura versão controlada: STORE_ORIGIN com a origem HTTPS exata da homologação, AUTH_EMAIL_PROVIDER=resend, AUTH_EMAIL_ENABLED=true apenas com serviço operacional, AUTH_EMAIL_FROM e RESEND_DOMAIN_ID reais. Manter AUTH_ENABLED=false, ADMIN_ENABLED=false e STORE_ENABLED=false durante preparação. As vars de e-mail não substituem a aprovação por entrega e recuperação reais.

## Secrets: preparar versão sem publicar

Wrangler instalado 4.164.0. `wrangler secret put` e `secret bulk` fazem deploy; não usá-los para preparação silenciosa. `versions secret bulk` cria uma versão **sem implantação** e preserva secrets omitidos; não enviar null. Conferir o comportamento novamente se atualizar CLI. [Referência oficial](https://developers.cloudflare.com/workers/wrangler/commands/workers/).

O exemplo abaixo é para terminal privado interativo do operador **somente após ter as credenciais reais**, sem gravação de valores em arquivo, argumentos CLI ou variáveis públicas. Ele lê os valores existentes do gerenciador de senhas por entrada oculta. Não foi executado nesta fase. Não fazer screen recording/debug shell (`set -x`) e não capturar stdin. Nunca imprimir o payload.

```bash
set +x
python3 - <<'PY'
import getpass, json, os, subprocess
payload = {
    'BETTER_AUTH_SECRET': getpass.getpass('Secret forte já salvo no gerenciador: '),
    'RESEND_API_KEY': getpass.getpass('Chave real do Resend: '),
}
if len(payload['BETTER_AUTH_SECRET']) < 32 or not payload['RESEND_API_KEY']:
    raise SystemExit('Credenciais incompletas; nenhuma operação executada')
env = dict(os.environ, WRANGLER_SEND_METRICS='false',
           WRANGLER_LOG_PATH='.cache/08/secrets-staging.log')
subprocess.run([
    'node_modules/.bin/wrangler', 'versions', 'secret', 'bulk',
    '--config', 'wrangler.homologacao.jsonc',
], input=json.dumps(payload), text=True, check=True, env=env)
PY
```

Confirmar no retorno apenas ID da nova versão/nome dos bindings, nunca valores. Conferir que o deployment ativo continua igual. Isso prepara secrets, **não publica código nem habilita autenticação**. A etapa não deve ser seguida automaticamente por versions deploy. Vars e código finais precisam ser preparados/conferidos em conjunto posteriormente; revisar preservação de todos os bindings e secrets antes da versão candidata.

## Conta real e bootstrap privado

AUTH_ENABLED público permanece false enquanto não houver recuperação operacional, testes remotos e conta verificada. Para superar essa dependência, é necessário primeiro definir um canal de inscrição/teste **privado e restrito ao proprietário**, usando a aplicação existente e o mesmo DB autorizado. Eventual proteção externa/configuração de preview precisa de plano e autorização próprios; nenhuma foi criada aqui. Não abrir cadastro público, alterar emailVerified por SQL ou importar fixtures como atalho.

Nesse canal, o proprietário cria sua senha, recebe/verifica o e-mail real, inscreve e confirma TOTP e guarda os códigos fora do navegador. Validar envio real e recuperação, tokens inválidos/expirados/usados, revogação de sessões, cookies HTTPS e consumo de CPU/memória. Identificar inequivocamente o ID interno dessa conta por canal privado e confirmar titularidade com o proprietário, sem publicar dados pessoais.

Antes da promoção, fazer novo backup oficial validado e conferir por consulta parametrizada: candidato existente, emailVerified=1, twoFactorEnabled=1, auth_two_factor.verified=1, zero admin_memberships e zero admin_bootstrap_claims. Não selecionar password, secret, tokens ou cookies. A escrita do operador deve ser uma única query D1 parametrizada:

```sql
INSERT INTO admin_bootstrap_claims(singleton,user_id,actor_ref) VALUES(1,?,?);
```

Enviar os dois parâmetros privados pelo mecanismo de query da API D1, sempre com conta/UUID conferidos; não interpolar valores em SQL/argumentos de shell. O trigger recusa candidato inválido/repetição, cria a associação privada, audita e revoga sessões (incluindo prova MFA vinculada à sessão). Conferir pós-condições por contagens, não expor identificadores pessoais no relatório. O script `admin:grant:local` continua **somente local**: não adulterar sua proteção para apontar ao remoto.

Exigir novo login com senha e TOTP após promoção; provar visitante 401/redirecionamento, cliente 403, negação sem MFA, administrador com MFA 200, sessão expirada 401, papel revogado 403 e origem inválida 403. Antes da ativação, admin público continua 503. A confirmação só por flags no Vue é insuficiente: APIs e SSR devem usar autorização do servidor.

## Verificação e pacote local seguros

```bash
npm run check
npm run test:d1
npm run check:cloudflare
npm run test:commerce:http
AVILA_PROFILE_AUTH=true AVILA_PROFILE_OUTPUT=.cache/08/auth-runtime-resources.json npm run test:admin:http
WRANGLER_LOG_PATH=.cache/08/wrangler-dry-run.log node_modules/.bin/wrangler deploy --dry-run --strict --no-autoconfig --config wrangler.homologacao.jsonc --outdir .cache/08/package --metafile .cache/08/bundle-meta.json
```

Esses comandos executam testes locais/pacote, sem deploy. A medição local é CPU/RSS do processo workerd com resolução de 10 ms e **não** aprova o limite remoto. Não reduzir hashing ou mudar plano automaticamente. Validar navegador mobile/desktop quando houver ferramenta disponível.

Somente depois de todos os requisitos, revisar nova versão com recuperação operacional e conta real pronta; planejar publicação de código e ativação como operações distintas. Não executar deploy com a configuração atual presumindo que ela ativa o painel: ela mantém AUTH_ENABLED/STORE_ENABLED false e ADMIN_ENABLED ausente. STORE_ENABLED deve continuar false em todas as versões desta fase; sem checkout ou pagamentos. Após futura liberação controlada, reconferir versão, bindings, flags e HTTP pela URL real. Não existe comando único seguro que substitua essas pendências externas.
