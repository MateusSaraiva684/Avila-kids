<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
import type { AccountData } from '#shared/types/account'
const signedIn = useState('account-signedin', () => false)
const shopping = useShopping()
const router = useRouter()
const route = useRoute()
const props = defineProps<{ register?: boolean }>()
const { data: config } = await useFetch('/api/store/config')
const form = reactive({ name: '', email: '', password: '' })
const code = ref('')
const mfa = ref(false)
const backup = ref(false)
const busy = ref(false)
const error = ref('')
async function submit() {
  busy.value = true; error.value = ''
  try {
    const path = mfa.value ? `/api/auth/two-factor/${backup.value ? 'verify-backup-code' : 'verify-totp'}` : props.register ? '/api/auth/sign-up/email' : '/api/auth/sign-in/email'
    const result = await clientFetch<{ twoFactorRedirect?: boolean }>(path, { method: 'POST', body: mfa.value ? { code: code.value, trustDevice: false } : form })
    form.password = ''
    if (result.twoFactorRedirect) { mfa.value = true; return }
    signedIn.value = true
    try {
      const state = await clientFetch('/api/account/admin-enrollment')
      if (state.owner) { await router.push(state.enrolled ? '/admin' : '/admin/configurar-mfa'); return }
    }
    catch { /* Cliente comum segue para a própria conta; a autorização permanece no servidor. */ }
    try { const account = await clientFetch<AccountData>('/api/account'); shopping.favorites.value = account.favorites.map(f => f.slug) } catch { /* A conta pode ser recarregada na próxima tela. */ }
    await router.push(route.query.destino === 'admin' ? '/admin' : '/minha-conta')
  }
  catch { error.value = 'Não foi possível entrar. Confira os dados ou aguarde antes de tentar novamente.' }
  finally { busy.value = false }
}
</script>
<template>
  <form v-if="config?.auth && (!register || config.registration)" class="space-y-4" @submit.prevent="submit">
    <template v-if="!mfa"><label v-if="register" class="store-field">Nome<input v-model="form.name" autocomplete="name" maxlength="200" required></label><label class="store-field">E-mail<input v-model="form.email" type="email" autocomplete="email" maxlength="254" required></label><label class="store-field">Senha<input v-model="form.password" type="password" :autocomplete="register ? 'new-password' : 'current-password'" minlength="12" maxlength="128" required></label><p v-if="register">Use pelo menos 12 caracteres. O cadastro é opcional para solicitar peças pelo WhatsApp.</p></template>
    <template v-else><label class="store-field">{{ backup ? 'Código de recuperação' : 'Código do autenticador' }}<input v-model="code" autocomplete="one-time-code" maxlength="30" required></label><button class="text-link" type="button" @click="backup = !backup; code = ''">{{ backup ? 'Usar autenticador' : 'Usar código de recuperação' }}</button></template>
    <button class="button-primary" :disabled="busy">{{ busy ? 'Aguarde…' : mfa ? 'Verificar código' : register ? 'Criar minha conta' : 'Entrar' }}</button><p role="alert">{{ error }}</p><p class="text-sm text-caramel">Guarde os códigos de recuperação do MFA em local seguro. Nunca compartilhe sua senha ou seus códigos.</p>
  <NuxtLink v-if="!register" class="text-link" to="/recuperar-senha">Esqueci minha senha</NuxtLink></form>
  <UiStatus v-else :message="register ? 'O cadastro está fechado neste ambiente.' : 'O acesso ainda não está disponível neste ambiente.'" />
</template>
