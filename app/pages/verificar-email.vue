<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
useSeoMeta({ title: 'Verificar e-mail', robots: 'noindex, nofollow', referrer: 'no-referrer' })
const { token, ready } = useAuthLinkToken()
const busy = ref(false)
const done = ref(false)
const message = ref('')
async function verify() {
  busy.value = true
  try {
    await clientFetch('/api/auth/verify-email', { method: 'POST', body: { token: token.value } })
    token.value = ''; done.value = true; message.value = 'E-mail verificado. Você pode voltar para sua conta.'
  }
  catch { message.value = 'Não foi possível verificar. O link pode estar inválido ou expirado.' }
  finally { busy.value = false }
}
</script>
<template>
  <section class="mx-auto max-w-lg space-y-5 rounded-3xl bg-white p-6"><h1 class="section-title">Verificar meu e-mail</h1><p>Confirme seu endereço para proteger seu acesso à Ávila Kids.</p><button v-if="ready && token && !done" class="button-primary" :disabled="busy" @click="verify">{{ busy ? 'Verificando…' : 'Confirmar meu e-mail' }}</button><p v-else-if="ready && !done">Abra o link recebido por e-mail ou solicite outro pela sua conta.</p><p role="status">{{ message }}</p><NuxtLink class="text-link" to="/minha-conta">Ir para minha conta</NuxtLink></section>
</template>
