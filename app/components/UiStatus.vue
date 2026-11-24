<script setup lang="ts">
withDefaults(defineProps<{ loading?: boolean; message: string }>(), { loading: false })
</script>

<template>
  <div role="status" :aria-busy="loading" class="rounded-2xl bg-sky/60 p-5 text-sm leading-relaxed">
    <span v-if="loading" aria-hidden="true" class="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-caramel border-t-transparent" />
    {{ message }}
  </div>
</template>
