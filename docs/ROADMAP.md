# Roadmap

| Fase | Dependências e entregas | Testes e critério de conclusão |
| --- | --- | --- |
| 1. Fundação | Nuxt, estilos, rotas provisórias, bloqueio admin, documentação | Lint, tipos, unitários e build passam; HTTP público e bloqueio admin verificados; sem credenciais ou operações fictícias |
| 2. Identidade e contratos | Arquivos originais da marca, fotos autorizadas, contato e políticas confirmados; revisar DATABASE_PLAN | Aprovação visual mobile e contraste, decisões sobre descontos/estoque registradas |
| 3a. D1 local (04B, implementado/testado) | 17 tabelas, duas migrações, tipos, biblioteca servidor isolada e testes locais | 19 grupos D1 no workerd; reaplicação, integridade, idempotência, rollback e última unidade local; sem produção |
| 3b. Banco e autenticação | Reavaliar proposta PostgreSQL para D1/SQLite, R2 e biblioteca auth; decisão e autorização explícitas; migrations revisadas, sessão SSR, MFA e auditoria | Consistência transacional/concorrência, autorização por ator/objeto, upload, expiração/revogação e CSRF; só então substituir bloqueio 503 |
| 4. Catálogo e administração | Banco seguro, categorias, produtos, variantes, SKU manual, imagens reais e estoque inicial auditado | Validação servidor, upload seguro, duplicidade de SKU, 404 real, rascunho não público, navegação teclado e mobile |
| 5. Clientes e carrinho | Catálogo publicado e auth real; conta opcional, favoritos, endereços, estado compartilhado com Pinia se necessário | Isolamento entre clientes, acessibilidade dos formulários, hidratação SSR, persistência sem dados sensíveis, carrinho revalidado no servidor |
| 6. Solicitações e reservas | Estoque transacional, descontos e regras aprovados; WhatsApp e confirmação da loja | Última unidade concorrente, idempotência, rollback, prazo de 24h, liberação/prorrogação, cupom acumulável e arredondamento |
| 7. Operação física e financeiro | Fonte única de estoque/pedidos, pagamentos e estornos auditados, despesas | Venda física simultânea à online, parcial/estorno, conciliação, relatórios por canal/período e fuso sem dupla contagem |
| 8. Preparação para produção | Fluxos anteriores aprovados, Workers validado localmente, autorização de infraestrutura/deploy | E2E em mobile/desktop, desempenho, privacidade, backup/restauração, observabilidade sem PII, rate limits, segredos e cache; deploy somente após autorização |

## Pendências conhecidas

A identidade Playful Premium e os arquivos originais estão integrados, com revisão visual em navegador ainda pendente conforme VALIDATION. A preparação Workers opt-in é a fase 04A; build Node preservado, sem provisionamento remoto. Ver [CLOUDFLARE_ARCHITECTURE.md](CLOUDFLARE_ARCHITECTURE.md).

D1 foi implementado e testado apenas localmente conforme [D1_SCHEMA.md](D1_SCHEMA.md); R2 e autenticação não foram implementados. R2 retornou 403 na inspeção remota por serviço não habilitado; não ativá-lo sem autorização. Better Auth é candidata para futura prova de conceito local, não decisão final. DATABASE_PLAN preserva a proposta histórica PostgreSQL com referência ao schema D1 atual. Há tabelas locais sem dados comerciais; fixtures apenas em banco de testes descartável. Não há pagamentos, agendamentos ou integração WhatsApp reais.

A próxima entrega deve definir auth/MFA e autorização por objeto antes de expor os serviços D1, além das políticas comerciais ainda pendentes. Validar concorrência/rollback, MFA, isolamento por objeto, backups/restauração e limites de custo antes da infraestrutura e homologação remotas. Manter o painel em 503 até verificar a cadeia servidor → persistência → permissões.


## Fase 05 — estado em 23/11/2026

A implementação local evoluiu para catálogo/solicitações comerciais, Better Auth/TOTP e serviços administrativos. O histórico acima permanece como evidência das fases anteriores. Estado atual, migrações 0003–0005, testes, arquivos e limites em [IMPLEMENTATION.md](05/IMPLEMENTATION.md); requisitos/autorização de publicação em [READINESS.md](05/READINESS.md). Painel continua HTTP 503 e homologação não foi atualizada. R2 e recuperação de senha por e-mail seguem indisponíveis.
