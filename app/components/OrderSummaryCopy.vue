<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
const props = defineProps<{ text?: string; orderId?: string }>()
const copied = ref(false), manual = ref(false), content = ref(''), failure = ref('')
async function copy() { failure.value = ''; try { content.value = props.text ?? (await clientFetch<{ summaryText: string }>('/api/admin/orders/' + encodeURIComponent(props.orderId ?? ''))).summaryText } catch { failure.value = 'Não foi possível carregar o resumo.'; return }; try { await navigator.clipboard.writeText(content.value); copied.value = true; manual.value = false } catch { manual.value = true; copied.value = false } }
watch(() => props.text, () => { copied.value = false; manual.value = false })
</script>
<template><div class="space-y-2"><button type="button" class="admin-button-secondary" @click="copy">{{ copied ? 'Resumo copiado' : 'Copiar resumo do pedido' }}</button><p v-if="failure" role="alert">{{ failure }}</p><label v-if="manual" class="admin-field">Selecione e copie o resumo<textarea :value="content" readonly rows="12" @focus="($event.target as HTMLTextAreaElement).select()" /></label><p v-if="copied" role="status" class="admin-muted">Resumo copiado. O envio é feito por você.</p></div></template>
