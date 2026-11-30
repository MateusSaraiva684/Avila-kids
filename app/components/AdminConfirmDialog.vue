<script setup lang="ts">
const props = defineProps<{ open: boolean; message: string; title?: string }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()
const dialog = ref<HTMLDialogElement>()
watch(() => props.open, async (open) => { await nextTick(); if (open && !dialog.value?.open) dialog.value?.showModal(); else if (!open) dialog.value?.close() })
</script>
<template><dialog ref="dialog" class="admin-dialog" aria-labelledby="confirm-action-title" @cancel.prevent="emit('cancel')"><div class="admin-dialog-inner"><span class="admin-feature-icon tone-butter"><AdminIcon name="alert" /></span><h2 id="confirm-action-title">{{ title ?? 'Conferir antes de continuar' }}</h2><p>{{ message }}</p><div class="admin-form-actions"><button class="admin-button-secondary" autofocus @click="emit('cancel')">Voltar</button><button class="admin-button" @click="emit('confirm')">Confirmar operação</button></div></div></dialog></template>
