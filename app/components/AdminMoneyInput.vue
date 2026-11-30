<script setup lang="ts">
import { brMoneyInput, parseBRMoney } from '#shared/utils/product-form'
const value = defineModel<string>({ required: true })
defineProps<{ label: string; optional?: boolean; error?: string }>()
function format() { const cents = parseBRMoney(value.value); if (cents != null && Number.isFinite(cents)) value.value = brMoneyInput(cents) }
</script>
<template><label class="admin-field"><span>{{ label }} <small v-if="optional">opcional</small></span><span class="quick-money"><span aria-hidden="true">R$</span><input v-model="value" type="text" inputmode="decimal" :aria-invalid="!!error" :aria-label="label" placeholder="0,00" maxlength="18" @blur="format"></span><small v-if="error" class="quick-error" role="alert">{{ error }}</small></label></template>
<style scoped>.quick-money{display:flex;align-items:center;gap:8px;padding-left:12px;border:1px solid #ddd5c9;border-radius:12px;background:#fff}.quick-money>span{color:#806f62;font-weight:700}.quick-money input{width:100%;min-width:0;border:0!important;padding-left:0!important}.quick-error{color:#9c352d}</style>
