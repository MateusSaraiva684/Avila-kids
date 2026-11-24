<script setup lang="ts">
const { content } = await useDesignDemo()
</script>

<template>
  <div class="product-grid">
    <template v-if="content">
      <ProductCard v-for="item in content.items" :key="item.label" :demo="item" :tone="item.tone" />
    </template>
    <template v-else>
      <ProductCard tone="cream" /><ProductCard tone="rose" /><ProductCard tone="sky" /><ProductCard tone="cream" />
    </template>
  </div>
</template>

<style scoped>
/* The same grid owns column sizing in both the homepage and the catalog. */
.product-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-auto-flow: row;
  align-items: stretch;
  gap: 12px;
  inline-size: 100%;
  min-inline-size: 0;
}

.product-grid > :deep(.product-card) {
  grid-column: auto;
  inline-size: 100%;
  min-inline-size: 0;
  max-inline-size: 100%;
}

@media (min-width: 360px) {
  .product-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (min-width: 768px) {
  .product-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
}

@media (min-width: 1200px) {
  .product-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
</style>
