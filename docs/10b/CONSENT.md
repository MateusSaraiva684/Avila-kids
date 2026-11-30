# Procedimento excepcional — aceitação específica registrada

Destinatário: proprietário da Ávila Kids. Data: 24/11/2026, America/Fortaleza. O proprietário respondeu expressamente: **“Aceito esse procedimento para preparar minha conta real”**. A aceitação abrange a proposta abaixo; não constitui evidência de identidade nem aprovação operacional curta para candidato/versão ainda não comprovados. Não preencher aprovações com dados fictícios.

## Operação proposta

Criar **uma** conta real pelo comando existente admin:provision:operator e, em etapa separada, inscrever/verificar TOTP e efetuar o bootstrap de uso único por admin:bootstrap:operator. Único destino: conta Cloudflare 877afdf90675948785f376de59d90ad9, Worker avila-kids-homologacao e D1 avila-kids-db / 0ec0119b-55c5-4f60-87d4-75b07d5c1607. A versão ativa precisa ser novamente conferida e vinculada à aprovação curta no momento de executar.

Senha, chave persistente, token Cloudflare e TOTP serão digitados exclusivamente pelo proprietário/operador autorizado em terminal privado fora do chat, sem redirecionamento, tracing ou gravação. A chave deve ser a mesma no Worker e no CLI. URI do autenticador e códigos de recuperação serão apresentados apenas nesse terminal e guardados pelo proprietário em cofre, fora do navegador. O assistente não controlará esse terminal nem receberá seus valores/saídas privadas.

Antes de qualquer escrita: aprovação específica do proprietário, verificação independente real de controle do identificador e da infraestrutura, acesso autenticado do operador, backup novo validado, sete migrações e ausência de administrador/claim. A geração/guarda da chave deve ocorrer no ambiente privado do proprietário; stage não implica implantação automática.

## Mecanismo excepcional a aceitar

Sem e-mail transacional, o endereço é identificador; conhecer o endereço não comprova controle. O operador autorizado precisa verificar o acesso atual à caixa postal real em sessão privada, vincular a pessoa ao projeto por outro canal já estabelecido e confirmar controle da conta Cloudflare. Evidências/consentimento ficam em armazenamento privado; somente referências/digests SHA-256 entram na auditoria.

O registro de aprovação deve ser específico por ação/candidato/versão, ter ID aleatório único e validade máxima de 15 minutos. O CLI valida formato, destino e prazo, mas não comprova sozinho o conteúdo da evidência externa. Não se aceita como comprovação um booleano gerado pelo próprio solicitante. Sem controle satisfatoriamente verificado, não emitir a aprovação operacional nem executar os comandos.

O banco registra atestação excepcional imutável e separada. **emailVerified permanece 0.** Não haverá verificação artificial do e-mail. O bootstrap cria associação privada uma única vez, audita e revoga sessões anteriores. Novo login com senha e MFA é obrigatório; cadastro público, autenticação pública, administração pública, comércio e e-mail permanecem desligados.

## Recuperação a aceitar

**A — senha esquecida, autenticador disponível:** o operador usa admin:recover:operator com nova aprovação independente curta, backup recente, acesso autenticado à infraestrutura, ID do administrador original e TOTP atual. O proprietário escolhe nova senha privada. A recuperação preserva fator e backups, revoga sessões/desafios, audita e não promove clientes ou cria administradores adicionais. A aprovação não pode ser reutilizada com sucesso. Não executar recuperação real apenas como ensaio.

**B — autenticador e todos os códigos perdidos:** não existe desbloqueio automático ou comando de desativação de MFA. A conta fica bloqueada. Qualquer redefinição futura exige comprovação reforçada em canais independentes, análise de comprometimento, backup e autorização específica para um procedimento de emergência separado e revisado. Esta aceitação não autoriza antecipadamente tal redefinição.

## Riscos residuais e limites

A evidência humana pode ser incorreta ou sofrer engenharia social; um operador com privilégios D1 tem controle administrativo da infraestrutura. Aprovações privadas, separação de canais e auditoria reduzem esse risco, mas não o eliminam. O comprometimento do terminal/cofre/chave pode comprometer conta/MFA. Sem cofre e cópia segura dos códigos/chave, a perda simultânea pode tornar o acesso indisponível até análise excepcional. Não há recuperação por e-mail ou garantia automática de resgate.

Aceitar este procedimento não comprova identidade, não substitui a evidência independente, não aprova custos ou alterações em outros serviços e **não autoriza liberar login/painel públicos**. Não autoriza exceções de flags, preview desprotegido ou bypass nas guardas. Testes remotos do runtime precisam de plano protegido e autorização própria depois das condições privadas.

## Registro

A solicitação geral da Fase 10B exigiu uma aceitação específica adicional (seções 4 e 5), agora recebida pelo canal de perguntas da sessão. O proprietário também informou: **“Ainda preciso gerar e guardar a chave privadamente”**. Nenhuma chave ou outra credencial foi solicitada/recebida. O registro operacional completo e as evidências devem continuar privados. **A aceitação já recebida não deve ser solicitada novamente; antes da primeira escrita ainda faltam a chave privada/persistente, o candidato real comprovado, as evidências independentes e a aprovação operacional curta correspondente.**

Referências: [procedimento existente](../09/ACTIVATION_WITHOUT_DOMAIN.md), [geração/staging privado da chave](../10a/PRIVATE_SECRET.md).
