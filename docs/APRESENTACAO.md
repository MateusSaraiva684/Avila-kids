# Apresentação da Ávila Kids

Roteiro para uma demonstração de **6 a 8 minutos**, com navegação na aplicação e explicação das principais funcionalidades.

- [Site publicado](https://avila-kids-homologacao.mateussaraiva684.workers.dev)
- [Painel administrativo](https://avila-kids-homologacao.mateussaraiva684.workers.dev/admin)
- [Código-fonte](https://github.com/MateusSaraiva684/Avila-kids)
- [Propósito, framework e tecnologias](../README.md)

## Preparação da demonstração

Deixe o site, este roteiro e o código abertos. Para mostrar o painel publicado, utilize a conta administrativa já autorizada e faça o login/MFA antes de compartilhar a tela.

A navegação pública pode ser apresentada no site publicado. Para criar produtos e pedidos de exemplo, demonstrar reservas e pagamentos, use o ambiente local. O catálogo publicado pode conter produtos de referência identificados como teste; eles não comprovam disponibilidade de mercadoria real.

### Fluxo local automatizado

O teste visual prepara uma conta com MFA, um banco D1 descartável e dados de exemplo locais. Demonstra o carrinho, pedido com variações, promoção e cupom, busca por código, detalhes e cópia. Não abre o WhatsApp nem cria pedidos no banco remoto.

Na raiz do repositório, com Node.js 24 e npm 11:

```bash
npm ci
npm run build:cloudflare
PLAYWRIGHT_BROWSERS_PATH=/tmp/avila-playwright npx playwright install chromium
npm run test:visual:orders
```

Esse teste executa o Chromium sem janela e gera capturas em `.cache/15/`, incluindo `cart-result.png`, `orders-390.png`, `orders-1440.png` e `order-detail-mobile.png`. Abra as capturas durante a apresentação para complementar a navegação pública. O teste pode baixar a fotografia pública de referência se ela não estiver no cache; as capturas não são um vídeo gravado.

Para demonstrar também o cadastro de produtos e suas fotos, execute `npm run test:visual`; o upload Cloudinary é simulado apenas nesse teste local. Para operar manualmente o emulador com painel e banco persistente local, consulte a configuração em [docs/11/REPORT.md](11/REPORT.md).

## 1. Propósito da aplicação — 40 segundos

**Mostrar:** página inicial e acesso ao catálogo.

**Fala sugerida:**

> A Ávila Kids é uma aplicação para uma loja de moda infantil e juvenil. O cliente encontra as peças, escolhe tamanho e cor e prepara uma solicitação pelo WhatsApp. A loja administra os produtos, o estoque e os pedidos em um painel próprio, incluindo as vendas presenciais.

**Destacar:** o catálogo e a administração fazem parte da mesma aplicação; o estoque é compartilhado entre os canais.

## 2. Framework e escolha técnica — 1 minuto

**Mostrar:** `package.json`, `app/pages/produtos/[slug].vue` e uma rota em `server/api/`.

**Fala sugerida:**

> O framework principal é o Nuxt 4, baseado em Vue 3 e utilizado com TypeScript. Ele foi escolhido por organizar as páginas e as APIs no mesmo projeto. Os componentes Vue permitem reutilizar partes da interface, como cartões e formulários. A renderização no servidor entrega o conteúdo inicial e os metadados de compartilhamento dos produtos. O projeto é publicado no Cloudflare Workers e utiliza o banco D1.

**Relacionar à implementação:**

| Parte do projeto | O que explicar |
| --- | --- |
| `app/pages/` | Páginas da loja e do painel, com rotas organizadas por arquivos. |
| `app/components/` | Componentes reutilizáveis de produtos, fotos, formulários e pedidos. |
| `server/api/` | Endpoints que recebem as operações da interface. |
| `server/services/` | Regras de pedidos, estoque e autenticação. |
| `server/database/migrations/` | Evolução versionada do banco de dados. |

Referências: [renderização](https://nuxt.com/docs/4.x/guide/concepts/rendering) e [rotas de servidor](https://nuxt.com/docs/4.x/directory-structure/server) na documentação oficial do Nuxt.

## 3. Catálogo e escolha de peças — 1 minuto

**Mostrar:** `/produtos`, uma página de produto e a visualização em largura de celular.

1. Apresente a busca e as categorias disponíveis.
2. Abra uma peça e mostre fotografia, descrição e preço.
3. Selecione tamanho, cor e quantidade entre as opções disponíveis.
4. Adicione a peça ao carrinho.

**Fala sugerida:**

> Cada peça pode ter diferentes tamanhos e cores. O cliente seleciona a variação desejada antes de adicionar ao carrinho. A interface se adapta ao celular, e a disponibilidade é conferida novamente no servidor ao registrar a solicitação.

## 4. Carrinho e solicitação pelo WhatsApp — 1 minuto e 20 segundos

**Mostrar:** no ambiente local ou nas capturas do teste, o carrinho e a tela de solicitação registrada.

1. Mostre dois itens, suas variações e quantidades.
2. Explique os campos de nome, contato, recebimento, pagamento pretendido, cupom e observações.
3. Registre a solicitação local e destaque o código no formato `AK-000001`.
4. Apresente o resumo copiado pelo painel: peças, preços, desconto, total e frete a combinar.

**Fala sugerida:**

> O pedido recebe um código comercial permanente e um resumo com as opções escolhidas e os valores registrados naquele momento. Esse texto é preparado para o WhatsApp oficial. O cliente precisa enviar a mensagem e aguardar a confirmação da loja. O botão não comprova pagamento nem reserva estoque automaticamente.

**Explicar:** o link usa `wa.me`; não há envio automático por uma API de WhatsApp. Para várias peças, o texto descreve os itens e inclui uma única URL pública de produto. A exibição da miniatura depende do aplicativo e não foi comprovada pelos testes.

## 5. Cadastro e gestão de produtos — 1 minuto

**Mostrar:** `/admin/produtos` com a sessão autorizada, ou as capturas locais do teste de produtos.

1. Apresente o formulário de nome, categoria e descrição.
2. Mostre fotografias, escolha da principal e organização da galeria.
3. Explique preço de custo, venda e margem bruta exibida ao administrador.
4. Mostre combinações de tamanho e cor com estoque por variação.
5. Aponte salvar rascunho, publicar, duplicar e editar preço/estoque.

**Fala sugerida:**

> O cadastro concentra as informações da peça em uma tela. O sistema pode gerar SKU por variação e permite definir quantidades diferentes para cada combinação. A duplicação reaproveita os dados de cadastro com estoque zerado. Os custos e as informações internas ficam na área administrativa.

## 6. Atendimento, estoque e vendas — 1 minuto e 20 segundos

**Mostrar:** `/admin/pedidos` e, no ambiente local, os registros de uma operação de exemplo.

1. Busque um pedido pelo código comercial.
2. Mostre miniaturas, nome das peças, tamanhos, cores, quantidades, valores e situação.
3. Abra os detalhes e use a ação de copiar o resumo.
4. Explique a confirmação pela loja e a reserva de 24 horas.
5. Aponte o registro manual de pagamento, conclusão e cancelamento.
6. Mostre onde ficam vendas presenciais e relatórios.

**Fala sugerida:**

> O administrador localiza o pedido pelo mesmo código que o cliente vê no WhatsApp. A reserva de estoque acontece após a confirmação da loja e tem prazo de 24 horas. Pagamentos são registrados manualmente, e o cancelamento libera a reserva. As vendas presenciais usam o mesmo controle de estoque.

**Diferenciar:** pagamento pretendido pelo cliente e pagamento efetivamente registrado são informações distintas. A aplicação não processa cartões ou confirma Pix automaticamente.

## 7. Validação e encerramento — 40 segundos

**Mostrar:** os comandos de testes em `package.json` e o [relatório da entrega](15/REPORT.md).

**Fala sugerida:**

> A aplicação possui testes unitários, testes com D1 local e testes de interface no Chromium. Eles verificam regras comerciais, autenticação, MFA, concorrência dos códigos e o fluxo de pedidos. Na entrega da fase 15, foram registrados 106 testes unitários, 87 grupos D1 e 57 verificações HTTP publicadas. O código está disponível no GitHub e o catálogo pode ser acessado pelo link do projeto.

Esses números descrevem a validação documentada da entrega; não significam que os testes tenham sido executados novamente apenas pela edição deste roteiro.

**Encerramento sugerido:**

> A Ávila Kids reúne a descoberta das peças pelo cliente e a organização do atendimento pela loja, com pedidos pelo WhatsApp e gestão do estoque no mesmo sistema.
