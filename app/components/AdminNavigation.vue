<script setup lang="ts">
import { adminSections, adminHref } from '#shared/utils/admin-navigation'
defineProps<{ compact?: boolean }>()
defineEmits<{ navigate: [] }>()
const groups = [...new Set(adminSections.map(s => s.group))]
</script>
<template>
  <nav aria-label="Navegação administrativa" class="admin-navigation" :class="{ 'is-compact': compact }">
    <div v-for="group in groups" :key="group" class="admin-nav-group"><p class="admin-nav-label">{{ group }}</p><NuxtLink v-for="item in adminSections.filter(s => s.group === group)" :key="item.slug" :to="adminHref(item.slug)" :title="compact ? item.label : undefined" class="admin-nav-item" exact-active-class="is-active" @click="$emit('navigate')"><AdminIcon :name="item.icon" /><span>{{ item.label }}</span></NuxtLink></div>
    <a href="/" target="_blank" rel="noopener" class="admin-nav-item" :title="compact ? 'Visualizar loja' : undefined"><AdminIcon name="external" /><span>Visualizar loja</span></a>
  </nav>
</template>
