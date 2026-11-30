<script setup lang="ts">
import type { CatalogProduct } from '#shared/types/commerce'
import { money } from '~/utils/money'
defineProps<{ product: CatalogProduct }>()
const { favorites, favorite, ready, favoriteBusy, favoriteError } = useShopping()
</script>
<template>
  <ProductCard>
    <template v-if="product.imageUrl" #media><StoreImage :src="product.imageUrl" :alt="product.imageAlt ?? product.name" class="h-full w-full object-cover" :width="640" :height="800" /></template>
    <template #badge><span class="product-demo-badge">{{ product.variants.some(v => v.available) ? 'Disponível' : 'Indisponível' }}</span></template>
    <template #favorite><button class="product-favorite" type="button" :disabled="!ready || favoriteBusy" :aria-pressed="favorites.includes(product.slug)" :aria-label="`Favoritar ${product.name}`" @click="favorite(product.slug)"><UiIcon name="heart" class="size-5" /></button></template>
    <template #name><NuxtLink :to="`/produtos/${product.slug}`">{{ product.name }}</NuxtLink></template>
    <template #pricing>A partir de {{ money(product.priceCents) }}</template>
    <template #sizes><span v-if="favoriteError" role="alert">{{ favoriteError }}</span>{{ product.category }} · {{ [...new Set(product.variants.map(v => v.size))].join(' · ') }}</template>
  </ProductCard>
</template>
