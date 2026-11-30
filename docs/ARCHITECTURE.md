## Fase 15 publicada

Códigos comerciais, resumo WhatsApp persistido, Open Graph SSR e cartões/busca/cópia de pedidos publicados no Worker existente. Onze migrações; 106 testes unitários, 87 grupos D1, testes HTTP/Chromium locais e 57 verificações HTTP remotas. Backup e preservação de conta/MFA/estoque/pedidos conferidos. [Relatório atual, evidências e limites](15/REPORT.md). As seções abaixo são históricas.

## Estado atual — Fase 14

O cadastro rápido usa APIs administrativas com MFA/CSRF, batch D1 para produto/variações/estoque e ledger de idempotência. Upload continua direto e assinado no Cloudinary, com preparação automática de rascunho; rascunhos abandonados são arquivados e auditados pela manutenção existente. Playwright/Chromium é ferramenta somente de desenvolvimento; não entra no Worker. [Relatório, evidências e limitações](14/REPORT.md). As seções abaixo são históricas.

## Estado atual — Fase 13

Nuxt/Vue/TypeScript no Worker existente e D1 para os dados; Cloudinary exclusivamente para fotografias, por upload assinado direto do navegador. O Worker gera parâmetros/IDs, verifica assinatura de resposta e consulta os metadados por API autenticada antes de persistir referências em `product_images`. `image_uploads` registra falhas parciais, intenções, exclusão e limpeza diária; fotos legadas por URL continuam compatíveis. Não há armazenamento de imagens em R2/KV/Supabase nem arquivos transportados pelo Worker no fluxo normal.

Comércio e WhatsApp ativos; administrador com Better Auth/MFA e e-mails desativados. [Implementação, validações e limites](13/REPORT.md). As seções anteriores abaixo registram decisões históricas, superadas quando divergirem deste estado.

## Infraestrutura — Fase 10A

Schema remoto agora inclui 0007 e corresponde ao local; Worker atualizado com o artefato validado, mantendo acesso desativado e nenhum administrador. Origem publicada exata; secret persistente ainda requer ação privada do proprietário. Arquitetura funcional preservada. [Estado atual](10a/REPORT.md).

## Atualização — Fase 09

Administração sem domínio/e-mail preparada por CLI privado autenticado na Cloudflare, com comprovação excepcional separada de emailVerified e recuperação com TOTP. Escritas críticas de uma instrução SQL com triggers; sem endpoints públicos de operador ou lote REST de escrita. Migração 0007 somente local, remoto preservado. [Arquitetura e condições](09/ACTIVATION_WITHOUT_DOMAIN.md).

## Atualização de infraestrutura — Fase 08

O remoto incorpora a migração 0006 e suas garantias de bootstrap/recuperação. Código do Worker e flags preservados: nenhum fluxo de auth/admin foi ativado. Resend e conta real do proprietário continuam pendentes. [Estado e limitações](08/REPORT.md).

# Arquitetura

## Estado atual

Um projeto Nuxt 4 com Vue 3, Composition API (`script setup`) e TypeScript estrito. O diretório `app/` segue as convenções do Nuxt 4; `server/` abriga código Nitro exclusivo do servidor. A fundação não depende de contas externas.

## Responsabilidades

- `app/pages`: rotas e metadados, sem regras comerciais. Páginas provisórias declaram recursos indisponíveis.
- `app/layouts`: navegação pública responsiva e navegação interna do cliente; o sublayout `account` fica dentro do layout público.
- `app/components`: primitivas visuais usadas pelas páginas. Tokens de cor e espaçamento em CSS/Tailwind. Tipografia de sistema, sem fontes externas. Links e controles têm foco visível, alvos com ao menos 44px, rótulos associados, anúncio de rotas e redução de movimento. `UiStatus` suporta carregamento e estado vazio; o indicador Nuxt acompanha navegação.
- `app/middleware`: guarda de navegação complementar, sem representar autenticação.
- `server/middleware`: recusa HTTP 503 para `/admin` e `/api/admin`, inclusive subcaminhos. Respostas administrativas não são armazenáveis. Não existe endpoint de negócio.
- `shared/utils`: somente funções puras sem segredos. Testes unitários cobrem limites de caminho.

Serviços de domínio, repositórios, tipos de banco, composables e stores serão criados com seu primeiro consumidor real. Pinia somente quando carrinho/favoritos exigirem estado compartilhado; não duplicar estado remoto em stores sem necessidade.

## Camada visual

A interface Playful Premium usa os tokens existentes com Nunito local licenciada, sem fontes remotas na navegação. Componentes de banner, cartões de produto, categorias, placeholders de mídia e navegação mobile ficam em `app/components/`. Os cartões são exclusivamente reservas visuais, sem dados comerciais inventados. A busca e o WhatsApp permanecem desabilitados e explicados. A identidade administrativa aparece no componente `AdminUnavailable`, consumido pela tela de erro 503, sem rota de dashboard liberada. Ver [design system](DESIGN_SYSTEM.md).

## Renderização

SSR padrão para páginas públicas e futuras fichas de produtos, favorecendo conteúdo inicial em dispositivos móveis e indexação. Dados reais serão obtidos no servidor com `useAsyncData`/`useFetch` quando houver integração. Cache público só poderá conter catálogo publicado; sessões, contas, preços personalizados e administração exigirão isolamento e `no-store`. Conta e administração já têm regras de cache restritivas. Evitar pré-renderizar conteúdo privado.

## Fronteiras de segurança

Hoje o painel está indisponível, não autenticado artificialmente. Não basta remover a guarda Vue para liberar o servidor. O bloqueio HTTP só deverá ser substituído após autenticação real, autorização, MFA e testes negativos.

A proposta original abaixo descreve a alternativa Supabase/PostgreSQL. Ela permanece histórica, sem implementação; D1 não oferece RLS/roles/MFA Supabase. O plano Cloudflare posterior exige reavaliar essas garantias, conforme [CLOUDFLARE_ARCHITECTURE.md](CLOUDFLARE_ARCHITECTURE.md).

No futuro, caso seja escolhida a alternativa Supabase:

1. Validar sessão real no servidor em cada operação protegida; não confiar em estado do navegador nem em identidade enviada no corpo.
2. Cliente acessa somente seus recursos; administrador precisa associação explícita em tabela privada de permissões e nível MFA `aal2`. Não usar `user_metadata` editável para autorização. Considerar revogação e atualização de claims em operações sensíveis.
3. Validar entradas, limites, tipos, preços, cupons e estoque no servidor. Nunca aceitar total calculado pelo navegador como autoridade.
4. Aplicar RLS nas tabelas expostas e políticas de propriedade, papel e MFA. Permissão SQL e RLS são controles separados. Privilégios mínimos; leitura anônima só do catálogo publicado.
5. Usar cookies e fluxo SSR oficiais do Supabase; proteger mutações por método, origem/CSRF, rate limits e autorização por objeto. Esses controles ainda não estão implementados porque não há mutações.
6. Registrar auditoria de ações administrativas sem tokens, senhas, dados de pagamento ou corpos completos de requisição. Minimizar dados pessoais e definir retenção antes da produção.

## Proposta original de integração com Supabase (não implementada)

PostgreSQL será a fonte única para estoque físico e online. Auth cuidará de identidade e MFA; Storage terá políticas próprias e limites de upload, MIME e tamanho. Fotos públicas apenas de produtos publicados; comprovantes, se necessários, privados com acesso restrito. Chaves secretas/`service_role` nunca em `runtimeConfig.public`, assets, `shared/`, logs ou variáveis `NUXT_PUBLIC_*`. A chave publicável não substitui RLS. Não há SDK instalado ou configuração ativa nesta fase.

As transações de reserva, venda, cancelamento e expiração devem ser atômicas no PostgreSQL; encadear chamadas HTTP do servidor não é uma transação. Repositórios futuros em `server/repositories/` concentrarão persistência; serviços em `server/services/` coordenarão regras; handlers em `server/api/` validarão entrada e autorização. Funções SQL privilegiadas exigirão revisão específica, schema privado, permissões mínimas e `search_path` seguro.

## Cloudflare Workers

Preparação local opt-in implementada com Nitro 2.13.6 e preset `cloudflare_module`. O build padrão continua Node; o build Workers gera `.output-cloudflare/` separadamente. `wrangler.jsonc` fornece a configuração de origem e Nitro gera entrypoint/ASSETS no diretório de saída. O Wrangler executa somente localmente, sem bindings D1/R2 ou serviços remotos. O roteamento passa pelo Worker antes dos assets; guards e políticas de cache permanecem preservados.

A API acadêmica `api/` não participa dessa execução. Nenhum recurso remoto da loja foi provisionado. D1/SQLite, R2 e autenticação são planos sujeitos a revisão e autorização futura; não substituem silenciosamente a proposta PostgreSQL de `DATABASE_PLAN.md`. Detalhes, fontes oficiais, comandos, limites de runtime e critérios de implantação em [CLOUDFLARE_ARCHITECTURE.md](CLOUDFLARE_ARCHITECTURE.md); evidências em [VALIDATION.md](VALIDATION.md).

## Fontes consultadas

- [Diretórios Nuxt](https://nuxt.com/docs/4.x/directory-structure/app)
- [Tailwind com Nuxt](https://tailwindcss.com/docs/installation/framework-guides/nuxt)
- [ESLint Nuxt](https://eslint.nuxt.com/packages/module)
- [MFA Supabase](https://supabase.com/docs/guides/auth/auth-mfa)
- [Changelog Supabase](https://supabase.com/changelog)

## D1 local implementado — Fase 04B

O banco local da loja está em configuração separada `wrangler.d1.local.jsonc`, sem database_id remoto, com remote false. O build Node e o Worker público continuam sem binding DB; homepage, catálogo e admin não consomem dados. Migrações em `server/database/migrations/`, tipos oficiais gerados em `server/types/`, acesso Nitro 2 em `server/database/d1.ts`, prepared statements em `server/repositories/inventory.ts` e biblioteca de transições em `server/services/inventory.ts`. Não existe endpoint Nuxt de negócio.

Dezessete tabelas STRICT e triggers de estoque foram exercitadas no D1/workerd local: ledger, confirmação/reserva de todos os itens, consumo/cancelamento/expiração e rollback. O teste de última unidade usa chamadas D1 reais sobrepostas no ambiente local, não comprova carga distribuída ou todos os fluxos de produção. Regras de pagamento/cupom/auth/R2 permanecem incompletas e desconectadas das telas; manter 503 administrativo. [D1_SCHEMA.md](D1_SCHEMA.md) é a descrição atual; a proposta PostgreSQL anterior permanece referência histórica funcional.

## Homologação publicada — 04D

Um Worker exclusivo `avila-kids-homologacao` foi publicado com autorização explícita, em URL workers.dev real, sem modificar os Workers anteriores. A configuração `wrangler.homologacao.jsonc` usa o mesmo build Nitro e um wrapper que adiciona noindex às respostas HTML apenas desse ambiente. Binding remoto somente ASSETS; o D1 permanece exclusivamente local, R2/auth e operações comerciais desativados. A administração mantém 503. Resultado e ressalvas Free/CPU/navegador em [HOMOLOGACAO.md](HOMOLOGACAO.md). Não confundir publicação de homologação com liberação para produção/vendas.


## Fase 05 — estado em 23/11/2026

A implementação local evoluiu para catálogo/solicitações comerciais, Better Auth/TOTP e serviços administrativos. O histórico acima permanece como evidência das fases anteriores. Estado atual, migrações 0003–0005, testes, arquivos e limites em [IMPLEMENTATION.md](05/IMPLEMENTATION.md); requisitos/autorização de publicação em [READINESS.md](05/READINESS.md). Painel continua HTTP 503 e homologação não foi atualizada. R2 e recuperação de senha por e-mail seguem indisponíveis.


## Prompt 06 — D1 remoto conectado em 23/11/2026

Criado um único D1 exclusivo `avila-kids-db`, UUID `0ec0119b-55c5-4f60-87d4-75b07d5c1607`, com cinco migrações registradas, 28 tabelas STRICT vazias, 48 triggers e 25 índices explícitos. Schema remoto corresponde ao local; FKs habilitadas/sem violações e quick_check ok. Somente `avila-kids-homologacao` foi atualizado, versão `c12dc36a-49bb-43dc-ab44-52bc213324f0`, com DB correto e AUTH_ENABLED/STORE_ENABLED false. Admin permanece 503; configurações e testes de desenvolvimento continuam exclusivamente locais. Nenhuma alteração em bancos/Workers acadêmicos, R2, DNS ou cobrança. Sem commit/push.

Check com 60 unitários, 37 grupos D1, smoke Workers e fluxo HTTP comercial local aprovados; configuração exata e URL pública verificadas, incluindo 19 assets idênticos. Banco permanece vazio após testes online. Backup exportado e ensaiado em SQLite descartável; Time Travel disponível, sem restore remoto. Leitura independente de billing retornou 403; limites Free conservadores foram usados. Detalhes, limitações e evidências em [REPORT.md](06/REPORT.md); procedimento em [BACKUP_RECOVERY.md](06/BACKUP_RECOVERY.md).


## Prompt 07 — preparação administrativa local

Recuperação Better Auth com token de 15 minutos, transportador de e-mail desacoplado, verificação de e-mail, bootstrap de uso único e guarda administrativa por ADMIN_ENABLED foram implementados/testados localmente. AUTH_ENABLED passou a independer de STORE_ENABLED, permitindo ensaiar administração sem liberar comércio. Ausência/valor inválido de ADMIN_ENABLED mantém 503; ativação local exige sessão, papel privado, e-mail verificado e MFA por sessão no servidor.

Migração nova 0006 somente nos emuladores: 29 tabelas STRICT/53 triggers/26 índices explícitos, com singleton de bootstrap e defesa de revogação em alterações de senha. Remoto continua com cinco migrações, 28 tabelas, zero contas e AUTH_ENABLED/STORE_ENABLED false. Nenhuma migração/deploy/secret/administrador remoto foi criado. Relatório, testes e requisitos de provedor/ativação em [docs/07/REPORT.md](07/REPORT.md) e [ACTIVATION.md](07/ACTIVATION.md). Hidratação/mobile/desktop não aprovados por indisponibilidade do navegador; 75 unitários, 45 grupos D1 e o ensaio HTTP do painel foram executados localmente.
