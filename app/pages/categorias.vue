<script setup lang="ts">
useSeoMeta({ title: 'Categorias' })
const { data: categories, error } = await useFetch('/api/catalog/categories')
</script>
<template>
  <section class="space-y-7"><div class="page-intro"><p class="eyebrow">Um mundo para explorar</p><h1 class="section-title">Cada fase tem seu estilo.</h1></div><div v-if="categories?.length" class="grid gap-4 sm:grid-cols-3"><NuxtLink v-for="c in categories" :key="c.id" :to="{ path: '/produtos', query: { category: c.slug } }" class="rounded-3xl bg-white p-6 text-xl font-extrabold">{{ c.name }}</NuxtLink></div><EmptyState v-else title="Categorias em preparação" :description="error ? 'Tente novamente em instantes.' : 'As categorias aparecerão aqui quando forem publicadas pela loja.'" /></section>
</template>
