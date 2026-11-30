<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
import type { AccountData } from '#shared/types/account'
useSeoMeta({ title: 'Endereços', robots: 'noindex, nofollow' })
const { data, refresh } = await useFetch<AccountData>('/api/account')
const form = reactive({ recipient: '', street: '', number: '', complement: '', district: '', city: '', region: '', postalCode: '' })
const message = ref('')
async function save() {
  try { await clientFetch('/api/account/addresses', { method: 'POST', body: form }); await refresh(); message.value = 'Endereço salvo.' }
  catch { message.value = 'Confira os dados do endereço.' }
}
async function remove(id: string) {
  try { await clientFetch(`/api/account/addresses/${id}`, { method: 'DELETE', headers: { 'content-type': 'application/json' } }); await refresh() }
  catch { message.value = 'Não foi possível remover o endereço.' }
}
const fields = [{ key: 'recipient', label: 'Destinatário', max: 200 }, { key: 'street', label: 'Rua', max: 200 }, { key: 'number', label: 'Número', max: 30 }, { key: 'complement', label: 'Complemento (opcional)', max: 120 }, { key: 'district', label: 'Bairro', max: 120 }, { key: 'city', label: 'Cidade', max: 120 }, { key: 'region', label: 'UF', max: 2 }, { key: 'postalCode', label: 'CEP', max: 9 }] as const
</script>
<template>
  <NuxtLayout name="account"><section class="space-y-6"><h1 class="section-title">Meus endereços</h1><template v-if="data?.profile"><ul class="grid gap-4 sm:grid-cols-2"><li v-for="address in data.addresses" :key="address.id" class="rounded-3xl bg-white p-5"><p class="font-bold">{{ address.recipient_name }}</p><p>{{ address.street }}, {{ address.number }} · {{ address.complement }}</p><p>{{ address.district }} · {{ address.city }}/{{ address.region }}</p><p>{{ address.postal_code }}</p><button class="text-link" @click="remove(address.id)">Remover endereço</button></li></ul><form class="grid gap-4 rounded-3xl bg-white p-6 sm:grid-cols-2" @submit.prevent="save"><label v-for="field in fields" :key="field.key" class="store-field">{{ field.label }}<input v-model="form[field.key]" :maxlength="field.max" :required="field.key !== 'complement'"></label><button class="button-primary">Salvar endereço</button></form><p role="status">{{ message }}</p></template><NuxtLink v-else class="text-link" to="/entrar">Entrar para consultar endereços</NuxtLink></section></NuxtLayout>
</template>
