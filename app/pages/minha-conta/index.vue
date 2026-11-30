<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
import type { AccountData } from '#shared/types/account'
useSeoMeta({ title: 'Minha conta', robots: 'noindex, nofollow' })
const signedIn = useState('account-signedin', () => false)
const shopping = useShopping()
const router = useRouter()
const { data, refresh } = await useFetch<AccountData>('/api/account')
const form = reactive({ name: data.value?.profile?.name ?? '', phone: data.value?.profile?.phone ?? '' })
const { data: authStatus } = await useFetch('/api/auth-status')
const message = ref('')
async function verifyEmail() {
  try { await clientFetch('/api/auth/send-verification-email', { method: 'POST', body: { email: data.value?.profile?.email } }); message.value = 'Se o endereço estiver elegível, as instruções serão enviadas por e-mail.' }
  catch { message.value = 'Não foi possível solicitar verificação agora.' }
}
const password = ref('')
const code = ref('')
const enrollment = ref<{ totpURI: string; backupCodes: string[] } | null>(null)
async function save() {
  try { await clientFetch('/api/account', { method: 'PATCH', body: form }); await refresh(); message.value = 'Dados salvos.' }
  catch { message.value = 'Não foi possível salvar. Confira os dados.' }
}
async function logout() {
  await clientFetch('/api/auth/sign-out', { method: 'POST', body: {} })
  signedIn.value = false
  shopping.favorites.value = []
  await router.push('/entrar')
}
async function enableMFA() {
  try { enrollment.value = await clientFetch('/api/auth/two-factor/enable', { method: 'POST', body: { password: password.value } }); password.value = ''; message.value = 'Adicione a chave no autenticador e confirme o código abaixo.' }
  catch { message.value = 'Não foi possível preparar o autenticador.' }
}
async function verifyMFA() {
  try { await clientFetch('/api/auth/two-factor/verify-totp', { method: 'POST', body: { code: code.value, trustDevice: false } }); code.value = ''; message.value = 'Autenticador verificado. Guarde os códigos de recuperação antes de sair.' }
  catch { message.value = 'Código inválido ou expirado.' }
}
</script>
<template>
  <NuxtLayout name="account"><section class="space-y-6"><h1 class="section-title">Minha conta</h1><template v-if="data?.profile"><form class="grid max-w-xl gap-4 rounded-3xl bg-white p-6" @submit.prevent="save"><p>{{ data.profile.email }}</p><label class="store-field">Nome<input v-model="form.name" autocomplete="name" maxlength="200" required></label><label class="store-field">Telefone (opcional)<input v-model="form.phone" type="tel" maxlength="24"></label><button class="button-primary">Salvar dados</button></form><button v-if="authStatus?.recovery" class="button-secondary" @click="verifyEmail">Solicitar verificação do e-mail</button><section class="max-w-xl space-y-4 rounded-3xl bg-white p-6"><h2 class="text-xl font-extrabold">Autenticação em duas etapas</h2><p>Proteja sua conta com um aplicativo autenticador.</p><form class="space-y-4" @submit.prevent="enableMFA"><label class="store-field">Confirme sua senha<input v-model="password" type="password" autocomplete="current-password" required></label><button class="button-secondary">Configurar autenticador</button></form><div v-if="enrollment" class="space-y-4"><p>Importe este endereço no seu autenticador. Ele é secreto:</p><code class="block break-all rounded-xl bg-cream p-4">{{ enrollment.totpURI }}</code><form class="space-y-4" @submit.prevent="verifyMFA"><label class="store-field">Código do autenticador<input v-model="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label><button class="button-primary">Verificar</button></form><p>Guarde estes códigos fora do navegador. Cada um só pode ser usado uma vez:</p><ul class="grid grid-cols-2 gap-2"><li v-for="backupCode in enrollment.backupCodes" :key="backupCode"><code>{{ backupCode }}</code></li></ul><button class="text-link" @click="enrollment = null">Já guardei os códigos</button></div></section><p role="status">{{ message }}</p><button class="text-link" @click="logout">Sair da conta</button></template><div v-else class="space-y-4"><UiStatus message="Entre na sua conta para acessar seus dados. O acesso depende da disponibilidade neste ambiente." /><NuxtLink class="button-primary" to="/entrar">Entrar</NuxtLink></div></section></NuxtLayout>
</template>
