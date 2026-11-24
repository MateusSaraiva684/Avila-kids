<script setup lang="ts">
useSeoMeta({ title: 'Criar conta', robots: 'noindex, nofollow' })
</script>
<template>
  <section class="mx-auto max-w-lg space-y-6 rounded-3xl bg-white p-6"><h1 class="section-title">Criar conta</h1><p>Um cantinho para acompanhar suas descobertas.</p><AccountAuthForm register /><NuxtLink class="text-link" to="/entrar">Já tenho conta</NuxtLink></section>
</template>
