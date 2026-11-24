# Auditoria de dependências — Prompt 04A-S

Data: 17/11/2026. **Resultado: Aprovado com ressalvas**, limitado à correção compatível e à validação local do artefato atual. Não representa aprovação para produção nem segurança absoluta. Permanecem vulnerabilidades conhecidas nas ferramentas e um conflito de peer dependency anterior à execução. Nenhum deploy, acesso ou alteração à conta Cloudflare foi realizado.

## Escopo, método e contagens reais

Inspecionados package.json, lock v3, scripts, configuração Nuxt/Workers, middleware e estrutura. A API acadêmica foi excluída das operações npm. Executados `npm audit --json` e `npm audit --omit=dev --json` antes e depois; cada audit retornou exit 1 por alertas, não por falha de rede. JSONs preservados em [security/04a-s](security/04a-s/audit-before.json). Não foram executados audit fix, force, overrides, remoção de funcionalidades ou alterações comerciais/visuais.

| Árvore auditada | Momento | Críticas | Altas | Moderadas | Baixas/info | Total |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Completa | Antes | 0 | 49 | 7 | 0 | 56 |
| Completa | Depois | 0 | 55 | 3 | 0 | 58 |
| `--omit=dev` | Antes | 0 | 43 | 3 | 0 | 46 |
| `--omit=dev` | Depois | 0 | 43 | 3 | 0 | 46 |

Os totais são **nomes de pacotes afetados, incluindo meta-vulnerabilidades propagadas**, não 56/58 falhas independentes nem contagem de funções exploráveis. Antes e depois há dois avisos de origem. A contagem completa aumentou apesar da remoção de uma cópia vulnerável: o npm passou a propagar o aviso alto já existente de picomatch para quatro pacotes @typescript-eslint antes classificados como moderados e para outros dois consumidores, @nuxt/eslint-plugin e eslint-plugin-import-x. Esses dois últimos não foram atualizados. Não foi ocultado o aumento ou apresentado como queda de alertas.

Uma reauditoria da cópia do lock anterior, sem instalar ou alterar seu conteúdo, continuou em 56 (49/7). Portanto, a diferença corresponde ao relatório de propagação para as versões atualizadas; não foi atribuída a desaparecimento de advisories, mudança de base ou cache sem evidência. Os dez pacotes atualizados já tinham caminhos para picomatch antes; nenhum pacote ou aviso de origem novo foi instalado. A correção comprovada é a remoção de **uma instância de minimatch 10.2.6**, não a eliminação completa dos dois avisos.

Evidências completas: [antes](security/04a-s/audit-before.json), [produção antes](security/04a-s/audit-production-before.json), [depois](security/04a-s/audit-after.json), [produção depois](security/04a-s/audit-production-after.json), [diferenças de versões](security/04a-s/lock-changes.json) e [inspeção Worker](security/04a-s/worker-bundle-after.json).

## Avisos de origem e exposição

**P — picomatch, CVE-2026-112366 / GHSA-fc5q-39xc-vjpf, alta.** O advisory inclui versões até 4.0.7, sem versão corrigida publicada na consulta; npm latest também é 4.0.7. Padrões extglob maliciosos podem provocar ReDoS e bloquear o event loop. Há três instâncias: raiz 4.0.7 e duas 2.3.2 sob anymatch e micromatch. Não foi aplicado downgrade, patch local ou fork para fingir correção. [Advisory oficial](https://github.com/advisories/GHSA-fc5q-39xc-vjpf).

Cadeias representativas verificadas por `npm explain`: Nuxt → tinyglobby → picomatch; Nuxt → Nitro → globby → fast-glob/micromatch → picomatch; Nitro → unstorage → anymatch → picomatch. Vite, Vitest, Rollup, autoimports e Vue language tools também usam esse matcher. O risco é relevante se glob/padrão ou configuração do projeto forem controlados por atacante; não equivale a qualquer URL ou texto de busca automaticamente alcançar o parser. Nesta loja, não há endpoint que aceite globs de usuários. Não executar configurações/PRs não confiáveis ou expor ferramentas dev/inspect publicamente como se fossem produção. Monitorar correção upstream e revalidar quando publicada.

**M — minimatch, CVE-2026-118764 / GHSA-g3hv-75wg-m249, moderada.** Faixa afetada >=7.0.0 <11.0.1; correção em 11.0.1. O problema envolve amplificação de padrões com optimizationLevel >=2, com consumo de CPU/memória. [Advisory oficial](https://github.com/advisories/GHSA-g3hv-75wg-m249).

Antes: minimatch 10.2.6 sob @typescript-eslint/typescript-estree (lint) e sob readdir-glob (Nitro → archiver). A primeira cópia foi removida pela atualização compatível. O parser agora resolve a cópia raiz 11.0.8 já existente e corrigida. Permanece readdir-glob 3.0.0 → minimatch ^10.2.2, resolvido em 10.2.6. O latest readdir-glob 4.0.0 usa ^11.0.1, mas archiver 8.0.0/latest exige ^3.0.0; forçar 4.x excederia o contrato. Nenhum override foi aplicado. Recomenda-se adoção upstream por archiver e depois atualização compatível do consumidor Nitro, com validação dos destinos de empacotamento.

O import de archiver observado no Nitro está no utilitário do preset Azure, não no handler Workers atual. No readdir-glob instalado, os construtores Minimatch não recebem optimizationLevel 2; o padrão do minimatch é 1. Isso reduz a evidência de exploração nessa cadeia atual, sem justificar apagar o alerta, declarar imunidade ou prometer segurança de outros usos.

## Correção compatível aplicada

Consultados registry e [release upstream v8.73.0](https://github.com/typescript-eslint/typescript-eslint/releases/tag/v8.73.0). O novo typescript-estree adota minimatch ^11.0.1 e aceita Node 24. As faixas existentes do eslint-config permitem a linha 8.x; não houve atualização de Nuxt, Vue, TypeScript, Wrangler ou dependências sem relação com os avisos.

Comando aplicado após simulação revisada:

```bash
npm update @typescript-eslint/parser @typescript-eslint/eslint-plugin --ignore-scripts --no-audit
```

Somente `package-lock.json` mudou na configuração de dependências; `package.json` permaneceu byte a byte igual, sem nova dependência direta. Atualizados de **8.72.2 para 8.73.0**: @typescript-eslint/eslint-plugin, parser, project-service, scope-manager, tsconfig-utils, type-utils, types, typescript-estree, utils e visitor-keys. Removida a cópia minimatch 10.2.6 do parser. As demais entradas do lock permaneceram iguais. A opção ignore-scripts limitou efeitos da atualização; os builds/checks foram executados explicitamente depois.

As sugestões de audit para recuar Nuxt a 4.3.1, vue-router a 4.6.5, Vitest a 3.1.4 e outros pacotes não foram aplicadas. Não resolvem automaticamente o requisito de preservar a arquitetura/contratos e não substituem análise de versão corrigida.

## Desenvolvimento, build e runtime real

`--omit=dev` não descreve o bundle distribuído: Nuxt é dependency e instala builders, watchers, presets e autoimports na mesma árvore. Por isso o resultado de produção continua com 46 pacotes afetados, mesmo sem evidência de inclusão das funções vulneráveis no Worker. Não foram movidas dependências de seção só para reduzir os números.

Após recompilar, foram inspecionados os 36 módulos JS alcançáveis a partir de index.mjs por um grafo esbuild local, os arquivos emitidos e 35 sourcemaps com 193 fontes. Não foram encontrados picomatch, micromatch, minimatch, anymatch, readdir-glob, archiver nem os marcadores das funções vulneráveis no código ou fontes. Os únicos imports externos do grafo são node:process, cloudflare:workers, node:events, node:buffer e node:timers. Não há import externo desses pacotes que possa ser resolvido do node_modules em execução. Não foi preciso instalar ferramenta adicional: esbuild já é transitivo existente.

A inspeção de fontes e grafo é evidência estática, não prova formal de ausência de qualquer vulnerabilidade. Não foi realizada prova de exploração com padrões maliciosos; a classificação de risco considera o código publicado, os avisos e o fluxo atual. Qualquer futuro endpoint, driver, pacote ou preset exige nova avaliação. O build Node também não contém diretórios desses pacotes vulneráveis em seu artefato de servidor.

## Validação executada e falha preexistente

| Verificação | Resultado |
| --- | --- |
| `npm run check` | Exit 0; lint, TypeScript, 37 testes em dois arquivos e build Node em 3,65s |
| `npm run check:cloudflare` | Exit 0; build em 8,15s e execução real Wrangler/workerd local em porta efêmera 34677 |
| HTTP Workers | 13 rotas públicas/cliente, 30 requisições administrativas 503 e rota inexistente 404 |
| SSR e assets Workers | Conteúdo no HTML; 16 assets com MIME esperado e igualdade de bytes; erros HTML/JSON sem detalhes internos; cache privado preservado |
| HTTP Node adicional | Mesmo smoke em porta efêmera 46855; flag demo true sem demonstração na home/catálogo |
| Demonstração | Dez imagens ausentes por SHA-256 nos dois builds; fixtures ausentes no Worker; mecanismo original preservado |
| `npm ci --dry-run --ignore-scripts --no-audit --offline` | Exit 0: manifesto e lock aceitos sem reinstalar ou modificar pacotes |
| Lock e preservação | Diff de entradas limitado aos dez pacotes relacionados e uma remoção; 82 arquivos de app, API, imagens, guards, testes e scripts preservados por SHA-256 |
| `npm ls --all --json` | **Exit 1 / ELSPROBLEMS**: peer crossws 0.3.5 incompatível com requisito ^0.4.12 de consumidor h3 2.0.8 |
| Audits finais | Exit 1 esperado por alertas conhecidos; JSONs válidos e contagens acima |

O peer incompatível foi observado em cadeias de tooling via @eslint/config-inspector/@devframes/agentic e na árvore reportada do Nuxt. Entradas crossws/h3/consumidores são idênticas no lock anterior e posterior; não foi uma regressão criada pela atualização. Preservou-se a árvore para não introduzir mudança de WebSocket/H3 fora desta correção. `npm ci` seco passar não torna `npm ls --all` aprovado: são verificações diferentes. Requer triagem de resolução de peers e teste de consumidores antes da produção. Não foi feita reinstalação limpa completa nesta execução; a aceitação seca do lock não a substitui.

Os servidores de teste foram encerrados pelos próprios verificadores; nenhum processo preexistente foi encerrado para liberar porta. Testes HTTP/SSR não validam hidratação/interação visual no navegador. Nenhuma mudança foi feita na interface; a limitação de navegador anterior permanece.

## Decisão e riscos antes da produção

A atualização segura removeu uma instância vulnerável sem regressões nos checks funcionais executados. Os avisos restantes não foram encontrados no Worker produzido e não há evidência de exposição crítica imediata no fluxo atual. Por isso a classificação é **Aprovado com ressalvas**, e não aprovação plena nem liberação de produção.

Antes de produção: acompanhar patch de picomatch; obter cadeia compatível archiver/readdir-glob/minimatch; resolver o peer crossws/H3 sem alterar a fronteira administrativa; repetir auditoria, build e análise de bundle após mudanças; validar instalação limpa em ambiente isolado, navegador e operação remota autorizada. CI/dev/build devem receber somente entradas/configurações confiáveis, sem interfaces de ferramentas públicas. Não afirmar que todas as 58 meta-vulnerabilidades são exploráveis nem que a ausência atual no bundle elimina os riscos de desenvolvimento e cadeia de build.

## Matriz de origem por pacote

A tabela abaixo inclui todos os nomes afetados antes ou depois. P/M remetem aos dois advisories acima; a cadeia via de cada nome está nos JSONs completos. “Produção” significa presença no audit omit=dev, não presença de matcher vulnerável no Worker. Nenhum dos matchers vulneráveis foi identificado no artefato Workers examinado.

| Pacote | Severidade antes → depois | Origem antes → depois | Omit dev depois |
| --- | --- | --- | --- |
| `@dxup/nuxt` | alta → alta | P → P | Sim |
| `@eslint/config-inspector` | alta → alta | P → P | Não |
| `@nuxt/devtools` | alta → alta | P → P | Sim |
| `@nuxt/devtools-kit` | alta → alta | P → P | Sim |
| `@nuxt/eslint` | alta → alta | P → P | Não |
| `@nuxt/eslint-config` | alta → alta | P → P | Não |
| `@nuxt/eslint-plugin` | — → alta | — → P | Não |
| `@nuxt/kit` | alta → alta | P → P | Sim |
| `@nuxt/nitro-server` | alta → alta | M+P → M+P | Sim |
| `@nuxt/vite-builder` | alta → alta | M+P → M+P | Sim |
| `@nuxt/vite-server` | alta → alta | M+P → M+P | Sim |
| `@parcel/watcher-wasm` | alta → alta | P → P | Sim |
| `@rollup/plugin-commonjs` | alta → alta | P → P | Sim |
| `@rollup/plugin-inject` | alta → alta | P → P | Sim |
| `@rollup/plugin-json` | alta → alta | P → P | Sim |
| `@rollup/plugin-node-resolve` | alta → alta | P → P | Sim |
| `@rollup/plugin-replace` | alta → alta | P → P | Sim |
| `@rollup/pluginutils` | alta → alta | P → P | Sim |
| `@stylistic/eslint-plugin` | alta → alta | P → P | Não |
| `@typescript-eslint/eslint-plugin` | moderada → alta | M+P → P | Não |
| `@typescript-eslint/parser` | moderada → alta | M+P → P | Não |
| `@typescript-eslint/type-utils` | moderada → alta | M+P → P | Não |
| `@typescript-eslint/typescript-estree` | alta → alta | M+P → P | Não |
| `@typescript-eslint/utils` | moderada → alta | M+P → P | Não |
| `@unhead/bundler` | alta → alta | P → P | Sim |
| `@unhead/vue` | alta → alta | P → P | Sim |
| `@vercel/nft` | alta → alta | P → P | Sim |
| `@vue-macros/common` | alta → alta | P → P | Sim |
| `@vue/language-core` | alta → alta | P → P | Sim |
| `anymatch` | alta → alta | P → P | Sim |
| `archiver` | moderada → moderada | M → M | Sim |
| `eslint-plugin-import-x` | — → alta | — → P | Não |
| `fast-glob` | alta → alta | P → P | Sim |
| `fdir` | alta → alta | P → P | Sim |
| `globby` | alta → alta | P → P | Sim |
| `impound` | alta → alta | P → P | Sim |
| `listhen` | alta → alta | P → P | Sim |
| `micromatch` | alta → alta | P → P | Sim |
| `minimatch` | moderada → moderada | M → M | Sim |
| `nitropack` | alta → alta | M+P → M+P | Sim |
| `nuxt` | alta → alta | M+P → M+P | Sim |
| `picomatch` | alta → alta | P → P | Sim |
| `readdir-glob` | moderada → moderada | M → M | Sim |
| `rollup-plugin-visualizer` | alta → alta | P → P | Sim |
| `tinyglobby` | alta → alta | P → P | Sim |
| `unctx` | alta → alta | P → P | Sim |
| `unhead` | alta → alta | P → P | Sim |
| `unimport` | alta → alta | P → P | Sim |
| `unplugin` | alta → alta | P → P | Sim |
| `unplugin-utils` | alta → alta | P → P | Sim |
| `unstorage` | alta → alta | P → P | Sim |
| `vite` | alta → alta | P → P | Sim |
| `vite-node` | alta → alta | P → P | Sim |
| `vite-plugin-checker` | alta → alta | P → P | Sim |
| `vite-plugin-inspect` | alta → alta | P → P | Sim |
| `vitest` | alta → alta | P → P | Não |
| `vue-router` | alta → alta | P → P | Sim |
| `vue-tsc` | alta → alta | P → P | Sim |
