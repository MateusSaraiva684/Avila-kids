<script setup lang="ts">
useSeoMeta({ title: 'Entrar', robots: 'noindex, nofollow' })
const { data: config } = await useFetch('/api/store/config')
</script>
<template>
  <section class="mx-auto max-w-lg space-y-6 rounded-3xl bg-white p-6"><h1 class="section-title">Entrar</h1><p>Acesse sua conta com senha e autenticador.</p><AccountAuthForm /><NuxtLink v-if="config?.registration" class="text-link" to="/cadastro">Criar conta</NuxtLink></section>
</template>
