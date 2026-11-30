# Validação — Fase 11

Após autorização consolidada, migração 0008 e publicação remota concluídas; 14 verificações HTTP e 17 assets aprovados, com STORE=false e administração anônima recusada. Execução privada do proprietário/MFA/login ainda pendentes. Estado não sensível em [remote-execution.json](remote-execution.json). Os resultados locais abaixo foram obtidos antes da publicação.

Ambiente: Node 24.22.3, npm 12.2.3, Better Auth 1.7.27 e Wrangler 4.164.0 já instalados. O projeto recomenda npm 11; a diferença do ambiente não impediu os checks e não motivou mudança no lockfile.

| Verificação | Resultado |
| --- | --- |
| `npm run check` | ESLint, TypeScript, 83 testes unitários e build Nuxt aprovados |
| `npm run test:d1` | 45 grupos existentes, 9 do operador legado e 7 do novo proprietário: 61 aprovados; teste adicional de compartilhamento do emulador e recusa de CLI sem TTY aprovados |
| `npm run check:cloudflare` | Build Workers e smoke HTTP aprovados: 13 rotas públicas, 30 requisições administrativas, 18 assets; 10 imagens demo excluídas de 192 artefatos |
| `npm run test:admin:http` | 9 grupos aprovados no Nuxt compilado/workerd/D1: proprietário único, MFA inicial, login, logout, sessões, permissões, CSRF, cadastro e edição HTTP de produto/custo/imagem, variação, estoque, cliente, banner e configuração |
| `npm run test:commerce:http` | SSR → APIs → D1 local: catálogo, seleção, carrinho/solicitação, idempotência, WhatsApp, cadastro/sessão e isolamento aprovados; nenhuma mensagem enviada |
| Wrangler `deploy --dry-run --config wrangler.owner-ready.jsonc` | Empacotamento candidato validado sem upload/publicação; bindings e flags propostas conferidos |
| Migrações | 0001–0007 preservadas por SHA-256; 0008 aplicada e reaplicada somente em emuladores; 36 tabelas, 64 triggers, 26 índices explícitos; integridade aprovada |
| Responsividade visual | Não verificada em navegador: host de automação indisponível. Classes responsivas/rolagem foram preservadas; sem screenshots ou aprovação visual |
| Recursos no Free | Não aprovado remotamente: amostragem local não equivale à CPU faturada ou heap do isolate |

Os sete grupos novos cobrem criação concorrente/duplicidade, hash real sem falsificação de e-mail/MFA, sessão com senha sem permissão, TOTP real, recusa de cliente/CSRF/trust-device, CRUD comercial e projeção pública sem custo, configurações e URLs inválidas, recuperação com preservação do fator/revogação e integridade final. O teste adicional retoma uma conta provisionada anteriormente somente com a senha correta e confirma que Wrangler e o CLI usam o mesmo emulador.

Amostragem de 20 requisições sequenciais de autenticação/administração: CPU do processo workerd entre 0 e 20 ms, resolução de 10 ms; pico de RSS aproximado de 97,21 MiB. Inclui emulação e isolates internos: **não é medição de CPU faturada, heap por isolate ou aprovação do Workers Free**. O login real publicado continua dependente da operação autorizada e participação privada do proprietário.

Evidências reproduzíveis locais em `.cache/11/`: `check-final.log`, `unit-final.log`, `test-d1-final.log`, `cloudflare-final.log`, `admin-http-final.log`, `commerce-http-final.log`, `deploy-dry-run.log`, `owner-tests.json` e `local-resources.json`. O cache é ignorado pelo Git. Fixtures descartáveis não são contas reais e não acessam o banco remoto.

As ferramentas locais precisaram de permissão para abrir portas de loopback fora do sandbox; os testes concluíram com sucesso. A leitura remota sanitizada está em [remote-readonly.json](remote-readonly.json): sete migrações, nenhuma conta, secret presente e versão ativa ainda bloqueada. A etapa local antecedeu a escrita/publicação agora registradas acima; não houve commit ou push.
