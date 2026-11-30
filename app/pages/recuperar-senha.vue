<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
useSeoMeta({ title: 'Recuperar acesso', robots: 'noindex, nofollow', referrer: 'no-referrer' })
const { data: status } = await useFetch('/api/auth-status')
const email = ref('')
const busy = ref(false)
const message = ref('')
async function submit() {
  busy.value = true
  try {
    await clientFetch('/api/auth/request-password-reset', { method: 'POST', body: { email: email.value } })
    message.value = 'Se houver uma conta elegível, você receberá as instruções. Confira também a caixa de spam.'
  }
  catch { message.value = 'Não foi possível solicitar agora. Aguarde antes de tentar novamente.' }
  finally { busy.value = false }
}
</script>
<template>
  <section class="mx-auto max-w-lg space-y-5 rounded-3xl bg-white p-6"><p class="eyebrow">Seu acesso com cuidado</p><h1 class="section-title">Recuperar minha senha</h1><p v-if="status?.recovery">Enviaremos um link válido por 15 minutos para o e-mail da conta.</p><form v-if="status?.recovery" class="space-y-4" @submit.prevent="submit"><label class="store-field">E-mail<input v-model="email" type="email" autocomplete="email" maxlength="254" required></label><button class="button-primary" :disabled="busy">{{ busy ? 'Aguarde…' : 'Solicitar instruções' }}</button></form><UiStatus v-else message="A recuperação por e-mail está indisponível. Para recuperar o acesso administrativo, procure o responsável pela loja por um canal privado. Nunca compartilhe sua senha ou seus códigos." /><p role="status">{{ message }}</p><NuxtLink class="text-link" to="/entrar">Voltar para entrar</NuxtLink></section>
</template>
