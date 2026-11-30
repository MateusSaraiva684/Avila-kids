# Validação remota protegida — plano preparado, não executado

## Estado real em 24/11/2026

Worker avila-kids-homologacao, origem HTTPS exata já publicada, quatro flags false, previews desativados, sem secret na versão ativa e sem conta remota. A API de Access apps retornou HTTP 403, código 9999, mensagem **access.api.error.not_enabled: Access is not enabled**. Não se presumiu proteção existente nem foi ativado Access por inferência. Nenhuma aplicação/política/token/IdP de Access foi criada ou modificada.

A documentação permite proteger a URL workers.dev de um Worker, Version URLs e previews com Cloudflare Access; sem essa proteção, uma URL de preview habilitada é pública. [Workers.dev e Access](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/). A revisão seguiu a skill [cloudflare-one](/home/mateus/.agents/skills/cloudflare-one/SKILL.md). Isso é uma opção de arquitetura para revisão, não um ambiente já entregue ou uma autorização para criar recursos.

## Impedimentos atuais

1. O proprietário aceitou o procedimento excepcional, mas ainda precisa gerar/guardar a chave; identidade independente/candidato e aprovação operacional curta não foram comprovados. Nenhum provisionamento deve ocorrer antes disso.
2. Não há proteção Access habilitada/validada para um piloto. Preview permanece desligado; não é seguro habilitá-lo e tentar proteger depois.
3. A allowlist do código aceita somente a origem exata da homologação e loopback HTTP. Um hostname de preview diferente não seria automaticamente confiável: callbacks, CSRF e cookies precisam de desenho explícito e revisão. Não acrescentar curingas ou aceitar o host enviado pelo cliente.
4. A Fase 10B determina manter AUTH_ENABLED/ADMIN_ENABLED/STORE_ENABLED/AUTH_EMAIL_ENABLED false. Nessas condições, as guardas do Worker recusam login/admin antes de executar Better Auth. Não é possível comprovar login/MFA/SSR remotos nesta versão mantendo a mesma configuração. Não criar bypass por header, cookie especial, rota de diagnóstico ou endpoint de operador.

São dependências reais, não falhas que devam ser contornadas. Medir um 503 não mede o custo do login. O CLI privado usa Node com D1 remoto e não representa execução de senha/SSR no Worker Cloudflare.

## Mudança piloto a submeter antes de criar o ambiente

Após chave, conta real e MFA prontos, escolher com o proprietário um piloto **restrito ao Worker atual**, sem alterar outros Workers ou bancos. Possibilidades a avaliar são uma versão não ativa sob proteção Access específica desse Worker, ou proteção temporária da origem atual com escopo explicitamente aprovado. Não usar proteção global de todos os Workers da conta. Não criar outro Worker/banco/assinatura como alternativa automática.

Antes de habilitar qualquer URL, definir identidade autenticada real do proprietário e política de acesso de negação por padrão, sem regras Everyone/Bypass. Verificar o IdP/fator e a política efetiva por meio dos recursos oficiais; ainda não há identidade/política concreta selecionada. Se automatizar ensaios, um service token de Access é credencial distinta do token da API Cloudflare e precisa de política Service Auth específica, guarda privada e autorização própria; nenhum foi criado. Não coletar login do IdP pelo chat nem automatizar autenticação interativa do proprietário.

Aprovar previamente hostname, origem explícita/callbacks/cookies, identidade/política, versão, DB, duração e rollback. Se forem necessárias flags true somente no piloto privado, obter **autorização adicional específica que altere a restrição atual** antes de configurar essa versão. A aceitação do método de identidade não autoriza essa exceção nem publicação do dashboard.

Manter a versão pública atual inalterada, o cadastro fechado e STORE_ENABLED/AUTH_EMAIL_ENABLED false. Usar a conta real do proprietário em ensaios limitados e auditados; não criar fixtures no D1 persistente. Operações de teste que alterem sessões, papel ou credenciais precisam de autorização concreta e plano de reversão; não revogar/perder o único administrador sem necessidade.

## Critérios de aceitação do piloto

| Caso | Prova necessária no ambiente protegido |
| --- | --- |
| Visitante fora da política | Bloqueado pela proteção externa antes do Worker; sem acesso direto alternativo |
| Senha correta/incorreta | Login válido só com segundo fator; erro genérico sem enumeração e sem credenciais nos logs |
| TOTP correto/incorreto | Código real; sem trustDevice; falhas limitadas/lockout |
| Backup code | Uso único, guarda privada e revogação por regeneração; não consumir sem plano os códigos reais |
| Sessão | Cookie HttpOnly/Secure/SameSite, D1 e expiração/revogação efetivas, sem registrar token |
| CSRF/origem | Mutação com origem inválida recusada; callbacks restritos; nenhum wildcard |
| Cliente/sem MFA | 403/negação pelo servidor, não por Vue; não criar cliente fictício para testar no banco real |
| Administrador correto | Associação privada + identidade + prova MFA atual + sessão válida → SSR/API 200 |
| Sessão expirada/papel revogado | Recusa imediata; ensaiar somente com plano autorizado que preserve recuperação do proprietário |
| Rate limit | Ensaios limitados, sem estresse público, respeitando bloqueios |
| Recuperação operacional | Aprovação própria se houver necessidade real; sem reset de fator ou cliente promovido |

Alguns casos exigem ambiente isolado ou estado adicional que ainda não foi autorizado. Enquanto não houver forma segura de ensaiá-los sem fixtures persistentes ou risco para a conta real, registrar o caso como pendente; não assumir aprovação por ter passado localmente.

## Métricas e rollback

Com tráfego privado autorizado e fluxos realmente habilitados no piloto, consultar telemetria oficial filtrada por Worker/versão/janela de teste: CPU e latência disponíveis, erros de runtime/limites (incluindo 1102) e latência D1. Não registrar corpo, senha, URI TOTP, códigos, cookies, tokens ou headers de Access. Comparar limites somente ao plano real confirmado por metadados/permissões; nenhuma contratação automática.

Dados locais de CPU/RSS do processo workerd são diagnósticos de emulação. Não são CPU faturada/heap por isolate e não aprovam Workers Free. Ausência de erro 1102 nas páginas públicas/503 não valida hashing. Se memória por isolate não estiver disponível na ferramenta/telemetria, registrar a limitação em vez de inferir RSS remoto.

Se exceder o plano, manter o acesso bloqueado e apresentar análise de runtime/arquitetura ou plano sujeito a aprovação; preservar hashing e MFA. Encerrar o piloto, desabilitar sua URL e verificar que a versão pública e outros Workers permaneceram iguais. Rollback de código não restaura dados/sessões/D1; preservar backup e auditoria e não restaurar banco automaticamente.

**Resultado desta sessão:** plano preparado; nenhum piloto, proteção externa ou teste remoto de autenticação foi criado/executado. Os GETs públicos e testes locais estão separados no relatório.
