<script setup lang="ts">
const { data: categories } = await useFetch('/api/catalog/categories')
</script>
<template>
  <div>
    <div class="category-shortcuts" role="region" aria-label="Atalhos de categoria, com rolagem em telas estreitas" tabindex="0">
      <CategoryCard v-for="category in categories" :key="category.id" :title="category.name" :to="`/produtos?category=${encodeURIComponent(category.slug)}`" tone="sky" icon="shirt" />
    </div>
    <p v-if="!categories?.length" class="mt-3 text-xs leading-relaxed text-caramel">Nenhuma categoria publicada ainda.</p>
  </div>
</template>
