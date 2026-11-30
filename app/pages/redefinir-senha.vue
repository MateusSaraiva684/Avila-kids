<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
useSeoMeta({ title: 'Nova senha', robots: 'noindex, nofollow', referrer: 'no-referrer' })
const { token, ready } = useAuthLinkToken()
const { data: status } = await useFetch('/api/auth-status')
const password = ref('')
const confirmation = ref('')
const busy = ref(false)
const done = ref(false)
const message = ref('')
async function submit() {
  if (password.value !== confirmation.value) { message.value = 'As senhas precisam ser iguais.'; return }
  busy.value = true
  try {
    await clientFetch('/api/auth/reset-password', { method: 'POST', body: { token: token.value, newPassword: password.value } })
    token.value = ''; password.value = ''; confirmation.value = ''; done.value = true
    message.value = 'Senha redefinida. Suas sessões anteriores foram encerradas. Entre novamente com senha e autenticador.'
  }
  catch { message.value = 'Não foi possível usar este link. Ele pode estar inválido, expirado ou já utilizado. Solicite um novo link.' }
  finally { busy.value = false }
}
</script>
<template>
  <section class="mx-auto max-w-lg space-y-5 rounded-3xl bg-white p-6"><h1 class="section-title">Escolha sua nova senha</h1><form v-if="ready && token && status?.recovery && !done" class="space-y-4" @submit.prevent="submit"><label class="store-field">Nova senha<input v-model="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><label class="store-field">Repita a nova senha<input v-model="confirmation" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><button class="button-primary" :disabled="busy">{{ busy ? 'Salvando…' : 'Redefinir senha' }}</button></form><p v-else-if="!ready" role="status">Preparando seu acesso…</p><p v-else-if="!done">Abra o link recebido por e-mail. A recuperação precisa estar habilitada neste ambiente.</p><p role="status">{{ message }}</p><NuxtLink class="text-link" :to="done ? '/entrar' : '/recuperar-senha'">{{ done ? 'Entrar novamente' : 'Solicitar um novo link' }}</NuxtLink></section>
</template>
