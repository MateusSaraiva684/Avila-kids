<script setup lang="ts">
import { ofetch } from 'ofetch'
import type { ProductDetail } from '#shared/types/product-editor'
import { brMoneyInput, parseBRMoney } from '#shared/utils/product-form'
const props = defineProps<{ detail: ProductDetail }>()
const emit = defineEmits<{ saved: []; close: [] }>()
const price = ref(brMoneyInput(props.detail.product.price_cents)), stock = ref(props.detail.variants.map(v => ({ id: v.id, quantity: v.physical_quantity, expectedPhysical: v.physical_quantity, size: v.size, color: v.color, reserved: v.reserved_quantity }))), busy = ref(false), error = ref('')
let attempt: { serialized: string; body: Record<string, unknown> } | undefined
async function save() {
  if (busy.value) return
  const cents = parseBRMoney(price.value)
  if (cents == null || !Number.isSafeInteger(cents) || cents < 0 || stock.value.some(v => !Number.isSafeInteger(v.quantity) || v.quantity < v.reserved)) { error.value = 'Confira o preço e as quantidades. O estoque físico deve cobrir as reservas.'; return }
  const data = { id: props.detail.product.id, expectedRevision: props.detail.product.revision, priceCents: cents, stock: stock.value.map(({ id, quantity, expectedPhysical }) => ({ id, quantity, expectedPhysical })) }, serialized = JSON.stringify(data)
  if (attempt?.serialized !== serialized) attempt = { serialized, body: { ...data, operationId: crypto.randomUUID() } }
  busy.value = true
  try { await ofetch('/api/admin/products/action', { method: 'POST', body: { action: 'quick', payload: attempt.body } }); emit('saved') } catch (e) { error.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Não foi possível salvar. Seus dados continuam aqui.' } finally { busy.value = false }
}
</script>
<template><form class="quick-adjust admin-form" aria-label="Edição rápida de preço e estoque" @submit.prevent="save"><h3>Preço e estoque</h3><p v-if="error" role="alert" class="admin-feedback is-error">{{ error }}</p><AdminMoneyInput v-model="price" label="Preço de venda" /><div v-for="row in stock" :key="row.id" class="admin-field"><label :for="'stock-' + row.id">{{ row.size }} · {{ row.color }} · {{ row.reserved }} reservadas</label><input :id="'stock-' + row.id" v-model.number="row.quantity" type="number" inputmode="numeric" min="0" max="1000000" :aria-label="`Quantidade ${row.size} ${row.color}`"></div><div class="admin-form-actions"><button type="submit" class="admin-button" :disabled="busy">Salvar preço e estoque</button><button type="button" class="admin-button-secondary" :disabled="busy" @click="emit('close')">Fechar</button></div></form></template>
<style scoped>.quick-adjust{margin-top:16px;padding-top:16px;border-top:1px solid #eee4d6}.quick-adjust h3{font-weight:900}</style>
