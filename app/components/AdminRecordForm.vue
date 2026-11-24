<script setup lang="ts">
export interface AdminField { key: string; label: string; type?: 'text' | 'number' | 'datetime-local'; optional?: boolean; options?: { value: string; label: string }[] }
const props = defineProps<{ title: string; fields: AdminField[]; busy?: boolean }>()
const emit = defineEmits<{ save: [value: Record<string, unknown>] }>()
const model = ref<Record<string, string>>({})
watch(() => props.fields, () => { model.value = {} }, { immediate: true })
function save() {
  const result: Record<string, unknown> = {}
  for (const field of props.fields) {
    const value = model.value[field.key]
    if (value === '' || value == null) { if (!field.optional) return; continue }
    result[field.key] = field.type === 'number' ? Number(value) : field.type === 'datetime-local' ? Math.floor(new Date(`${value}-03:00`).getTime() / 1000) : value
  }
  emit('save', result)
}
</script>
<template>
  <form class="grid gap-4 rounded-3xl bg-white p-6 sm:grid-cols-2" @submit.prevent="save"><h2 class="text-xl font-extrabold sm:col-span-2">{{ title }}</h2><label v-for="field in fields" :key="field.key" class="store-field">{{ field.label }}<select v-if="field.options" v-model="model[field.key]" :required="!field.optional"><option value="">Selecione</option><option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option></select><input v-else v-model="model[field.key]" :type="field.type ?? 'text'" :required="!field.optional" :step="field.type === 'number' ? 1 : undefined" maxlength="1000"></label><button class="button-primary" :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar registro' }}</button></form>
</template>
