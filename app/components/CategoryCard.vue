<script setup lang="ts">
defineProps<{ title: string; to: string; tone: 'sky' | 'rose' | 'honey' | 'peach'; icon: 'baby' | 'shirt' | 'hoodie' | 'tag' }>()
const tones = { sky: 'bg-sky', rose: 'bg-rose', honey: 'bg-honey/35', peach: 'bg-[#FFE7CF]' }
</script>

<template>
  <NuxtLink :to="to" class="category-card group" :class="tones[tone]">
    <span class="category-art" aria-hidden="true"><UiIcon :name="icon" class="size-9 sm:size-11" /></span>
    <h3 class="text-sm font-extrabold sm:text-base">{{ title }}</h3>
  </NuxtLink>
</template>
