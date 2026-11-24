# Fase 05 — implementação local

Data: 23/11/2026. Trabalho no checkout existente, sem commit, push, deploy, migração remota, criação de D1 ou ativação de R2. A árvore já estava integralmente não rastreada ao iniciar; não há base Git para um diff histórico. A API acadêmica é independente e não foi integrada ao banco ou à autenticação da loja.

## Matriz de entrega

“Local” distingue a interface opt-in dos serviços executados pela suíte; não implica liberação do painel. Nenhum módulo foi publicado. A aplicação comercial completa ainda não está pronta para homologação: faltam recuperação de senha, revisão de interface/navegador e a preparação autorizada de infraestrutura.

| Funcionalidade | Implementada? | Testada? | Disponível localmente? | Pronta para homologação? | Bloqueios/dependências |
| --- | --- | --- | --- | --- | --- |
| Repositórios e serviços D1 | Sim, domínios usados abaixo | D1 real/workerd | Serviços e APIs opt-in | Condicional | DB remoto próprio e migrações autorizadas; backup/restore |
| Catálogo, categorias, busca e tamanho | Sim; somente publicados, categoria ativa, variantes ativas | D1 + HTTP SSR | Sim, `dev:commerce` | Condicional | Cadastro real; revisão visual/hidratação em navegador |
| Detalhe, tamanho/cor, disponibilidade | Sim; 404 com catálogo habilitado | D1 + HTTP SSR | Sim | Condicional | Mesmas dependências do catálogo |
| Carrinho e favoritos do dispositivo | Sim; validação do armazenamento, sem PII persistida | Unitários; integração HTTP do checkout | Sim | Condicional | Testes de clique, persistência/hidratação e responsividade no navegador |
| Cadastro, login, sessões e MFA | Sim, Better Auth 1.7.27 + TOTP/códigos de recuperação | D1 real e HTTP para cadastro/sessão | Opt-in local | Não | Recuperação de senha por e-mail, ensaio navegador e limites CPU remotos |
| Recuperação de senha por e-mail | Não; rota recusa com 503 | Recusa testada | Não | Não | Provedor/identidade de envio e testes do token de recuperação |
| Permissão administrativa e bootstrap | Sim; tabela privada + MFA por sessão; bootstrap só local | Negativos, promoção revoga sessões, MFA real | Serviços testáveis; HTTP 503 | Não | Bootstrap remoto específico do proprietário e validação completa antes de alterar guardas |
| Dashboard | Componentes, formulários e APIs preparados | Tipos/build; serviços D1; guardas HTTP | Interface bloqueada 503 | Não | Revisão funcional/visual de todas as seções, paginação administrativa, recuperação de conta |
| Produtos, variantes, SKU, preço/custo e estoque | Serviços, formulários e auditoria atômica | D1 real: validação, SKU único e projeção pública | Serviços; painel 503 | Não | Liberação administrativa; imagens reais opcionais |
| Solicitação via WhatsApp | Sim, nome/telefone, entrega/retirada, pagamento pretendido, notas e identificador | D1 + HTTP completo | Sim, com número configurado | Condicional | Número oficial e políticas de privacidade/retenção; loja precisa confirmar no painel |
| Reservas/cancelamento/prorrogação | Sim; reserva inicial 24h, prorrogação +24h limitada a 7 dias futuros, idempotência | D1 real, última unidade e rollback | Serviços; painel 503 | Condicional | Cron remoto dedicado/validado e teste de concorrência distribuída |
| Vendas presenciais e pagamento registrado | Sim, mesmo estoque; batch confirma/consome/registra pagamento; recibo simples | D1 real; repetição não duplica saída/pagamento | Serviços; painel 503 | Não | Revisão da operação pela interface, recibo e fluxo de pagamentos online |
| Clientes, endereços, pedidos e favoritos da conta | Sim; identidade vem da sessão | D1 e HTTP; endereço alheio rejeitado, pedido visitante não é apropriado por e-mail | Opt-in local | Condicional | Revisão de UX, retenção e recuperação de senha |
| Cupons e promoções | Sim; percentual/fixo, vigência, limites, canal e acúmulo configurável | D1: limite concorrente, arredondamento, pendente/consumido/liberado | Serviços; painel 503 | Condicional | Interface completa de edição; promoção de produto é global, exclusividade por canal via cupom |
| Relatórios reais | Diário/semanal/mensal, canal, produto, categoria, pagamento e movimentos | D1, drafts/cancelados não alteram receita de vendas concluídas | Serviços; painel 503 | Condicional | Categoria usa associação atual do produto; totais por peça/categoria são brutos, sem rateio de cupom/frete |
| Fotografias/R2 | Não; placeholders reais e módulo de upload indisponível | Bloqueio administrativo testado; sem teste de upload | Não | Não | Conta retorna 403/código 10042; ativação/cobrança e pipeline seguro de imagens pendentes |
| Publicação | Não executada | Homologação/configuração somente consultadas | Builds locais | Não | Autorização específica e requisitos do relatório de prontidão |

## O que foi integrado

- Consultas parametrizadas e projeção pública explícita. Nenhum endpoint público retorna custo, saldos físicos/reservados, fornecedores ou chaves privadas de imagens. Catálogo paginado em 24 produtos, ordenação estável e busca literal (sem interpolação de SQL).
- Solicitação criada em `DB.batch`, com snapshots em centavos, chave idempotente vinculada ao hash do conteúdo, itens selados e prazo de 24h. Totais enviados pelo navegador, papéis e IDs de cliente são ignorados. Duplicata com conteúdo diferente retorna 409; repetição concorrente não cria dois pedidos.
- WhatsApp é apenas um link para consulta, após persistir o rascunho. Não há callback que presuma envio, aceite, pagamento ou reserva. Não é registrado um estado fictício de mensagem enviada. Frete permanece “a combinar” até a loja informar o valor na confirmação.
- Confirmação da loja reserva por 24h; conclusão consome o mesmo ledger usado pela loja física. Cancelar libera a reserva, sem aumentar indevidamente o físico. Venda já concluída não é cancelada para devolver peças automaticamente. Estorno de dinheiro não devolve estoque: fluxo de devoluções permanece fora desta entrega.
- `expireRequests` cancela solicitações vencidas e expira reservas confirmadas pelo relógio do banco. Executa na consulta do catálogo, conta e visão administrativa; também é serviço reutilizável. Sem tráfego, a atualização de estado aguarda nova execução: antes da publicação, preparar e testar cron dedicado. Confirmar/consumir após o prazo é recusado mesmo antes da limpeza. Não foi criado cron remoto.
- Cupom permanece pendente no rascunho; trigger valida disponibilidade/limites e consome somente na confirmação, dentro da mesma transação da reserva. Cancelamento/expiração libera o uso. Limite por cliente exige identidade autenticada. Nenhuma associação automática por e-mail permite apropriar-se de pedido visitante.
- Pagamentos são registros comerciais externos, sem gateway/cartão sensível. Proteção contra pagamento acima do total, idempotência divergente e estorno acima do original. Pagamentos registrados são imutáveis; não há integração com adquirentes.
- Auditoria imutável contém ação, entidade e ator. Produtos/categorias/variantes/estoque/cupons/pedidos/pagamentos usam batch com auditoria. Metadados não carregam senhas, tokens ou corpos completos. Expiração automática aparece no histórico de estados.

## Autenticação e autorização

Better Auth cria hashes scrypt, sessões persistidas e cookies HttpOnly/SameSite=Lax, com Secure no HTTPS. A exceção de HTTP é exclusivamente para o loopback de desenvolvimento. Não há cache de sessão no cookie. Sessões duram uma hora. Mutação exige origem exata configurada e JSON; leitura do corpo é limitada a 16 KiB reais no stream, inclusive sem Content-Length. O servidor mantém rate limit em D1, usando somente `CF-Connecting-IP` como header confiável de IP no Worker. Em loopback, clientes compartilham o contador.

`AUTH_ENABLED` e `STORE_ENABLED` são opt-ins exclusivos do servidor e falham fechados sem DB/configuração. Não existe flag pública para liberar administração. As guardas HTTP e Vue permanecem 503 para `/admin` e `/api/admin`, inclusive variações de caminho cobertas pelos testes existentes. Os endpoints administrativos ainda verificam sessão, associação privada e prova de MFA, mesmo atrás da guarda 503.

A promoção a administrador exige TOTP verificado no banco e revoga todas as sessões anteriores. Somente uma verificação real bem-sucedida de TOTP/código de recuperação cria prova por sessão, com validade de uma hora. Um booleano de MFA no usuário não basta. Administrador não pode desabilitar MFA pelo endpoint. Roles enviados no cadastro não criam associação administrativa.

Códigos de recuperação são gerados/protegidos pelo Better Auth e seu uso único foi testado. **Isso não é recuperação de senha por e-mail.** Não foi configurado provedor nem fingido envio: `/request-password-reset` e rotas não autorizadas recusam com 503. Administração não deve ser liberada com essa pendência.

## Execução local

```bash
npm run check
npm run test:d1
npm run check:cloudflare
npm run test:commerce:http
npm run build:cloudflare
npm run dev:commerce
```

`dev:commerce` usa o build Workers existente e configura DB exclusivamente local, sem ID remoto. Aplica migrações no emulador `.wrangler/avila-d1`, que começa vazio, sem seeds comerciais. A configuração temporária e o secret criptográfico são gravados em `.cache/commerce/`, ignorada pelo Git; arquivos de secret têm permissão 0600. Serve somente em `127.0.0.1:8790`. Não expor esse servidor de desenvolvimento na Internet.

Para testar cadastro/MFA: `AVILA_LOCAL_AUTH=true npm run dev:commerce`. Para pedidos, fornecer o número oficial por variável local `AVILA_LOCAL_WHATSAPP_PHONE` em E.164, somente dígitos com 55. A variável vazia mantém a solicitação indisponível. O script lê variáveis do processo; `.env.example` é documentação, não contém credenciais nem é carregado como configuração automática do script.

Bootstrap local sem senha padrão:

1. Habilitar autenticação somente no ambiente local; o proprietário cria a conta com a própria senha pela tela `/cadastro`.
2. Na conta, ativar autenticador, verificar TOTP e guardar os códigos de recuperação fora do navegador.
3. Obter o ID do usuário no D1 local de forma privada. `npm run admin:grant:local -- USER_ID` insere associação privada apenas no emulador. O script valida o ID, não recebe senha e não aceita `--remote`.
4. O banco exige MFA verificado, audita o bootstrap e revoga as sessões. Fazer novo login com TOTP. O painel continua 503; o comando não remove guardas.
5. Bootstrap remoto exige autorização própria, ID de banco da loja conferido e procedimento equivalente revisado; não reutilizar o banco acadêmico nem fornecer senha/token no chat ou em argumento de terminal.

## Migrações e dependências

Existentes `0001_initial_schema.sql` e `0002_stock_invariants.sql` foram preservadas. Novas:

- `0003_commerce.sql`: custo privado, opções de cupom, solicitações seladas, rate limit, consumo/liberação segura de cupons e restrições de pagamentos.
- `0004_auth.sql`: seis tabelas Better Auth, associação administrativa privada, prova de MFA por sessão e favoritos por cliente. Datas do adapter SQLite são TEXT ISO UTC; datas comerciais continuam Unix INTEGER.
- `0005_reservation_extension.sql`: substitui as duas triggers necessárias para permitir prorrogação controlada, mantendo identidade/itens imutáveis e atualização atômica de todas as reservas.

São 28 tabelas de domínio STRICT, além das tabelas internas D1/migrations. Nenhuma migração remota foi aplicada. A suíte aplica/reaplica as cinco migrações num banco novo descartável. Upgrade com dados reais, backup/restauração e implantação remota continuam pendentes.

Única dependência direta acrescentada: **better-auth 1.7.27**, versão exata; dependências transitivas registradas no package-lock. Sem Pinia, outro banco, SDK Supabase ou framework novo. O npm disponível foi 12.2.3, fora do intervalo declarado 11.x; a instalação funcionou com aviso. Revalidar `npm ci` em Node 24/npm 11 antes da publicação. Não foi usado `audit fix --force`.

## Validação e limites

- `npm run check`: lint, TypeScript, **48 testes unitários** e build SSR Node aprovados.
- `npm run test:d1`: **37 grupos** em D1/workerd real: 19 existentes de estoque/schema, 11 comerciais e 7 de autenticação. Inclui concorrência local na última unidade, rollback, chave idempotente, consumo concorrente de cupom, prorrogação, isolamento de cliente e códigos de recuperação.
- `npm run check:cloudflare`: build Workers + smoke existentes aprovados; 13 rotas públicas, 30 requisições administrativas, 404, SSR/assets, cache privado e isolamento das dez imagens demonstrativas.
- `npm run test:commerce:http`: build Nitro real → APIs → D1 emulado. Confere catálogo, detalhe SSR e 404, dados privados ausentes, CSRF, 16 KiB, idempotência, WhatsApp em draft, cadastro/sessão/cookie, vínculo por sessão, isolamento de pedido visitante e logout. Credenciais/fixtures são descartadas com o banco. Não abre/envia WhatsApp.
- `npm --prefix api test`: testes da API independente preservados e executados separadamente.
- `npm audit --json` e `npm audit --omit=dev --json`: **8 moderadas, zero altas/críticas**, propagadas de um aviso minimatch/globparts pela cadeia de build Nuxt/Nitro/archiver/readdir-glob. Relatórios íntegros em `audit.json` e `audit-production.json`; não são oito falhas independentes. A presença no audit omit=dev não prova alcançabilidade no Worker. Não foi feito downgrade/force sugerido pelo audit.
- Acesso ao navegador tentou inventário e recebeu **“The browser access host is unavailable”**. Não foram aprovados cliques, hidratação real, console, teclado, responsividade ou screenshots em 390×680/desktop. SSR e JS emitido não equivalem a teste de hidratação.
- Concorrência foi verificada em chamadas D1 sobrepostas num workerd local. Isso não valida múltiplos isolates/regiões, carga, read replicas ou limites de CPU/latência/contadores em produção.
- Falhas encontradas e corrigidas: rede npm restrita; bind loopback bloqueado na sandbox (testes locais executados com permissão); datas ISO exigidas pelo adapter Better Auth em vez de INTEGER; precedência de erro de pagamento preservando as FKs anteriores; APIs com corpo limitado preservando HTTP 413; captura de contexto Nuxt para favoritos e login após awaits.
- R2 retornou HTTP 403, código 10042, pedindo habilitação. Não foi ativado. Sem bucket, uploads, processamento de originais/variantes, antivírus ou associação de fotos foram declarados concluídos. Os cartões reais usam placeholder.

## Arquivos desta implementação

Criados:

- `shared/types/{commerce,account}.ts`, `shared/utils/cart.ts`.
- `server/database/migrations/000{3_commerce,4_auth,5_reservation_extension}.sql`.
- `server/repositories/catalog.ts`.
- `server/services/{validation,orders,store-context,auth,customer,identity-context,admin}.ts`.
- `server/api/catalog/{index,categories}.get.ts`, `server/api/store/{config.get,requests.post}.ts`.
- `server/api/auth/[...path].ts`; `server/api/account/index.{get,patch}.ts`, `addresses.post.ts`, `addresses/[id].delete.ts`, `favorites.put.ts`.
- `server/api/admin/{index.get,action.post}.ts`, `receipt/[id].get.ts`.
- `app/composables/useShopping.ts`, `app/plugins/shopping.client.ts`, `app/utils/money.ts`.
- `app/components/{CatalogCard,AccountAuthForm,AdminRecordForm,AdminDataTable,AdminWorkspace}.vue`.
- `scripts/{commerce-local,admin-grant-local}.mjs`.
- `tests/d1/{commerce,auth}.mjs`, `tests/unit/commerce.test.ts`, `tests/commerce-http.mjs`.
- `docs/05/{IMPLEMENTATION,READINESS}.md`, relatórios de auditoria e `validation.json`.

Modificados:

- `app/pages/{index,carrinho,categorias,favoritos,entrar,cadastro}.vue`, `app/pages/produtos/{index,[slug]}.vue`, `app/pages/minha-conta/{index,enderecos,pedidos}.vue`, `app/pages/admin/[[...path]].vue`.
- `app/components/SearchField.vue`, `app/assets/css/main.css` (somente estilos de formulário/estado).
- `tests/d1/{suite,worker}.mjs` (preservados os testes; assertions de contagem atualizadas para cinco migrações/28 tabelas).
- `wrangler.d1.local.jsonc`, `server/types/d1.generated.d.ts`, `package.json`, `package-lock.json`, `.env.example`, `README.md` e notas de estado em `docs/{ARCHITECTURE,D1_SCHEMA,ROADMAP,VALIDATION}.md`.

Preservados: API acadêmica `api/`; migrações 0001/0002; serviços/repositórios de estoque originais; ambas as guardas administrativas; configs de Worker principal/homologação; wrapper público; imagens/marca/demonstração originais; todos os testes anteriores. Nenhum commit ou push executado.
