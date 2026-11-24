# Fotografias demonstrativas — uso exclusivamente local

Geradas em 16/11/2026 com a ferramenta integrada **image_gen**, conforme autorização do Prompt 03B. Não foram utilizadas fotografias de crianças reais, bancos de imagens externos ou a fotografia da referência aprovada. A cena editorial usa personagens fictícios gerados por IA. As roupas também são imagens sintéticas e não representam catálogo, disponibilidade ou coleção da Ávila Kids.

## Origem, finalidade e uso

A finalidade autorizada é avaliação visual local. Não há licença de fotografia de terceiros a atribuir: são outputs de geração por IA solicitada nesta tarefa, não material de um banco de imagens. Isso não constitui uma liberação para publicar a demonstração como produto real. Antes de qualquer uso público, revisar imagens, conteúdo e adequação à finalidade; a implementação atual exclui a prévia de produção.

A logomarca e mascote originais não foram usadas como alvo de geração ou modificadas. Nenhuma abelhinha artificial foi criada.

## Arquivos e prompts

Os cinco prompts finais completos, ferramenta e caminhos de origem estão em [generation.json](generation.json). Cada imagem foi gerada por uma chamada própria à ferramenta integrada, sem CLI/API externa. Originais PNG foram copiados sem alterações de bytes para `docs/design-demo/originals/`; os originais da ferramenta também foram mantidos no local de origem.

| Arquivo-base | Conteúdo | Original | WebP pequeno | WebP maior |
| --- | --- | --- | --- | --- |
| `banner-infantil-demo` | Duas crianças fictícias, vestido rosa e camisa azul, fundo suave | 1122 × 1402 PNG | 480 × 600, 19.040 bytes | 960 × 1200, 51.448 bytes |
| `conjunto-amarelo-demo` | Blusa e shorts amarelos | 1122 × 1402 PNG | 320 × 400, 8.234 bytes | 640 × 800, 24.364 bytes |
| `vestido-rosa-demo` | Vestido rosa floral em cabide | 1122 × 1402 PNG | 320 × 400, 13.992 bytes | 640 × 800, 48.558 bytes |
| `camiseta-juvenil-demo` | Polo juvenil azul-marinho e creme | 1122 × 1402 PNG | 320 × 400, 9.266 bytes | 640 × 800, 25.442 bytes |
| `conjunto-bebe-demo` | Conjunto de bebê creme e verde suave | 1122 × 1402 PNG | 320 × 400, 6.102 bytes | 640 × 800, 19.058 bytes |

Derivadas em `app/assets/design-demo/`, nomes-base acima e sufixo `-small.webp` para as menores. Otimização determinística com Pillow: resize Lanczos proporcional e WebP qualidade 86, método 6; sem recorte de rostos, roupas ou remoção de fundo. Dimensões e imagens foram inspecionadas em arquivo; isso não equivale à validação do layout em navegador.

## Ativar

Na raiz do projeto, inicie **um** servidor Nuxt de desenvolvimento com opt-in explícito:

```bash
NUXT_PUBLIC_ENABLE_DESIGN_DEMO=true npm run dev
```

Alternativamente, configure `NUXT_PUBLIC_ENABLE_DESIGN_DEMO=true` no `.env` local e reinicie o servidor. `.env.example` registra `false`. Uma instância já iniciada precisa ser reiniciada para receber uma variável de ambiente diferente; não iniciar outra no mesmo projeto para contornar o lock do Nuxt.

## Desativar

Remova a variável ou defina `NUXT_PUBLIC_ENABLE_DESIGN_DEMO=false` e reinicie o desenvolvimento. Retornam o banner reservado e os cartões sem dados. Não há produto demonstrativo em página de detalhe, carrinho, favoritos ou checkout.

## Exclusão de produção

A configuração Nuxt tem `runtimeConfig.public.enableDesignDemo: false`. O parser aceita somente booleano `true` ou string exata `true`, e exige desenvolvimento. `useDesignDemo` usa uma fronteira de compilação `import.meta.dev` antes do import dinâmico de `content.ts`. Assim, o build não inclui os imports das fotografias nem o módulo de fixtures. Definir a variável como `true` no runtime de produção não libera a demonstração.

Imagens não ficam em `public/`: assets importados somente pela ramificação de desenvolvimento não são copiados para `.output/public`. Originais em `docs/` também não são servidos. Esse isolamento foi verificado no build. Não adicionar os assets a importações estáticas de componentes públicos nem mover as imagens para `public/` para ativar a demonstração.

A variável é pública porque controla apresentação, não autorização ou dados sensíveis. Não deve receber segredos. A documentação oficial de [runtime config do Nuxt](https://nuxt.com/docs/4.x/guide/going-further/runtime-config) foi consultada para o mapeamento da variável.

## Substituição futura

`app/design-demo/content.ts` contém somente objetos `kind: 'design-demo'`, rótulo ilustrativo, categoria visual, tom e mídia. Não há SKU, slug comercial, preço numérico, disponibilidade, estoque, IDs de banco ou funções de compra. Não reutilizar esses tipos como modelo de produto de banco futuro. Quando o catálogo real for autorizado, criar contratos de dados próprios e remover a prévia ou mantê-la exclusivamente como fixture de desenvolvimento.
