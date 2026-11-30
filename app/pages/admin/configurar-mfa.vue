<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
definePageMeta({ layout: 'admin' })
useSeoMeta({ title: 'Proteger meu painel', robots: 'noindex, nofollow', referrer: 'no-referrer' })
const router = useRouter()
const password = ref(''), code = ref(''), message = ref('')
const busy = ref(false), saved = ref(false)
const enrollment = ref<{ totpURI: string; backupCodes: string[] } | null>(null)
const manualKey = computed(() => enrollment.value ? new URL(enrollment.value.totpURI).searchParams.get('secret') : '')
const { data: state } = await useFetch('/api/account/admin-enrollment')
async function prepare() {
  busy.value = true; message.value = ''
  try {
    enrollment.value = await clientFetch('/api/auth/two-factor/enable', { method: 'POST', body: { password: password.value } })
    password.value = ''
  }
  catch { message.value = 'Não foi possível configurar. Confira a senha e tente novamente.' }
  finally { busy.value = false }
}
async function confirm() {
  if (!saved.value) return
  busy.value = true; message.value = ''
  try {
    await clientFetch('/api/auth/two-factor/verify-totp', { method: 'POST', body: { code: code.value, trustDevice: false } })
    code.value = ''; enrollment.value = null
    await router.push('/admin')
  }
  catch { message.value = 'Código inválido ou expirado. Use o código atual do autenticador.' }
  finally { busy.value = false }
}
onBeforeUnmount(() => { password.value = ''; code.value = ''; enrollment.value = null })
</script>
<template>
  <section class="mx-auto max-w-xl space-y-6 rounded-3xl bg-white p-6">
    <h1 class="section-title">Proteja seu painel</h1><p>Adicione sua conta em um aplicativo autenticador. O painel só será liberado depois de confirmar o código.</p>
    <template v-if="state?.enrolled && !enrollment"><p>Seu autenticador já está configurado. Entre novamente com senha e código para acessar o painel.</p><NuxtLink class="button-primary" to="/entrar?destino=admin">Entrar no painel</NuxtLink></template>
    <form v-else-if="!enrollment" class="space-y-4" @submit.prevent="prepare"><label class="store-field">Confirme sua senha<input v-model="password" type="password" autocomplete="current-password" required maxlength="128"></label><button class="button-primary" :disabled="busy">Configurar autenticador</button></form>
    <div v-if="enrollment" class="space-y-5"><p>Importe este endereço no seu autenticador. Ele é secreto e aparece apenas nesta tela:</p><code class="block break-all rounded-xl bg-cream p-4">{{ enrollment.totpURI }}</code><p>Para cadastro manual, escolha chave baseada em tempo (TOTP) e informe esta chave:</p><code class="block break-all rounded-xl bg-cream p-4">{{ manualKey }}</code><h2 class="text-xl font-bold">Guarde seus códigos de recuperação</h2><p>Cada código funciona uma vez. Salve em seu gerenciador de senhas ou em outro local seguro, fora do navegador.</p><ul class="grid grid-cols-2 gap-2"><li v-for="backupCode in enrollment.backupCodes" :key="backupCode"><code>{{ backupCode }}</code></li></ul><form class="space-y-4" @submit.prevent="confirm"><label class="flex gap-2"><input v-model="saved" type="checkbox" required>Guardei os códigos em local seguro</label><label class="store-field">Código atual do autenticador<input v-model="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label><button class="button-primary" :disabled="busy || !saved">Confirmar e acessar o painel</button></form></div>
    <p role="status">{{ message }}</p>
  </section>
</template>
