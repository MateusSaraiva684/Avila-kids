<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'honey' | 'rose' | 'sky' }>(), { tone: 'honey' })
const tones = { honey: 'bg-honey/50', rose: 'bg-rose', sky: 'bg-sky' }
</script>

<template>
  <span class="inline-flex w-fit items-center rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink" :class="tones[tone]"><slot>Em preparação</slot></span>
</template>
