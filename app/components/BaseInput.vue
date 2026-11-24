<script setup lang="ts">
withDefaults(defineProps<{ label: string; type?: 'text' | 'email' | 'password'; disabled?: boolean; autocomplete?: string }>(), { type: 'text', disabled: false, autocomplete: 'off' })
const model = defineModel<string>()
const id = useId()
</script>

<template>
  <div class="space-y-2">
    <label :for="id" class="block text-sm font-semibold">{{ label }}</label>
    <input :id="id" v-model="model" :type="type" :disabled="disabled" :autocomplete="autocomplete" class="min-h-11 w-full rounded-2xl border border-caramel/40 bg-white px-4 py-3 disabled:bg-cream disabled:text-caramel">
  </div>
</template>
