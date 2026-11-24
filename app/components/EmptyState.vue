<script setup lang="ts">
defineProps<{ title: string; description: string }>()
</script>

<template>
  <div class="rounded-3xl border border-dashed border-caramel/30 bg-white/50 p-7 text-center sm:p-10">
    <span aria-hidden="true" class="mx-auto mb-4 block size-3 rounded-full bg-honey" />
    <h3 class="font-display text-2xl">{{ title }}</h3>
    <p class="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-caramel">{{ description }}</p>
    <slot />
  </div>
</template>
