# Design system — Playful Premium

## Direção e referência

A reformulação do Prompt 03 substitui a composição editorial da Boutique Colorida por uma experiência comercial mais compacta, expressiva e pensada primeiro para smartphones. Referência aprovada examinada: `docs/Página inicial da Ávila Kids.png`. O arquivo é apenas referência de composição; não é servido como fundo, fotografia ou captura da interface.

O projeto preserva Nuxt 4, SSR, Vue 3 Composition API, TypeScript estrito, Tailwind 4, rotas e fronteiras de segurança. Não há integração da API acadêmica às telas, banco, autenticação real ou operações comerciais nesta etapa.

## Paleta e tipografia

| Token | Cor | Uso |
| --- | --- | --- |
| Mel | `#FFC627` | Ações principais e destino ativo da barra inferior |
| Creme | `#FFF7E8` | Fundo público e respiro visual |
| Caramelo | `#74513D` | Texto secundário, contornos e ícones |
| Azul | `#DCE9EB` | Categorias, reservas de mídia e atendimento |
| Rosa | `#F7CED0` | Categorias e campanhas |
| Tinta | `#382A23` | Texto principal e títulos |
| Rosa expressivo auxiliar | `#BC3866` | Destaque do título do banner, com contraste sobre creme/amarelo suave |
| Pêssego auxiliar | `#FFE7CF` | Atalho de promoções |

Branco no cabeçalho, cartões e rodapé; não há grandes superfícies marrons. Botão amarelo tem texto escuro e feedback de toque. O banner mistura amarelo suave, creme e rosa, com formas orgânicas discretas em CSS.

**Nunito** é a única família de interface, com fallback `ui-rounded, system-ui, sans-serif`. Pesos variáveis 400–900, arquivo WOFF2 latino de 39.128 bytes em `app/assets/fonts/`, empacotado localmente pelo Vite, `font-display: swap` e suporte aos caracteres portugueses. Títulos usam 800/900, textos 400–600 e controles 700/800. Sem carregamento de Google Fonts no navegador e sem biblioteca nova.

Fonte obtida da distribuição oficial Google Fonts; licença SIL OFL 1.1 incluída em `public/fonts/nunito/OFL.txt`. Origem e atribuição em `public/fonts/nunito/README.md`. A fonte da interface não altera a tipografia original que integra a imagem da marca.

## Marca e imagens

`BrandLogo` preserva a imagem completa da abelhinha, coração e nome Ávila Kids. O modo `compact` tem largura de 108px abaixo de 360px e 116px nas demais larguras, com altura automática, adequado à composição vertical do arquivo original. Não se refez a assinatura horizontal da referência. O fundo branco da imagem se integra ao cabeçalho branco, sem remoção de fundo, filtros ou cortes novos.

O modo padrão mantém 112px/144px para rodapé e outras telas. `srcset`, `sizes`, largura/altura intrínsecas, alt e prioridade do cabeçalho permanecem. Originais em `public/images/brand/originals/` e derivados foram preservados byte a byte nesta etapa. A abelhinha isolada continua disponível nos assets, sem repetição decorativa na nova homepage.

Originais recebidos no Prompt 02B: marca de 749 × 741 px e abelhinha de 735 × 732 px. As derivadas existentes da marca têm 445 × 400 e 224 × 201 px, com redução prévia apenas das margens brancas externas; WebP qualidade 95 e fallback JPEG. Nenhuma imagem foi reprocessada no Prompt 03.

Por padrão, o banner usa **reserva de fotografia**, com ícone genérico de cabide e indicação visível de preparação. No modo demonstrativo local autorizado no Prompt 03B, recebe a fotografia editorial gerada por IA descrita abaixo. A área mantém composição e hierarquia; ao receber fotos autorizadas, substituir o conteúdo de `.hero-media` mantendo proporção e dimensões planejadas. Não há fotografias externas de crianças nem aproveitamento da foto da referência. Peças e loja física também continuam com reservas visuais.

## Composição e responsividade

A referência de projeto é 390px, com adaptação em CSS desde 320px. Larguras abaixo são regras implementadas, não uma afirmação de testes visuais executados.

| Largura | Tratamento |
| --- | --- |
| 320–359px | Cabeçalho em duas linhas; categorias com rótulo de 14px e rolagem interna acessível quando necessário; uma coluna de produtos |
| 360–639px | Duas colunas de produtos; título/descrição ao lado da foto e CTA logo abaixo |
| A partir de 390px | Quatro categorias de rótulos de 14px; rolagem interna disponível se necessário |
| A partir de 640px | Mais respiro, títulos maiores e categorias de 130px |
| A partir de 768px | Três colunas de produtos |
| A partir de 1024px | Cabeçalho horizontal, navegação desktop, barra inferior oculta; banner com texto/ação à esquerda e mídia à direita |
| A partir de 1200px | Quatro colunas de produtos |

`page-shell` tem largura máxima de 80rem e margens laterais de 16/24/32px. Grids usam `minmax(0, 1fr)` e cartões têm `min-width: 0`. Não se oculta overflow horizontal globalmente para mascarar problemas de layout. Verificação real de overflow em viewport continua condicionada ao navegador.

Cabeçalho mobile: menu nativo, marca central equilibrada, favoritos/carrinho com rótulos acessíveis; pesquisa arredondada na segunda linha com placeholder “O que você procura hoje?”. Busca desabilitada e explicada. Sem contador fictício. Desktop: marca, busca central e controles em uma linha; navegação abaixo.

Banner: título “Pequenos estilos, grandes aventuras!”, descrição solicitada e CTA real para `/produtos`. O fluxo DOM mantém mensagem, mídia e ação nessa ordem; desktop reorganiza por grid. Sem carrossel, indicadores falsos ou promoções inventadas.

## Navegação mobile e acessibilidade

`MobileBottomNavigation`: Início, Categorias, Favoritos, Carrinho e Conta, com ícones e rótulos visíveis. Estado ativo deriva de `useRoute`, sem diferenças de estado inicial entre SSR e cliente. Conta fica ativa em entrar, cadastro e área do cliente. Links usam rotas existentes e `aria-current`.

Barra fixa com rótulos de pelo menos 12px e cinco alvos de pelo menos 58px de altura, suporte a `env(safe-area-inset-*)`, padding equivalente no layout e `scroll-padding-bottom` para reduzir risco de conteúdo/foco encoberto. Sem barra no desktop. O menu é disclosure não modal (`details`/`summary`), operável por teclado, fecha com Escape devolvendo foco e ao mudar de rota, com altura limitada e rolagem interna.

Preservados skip link, landmarks, anúncio Nuxt de navegação, labels, alt, foco visível e alvos mínimos de 44px; controles principais têm 48px. A busca usa fonte de 16px para legibilidade em dispositivos móveis. Favorito do cartão está explicitamente desabilitado e rotulado porque não existe produto cadastrado.

Transições discretas de cor, sombra e toque; sem animação contínua ou aparição obrigatória. Movimento decorativo e feedback com deslocamento somente em `prefers-reduced-motion: no-preference`; preferência reduzida limita animações/transições.

## Componentes e limites funcionais

| Componente | Papel |
| --- | --- |
| `MobileBottomNavigation` (novo) | Barra inferior, destinos existentes, estado ativo e safe-area |
| `CategoryShortcuts` (novo) | Quatro atalhos compartilhados por home, catálogo e categorias |
| `CategoryCard` | Cartão compacto colorido com ícone genérico de roupa/tag, sem faixas etárias |
| `StoreBanner` | Composição responsiva real em Vue/CSS e área de fotografia substituível |
| `ProductCard` | Estrutura refinada, slots de mídia, badge, favorito, nome, pricing e tamanhos; sem contrato de negócio ou produto inventado |
| `BrandLogo` | Marca original, com novo modo compacto |
| `SearchField` | Busca visual arredondada desabilitada e explicada |
| `MobileNavigation` | Menu disclosure compacto, sem autenticação simulada |
| `UiIcon` | Ícones consistentes; acrescentados início, grade, cabide, roupas e etiqueta; nunca aproximações da mascote |
| `MediaPlaceholder` | Reserva de imagem real, título moderno |
| `PagePlaceholder` | Telas restantes com nova tipografia e hierarquia |
| `BaseButton`, `BaseInput`, `PromoBadge`, `EmptyState`, `UiStatus` | Reutilizados e harmonizados pelos tokens e estilos compartilhados |

Categorias Bebês, Infantil e Juvenil abrem a apresentação de `/categorias`; Promoções abre `/#promocoes`. Não há query/filter falso. A vitrine apresenta quatro estruturas de produto, sem nome de peça real, preço, desconto, estoque ou tamanhos inventados. `pricing` comportará valores reais e promocionais quando autorizados; nenhum cálculo ou compra está implementado.

Carrinho e favoritos receberam estados informativos próprios e CTA de navegação para a vitrine. Sobre e contato usam a mesma linguagem; telas de autenticação mantêm campos desabilitados, sem coleta. O estado administrativo 503 herda a nova tipografia, sem liberar o painel ou alterar seus bloqueios.

## Arquivos da reformulação

Criados: `app/components/MobileBottomNavigation.vue`, `app/components/CategoryShortcuts.vue`, `app/assets/fonts/nunito-latin-variable.woff2`, `public/fonts/nunito/OFL.txt`, `public/fonts/nunito/README.md`.

Modificados: `app/assets/css/main.css`, `app/layouts/default.vue`, `app/components/BrandLogo.vue`, `CategoryCard.vue`, `StoreBanner.vue`, `ProductCard.vue`, `SearchField.vue`, `MobileNavigation.vue`, `UiIcon.vue`, `MediaPlaceholder.vue`, `PagePlaceholder.vue`; páginas `index.vue`, `produtos/index.vue`, `categorias.vue`, `carrinho.vue`, `favoritos.vue`, `sobre.vue`; `README.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN_SYSTEM.md` e `docs/VALIDATION.md`.

Não modificados: Nuxt/TypeScript/ESLint/Vitest, package/lockfile, guardas, servidor, modelagem do banco, API independente e testes existentes. Inventário de preservação comparado por SHA-256 durante a execução.

## Pendências

Receber fotografias autorizadas e conteúdo institucional, conferir composição e legibilidade com imagens reais e testar mobile/desktop em navegador. Validar teclado, safe-area, zoom, leitor de tela, console, hidratação e movimento reduzido antes de aprovar a interface para produção. Resultados efetivos em `VALIDATION.md`. O resultado preserva o conceito da referência, sem prometer equivalência visual pixel a pixel.

## Refinamento e fotografias demonstrativas — Prompt 03B

Opt-in exclusivamente em desenvolvimento: `NUXT_PUBLIC_ENABLE_DESIGN_DEMO=true npm run dev`. Configuração padrão `false`, interpretada de forma estrita por `isDesignDemoEnabled`; a fronteira `import.meta.dev` exclui o módulo de conteúdo e os imports de imagens dos builds. Mesmo uma variável `true` no runtime publicado não libera a prévia. Nenhum controle comercial foi habilitado.

Arquitetura isolada: `app/design-demo/types.ts` e `content.ts` são fixtures visuais, sem modelos de banco, SKU, slugs de compra, valores ou estoque. `useDesignDemo` carrega os fixtures por import dinâmico apenas após a condição de desenvolvimento + opt-in. O cartão também verifica a mesma condição antes de consumir uma prop demonstrativa.

Os cinco assets gerados pela ferramenta integrada image_gen são banner editorial com duas crianças fictícias, conjunto amarelo, vestido rosa, polo juvenil e conjunto de bebê em tons suaves. Prompts completos em `docs/design-demo/generation.json`, originais intactos em `docs/design-demo/originals/` e dez derivados WebP em `app/assets/design-demo/`. Não ficam em `public/`, para não serem copiados automaticamente ao build. `srcset`/`sizes`, dimensões intrínsecas, alt descritivo, eager no banner e lazy nos cartões mantêm carregamento proporcional. Uso restrito à avaliação local; não representam produtos reais da loja. Detalhes de origem e utilização em [design-demo/README.md](design-demo/README.md).

O aviso único `DesignDemoNotice` aparece no layout quando a demonstração está habilitada: “Prévia visual — imagens geradas por IA e produtos ilustrativos, sem venda.” Os cartões mostram etiqueta curta de demonstração, rótulo ilustrativo e categoria, sem repetir parágrafos pequenos. O espaço de preço usa barras estáticas sem números, rotuladas para leitor de tela como sem valor comercial. Favorito é botão nativo desabilitado e sem requisições. Sem produto de demo em rotas de detalhe ou compra.

`DesignDemoShowcase` concentra a vitrine compartilhada pela home e pelo catálogo. Quando desligado, usa os quatro cartões reservados; quando ligado, mostra os quatro fixtures. Banner mantém texto/ação separados da fotografia, que usa `object-fit: contain` para preservar rostos e roupas. Tipografia mobile recalibrada e coluna textual mais ampla; abaixo de 360px a composição empilha para preservar leitura. Desktop limita a área da fotografia a 350px de altura, sem ampliação desnecessária.

Categorias têm largura mínima de 76px, texto de 14px e scroll snap discreto. A região de rolagem é rotulada e focável por teclado; quatro cartões ficam lado a lado quando houver espaço, com rolagem interna nas menores larguras. Nenhum filtro foi simulado. Cabeçalho compensa a marca ligeiramente maior com menos padding; busca mantém explicação curta, sem aparência de campo funcional.

A navegação inferior preserva os cinco destinos, `aria-current`, alvos de 58px, safe-area e reserva inferior de conteúdo. Rótulos mínimos passaram a 11px. Nuxt DevTools continua habilitado; não houve alteração da configuração para ocultar overlays. Inspeção do pacote instalado encontrou painel de inspeção fixo com `zIndex: 999999`, acima do z-index 40 da barra. Isso indica possibilidade de sobreposição quando ferramentas estão abertas; não confirma a causa de uma sobreposição vista pelo proprietário. A validação real em navegador não foi possível. Avaliar com o inspetor fechado e comparar com o build de produção, sem alterar proteções.

### Arquivos da etapa

Criados: `app/utils/design-demo.ts`, `app/design-demo/types.ts`, `app/design-demo/content.ts`, `app/composables/useDesignDemo.ts`, `app/components/DesignDemoNotice.vue`, `app/components/DesignDemoShowcase.vue`, `tests/unit/design-demo.test.ts`, dez WebP em `app/assets/design-demo/`, cinco PNG em `docs/design-demo/originals/`, `docs/design-demo/generation.json` e `docs/design-demo/README.md`.

Modificados: `nuxt.config.ts` (somente declaração pública da opção de prévia), `.env.example`, `app/components/BrandLogo.vue`, `StoreBanner.vue`, `ProductCard.vue`, `CategoryCard.vue`, `CategoryShortcuts.vue`, `SearchField.vue`, `app/layouts/default.vue`, `app/pages/index.vue`, `app/pages/produtos/index.vue`, `app/assets/css/main.css`, `README.md`, este documento e `docs/VALIDATION.md`.

Não alterados: marca original e derivados, guardas, regras HTTP/caches de segurança, servidor, banco/modelagem, API independente, dependências e testes anteriores. O conteúdo ativo real permanece indisponível. As imagens demonstrativas permitem revisar a composição, mas não substituem fotografias reais autorizadas para publicação.

## Polimento controlado — Prompt 03C

Mantida a direção Playful Premium, sem novos componentes, imagens ou dependências. Fotografias, originais da marca, derivados, fixtures, opt-in e exclusão de produção foram preservados. Mudanças restritas a composição, apresentação e documentação.

### Banner

No mobile de 360–639px, o título passa a ocupar uma linha de grid de largura inteira, com quebra explícita entre “Pequenos estilos,” e “grandes aventuras!”. A descrição e o botão ficam na coluna esquerda; a fotografia ocupa a direita, atravessando essas duas linhas. A área da foto passa de uma fração de aproximadamente 42% para 55% da largura interna disponível, descontado o gap. Esse é um cálculo da regra CSS, não uma medição de screenshot.

A fotografia usa largura total da área e **altura automática**, preservando a imagem inteira. Não há zoom, novo recorte ou `object-fit: cover`. Assim, rostos e roupas não dependem de um enquadramento destrutivo para ganhar presença. `sizes` foi alinhado à área real planejada: até 176px na composição estreita, referência de 48vw no mobile, 320px no tablet e 304px no desktop. Os mesmos WebP e dimensões intrínsecas continuam em uso.

O título mobile usa `clamp(1.65rem, 7vw, 2rem)`; a descrição, 14px. O eyebrow decorativo fica reservado a telas a partir de 640px para reduzir densidade. Texto aprovado e destino `/produtos` do CTA foram preservados. O botão permite quebra natural do rótulo, sem truncamento, com área mínima de 48px. Abaixo de 360px o banner empilha título, descrição, mídia e ação.

No desktop, três áreas de texto/descrição/ação à esquerda e foto à direita. A imagem é limitada a 304px de largura (380px de altura), sem alargamento ou letterboxing desnecessário. A apresentação continua construída em Vue/CSS, sem utilizar a referência como fundo estático.

### Cabeçalho, aviso e cartões

- Marca compacta passa a 108px abaixo de 360px e 116px nas demais larguras; `sizes` atualizado, proporções e arquivos intactos. Menos padding no cabeçalho compensa parte do aumento. Não se reconstruiu uma assinatura horizontal.
- Aviso único: “Prévia visual • Imagens e produtos ilustrativos, sem venda.” Sem caixa, borda ou ponto gráfico extra; fonte de 12px, altura de linha 1,4 e padding vertical de 3px. O wrapper tem 6px no topo e aproxima o banner com 12px de intervalo. Continua dependente do opt-in de demonstração e com `role="note"`; os alt das imagens continuam identificando a geração por IA.
- Cartões mantêm props, slots, fixtures e comportamento. Títulos de 15px/16px, line-height 1,4 e espaço mínimo de duas linhas mantêm alinhamento entre cartões sem truncar nomes. Etiqueta mais leve, fotografia proporcional em 4:5, categoria de 12px e menos espaçamento repetitivo. Favoritos permanecem desabilitados, sem preços ou ações comerciais.
- Categorias mantêm quatro destinos e cores, com ajuste de altura/padding/gap, texto de 14px e rolagem interna acessível quando necessário. Sem `overflow-x: hidden` global.

### Navegação inferior e sobreposição

O componente de navegação, rotas e estado ativo não foram alterados. CSS usa um token de altura compartilhado `--mobile-nav-height: 72px`, somado à safe-area no controle fixo e à reserva de conteúdo/scroll. Alvos de 58px, ícones de 24px, rótulos de 12px e destaque amarelo do destino ativo. A reserva do layout inclui 12px extras; não se elevou o z-index da loja para disputar espaço com ferramentas de desenvolvimento.

A inspeção técnica do **pacote instalado** confirmou dois elementos distintos:

1. `#nuxt-devtools-anchor`/`.nuxt-devtools-panel`: controle flutuante fixo, `z-index: 2147483645`, altura de 30px; o estado padrão do frame é `position: bottom`; o fundo é `#111` quando a ferramenta usa modo dark.
2. Painel de inspeção: outro elemento fixo, `zIndex: 999999`, identificado anteriormente.

Fontes locais: `node_modules/@nuxt/devtools/dist/webcomponents/index.mjs`, `dist/runtime/plugins/view/state.js`, `dist/runtime/plugins/view/client.js` e `dist/client/_nuxt/settings-nhsdafeg.js`. Essas evidências confirmam que o DevTools instalado pode sobrepor a barra. **Não confirmam a identidade do elemento da captura anterior**, pois não foi possível inspecionar o DOM renderizado no navegador.

Para ocultar somente o controle de desenvolvimento durante avaliação:

1. Abrir o Nuxt DevTools com `Shift+Alt+D` (`Shift+Option+D` no macOS).
2. Em **DevTools Settings**, desmarcar **Show the floating panel**.
3. Fechar o painel com o mesmo atalho; o controle fica oculto enquanto o painel está fechado.
4. Para restaurar, abrir pelo atalho e marcar novamente a opção.

O código instalado associa a opção a `settings.ui.showPanel` e ignora a ocultação enquanto o painel está aberto. Não foi alterada nenhuma configuração ou preferência do usuário automaticamente. O projeto mantém `devtools.enabled: true`; produção não foi modificada para tratar essa sobreposição de desenvolvimento.

### Arquivos alterados e pendências

Alterados somente `app/assets/css/main.css`, `app/components/StoreBanner.vue`, `app/components/BrandLogo.vue`, `app/components/DesignDemoNotice.vue`, `app/components/ProductCard.vue`, `app/layouts/default.vue`, `docs/DESIGN_SYSTEM.md` e `docs/VALIDATION.md`.

Regras de apresentação implementadas para as larguras pedidas, mas sem aprovação visual: navegador indisponível. Validar 320, 360, 375, 390, 430, 768, 1024 e 1366px, zoom, foco, safe-area, console e hidratação. Antes de novos ajustes, conferir o banner com imagens ligadas e o controle DevTools oculto pela própria configuração da ferramenta.

## Correção localizada do banner e da vitrine — Prompt 03D

Escopo restrito: `app/assets/css/main.css`, `app/components/StoreBanner.vue`, `app/components/DesignDemoShowcase.vue` e os dois documentos técnicos. Marca, fotos, ProductCard, fixtures, opt-in, navegação inferior, z-index, configurações e segurança não foram alterados.

### Banner mobile

A composição do Prompt 03C adicionava uma linha inteira de título acima da fotografia vertical, cuja altura era determinada pela largura e proporção natural da imagem, sem limite mobile próprio. Essa soma de trilhas, padding e gaps aumentava o banner. Não foi medida a altura total em navegador nesta execução.

Entre 360 e 639px, o grid passa a `"copy media" "description media" "action action"`, com colunas `1.05fr / 1fr`, trilhas automáticas, gap de 8px/12px e padding de 16px/14px. A fotografia fica ao lado da mensagem desde o topo, sem aguardar um título de largura inteira; o CTA ocupa a linha seguinte, próximo aos dois blocos. Título aprovado preservado com `clamp(1.35rem, 5.7vw, 1.65rem)` e descrição de 14px.

A área da fotografia tem `height: clamp(190px, 50vw, 224px)` e a imagem usa `object-fit: contain`, largura/altura de 100% e arquivos originais intactos. Assim, reduz-se a contribuição vertical da foto sem recortar rosto ou roupa. Isso limita a **área da imagem**, não a altura total do banner: texto e zoom podem ampliar a composição sem serem truncados. Não há `transform: scale()`.

Abaixo de 360px, a composição continua empilhada por legibilidade, mas a área de mídia passa a 140px. A partir de 640px são restauradas as áreas e dimensões da composição anterior de tablet; o desktop mantém o layout horizontal existente. `sizes` foi alinhado à nova área mobile, sem nova imagem ou mudança dos fixtures.

### Grade de produtos

O proprietário confirmou que a captura de 400px corresponde à **homepage**. Home e catálogo usam o mesmo `DesignDemoShowcase`; não foi encontrada uma regra de uma coluna específica de uma dessas rotas. Antes da mudança, fonte, CSS de desenvolvimento efetivamente servido e CSS compilado já declaravam duas colunas a partir de 360px. O HTML ativo tinha quatro `article.product-card` diretamente dentro de `.product-grid`.

Sem navegador nem a captura específica disponível para inspeção, a causa da coluna única **não foi reproduzida ou determinada**. Não foi atribuída a cache, DevTools, viewport ou a um breakpoint errado sem evidência.

As regras de grade foram consolidadas no `<style scoped>` do componente compartilhado, retirando sua definição do CSS global. O próprio componente controla `display: grid`, fluxo por linha, largura de 100%, `min-inline-size: 0`, alinhamento esticado e colunas com `minmax(0, 1fr)`:

- Abaixo de 360px: uma coluna.
- A partir de 360px: duas colunas.
- A partir de 768px: três colunas e gap de 18px.
- A partir de 1200px: quatro colunas.

Os cartões filhos diretos recebem `grid-column: auto`, largura de 100%, mínimo zero e máximo de 100%, mantendo o tamanho da célula. A imagem e o título de duas linhas de ProductCard foram preservados. Essa consolidação reduz a dependência de regras globais, mas não equivale a comprovar a causa da captura anterior ou a aprovação visual da correção.

### Navegação e verificação

`MobileBottomNavigation`, token de altura, safe-area e z-index 40 intactos. A possível sobreposição do controle do Nuxt DevTools continua documentada na seção anterior, sem mudança de produção e sem atribuição definitiva do elemento observado à ferramenta.

Check completo, testes HTTP e correspondência entre escopo do DOM e stylesheet servido foram verificados; dados/imagens de demonstração continuam excluídos do build. O host de navegador retornou indisponibilidade. Layout, alturas e overflow em 320, 360, 390, 400, 430, 768 e 1366px — especialmente 390 × 680 — continuam pendentes de inspeção visual e interativa. Nenhuma correção visual foi declarada aprovada.
