<script setup lang="ts">
export interface AdminField { key: string; label: string; type?: 'text' | 'number' | 'datetime-local' | 'money'; optional?: boolean; options?: { value: string; label: string }[] }
const props = defineProps<{ title: string; fields: AdminField[]; busy?: boolean; initial?: Record<string, unknown> }>()
const emit = defineEmits<{ save: [value: Record<string, unknown>]; reset: [] }>()
const model = ref<Record<string, string>>({})
function fieldType(field: AdminField) { return field.key === 'value' && model.value.type === 'fixed' ? 'money' : field.type }
watch(() => props.initial, () => {
  model.value = {}
  for (const f of props.fields) {
    const value = props.initial?.[f.key]
    if (value != null) model.value[f.key] = fieldType(f) === 'money' ? String(Number(value) / 100) : f.type === 'datetime-local' ? new Date(Number(value) * 1000 - 10800000).toISOString().slice(0, 16) : String(value)
  }
}, { immediate: true })
function save() {
  const result: Record<string, unknown> = {}
  for (const field of props.fields) {
    const value = model.value[field.key]
    if (value === '' || value == null) { if (!field.optional) return; if (props.initial?.[field.key] != null) result[field.key] = null; continue }
    result[field.key] = fieldType(field) === 'money' ? Math.round(Number(value) * 100) : field.type === 'number' ? Number(value) : field.type === 'datetime-local' ? Math.floor(new Date(`${value}-03:00`).getTime() / 1000) : value
  }
  emit('save', result)
}
</script>
<template>
  <form class="admin-panel admin-form" @submit.prevent="save"><div class="admin-form-heading"><div><p class="admin-eyebrow">{{ model.id ? 'EDITAR REGISTRO' : 'CADASTRO' }}</p><h2>{{ title }}</h2></div><span class="admin-form-symbol"><AdminIcon :name="model.id ? 'edit' : 'plus'" /></span></div><div class="admin-form-grid"><template v-for="field in fields" :key="field.key"><label v-if="field.key !== 'id' || field.options" class="admin-field" :class="{ 'admin-field-wide': ['description', 'about', 'imageUrl', 'address'].includes(field.key) }"><span>{{ field.key === 'value' && model.type ? (model.type === 'fixed' ? 'Desconto (R$)' : 'Desconto (%)') : field.label }} <small v-if="field.optional">opcional</small></span><select v-if="field.options" v-model="model[field.key]" :required="!field.optional"><option value="">Selecione</option><option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option></select><textarea v-else-if="['description', 'about', 'notes'].includes(field.key)" v-model="model[field.key]" :required="!field.optional" rows="3" maxlength="3000" /><input v-else v-model="model[field.key]" :type="fieldType(field) === 'money' ? 'number' : field.type ?? 'text'" :required="!field.optional" :step="fieldType(field) === 'money' ? '0.01' : field.type === 'number' ? 1 : undefined" :inputmode="fieldType(field) === 'money' ? 'decimal' : field.type === 'number' ? 'numeric' : undefined" maxlength="3000"></label></template></div><div class="admin-form-actions"><button class="admin-button" :disabled="busy"><AdminIcon :name="busy ? 'clock' : 'check'" />{{ busy ? 'Salvando…' : 'Salvar registro' }}</button><button type="button" class="admin-button-secondary" :disabled="busy" @click="model = {}; emit('reset')"><AdminIcon name="plus" />Novo registro</button></div></form>
</template>
