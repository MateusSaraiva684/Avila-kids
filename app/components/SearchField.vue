<script setup lang="ts">
const id = useId()
const query = ref('')
</script>
<template>
  <form class="min-w-0" role="search" @submit.prevent="navigateTo({ path: '/produtos', query: { q: query } })"><label :for="id" class="sr-only">Buscar na loja</label><div class="relative"><UiIcon name="search" class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-caramel" /><input :id="id" v-model="query" type="search" maxlength="100" placeholder="O que você procura hoje?" class="min-h-12 w-full rounded-full border border-caramel/30 bg-white py-3 pl-12 pr-20 text-base text-ink placeholder:text-caramel"><button class="absolute right-3 top-1 min-h-11 font-bold" type="submit">Buscar</button></div></form>
</template>
