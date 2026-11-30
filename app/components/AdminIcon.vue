<script setup lang="ts">
defineProps<{ name: string }>()
const paths: Record<string, string> = {
  cart: 'M2 3h3l3 12h11l3-9H6M9 21h.01M19 21h.01', bars: 'M4 14v6M10 8v12M16 3v17M22 10v10', arrow: 'M4 12h16m-6-6 6 6-6 6', shirt: 'M8 3h8l5 4-3 4-2-1v11H8V10l-2 1-3-4 5-4Zm1 0a3 3 0 0 0 6 0',
  home: 'm3 10 9-7 9 7v11h-6v-7H9v7H3V10Z', box: 'm3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v10M7 5l10 4',
  grid: 'M3 3h7v7H3V3Zm11 0h7v7h-7V3ZM3 14h7v7H3v-7Zm11 0h7v7h-7v-7Z', layers: 'm3 7 9-4 9 4-9 4-9-4Zm0 5 9 4 9-4M3 17l9 4 9-4',
  bag: 'M5 7h14l1 14H4L5 7Zm3 0V6a4 4 0 0 1 8 0v1', store: 'M3 10V4h18v6M5 13v8h14v-8M9 21v-6h6v6M3 4l-1 6a3 3 0 0 0 5 2 3 3 0 0 0 5 0 3 3 0 0 0 5 0 3 3 0 0 0 5-2l-1-6',
  users: 'M16 21v-2a6 6 0 0 0-12 0v2M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0m3-3a4 4 0 0 1 0 8m3 9v-2a6 6 0 0 0-3-5',
  tag: 'm3 3 9 1 9 9-9 9-9-9V3Zm4 4h.01M11 10l5 7m0-7-5 7', image: 'M3 3h18v18H3V3Zm0 14 6-6 4 4 3-3 5 5M16 7h.01',
  chart: 'M4 3v18h17M8 16l4-5 4 2 5-8', settings: 'm9 3-1 3-3 1-2 4 2 2v3l3 2 1 3h6l1-3 3-2v-3l2-2-2-4-3-1-1-3H9Zm6 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2', user: 'M20 21v-2a8 8 0 0 0-16 0v2M16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  external: 'M14 3h7v7m0-7L10 14M10 3H3v18h18v-7', logout: 'M9 3H3v18h6m5-14 5 5-5 5M8 12h13', menu: 'M4 6h16M4 12h16M4 18h16',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4', close: 'm6 6 12 12M6 18 18 6', chevron: 'm9 5 7 7-7 7', down: 'm6 9 6 6 6-6',
  more: 'M5 12h.01M12 12h.01M19 12h.01', plus: 'M12 4v16M4 12h16', money: 'M12 2v20m5-16H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H6',
  trend: 'm3 17 6-6 4 4 8-10m-6 0h6v6', alert: 'm12 3 10 18H2L12 3Zm0 6v5m0 3h.01', calendar: 'M4 5h16v16H4V5Zm4-3v6m8-6v6M4 11h16',
  search: 'm21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0', check: 'm5 12 4 4L19 6', shield: 'm12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Zm-4 10 3 3 5-6', edit: 'm15 3 6 6-12 12H3v-6L15 3Zm-2 2 6 6',
}
</script>
<template><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="admin-icon"><path :d="paths[name] ?? paths.grid" /></svg></template>
