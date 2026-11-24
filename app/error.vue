<script setup lang="ts">
import type { NuxtError } from '#app'
defineProps<{ error: NuxtError }>()
</script>

<template>
  <AdminUnavailable v-if="error.statusCode === 503" />
  <main v-else class="page-shell flex min-h-screen flex-col items-start justify-center gap-6 py-12">
    <BrandLogo />
    <p class="eyebrow mt-8">Ávila Kids · {{ error.statusCode }}</p>
    <h1 class="font-display text-3xl sm:text-4xl">Não foi possível abrir esta página.</h1>
    <p class="max-w-xl text-caramel">Verifique o endereço ou volte ao início da loja.</p>
    <a href="/" class="button-primary">Voltar ao início <UiIcon name="arrow" /></a>
  </main>
</template>
