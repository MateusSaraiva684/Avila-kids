<script setup lang="ts">
import { money } from '~/utils/money'
const props = withDefaults(defineProps<{ rows: Record<string, unknown>[]; columns: { key: string; label: string }[]; editable?: boolean; details?: boolean; searchable?: boolean }>(), { searchable: true })
defineEmits<{ edit: [row: Record<string, unknown>]; details: [row: Record<string, unknown>] }>()
const search = ref(''), sortKey = ref(''), ascending = ref(true)
const labels: Record<string, string> = { draft: 'Rascunho', published: 'Publicado', archived: 'Arquivado', active: 'Ativo', disabled: 'Desativado', confirmed: 'Confirmado', fulfilled: 'Concluído', cancelled: 'Cancelado', expired: 'Expirado', online: 'Online', physical: 'Loja física', pix: 'Pix', cash: 'Dinheiro', card_external: 'Cartão externo', other: 'Outro', recorded: 'Registrado' }
function display(row: Record<string, unknown>, key: string) {
  const value = row[key]
  if (value == null) return '—'
  if (key === 'active') return value === 1 || value === true ? 'Sim' : 'Não'
  if (/cents/i.test(key)) return money(Number(value))
  if (['created_at', 'recorded_at', 'expires_at'].includes(key)) return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' }).format(new Date(Number(value) * 1000))
  return labels[String(value)] ?? String(value)
}
const visible = computed(() => {
  const needle = search.value.trim().toLocaleLowerCase('pt-BR')
  const rows = props.rows.filter(row => !needle || props.columns.some(c => String(row[c.key] ?? '').toLocaleLowerCase('pt-BR').includes(needle) || String(display(row, c.key)).toLocaleLowerCase('pt-BR').includes(needle)))
  return sortKey.value ? [...rows].sort((a, b) => (typeof a[sortKey.value] === 'number' && typeof b[sortKey.value] === 'number' ? Number(a[sortKey.value]) - Number(b[sortKey.value]) : String(a[sortKey.value] ?? '').localeCompare(String(b[sortKey.value] ?? ''), 'pt-BR', { numeric: true })) * (ascending.value ? 1 : -1)) : rows
})
function sort(key: string) { if (sortKey.value === key) ascending.value = !ascending.value; else { sortKey.value = key; ascending.value = true } }
</script>
<template>
  <div class="admin-records">
    <div v-if="rows.length && searchable" class="admin-records-toolbar"><label class="admin-record-search"><AdminIcon name="search" /><span class="sr-only">Filtrar registros carregados</span><input v-model="search" type="search" placeholder="Buscar nesta lista…"></label><span>{{ visible.length }} {{ visible.length === 1 ? 'registro' : 'registros' }}</span></div>
    <div v-if="visible.length" class="admin-table-wrap"><table class="admin-table"><thead><tr><th v-for="c in columns" :key="c.key" :aria-sort="sortKey === c.key ? (ascending ? 'ascending' : 'descending') : 'none'"><button @click="sort(c.key)">{{ c.label }}<span v-if="sortKey === c.key" aria-hidden="true">{{ ascending ? '↑' : '↓' }}</span></button></th><th v-if="editable || details">Ações</th></tr></thead><tbody><tr v-for="(row, index) in visible" :key="String(row.id ?? index)"><td v-for="c in columns" :key="c.key"><StoreImage v-if="['imageUrl', 'thumbnailUrl'].includes(c.key)" :src="String(row[c.key] ?? '')" alt="Fotografia do produto" :width="320" :height="320" sizes="64px" class="size-16 rounded-lg object-cover" /><span v-else :class="/status/.test(c.key) ? ['admin-status', 'is-' + row[c.key]] : ''">{{ display(row, c.key) }}</span></td><td v-if="editable || details"><button v-if="editable" class="admin-edit-button" @click="$emit('edit', row)"><AdminIcon name="edit" />Editar</button><button v-if="details" class="admin-edit-button" @click="$emit('details', row)">Detalhes<AdminIcon name="chevron" /></button></td></tr></tbody></table></div>
    <div v-if="visible.length" class="admin-record-cards"><article v-for="(row, index) in visible" :key="String(row.id ?? index)" class="admin-record-card"><dl><div v-for="c in columns" :key="c.key"><dt>{{ c.label }}</dt><dd><StoreImage v-if="['imageUrl', 'thumbnailUrl'].includes(c.key)" :src="String(row[c.key] ?? '')" alt="Fotografia do produto" :width="320" :height="320" sizes="64px" class="size-16 rounded-lg object-cover" /><span v-else :class="/status/.test(c.key) ? ['admin-status', 'is-' + row[c.key]] : ''">{{ display(row, c.key) }}</span></dd></div></dl><div v-if="editable || details" class="admin-record-card-actions"><button v-if="editable" class="admin-edit-button" @click="$emit('edit', row)"><AdminIcon name="edit" />Editar registro</button><button v-if="details" class="admin-edit-button" @click="$emit('details', row)">Ver detalhes<AdminIcon name="chevron" /></button></div></article></div>
    <div v-else class="admin-empty"><span class="admin-empty-icon"><AdminIcon :name="search ? 'search' : 'box'" /></span><strong>{{ search ? 'Nenhum resultado por aqui.' : 'Tudo começa com o primeiro registro.' }}</strong><p>{{ search ? 'Experimente buscar por outro termo.' : 'Os registros aparecerão aqui assim que forem cadastrados.' }}</p></div>
  </div>
</template>
