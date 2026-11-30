<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
import type { CatalogProduct } from '#shared/types/commerce'
useSeoMeta({ title: 'Favoritos' })
const { favorites, ready } = useShopping()
const products = ref<CatalogProduct[]>([])
const loading = ref(false)
watch([favorites, ready], async () => {
  loading.value = true
  const saved = [...favorites.value]
  const rows = await Promise.all(saved.map(slug => clientFetch('/api/catalog', { query: { slug } }).catch(() => null)))
  products.value = rows.flatMap(r => r?.products ?? [])
  loading.value = false
}, { deep: true, immediate: true })
</script>
<template>
  <section class="space-y-6"><div class="page-intro"><p class="eyebrow">Seu cantinho</p><h1 class="section-title">Minhas peças favoritas</h1><p class="mt-3">Sua seleção fica salva neste dispositivo.</p></div><p v-if="loading || !ready" role="status">Carregando favoritos…</p><div v-else-if="products.length" class="grid grid-cols-2 gap-4 lg:grid-cols-4"><CatalogCard v-for="product in products" :key="product.id" :product="product" /></div><EmptyState v-else title="Novas descobertas esperam por você" description="Salve peças na vitrine para encontrá-las aqui. Peças não publicadas deixam de aparecer." /><NuxtLink class="text-link" to="/produtos">Explorar peças</NuxtLink></section>
</template>
