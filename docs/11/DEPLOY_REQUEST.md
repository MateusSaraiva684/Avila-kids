# Autorização consolidada — Fase 11

Autorização consolidada recebida do proprietário em 27/11/2026. A instrução posterior determina manter STORE_ENABLED=false até confirmar o acesso administrativo real com MFA. Não é necessária outra autorização para as operações abaixo.

Escopo concreto:

1. Reconfirmar por leitura o Worker `avila-kids-homologacao`, a conta `877afdf90675948785f376de59d90ad9`, a versão ativa, DB `avila-kids-db` / `0ec0119b-55c5-4f60-87d4-75b07d5c1607`, integridade e bindings, sem acessar valores de secrets. Se o estado divergir materialmente do relatório, interromper a operação para avaliar.
2. Exportar novo backup oficial do D1 imediatamente antes da migração, para diretório privado fora do checkout, permissão 0600; restaurar em SQLite descartável e conferir integridade e as sete migrações. Não imprimir conteúdo, URLs de exportação ou dados privados.
3. Aplicar exclusivamente a nova `0008_single_owner_store.sql`. Conferir oito migrações, integridade e ausência de mudança nos dados anteriores. Sem apagar banco/tabelas/históricos ou restaurar backup destrutivamente.
4. Publicar o build local validado neste mesmo Worker, usando `wrangler.owner-ready.jsonc`, preservando DB, ASSETS, origem e o `BETTER_AUTH_SECRET` existente. Ativar `AUTH_ENABLED` e `ADMIN_ENABLED`; manter `STORE_ENABLED=false` e `AUTH_EMAIL_ENABLED=false`. Após confirmar o proprietário acessando o painel com MFA, ativar STORE_ENABLED e conferir o comércio público. Sem modificar outros Workers/bancos, DNS, plano, R2 ou serviços pagos.
5. Conferir versão/tráfego/bindings e HTTP público. Administração anônima deve ser recusada; não executar provisionamento pela automação nem usar credenciais do proprietário. O proprietário cria sua conta com `npm run admin:create` no terminal privado; esse comando faz novo backup próprio e confirma a associação/auditoria. Ele conclui o TOTP no navegador, sem enviar senha, URI ou códigos ao chat.
6. Conferir somente estado não sensível da criação/MFA/auditoria/revogação. Medir login real por telemetria sem corpo/cookies/credenciais. Não afirmar compatibilidade com Free antes dessa medição. Se surgirem falhas de autenticação ou limites de recursos, fechar novamente as flags neste Worker, preservando dados e chave; sem reduzir hash, contratar serviços ou tentar criar segunda conta.

O proprietário autoriza o conjunto uma única vez. Não serão solicitados documentos, operador independente ou arquivos de aprovação. Suas credenciais, TOTP e confirmação de destino permanecem privados. A autorização de publicação não substitui a entrada privada no comando nem prova que a conta já existe.
