<script setup lang="ts">
const props = defineProps<{ name: 'search' | 'bag' | 'heart' | 'user' | 'arrow' | 'menu' | 'plus' | 'location' | 'message' | 'lock' | 'home' | 'grid' | 'hanger' | 'baby' | 'shirt' | 'hoodie' | 'tag' }>()
const paths = {
  home: 'm3 10 9-7 9 7v11h-6v-7H9v7H3V10Z',
  grid: 'M3 3h7v7H3V3Zm11 0h7v7h-7V3ZM3 14h7v7H3v-7Zm11 0h7v7h-7v-7Z',
  hanger: 'M10 7a2 2 0 1 1 4 0c0 2-2 2-2 4m0 0L3 17v2h18v-2l-9-6Z',
  baby: 'M8 3h8l4 4-3 3v5l-3 6h-4l-3-6v-5L4 7l4-4Zm1 0a3 3 0 0 0 6 0M7 14h10m-5 3v4',
  shirt: 'M8 3h8l5 4-3 4-2-1v11H8V10l-2 1-3-4 5-4Zm1 0a3 3 0 0 0 6 0',
  hoodie: 'M8 6 6 8 3 19l4 1 2-9v10h6V11l2 9 4-1-3-11-2-2M8 6c0-5 8-5 8 0l-4 3-4-3Zm2 10h4m-4-7v4m4-4v4',
  tag: 'm3 3 9 1 9 9-9 9-9-9V3Zm4 4h.01M11 10l5 7m0-7-5 7',
  search: 'm21 21-4.4-4.4M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0',
  bag: 'M5 7h14l1 14H4L5 7Zm3 0V6a4 4 0 0 1 8 0v1',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  user: 'M20 21v-2a8 8 0 0 0-16 0v2M16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  plus: 'M12 4v16M4 12h16',
  location: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  message: 'M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.8L3 21l1.3-5a9 9 0 1 1 16.7-4.5ZM8 10h8M8 14h5',
  lock: 'M5 10h14v11H5V10Zm3 0V6a4 4 0 0 1 8 0v4m-4 5v2',
}
</script>

<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="size-5 shrink-0"><path :d="paths[props.name]" /></svg>
</template>
