<script setup lang="ts">
withDefaults(defineProps<{ label: string; note?: string; tone?: 'cream' | 'sky' | 'rose' }>(), { note: 'Espaço reservado para imagem original', tone: 'cream' })
const tones = { cream: 'bg-cream', sky: 'bg-sky', rose: 'bg-rose' }
</script>

<template>
  <div class="media-placeholder relative isolate flex min-h-64 items-center justify-center overflow-hidden p-8 text-center" :class="tones[tone]">
    <div aria-hidden="true" class="absolute inset-5 rounded-[inherit] border border-dashed border-caramel/30" />
    <div class="relative max-w-56 space-y-3">
      <span aria-hidden="true" class="mx-auto block h-9 w-px bg-caramel/35" />
      <p class="font-display text-lg font-extrabold text-caramel">{{ label }}</p>
      <p class="text-[11px] leading-relaxed tracking-wide text-caramel">{{ note }}</p>
    </div>
  </div>
</template>
