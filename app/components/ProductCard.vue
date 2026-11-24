<script setup lang="ts">
import type { DesignDemoItem } from '~/design-demo/types'
import { isDesignDemoEnabled } from '~/utils/design-demo'

const props = withDefaults(defineProps<{ tone?: 'cream' | 'sky' | 'rose'; demo?: DesignDemoItem }>(), { tone: 'cream', demo: undefined })
const config = useRuntimeConfig()
const preview = computed(() => import.meta.dev && isDesignDemoEnabled(config.public.enableDesignDemo, import.meta.dev) && props.demo?.kind === 'design-demo' ? props.demo : null)
const tones = { cream: 'bg-[#FFF0D5]', sky: 'bg-sky/65', rose: 'bg-rose/60' }
</script>

<template>
  <article class="product-card">
    <div class="product-media" :class="tones[tone]">
      <slot name="media">
        <img v-if="preview" :src="preview.image.src" :srcset="`${preview.image.smallSrc} 320w, ${preview.image.src} 640w`" sizes="(min-width: 1200px) 280px, (min-width: 768px) 30vw, (min-width: 360px) 46vw, 90vw" :width="preview.image.width" :height="preview.image.height" :alt="preview.image.alt" loading="lazy" decoding="async" class="product-demo-image">
        <div v-else class="flex flex-col items-center gap-3 p-4 text-center"><UiIcon name="hanger" class="size-10 text-caramel/70" /><p class="text-xs leading-relaxed text-caramel">Fotografia em breve</p></div>
      </slot>
      <div class="product-badge-position"><slot name="badge"><span class="product-demo-badge">{{ preview ? 'Demonstração' : 'Em preparação' }}</span></slot></div>
      <slot name="favorite"><button type="button" disabled :aria-label="preview ? 'Favoritos indisponíveis na demonstração' : 'Favoritar indisponível: produto ainda não cadastrado'" class="product-favorite"><UiIcon name="heart" class="size-5" /></button></slot>
    </div>
    <div class="product-information">
      <p v-if="preview" class="product-category">{{ preview.category }}</p>
      <h3 class="product-title"><slot name="name">{{ preview ? preview.label : 'Sua próxima descoberta' }}</slot></h3>
      <div class="text-sm font-bold text-caramel"><slot name="pricing"><span v-if="preview" class="demo-price-placeholder" role="img" aria-label="Espaço de preço ilustrativo, sem valor comercial"><span /><span /></span><span v-else>Catálogo em preparação</span></slot></div>
      <div v-if="$slots.sizes" class="text-xs text-caramel"><slot name="sizes" /></div>
    </div>
  </article>
</template>
