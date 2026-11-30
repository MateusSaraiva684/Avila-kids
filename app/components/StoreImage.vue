<script setup lang="ts">
import { imageSources, optimizedImage } from '#shared/utils/product-image'
const props = withDefaults(defineProps<{ src?: string | null; alt?: string | null; width?: number; height?: number; eager?: boolean; sizes?: string }>(), { src: undefined, width: 640, height: 800, alt: 'Fotografia do produto', sizes: '(max-width: 640px) 50vw, 320px' })
const failed = ref(false)
watch(() => props.src, () => { failed.value = false })
</script>
<template><img v-if="src && !failed" :src="optimizedImage(src, width > 640 ? 1280 : width <= 320 ? 320 : 640)" :srcset="imageSources(src)" :sizes="sizes" :alt="alt ?? 'Fotografia do produto'" :width="width" :height="height" :loading="eager ? 'eager' : 'lazy'" decoding="async" @error="failed = true"><span v-else role="img" :aria-label="alt ?? 'Fotografia indisponível'" class="inline-flex items-center justify-center bg-cream p-2 text-caramel"><UiIcon name="hanger" class="size-8" /><span class="sr-only">Fotografia indisponível</span></span></template>
