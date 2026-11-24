// Imported only inside the development branch of useDesignDemo.
import banner from '~/assets/design-demo/banner-infantil-demo.webp'
import bannerSmall from '~/assets/design-demo/banner-infantil-demo-small.webp'
import yellow from '~/assets/design-demo/conjunto-amarelo-demo.webp'
import yellowSmall from '~/assets/design-demo/conjunto-amarelo-demo-small.webp'
import pink from '~/assets/design-demo/vestido-rosa-demo.webp'
import pinkSmall from '~/assets/design-demo/vestido-rosa-demo-small.webp'
import polo from '~/assets/design-demo/camiseta-juvenil-demo.webp'
import poloSmall from '~/assets/design-demo/camiseta-juvenil-demo-small.webp'
import baby from '~/assets/design-demo/conjunto-bebe-demo.webp'
import babySmall from '~/assets/design-demo/conjunto-bebe-demo-small.webp'
import type { DesignDemoContent } from './types'

export const designDemo = {
  banner: {
    src: banner, smallSrc: bannerSmall, width: 960, height: 1200,
    alt: 'Imagem gerada por IA para demonstração: duas crianças fictícias, uma com vestido rosa e outra com camisa azul e calça creme, em fundo suave.',
  },
  items: [
    { kind: 'design-demo', label: 'Conjunto amarelo', category: 'Infantil', tone: 'cream', image: { src: yellow, smallSrc: yellowSmall, width: 640, height: 800, alt: 'Imagem demonstrativa gerada por IA: blusa e shorts infantis amarelos em fundo claro.' } },
    { kind: 'design-demo', label: 'Vestido floral rosa', category: 'Infantil', tone: 'rose', image: { src: pink, smallSrc: pinkSmall, width: 640, height: 800, alt: 'Imagem demonstrativa gerada por IA: vestido rosa de mangas curtas com estampa floral delicada em cabide de madeira.' } },
    { kind: 'design-demo', label: 'Polo listrada', category: 'Juvenil', tone: 'sky', image: { src: polo, smallSrc: poloSmall, width: 640, height: 800, alt: 'Imagem demonstrativa gerada por IA: polo juvenil com listras azul-marinho e creme em cabide de madeira.' } },
    { kind: 'design-demo', label: 'Conjunto aconchego', category: 'Bebês', tone: 'cream', image: { src: baby, smallSrc: babySmall, width: 640, height: 800, alt: 'Imagem demonstrativa gerada por IA: conjunto de bebê com blusa creme e verde suave e calça verde em fundo claro.' } },
  ],
} as const satisfies DesignDemoContent
