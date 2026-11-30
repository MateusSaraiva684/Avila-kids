# Fase 11 — implementação e execução remota

## Estado remoto em 27/11/2026

Execução consolidada autorizada pelo proprietário. Novo backup oficial validado e armazenado privadamente fora do repositório (0600); migração 0008 aplicada no D1 correto, oito migrações e integridade aprovada, contagens das 31 tabelas anteriores preservadas. Publicada a versão `f52b79ea-2958-4676-9dab-a6d682a64265`, com 100% do tráfego, preservando DB, ASSETS, origem e BETTER_AUTH_SECRET. AUTH/ADMIN verdadeiros; STORE/e-mail falsos, conforme a instrução posterior do proprietário.

Validação publicada: 14 verificações HTTP e 17 assets aprovados; painel/API recusam acesso anônimo, cadastro permanece fechado e comércio bloqueado. O preflight real de `admin:create` passou usando OAuth existente, sem criar conta ou acessar o valor do secret. A criação real foi confirmada por leitura do D1: um proprietário, um administrador, um usuário e um registro admin.owner.created. O MFA ainda não está configurado e não há sessão MFA; acesso ao painel e login publicado permanecem pendentes da participação privada do proprietário. A loja será liberada somente após confirmar o painel com MFA e verificar o login publicado. Nenhum dado fictício foi gravado no remoto. Não houve commit, push, contratação ou alteração em outro projeto.

Os resultados locais e a proposta original abaixo são históricos; a ordem de ativação atual mantém STORE=false até a confirmação administrativa.

Registro anterior à autorização, em 27/11/2026: naquele momento não havia escrita remota, migração remota, publicação, conta real, commit ou push. A execução posterior consta no estado acima.

## O que mudou

- `npm run admin:create`: terminal interativo privado; autenticação existente do Wrangler (OAuth ou token de usuário), destino fixo, integridade D1, existência de proprietário/admin, backup oficial automático e validado fora do repositório. Nome, e-mail, senha e confirmação são pedidos no terminal; nenhuma credencial em argumentos. O hash é produzido pela implementação instalada do Better Auth 1.7.27.
- Administrador único formalizado pela migração incremental `0008_single_owner_store.sql`. A criação de usuário, credencial, proprietário, associação e auditoria ocorre em uma instrução transacional com triggers. Concorrência não cria dois proprietários. Uma conta anterior só é retomada com a senha correta. O CLI confirma a associação e a auditoria por leitura antes de anunciar sucesso.
- O controle autenticado da infraestrutura substitui documentos, operador independente, JSON de aprovação e prazos de autorização. Os procedimentos 09/10B ficam históricos; seus registros e tabelas são preservados. Nenhuma atestação anterior é inventada, e `emailVerified` permanece falso na criação.
- Primeiro acesso com senha abre somente a inscrição protegida do autenticador. O painel e suas APIs exigem associação administrativa, fator realmente verificado e prova MFA da sessão atual. Corrigida a associação dessa prova após a rotação de sessão feita pelo Better Auth na inscrição inicial. Logout, expiração e revogação continuam efetivos.
- `npm run admin:recover`: controle autenticado da infraestrutura, backup novo, nova senha e TOTP atual, usando a mesma chave persistente. Preserva o fator e códigos de recuperação; revoga sessões e desafios. Tentativas inválidas de TOTP têm contador, bloqueio temporário e auditoria. Perder simultaneamente autenticador e todos os códigos não tem atalho automático neste comando.
- Painel integrado ao D1: cadastro/edição de categorias, produtos, custo, promoção, foto por URL HTTPS, variações/tamanhos/cores, movimentação e alerta de estoque, atendimento de pedidos, pagamento manual, venda presencial, clientes, cupons, banners, relatórios e configurações. Edição preenche os formulários; valores monetários de produtos/pagamentos são apresentados em reais. Confirmações comerciais e regras transacionais de estoque são preservadas.
- Loja pública utiliza catálogo, categorias, busca/filtros, promoção, fotografia, banners e contato configurados no D1. Carrinho, favoritos e solicitação pelo WhatsApp mantêm o fluxo existente. O número real deve ser cadastrado nas configurações antes de habilitar solicitações. O cadastro de clientes fica fechado por padrão e pode ser permitido pelo proprietário; não há envio de e-mail sem provedor.

## Banco e infraestrutura preservados

As migrações 0001–0007 foram comparadas por SHA-256 com o início desta fase: sem alteração. O esquema local com 0008 tem 36 tabelas de domínio, 64 triggers, 26 índices explícitos e `quick_check=ok`. A migração acrescenta tabelas de proprietário/comandos efêmeros, configurações, banners e imagens públicas; substitui dois triggers de autorização/auditoria, preservando dados e histórico.

Consulta oficial somente de leitura ao remoto: Worker `avila-kids-homologacao`, versão `9b68df8f-f0f3-40bc-81b5-0f0e88323ad6`, 100% do tráfego; binding DB `0ec0119b-55c5-4f60-87d4-75b07d5c1607`; sete migrações; zero usuários/admins/claims; integridade aprovada. `BETTER_AUTH_SECRET` aparece como binding `secret_text`; seu valor não foi consultado. As quatro flags continuam falsas. Evidência sanitizada em [remote-readonly.json](remote-readonly.json).

Nenhuma dependência instalada, serviço pago, domínio, R2 ou gateway adicionado. A chave existente não foi gerada, lida nem rotacionada nesta sessão. A configuração candidata [wrangler.owner-ready.jsonc](../../wrangler.owner-ready.jsonc) preserva conta, Worker, DB, ASSETS e origem; propõe AUTH/ADMIN/STORE verdadeiros e e-mail falso. A chave permanece no ambiente Cloudflare.

## Validação

Resultados finais e limitações são registrados também em [VALIDATION.md](VALIDATION.md). Testes usam dados descartáveis, identificadores de exemplo e bancos locais; não provisionam o proprietário real.

O navegador automatizado está indisponível nesta sessão. Foram preservados grids adaptativos, formulários e tabelas com rolagem, mas não há aprovação visual/responsiva nem screenshots desta fase. É necessário conferir as telas em celular e desktop após iniciar a aplicação.

A amostragem local de autenticação observa CPU/RSS do processo workerd, não CPU faturada ou heap do isolate. Ela não comprova adequação do login ao Workers Free. A documentação oficial informa 10 ms de CPU/requisição, 128 MB/isolate e 100 mil requisições/dia no [Workers Free](https://developers.cloudflare.com/workers/platform/limits/); [D1 Free](https://developers.cloudflare.com/d1/platform/limits/) limita cada banco a 500 MB, total da conta a 5 GB e 50 consultas/invocação. Espera de rede/banco não conta como CPU. O custo do hash precisa ser medido no login publicado, sem reduzir sua segurança nem contratar plano. O campo remoto `usage_model=standard` não comprova plano pago ou gratuito.

Limites funcionais preservados: imagens por URL, sem upload; pagamento e envio pelo WhatsApp manuais; relatórios/listas administrativas usam as janelas de carregamento existentes (até 100 produtos e 200 variações), sem paginação nova. O catálogo começa vazio até o cadastro real. Não se declara loja online liberada ou administrador real criado com base nos testes locais.

## Como usar

Somente emulador local, sem acesso à conta Cloudflare:

```bash
cd /home/mateus/Projetos/avila-kids
npm run build:cloudflare
npm run admin:create -- --local
npm run dev:store
```

Abra `http://127.0.0.1:8790/entrar?destino=admin`, entre, importe a URI secreta no autenticador, guarde os códigos fora do navegador e confirme o TOTP. Os dados ficam em `.wrangler/avila-d1`; não são contas remotas. O modo local usa uma chave exclusiva do emulador. Para apenas editar a interface: `npm run dev`, com o endereço indicado pelo Nuxt, sem bindings comerciais.

Depois da migração/publicação autorizadas, o proprietário executa **no terminal privado**, sem compartilhar saídas privadas:

```bash
cd /home/mateus/Projetos/avila-kids
npx wrangler login
npm run admin:create
```

O login Wrangler pode ser omitido se já estiver autenticado. O acesso precisa permitir leitura do usuário/token, configuração do Worker e leitura/escrita/exportação do D1 deste projeto. O CLI recusa destino divergente, chave ausente, migrações pendentes e execução sem TTY. Não pede token no chat nem exige criar outro se o OAuth existente serve.

Acesse `https://avila-kids-homologacao.mateussaraiva684.workers.dev/entrar?destino=admin` e conclua o MFA. Antes do TOTP, só a inscrição é permitida. Cadastre o WhatsApp/endereço/horários e depois categorias, produtos, variações e estoque. Recupere senha, quando necessário, com `npm run admin:recover`; o valor da chave persistente é lido apenas pelo comando privado a partir do arquivo protegido existente ou de entrada oculta. Não execute novamente a criação se houver resultado incerto: consulte o estado/auditoria, sem criar segunda conta.

A operação remota completa proposta e a autorização única estão em [DEPLOY_REQUEST.md](DEPLOY_REQUEST.md).
