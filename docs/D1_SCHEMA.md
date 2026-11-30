## Fase 15 — identificação e snapshots de compartilhamento

Migração incremental 0011: códigos sequenciais imutáveis por pedido, slugs de peças e rótulos de cupom imutáveis, dimensões opcionais das imagens legadas. Onze migrações e 42 tabelas de domínio STRICT. UUIDs, snapshots financeiros e os dez registros anteriores de migração preservados; códigos não autorizam acesso. Backup antes/depois restaurado, com 21 tabelas comparadas. [Relatório e testes](15/REPORT.md).

## Fase 14 — operação unificada

Migração 0010 incremental: revisão, estoque baixo por produto e notas internas em `products`; operações idempotentes em `product_edit_operations`; rascunhos automáticos em `product_drafts`. Produto/variações/movimentações/auditoria são gravados em batch transacional. Dez migrações e 39 tabelas de domínio STRICT, com dados anteriores preservados. [Relatório, evidências e limitações](14/REPORT.md). As seções abaixo são históricas.

## Fase 13 — referências Cloudinary

Migração incremental 0009 reaproveita `product_images` e adiciona metadados Cloudinary opcionais. `image_uploads` registra intenções/associação/exclusão e permite retomar falhas; não há imagens em BLOB/Base64. O cadastro legado `product_public_images` é preservado. Banco com nove migrações e 37 tabelas de domínio STRICT. [Relatório e limites](13/REPORT.md). As seções abaixo são históricas.

## Schema remoto — Fase 10A

0007 aplicada exclusivamente ao avila-kids-db após backup validado. Local e remoto: sete migrações, 31 tabelas de domínio STRICT, 59 triggers, 26 índices explícitos e integridade aprovada. Sem dados de domínio ou administrador. [Comparação completa](10a/schema-comparison.json), [relatório](10a/REPORT.md).

## Schema preparado — Fase 09

Local: sete migrações, 31 tabelas de domínio STRICT, 59 triggers e 26 índices explícitos. 0007 adiciona atestação privada e comandos efêmeros de operador (vazios após commit). Remoto: seis migrações/29 tabelas, sem mudança nesta fase. 0001–0006 preservadas; 0007 depende de nova autorização. [Evidência](09/local-schema.json), [relatório](09/REPORT.md).

## Estado remoto — Fase 08

A migração 0006 foi aplicada ao D1 avila-kids-db após backup validado: seis migrações, 29 tabelas de domínio STRICT, 53 triggers, 26 índices explícitos; sem dados de domínio. [Comparação completa](08/schema-comparison.json) e [relatório](08/REPORT.md). As contagens anteriores abaixo descrevem as respectivas fases históricas.

# D1 local — Fase 04B

Implementado e testado em 17/11/2026, usando Wrangler 4.164.0 / workerd 1.20261117.1. Schema e invariantes locais; **não é liberação de produção ou implementação de checkout/pagamentos/autenticação**. Não foram consultados bancos remotos, usados identificadores reais, criados recursos Cloudflare ou alterada a API acadêmica. Sem novas dependências.

## Configuração e comandos

`wrangler.d1.local.jsonc` é separado de `wrangler.jsonc` e do build Nuxt. Um binding `DB`, database_name `avila-kids-local`, remote false e migrations_dir `server/database/migrations`. `database_id` foi omitido: o schema do Wrangler instalado o declara opcional, e as execuções locais sem ID foram validadas. Nenhum ID remoto fictício. Workers.dev e preview URLs estão desabilitados; a configuração é de testes/desenvolvimento e não deve ser publicada. Não possui domínios, rotas ou scripts de deploy.

```bash
npm run db:types          # tipos oficiais gerados; logs dentro de .wrangler/
npm run db:migrate:local  # migrations apply DB --local; estado .wrangler/avila-d1
npm run test:d1           # banco NOVO descartável, aplica/reaplica e executa a suíte no workerd
npm run check
npm run check:cloudflare
```

Os wrappers não aceitam opções de execução remota ou configuração alternativa. Migrações e consultas CLI usam explicitamente --local. O Worker de teste usa wrangler dev --local e loopback, sem recursos remotos. O teste escolhe porta livre, remove somente seu armazenamento e encerra somente seu próprio processo; não altera o banco local de desenvolvimento. O dev Nuxt e o preview Workers principal continuam sem binding D1, sem dados nas telas. O único banco lógico da loja configurado é local; cada execução da suíte usa uma instância descartável isolada desse mesmo schema.

Migrações executadas: `0001_initial_schema.sql` (17 tabelas/índices) e `0002_stock_invariants.sql` (triggers). Wrangler mantém d1_migrations. A segunda aplicação do processo não reexecuta SQL já registrado. Não se usa CREATE TABLE IF NOT EXISTS para mascarar drift; editar migração aplicada não é estratégia de upgrade. Próximas mudanças requerem novo arquivo numerado, revisão e teste de upgrade/backup. Não há seeds nas migrações.

## Modelo e restrições

IDs de domínio TEXT estáveis, fornecidos pelo servidor (UUID para movimentos do serviço), sem dependência de auth.users. Timestamps Unix INTEGER em UTC, defaults pelo banco. Valores monetários INTEGER em centavos BRL, não negativos e limitados a 2 bilhões por campo/total; quantidades e multiplicações limitadas para evitar overflow. Tabelas STRICT rejeitam valores fracionários em colunas inteiras. IDs de pedido não constituem autorização de consulta.

| Tabela | Relacionamentos e invariantes principais |
| --- | --- |
| categories | Nome obrigatório, slug único, status ativo/arquivado e exclusão lógica |
| products | Categoria obrigatória N:1; nome/descrição, slug único, preço base/promocional <= base, rascunho/publicado/arquivado, exclusão lógica |
| product_variants | Produto N:1; SKU ASCII A–Z/0–9/_/- normalizado e único; tamanho/cor únicos por produto sem distinção de caixa; preço opcional, status/exclusão lógica |
| product_images | Produto e variação opcional pertencente ao mesmo produto por FK composta; chave de objeto R2 futura, MIME/tamanho/dimensões/alt/ordem/status; nenhum binário, upload ou bucket |
| inventory_balances | 1:1 variação; físico, reservado e disponível gerado; físico/reservado não negativos, reservado <= físico |
| inventory_movements | Ledger imutável, deltas físico/reservado, origem, referência, motivo, ator opcional e chave idempotente única; no máximo um início e um encerramento por reserva |
| stock_reservations | Uma por item; variação/quantidade coerentes; ativa/consumida/liberada/expirada, prazo e identidade imutáveis |
| customers | Nome e contatos opcionais mínimos; auth_subject futuro opcional/único, sem autenticação ou união automática por e-mail; exclusão lógica |
| customer_addresses | Cliente N:1; endereço mínimo BR, CEP de oito dígitos, exclusão lógica |
| orders | Cliente opcional; canal online/physical; retirada/entrega; snapshot de endereço opcional; moeda BRL, totais, chave idempotente única e prazo de reserva |
| order_items | Pedido/variação N:1; quantidade e snapshots de SKU/nome/tamanho/cor/preço/desconto; total calculado; uma linha por variação/pedido |
| order_status_history | Transições geradas por trigger, ator opcional, UTC; sem UPDATE/DELETE |
| payment_records | Registro comercial de pagamento/estorno, método/status/valor e idempotência; estorno referencia pagamento do mesmo pedido por FK composta; sem PAN/CVV/gateway |
| expenses | Valor positivo, categoria/descrição mínima, competência/status e pagamento coerente quando pago |
| coupons | Código normalizado/único; percentual 1–100 ou fixo positivo; vigência ordenada, mínimo, limites positivos de uso e status |
| coupon_redemptions | Cupom/pedido, par único, valor positivo e estado pendente/consumido/liberado |
| audit_logs | Entidade/ação/ID, ator opcional, UTC; JSON pequeno com chaves permitidas, sem UPDATE/DELETE |

Uma categoria por produto nesta versão, sem hierarquia. A proposta PostgreSQL N:N é referência funcional futura, não SQL ativo. Índices cobrem FKs e consultas por categoria/status, pedidos por cliente/canal/tempo, reservas por status/vencimento, movimentos por variação/tempo, histórico, pagamentos, despesas e auditoria. Índices UNIQUE compostos cobrem prefixos produto/pedido/cupom; não duplicar índices desnecessariamente.

O subtotal do pedido é a soma dos totais de itens já descontados; discount_cents do pedido é desconto adicional, com frete separado. Confirmação verifica essa soma; preço do catálogo não recalcula o histórico. Após confirmação, itens e valores comerciais ficam congelados. Snapshot de entrega evita depender do endereço atual do cliente, mas sua validação completa ainda é responsabilidade de uma futura entrada autorizada.

Descrição dos relacionamentos:

```mermaid
erDiagram
  categories ||--o{ products : organiza
  products ||--o{ product_variants : possui
  products ||--o{ product_images : ilustra
  product_variants ||--|| inventory_balances : saldo
  product_variants ||--o{ inventory_movements : livro
  customers o|--o{ orders : realiza
  customers ||--o{ customer_addresses : possui
  orders ||--o{ order_items : contem
  orders ||--o{ order_status_history : registra
  order_items ||--o| stock_reservations : reserva
  stock_reservations o|--o{ inventory_movements : gera
  orders ||--o{ payment_records : registra
  orders ||--o{ coupon_redemptions : utiliza
  coupons ||--o{ coupon_redemptions : referencia
```

## Estoque e transações exercitadas

Físico é a quantidade vendável existente; reservado é a parte comprometida; disponível = físico − reservado. Novo SKU recebe saldo zero. Somente movimentos alteram saldo; escrita direta que não reconcilia com o ledger é rejeitada. Entradas/ajustes são movimentos explícitos, com limites e idempotência; não há operação pública de ajuste.

| Operação | Efeito atômico |
| --- | --- |
| Entrada/ajuste | Insere movimento, faz UPDATE condicional do saldo e exige changes() = 1; saldo insuficiente/ausente gera RAISE(ABORT) |
| draft → confirmed | Verifica itens, totais, disponibilidade de catálogo e prazo futuro; cria todas as reservas e movimentos +reservado em uma instrução com triggers |
| confirmed → fulfilled | Exige reservas ativas não vencidas; consome todas, reduz físico e reservado uma vez e registra histórico |
| draft/confirmed → cancelled | Libera reservas ativas sem aumentar físico; repetição não gera movimentos novos |
| confirmed → expired | Exige vencimento pelo relógio do banco; libera reservado uma vez |
| Venda física imediata | Biblioteca reserva e consome via DB.batch com as mesmas regras do canal online; qualquer falha reverte o batch |

Estados iguais repetidos não repetem triggers de transição. Transições inversas/terminais inválidas falham. A chave idempotente de movimento repetida com o mesmo conteúdo não duplica; se reutilizada com payload diferente, falha. Não há SELECT de saldo seguido por UPDATE independente. A comparação de estoque acontece no UPDATE da própria instrução, no banco.

**UPDATE com zero linhas não causa rollback sozinho.** O trigger verifica changes() e levanta erro; falha no segundo item desfez a reserva do primeiro, ledger, estado confirmado e histórico. Foi exercitado também rollback de DB.batch após confirmação já executada, provocando falha real de CHECK numa instrução posterior. Não se abriram transações BEGIN/COMMIT interativas no binding D1.

Físico e reservado são reconciliados contra a soma dos movimentos; reserva ativa é reconciliada no teste final. Movimentos/reservas/histórico não são apagados para corrigir erros: regras de compensação/devolução após venda ainda precisam ser definidas. Cancelar pedido fulfilled é rejeitado e não devolve peça automaticamente.

**Concorrência comprovada somente no cenário local exercitado:** duas chamadas D1 reais sobrepostas com Promise.allSettled, uma online e outra física, disputaram a última unidade. Houve um sucesso e uma rejeição, uma única saída, saldo zero e pedido perdedor em draft. Não foram mocks nem SQLite de Node. Isso não comprova carga distribuída, múltiplos isolates, replicas/read-after-write, retries de rede, latência de produção ou interleavings entre todos os workflows. Não se declara a concorrência de todo o comércio resolvida.

## Integração servidor e segurança

- `server/database/d1.ts`: helper lê event.context.cloudflare.env.DB, conforme Nitro 2; falha se ausente. Não usa runtimeConfig.public, tokens ou conexão HTTP ao banco.
- `server/types/d1.generated.d.ts`: gerado pelo Wrangler a partir da configuração local e do workerd, incluindo D1Database e AvilaD1Bindings. Não editar manualmente; regenerar quando config/runtime mudar. ESLint ignora somente esse artefato gerado; TypeScript verifica os consumidores servidor.
- `server/repositories/inventory.ts`: prepared statements; sem interpolação de SQL fornecido pelo cliente.
- `server/services/inventory.ts`: entradas/ajustes e transições, usados pela suíte; sem handler Nuxt ou conexão com telas. Recebem binding da requisição, sem singleton global de I/O.
- `tests/d1/worker.mjs` e `suite.mjs`: harness separado, acessível só no servidor loopback explicitamente iniciado para testes; /run-tests não é uma rota da loja nem endpoint comercial. Seus erros detalhados são diagnóstico local, não resposta da aplicação Nuxt.

D1 não tem a RLS Supabase. O serviço não substitui autorização: nenhuma rota deve chamá-lo antes de sessão, papel, MFA, CSRF/origem e validação por objeto. O bloqueio admin HTTP 503 permanece intacto. SQL administrativo é uma fronteira de confiança: triggers não protegem contra alguém privilegiado que altere o schema, desative constraints ou use formas de escrita não suportadas. Não usar INSERT OR REPLACE como estratégia de atualização de histórico. O helper de contexto foi verificado pelo TypeScript; não houve conexão D1 através de uma rota Nitro, pois essa integração de endpoint permanece desativada nesta fase.

Audit permite apenas changed_fields, reason_code, operation_id e channel no JSON; essa allowlist não detecta automaticamente um segredo colocado dentro de um valor permitido. Chamadores futuros devem usar códigos/valores controlados e nunca registrar tokens, senhas, corpos de request, fotos ou dados de cartão. Ator/ref de autenticação são apenas campos opcionais, sem usuários/administradores criados. Retenção, anonimização e exclusão lógica precisam de política LGPD antes de dados reais.

## Resultados e limites

[Resultados da suíte local](d1/validation-local.json): **19 grupos aprovados**, incluindo migrações em vazio/reaplicação, STRICT/FKs, catálogo/variantes, SKU, dinheiro, imagens/relacionamentos, múltiplos itens, histórico de preços, estoque inválido, idempotência, excesso de reserva, cancelamento, última unidade concorrente, falhas parciais, canais, expiração real, financeiro/cupons, auditoria e reconciliação. Os dados fictícios existiram somente no banco descartável, removido ao final.

Banco persistente local: duas migrações aplicadas/reaplicadas, sem catálogo, pedidos, clientes ou movimentos. Foreign key check vazio e quick_check ok. Uma tentativa inicial de PRAGMA integrity_check foi recusada por SQLITE_AUTH; o teste foi corrigido para o quick_check suportado e toda a suíte foi reexecutada. Não se contornaram as proteções do D1.

`npm run check`: aprovado, 37 unitários existentes, lint/types e build Node inicial 3,73s e final 4,04s, após regenerar tipos. `npm run check:cloudflare`: aprovado, build 5,53s, runtime workerd real, 13 rotas públicas/cliente, 30 requisições admin 503 e 404; SSR, 16 assets/MIME/bytes, erros sem detalhes internos, no-store e exclusão das dez imagens demo. O preview da loja não ganhou binding DB. Logs em .cache/d1-04b e estado local ignorado em .wrangler.

Limites explícitos:

- A confirmação e o consumo são mecanismos de estoque locais, não confirmação de pagamento ou autorização de venda. fulfilled representa consumo de estoque no protótipo; liquidação financeira e estados comerciais finais não foram implementados. Contato de convidado, política de 24h/prorrogação, devoluções, pagamentos parciais/estornos acumulados, contabilidade e limites atômicos de cupons permanecem planejados.
- Os limites/validades básicos de cupons são CHECKs/colunas; não há serviço de resgate funcional que garanta limite global/por cliente sob concorrência. Registros financeiros não integram banco/gateway, não determinam automaticamente estado do pedido e não garantem soma de estornos.
- A reconciliação de saldo na trigger soma o ledger por SKU: robustez local foi priorizada, sem benchmark de escala/limite de instruções D1. Medir custo antes de produção e revisar otimização sem perder atomicidade.
- Horário de expiração usa o relógio D1, mas não há cron/agendamento; operação expire explícita é exercitada. Não há reabertura/extensão de reserva.
- Backups/restauração, upgrades com dados reais e proteção por ator não foram exercitados. Migração inicial não equivale a plano de evolução e recuperação aprovado.
- As ressalvas 04A-S (58 alertas completos/46 omit=dev e peer crossws/H3) permanecem; nenhuma dependência foi alterada ou audit reexecutado nesta etapa.
- Navegador/hidratação continuam pendentes do ambiente anterior; HTTP/SSR não equivalem a teste visual.

Próximas decisões: auth/MFA e autorização dos serviços, R2 com originais/variantes e reconciliação D1/R2, políticas comerciais pendentes, carga/retries e backup/restauração local antes de qualquer infraestrutura remota autorizada. Não liberar dashboard ou conectar dados às telas nesta entrega.

## Fontes

- [D1 local](https://developers.cloudflare.com/d1/best-practices/local-development/)
- [Migrações oficiais](https://developers.cloudflare.com/d1/reference/migrations/)
- [Binding e batch](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- [PRAGMAs D1](https://developers.cloudflare.com/d1/sql-api/sql-statements/)
- [Foreign keys D1](https://developers.cloudflare.com/d1/sql-api/foreign-keys/)
- [Triggers SQLite e RAISE](https://www.sqlite.org/lang_createtrigger.html)
- Schema de configuração do Wrangler 4.164.0 instalado: database_id opcional; execução sem ID comprovada localmente.


## Fase 05 — estado em 23/11/2026

A implementação local evoluiu para catálogo/solicitações comerciais, Better Auth/TOTP e serviços administrativos. O histórico acima permanece como evidência das fases anteriores. Estado atual, migrações 0003–0005, testes, arquivos e limites em [IMPLEMENTATION.md](05/IMPLEMENTATION.md); requisitos/autorização de publicação em [READINESS.md](05/READINESS.md). Painel continua HTTP 503 e homologação não foi atualizada. R2 e recuperação de senha por e-mail seguem indisponíveis.


## Prompt 06 — D1 remoto conectado em 23/11/2026

Criado um único D1 exclusivo `avila-kids-db`, UUID `0ec0119b-55c5-4f60-87d4-75b07d5c1607`, com cinco migrações registradas, 28 tabelas STRICT vazias, 48 triggers e 25 índices explícitos. Schema remoto corresponde ao local; FKs habilitadas/sem violações e quick_check ok. Somente `avila-kids-homologacao` foi atualizado, versão `c12dc36a-49bb-43dc-ab44-52bc213324f0`, com DB correto e AUTH_ENABLED/STORE_ENABLED false. Admin permanece 503; configurações e testes de desenvolvimento continuam exclusivamente locais. Nenhuma alteração em bancos/Workers acadêmicos, R2, DNS ou cobrança. Sem commit/push.

Check com 60 unitários, 37 grupos D1, smoke Workers e fluxo HTTP comercial local aprovados; configuração exata e URL pública verificadas, incluindo 19 assets idênticos. Banco permanece vazio após testes online. Backup exportado e ensaiado em SQLite descartável; Time Travel disponível, sem restore remoto. Leitura independente de billing retornou 403; limites Free conservadores foram usados. Detalhes, limitações e evidências em [REPORT.md](06/REPORT.md); procedimento em [BACKUP_RECOVERY.md](06/BACKUP_RECOVERY.md).


## Prompt 07 — preparação administrativa local

Recuperação Better Auth com token de 15 minutos, transportador de e-mail desacoplado, verificação de e-mail, bootstrap de uso único e guarda administrativa por ADMIN_ENABLED foram implementados/testados localmente. AUTH_ENABLED passou a independer de STORE_ENABLED, permitindo ensaiar administração sem liberar comércio. Ausência/valor inválido de ADMIN_ENABLED mantém 503; ativação local exige sessão, papel privado, e-mail verificado e MFA por sessão no servidor.

Migração nova 0006 somente nos emuladores: 29 tabelas STRICT/53 triggers/26 índices explícitos, com singleton de bootstrap e defesa de revogação em alterações de senha. Remoto continua com cinco migrações, 28 tabelas, zero contas e AUTH_ENABLED/STORE_ENABLED false. Nenhuma migração/deploy/secret/administrador remoto foi criado. Relatório, testes e requisitos de provedor/ativação em [docs/07/REPORT.md](07/REPORT.md) e [ACTIVATION.md](07/ACTIVATION.md). Hidratação/mobile/desktop não aprovados por indisponibilidade do navegador; 75 unitários, 45 grupos D1 e o ensaio HTTP do painel foram executados localmente.
