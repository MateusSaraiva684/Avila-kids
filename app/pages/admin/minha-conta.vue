<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
definePageMeta({ layout: 'admin' })
useSeoMeta({ title: 'Minha conta administrativa', robots: 'noindex, nofollow' })
const { data, error, refresh } = await useFetch('/api/admin/profile')
const name = ref(data.value?.name ?? ''), busy = ref(false), message = ref('')
async function save() {
  busy.value = true; message.value = ''
  try { await clientFetch('/api/auth/update-user', { method: 'POST', body: { name: name.value.trim() } }); await refresh(); message.value = 'Nome atualizado com sucesso.' }
  catch { message.value = 'Não foi possível atualizar. Confira o nome e tente novamente.' }
  finally { busy.value = false }
}
</script>
<template><section class="admin-section"><div class="admin-page-heading"><div><p class="admin-eyebrow">SEU ESPAÇO</p><h1>Minha conta</h1><p>Seus dados e a proteção do seu acesso.</p></div></div><p v-if="error" class="admin-feedback is-error" role="alert">Não foi possível carregar sua conta.</p><div v-if="data" class="admin-profile-grid"><form class="admin-panel admin-form" @submit.prevent="save"><div class="admin-panel-heading"><span class="admin-avatar"><AdminIcon name="user" /></span><h2>Dados da conta</h2></div><label class="admin-field">Nome<input v-model="name" autocomplete="name" maxlength="200" required></label><div class="admin-field">E-mail<p class="admin-readonly">{{ data.email }}</p><small>Identificador utilizado para entrar na conta.</small></div><button class="admin-button" :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar alterações' }}</button><p v-if="message" role="status">{{ message }}</p></form><section class="admin-panel admin-security"><span class="admin-feature-icon tone-sage"><AdminIcon name="shield" /></span><h2>Acesso protegido</h2><p>Autenticação em duas etapas {{ data.twoFactorEnabled ? 'ativada' : 'pendente' }}.</p><p class="admin-muted">Guarde seus códigos de recuperação em um local seguro. Cada novo acesso administrativo exige sua senha e um código do autenticador.</p><span class="admin-status is-fulfilled">MFA obrigatório</span></section></div></section></template>
