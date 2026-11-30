<script setup lang="ts">
import { presetPeriod, periodFromDates, type AdminPreset } from '#shared/utils/admin-period'
const props = defineProps<{ start: string; end: string; busy?: boolean }>()
const emit = defineEmits<{ change: [period: { from: number; to: number; start: string; end: string }] }>()
const preset = ref<AdminPreset>('month'), from = ref(props.start), to = ref(props.end), message = ref('')
const choices = [{ value: 'today', label: 'Hoje' }, { value: '7days', label: 'Últimos 7 dias' }, { value: '30days', label: 'Últimos 30 dias' }, { value: 'month', label: 'Este mês' }, { value: 'previousMonth', label: 'Mês anterior' }, { value: 'year', label: 'Este ano' }, { value: 'custom', label: 'Período personalizado' }]
function select() { message.value = ''; if (preset.value !== 'custom') { const period = presetPeriod(preset.value); from.value = period.start; to.value = period.end; emit('change', period) } }
function custom() { try { message.value = ''; emit('change', periodFromDates(from.value, to.value)) } catch (error) { message.value = (error as Error).message } }
</script>
<template><div class="admin-period"><label class="admin-period-select"><AdminIcon name="calendar" /><span class="sr-only">Período dos indicadores e relatórios</span><select v-model="preset" :disabled="busy" @change="select"><option v-for="choice in choices" :key="choice.value" :value="choice.value">{{ choice.label }}</option></select></label><form v-if="preset === 'custom'" class="admin-custom-period" @submit.prevent="custom"><label class="admin-field">De<input v-model="from" type="date" required></label><label class="admin-field">Até<input v-model="to" type="date" required></label><button class="admin-button" :disabled="busy">Aplicar</button><p v-if="message" role="alert">{{ message }}</p></form></div></template>
