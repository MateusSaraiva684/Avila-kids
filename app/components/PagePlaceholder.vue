<script setup lang="ts">
defineProps<{ title: string; description: string; area?: string }>()
</script>

<template>
  <section class="mx-auto max-w-3xl space-y-5 py-2 sm:py-5">
    <p class="eyebrow">{{ area || 'Nossa loja' }} · Em preparação</p>
    <h1 class="section-title">{{ title }}</h1>
    <div class="card space-y-4">
      <p class="leading-relaxed text-caramel">{{ description }}</p>
      <slot />
      <NuxtLink to="/" class="text-link">Voltar ao início</NuxtLink>
    </div>
  </section>
</template>
