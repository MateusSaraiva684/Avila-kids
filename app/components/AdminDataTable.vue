<script setup lang="ts">
defineProps<{ rows: Record<string, unknown>[]; columns: { key: string; label: string }[] }>()
</script>
<template>
  <div class="overflow-x-auto rounded-3xl bg-white p-4"><table v-if="rows.length" class="w-full text-left"><thead><tr><th v-for="c in columns" :key="c.key" class="p-3">{{ c.label }}</th></tr></thead><tbody><tr v-for="(row, index) in rows" :key="String(row.id ?? index)" class="border-t border-caramel/20"><td v-for="c in columns" :key="c.key" class="max-w-xs break-words p-3">{{ row[c.key] ?? '—' }}</td></tr></tbody></table><p v-else class="p-4">Nenhum registro neste período.</p></div>
</template>
