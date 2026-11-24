# D1 — exportação, backup e recuperação

Procedimento para `avila-kids-db`, conta `877afdf90675948785f376de59d90ad9`, UUID `0ec0119b-55c5-4f60-87d4-75b07d5c1607`. Wrangler instalado: 4.164.0. **Nenhuma restauração remota foi realizada nesta tarefa.** A autorização do Prompt 06 não inclui futura restauração destrutiva, banco remoto adicional ou contratação de backups externos.

## Antes de futuras migrações

1. Conferir `wrangler.homologacao.jsonc`: nome de Worker, conta, `database_name` e UUID precisam ser os acima. Nunca usar `api/wrangler.jsonc` para operações da loja.
2. Conferir identidade com `wrangler whoami` e metadados com `wrangler d1 info avila-kids-db --config wrangler.homologacao.jsonc`. Esses comandos não revelam tokens; não imprimir arquivos locais de credenciais.
3. Congelar/restringir escritas comerciais durante a janela de mudança. Nesta entrega AUTH_ENABLED/STORE_ENABLED já estão false e admin permanece 503, mas isso deve ser reconfirmado na versão ativa, não apenas em arquivo local.
4. Guardar hashes/nomes das migrações aplicadas, schema e contagens de domínio. Ensaiar a nova migração e seu plano de recuperação em banco local descartável com dados representativos.
5. Consultar bookmark Time Travel e exportar SQL para diretório privado ignorado pelo Git antes da alteração. A geração do export pode deixar o banco temporariamente indisponível; planejar janela adequada.
6. Conferir integridade/hash da exportação e testar restauração em local descartável. Um arquivo existir não basta para aprovar o backup. Não editar migrações históricas, não ignorar erro e não repetir gravações remotas incertas sem verificar o ledger.

## Exportação oficial

Exemplo para execução manual, com nome de arquivo novo por operação. Verificar destino e espaço local antes de executar; o SQL poderá conter dados pessoais, hashes de senha e material criptografado de autenticação quando a loja tiver dados.

```bash
mkdir -p .cache/backups
umask 077
WRANGLER_LOG_PATH=.wrangler/logs WRANGLER_SEND_METRICS=false \
node node_modules/wrangler/bin/wrangler.js d1 time-travel info avila-kids-db \
  --config wrangler.homologacao.jsonc --json

WRANGLER_LOG_PATH=.wrangler/logs WRANGLER_SEND_METRICS=false \
node node_modules/wrangler/bin/wrangler.js d1 export avila-kids-db \
  --remote --config wrangler.homologacao.jsonc \
  --output .cache/backups/avila-kids-db-ANTES-DA-MIGRACAO.sql

sha256sum .cache/backups/avila-kids-db-ANTES-DA-MIGRACAO.sql
```

Não usar somente `--no-data` quando for necessário recuperar dados. Registrar hash/tamanho, UUID, instante UTC, bookmark e lista de migrations em manifesto privado. Manter exportação fora de public/assets/Git e sem compartilhar a URL temporária assinada de download. Para cópia externa, usar destino privado e criptografia já aprovados; nenhum serviço pago foi configurado por esta tarefa.

O snapshot desta etapa foi exportado para `.cache/06/backups/avila-kids-db-post-migrations.sql`, 37.181 bytes. Hash e resultado do ensaio estão em [backup-validation.json](backup-validation.json). Arquivos de export e log local receberam permissão 0600. O arquivo e o link assinado não foram incluídos no relatório público do repositório.

## Restaurar em banco descartável local

O dump inclui schema e `d1_migrations`: não aplicar migrações antes de importá-lo no destino vazio. Usar exclusivamente `wrangler.d1.local.jsonc`, que não contém UUID remoto e tem `remote:false`. Escolher um diretório de persistência novo, diferente do desenvolvimento e dos testes existentes.

Exemplo de ensaio manual; substituir o caminho de backup por arquivo verificado e usar um diretório novo:

```bash
# Confirmar primeiro que esse diretório ainda não existe.
test ! -e .wrangler/restore-ensaio-novo

WRANGLER_LOG_PATH=.wrangler/logs WRANGLER_SEND_METRICS=false \
node node_modules/wrangler/bin/wrangler.js d1 execute DB \
  --local --config wrangler.d1.local.jsonc \
  --persist-to .wrangler/restore-ensaio-novo \
  --file .cache/backups/avila-kids-db-ANTES-DA-MIGRACAO.sql

WRANGLER_LOG_PATH=.wrangler/logs WRANGLER_SEND_METRICS=false \
node node_modules/wrangler/bin/wrangler.js d1 execute DB \
  --local --config wrangler.d1.local.jsonc \
  --persist-to .wrangler/restore-ensaio-novo \
  --command 'PRAGMA quick_check; PRAGMA foreign_key_check; SELECT name FROM d1_migrations ORDER BY id;'
```

Executar import somente se o teste de diretório ausente passar. Nunca adicionar `--remote` a esse ensaio. Depois, comparar tabelas, índices, triggers, chaves estrangeiras, contagens, totais de pedidos e reconciliação ledger/saldos/reservas contra o manifesto do snapshot; validar os fluxos pertinentes. O ensaio desta tarefa usou SQLite em memória descartável, com schema vazio, quick_check ok, FKs sem violações e cinco migrations; não foi ensaio com dados comerciais preenchidos no workerd. Uma recuperação futura com dados exige esse teste adicional.

A criação de outro D1 remoto para testar restore exige nova autorização; não foi feita. Restauração sobre `avila-kids-db` existente pode perder gravações posteriores ao snapshot e não é autorizada por este documento.

## Time Travel

Time Travel é automático no backend `production`; não requer ativação. Documentação consultada: 7 dias no Workers Free, 30 dias no Paid. A API de billing não pôde confirmar independentemente o plano atual; usar sete dias como janela conservadora até confirmação do proprietário. Histórico e restauração não têm cobrança adicional segundo a documentação. [Fonte oficial](https://developers.cloudflare.com/d1/reference/time-travel/).

Consultar bookmark não restaura o banco:

```bash
WRANGLER_LOG_PATH=.wrangler/logs WRANGLER_SEND_METRICS=false \
node node_modules/wrangler/bin/wrangler.js d1 time-travel info avila-kids-db \
  --config wrangler.homologacao.jsonc --json
```

A consulta `time-travel info` também aceita `--timestamp` UTC/RFC3339 dentro da janela. Registrar bookmark atual antes de qualquer recuperação. A CLI `time-travel restore` atua **sempre no banco remoto**, mesmo sem `--remote`: não usá-la para ensaios locais. Uma restauração real requer autorização específica, pausa de escritas, conferência independente de UUID/bookmark e decisão sobre perda/recuperação das gravações posteriores. Depois da restauração autorizada, conferir schema, ledger de migrations, integridade e dados antes de retomar tráfego. Não há comando destrutivo pronto para execução neste documento.

Rollback de código Worker não reverte D1. Restaurar o banco pode reverter schema e ledger; não reaplicar migrations automaticamente depois de uma recuperação sem verificar a compatibilidade com o código ativo. Corrigir por migração nova quando apropriado; preservar auditoria e histórico em vez de apagar dados para acomodar deploy.

## Limites e retenção

A exportação local no mesmo equipamento não protege contra perda desse equipamento. Definir retenção e cópia privada aprovadas antes de dados comerciais; não configurar serviço pago por inferência. Monitorar tamanho, franquias de leitura/escrita e janela de Time Travel. O limite Free é compartilhado com os outros projetos da conta. [Limites](https://developers.cloudflare.com/d1/platform/limits/), [preços](https://developers.cloudflare.com/d1/platform/pricing/), [importação/exportação](https://developers.cloudflare.com/d1/best-practices/import-export-data/).
