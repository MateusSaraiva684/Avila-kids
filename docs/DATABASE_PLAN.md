# Plano de dados — D1 local e referência funcional anterior

A Fase 04B implementou e testou exclusivamente em D1 local o schema de 17 tabelas e as invariantes descritas em [D1_SCHEMA.md](D1_SCHEMA.md). SQL executável em `server/database/migrations/`, com duas migrações; nenhum banco remoto foi criado ou alterado. Centavos INTEGER, timestamps Unix UTC, STRICT/FKs/CHECKs, ledger e transições atômicas substituem nesta implementação as premissas PostgreSQL. RLS, `auth.users`, `timestamptz` e locks `SELECT FOR UPDATE` abaixo **não são mecanismos D1**.

O conteúdo a seguir preserva a proposta funcional original, não representa SQL aplicado nem garantias já implementadas. Relação N:N de categorias, favoritos, promoções completas, permissões, gateways, estornos acumulados e políticas comerciais ainda precisam de decisão/implementação. O estado atual e seus limites estão em D1_SCHEMA; as telas continuam sem dados de banco.

## Referência histórica PostgreSQL/Supabase

# Plano de banco de dados — sem recursos criados

Este documento é uma proposta para revisão. Não contém migrações executadas. IDs UUID, datas `timestamptz` em UTC e valores monetários em centavos inteiros (BRL). Quantidades inteiras não negativas; correções de inventário usam movimentos com sinal. `created_at`/`updated_at` quando aplicáveis; chaves estrangeiras explícitas e índices em FKs e filtros frequentes. Histórico comercial não deve desaparecer com exclusão de cadastro.

## Entidades e relacionamentos

| Entidade proposta | Relações e restrições |
| --- | --- |
| `categories` | Slug único, nome, ativo; hierarquia opcional, sem ciclos caso adotada |
| `products` | Slug único, nome, descrição, status rascunho/publicado/arquivado, preço base >= 0; sem estoque agregado mutável |
| `product_categories` | N:N produto/categoria, par único |
| `product_variants` | N:1 produto; cor e tamanho obrigatórios; combinação única por produto; SKU manual obrigatório globalmente único após normalização; preço opcional >= 0 e estado ativo |
| `product_images` | N:1 produto, variação opcional do mesmo produto; chave Storage, texto alternativo e ordem; sem URLs arbitrárias aceitas do navegador |
| `inventory_balances` | 1:1 variação; físico e reservado >= 0; reservado <= físico; saldo disponível = físico − reservado |
| `inventory_movements` | N:1 variação; entrada, venda, devolução ou ajuste; quantidade, motivo, autor, pedido/venda relacionado e chave idempotente única; imutável, correção por movimento compensatório |
| `customers` | Identidade comercial; `auth_user_id` opcional e único para cadastro, ligado a `auth.users`; convidado pode comprar sem conta; não unir pessoas automaticamente por e-mail |
| `customer_addresses` | N:1 cliente; RLS por proprietário, dados mínimos; endereço de pedido fica como snapshot independente |
| `favorites` | Par cliente/produto único, somente proprietário |
| `orders` | Cliente opcional, contato mínimo do convidado, canal `online`/`physical`, moeda BRL, totais >= 0, status, prazo de solicitação e identificador público não enumerável; chave idempotente para criação |
| `order_items` | N:1 pedido, N:1 variação; quantidade > 0; snapshots de SKU, nome, cor, tamanho, preço e descontos; não recalcular histórico a partir de produto atual |
| `stock_reservations` | Pedido/itens/variação, quantidade > 0, estado ativo/consumido/liberado/expirado, vencimento, confirmação e autor; no máximo uma reserva ativa por item |
| `physical_sales` | 1:1 pedido de canal físico; operador e data; usa os mesmos itens, pagamentos e estoque, sem segundo livro de vendas |
| `payments` | N:1 pedido; valor > 0, método, estado pendente/confirmado/estornado, referência externa única quando existir; sem armazenamento de dados de cartão |
| `payment_refunds` | N:1 pagamento; valor > 0, motivo e idempotência; soma de estornos não pode exceder confirmado |
| `coupons` | Código normalizado único, tipo percentual/fixo, limite de desconto, validade, mínimo, limites de uso; percentual entre 0 e 100; acesso público não revela regras internas/uso |
| `promotions` | Tipo, valor, vigência e prioridade; vínculos N:N com produtos/categorias; produto sem alvo explícito não recebe desconto |
| `order_discounts` | Pedido/item, origem cupom/promoção, regra e valor congelados; rastreio da composição do preço |
| `coupon_redemptions` | Cupom/pedido, par único, estado pendente/consumido/liberado; limites aplicados atomicamente; política de uso de convidado precisa ser definida |
| `expenses` | Valor > 0, competência, pagamento, categoria e descrição mínima; administrador, sem exposição ao cliente |
| `admin_memberships` | `auth.users` único, papel e estado; schema privado; alteração somente por processo privilegiado auditado |
| `audit_events` | Ator, ação, recurso, instante e request ID; imutável para operadores; campos alterados permitidos, sem segredos ou PII desnecessária |

## Estoque compartilhado e concorrência

Um único saldo por variação atende os dois canais. Carrinho e solicitação online **não reservam**. A loja confirma a solicitação dentro de transação que bloqueia os saldos afetados em ordem determinística, verifica prazo e disponibilidade e cria reservas. Duas confirmações concorrentes nunca podem reservar a mesma última unidade.

Entrada aumenta físico. Confirmação aumenta reservado sem alterar físico. Pagamento/venda confirmada consome a reserva e reduz físico uma única vez, registrando movimento. Cancelamento/expiração reduz reservado, sem alterar físico. Venda presencial pode consumir saldo disponível atomicamente, sem ultrapassar reservas online; devolução deve especificar se a peça retorna ao estoque vendável. Ajuste que reduziria físico abaixo do reservado exige resolução explícita, nunca saldo negativo silencioso.

Saldos e livro de movimentos precisam ser reconciliáveis; atualização de um sem o outro é proibida. Reservas têm trilha própria; entradas/saídas físicas têm movimentos. Usar constraints e transações, não apenas validação de interface. Evitar deletar variações referenciadas: arquivar.

## Pedidos, reservas e prazos

- Solicitação `pending_confirmation` vence 24 horas após criação. Não afeta estoque.
- Confirmação válida antes do vencimento cria reserva `awaiting_payment`, por 24 horas a partir da confirmação.
- Administrador com MFA pode prorrogar reserva ativa com novo prazo futuro, motivo e auditoria. A política para reabrir reserva já expirada requer nova verificação de estoque.
- Pagamento confirmado antes do vencimento consome reserva e muda pedido para `paid`; separação/conclusão não altera estoque novamente.
- Cancelamento ou expiração libera reserva uma única vez. Pagamento tardio exige tratamento administrativo, sem recriar estoque automaticamente.
- Registrar transições permitidas e bloquear combinações inconsistentes. Tarefa agendada busca vencidos; cada transação verifica `expires_at` usando relógio do banco, mesmo se a tarefa atrasar.
- Expiração, confirmação, pagamento e webhook futuro devem ser idempotentes. Corridas entre pagamento e expiração usam os mesmos locks; testar rollback e retries.
- Convidados não podem consultar pedidos pelo simples ID, telefone ou e-mail. Futuro acesso exige token restrito, expirável e armazenado como hash, ou outro mecanismo validado.

## Promoções, cupons e pagamentos

Promoção e cupom são acumuláveis. Proposta a confirmar: preço base → promoções elegíveis conforme prioridade explícita → um cupom sobre subtotal já promocional. Definir arredondamento em centavos por item, rateio de desconto fixo, limite de 100%, tratamento de frete e política de múltiplas promoções antes da implementação. Nenhum total pode ser negativo. Guardar base, descontos e total líquido nos itens/pedido para auditoria e devolução proporcional.

Validar vigência e limites no servidor e na transação. Solicitações não podem consumir permanentemente limite de cupom; definir em qual transição o uso fica reservado/consumido e liberá-lo na expiração. Pagamentos parciais, estornos e confirmação manual devem manter total recebido líquido verificável; não marcar pago só porque existe um registro de pagamento. Finalização WhatsApp cria solicitação, não comprova pagamento ou disponibilidade.

Financeiro deriva receita de pagamentos confirmados líquidos de estornos e despesas por competência/caixa definidos explicitamente. Gráficos por período e canal consultam a fonte única, sem somar `orders` e `physical_sales` como vendas distintas. Usar UTC e converter para o fuso comercial ao definir períodos.

## Políticas e proteção previstas

RLS habilitado em todas as tabelas expostas. Público lê apenas categorias/produtos/variantes/imagens publicados, sem custos, clientes ou saldos internos. Cliente lê sua identidade, endereços, favoritos e pedidos associados ao próprio `auth.uid()`. Escritas críticas de preço, estoque, pagamento e estado de pedido passam por operação transacional autorizada. Cliente nunca altera status ou vínculo de proprietário livremente.

Administrador depende de associação privada ativa e MFA `aal2`; aplicar também no banco e Storage, não só nas páginas. Auditoria não aceita UPDATE/DELETE comuns. Views precisam respeitar RLS (`security_invoker`) ou permanecer privadas. Despesas e permissões não têm leitura pública. Separar concessões SQL de políticas RLS; testar anon, cliente A, cliente B, administrador sem MFA e administrador com MFA. Chaves privilegiadas apenas no servidor e somente onde indispensáveis.

Antes de criar banco: revisar privacidade/retenção, política de descontos, normalização de SKU, taxonomia de tamanhos, cancelamentos, pagamentos parciais, vínculo de compra convidada à conta, perdas/devoluções e permissões administrativas. Nenhum SQL foi executado nesta fase.
