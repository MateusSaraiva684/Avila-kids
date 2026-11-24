<script setup lang="ts">
useSeoMeta({ title: 'Produtos' })
const route = useRoute()
const q = ref(String(route.query.q ?? ''))
const category = ref(String(route.query.category ?? ''))
const size = ref(String(route.query.size ?? ''))
const offset = ref(0)
const query = computed(() => ({ q: q.value, category: category.value, size: size.value, offset: offset.value }))
const { data, status, error } = await useFetch('/api/catalog', { query })
const { data: categories } = await useFetch('/api/catalog/categories')
const { enabled: designDemoEnabled } = await useDesignDemo()
watch([q, category, size], () => { offset.value = 0 })
</script>
<template>
  <div class="space-y-7">
    <div class="page-intro"><p class="eyebrow">O universo Ávila Kids</p><h1 class="section-title">Estilo para cada aventura.</h1><p class="mt-3 text-caramel">Escolha peças para acompanhar cada fase.</p></div>
    <form class="grid gap-4 rounded-3xl bg-white p-5 sm:grid-cols-3" role="search" @submit.prevent>
      <label class="store-field">Buscar<input v-model="q" type="search" maxlength="100" placeholder="Nome da peça"></label>
      <label class="store-field">Categoria<select v-model="category"><option value="">Todas</option><option v-for="c in categories" :key="c.id" :value="c.slug">{{ c.name }}</option></select></label>
      <label class="store-field">Tamanho<input v-model="size" maxlength="40" placeholder="Ex.: 6"></label>
    </form>
    <UiStatus v-if="status === 'pending'" message="Carregando peças…" />
    <UiStatus v-else-if="error" message="Não foi possível carregar a vitrine. Tente novamente." />
    <template v-else-if="data?.enabled">
      <div v-if="data.products.length" class="grid grid-cols-2 gap-4 lg:grid-cols-4"><CatalogCard v-for="product in data.products" :key="product.id" :product="product" /></div>
      <EmptyState v-else title="Nenhuma peça encontrada" description="Tente outra busca ou volte em breve para conhecer as novidades." />
      <nav class="flex gap-3" aria-label="Páginas do catálogo"><button v-if="offset > 0" class="button-secondary" @click="offset -= 24">Anterior</button><button v-if="data.products.length === 24" class="button-secondary" @click="offset += 24">Próxima</button></nav>
    </template>
    <UiStatus v-else-if="!designDemoEnabled" message="Catálogo em preparação — compras ainda indisponíveis." />
    <DesignDemoShowcase v-if="!data?.enabled" />
  </div>
</template>
