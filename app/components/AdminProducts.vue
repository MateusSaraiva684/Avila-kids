<script setup lang="ts">
import { ofetch } from 'ofetch'
import type { ProductDetail } from '#shared/types/product-editor'
import { money } from '~/utils/money'
interface ProductRow { id: string; name: string; category: string; status: string; price_cents: number; stock: number; imageUrl: string | null }
interface Category { id: string; name: string; status: string }
const search = ref(''), category = ref(''), statusFilter = ref(''), offset = ref(0)
const { data, error, refresh } = await useFetch<{ products: ProductRow[]; total: number; categories: Category[] }>('/api/admin/products', { query: computed(() => ({ q: search.value, category: category.value, status: statusFilter.value, offset: offset.value })) })
watch([search, category, statusFilter], () => { offset.value = 0 })
const detail = ref<ProductDetail>(), editorKey = ref(0), quickDetail = ref<ProductDetail>(), notice = ref(''), busy = ref(false)
const categories = computed(() => data.value?.categories ?? [])
const labels: Record<string, string> = { draft: 'Rascunho', published: 'Publicado', archived: 'Desativado' }
function focusEditor() { nextTick(() => document.getElementById('quick-product-form')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })) }
function newProduct() { detail.value = undefined; editorKey.value++; notice.value = ''; focusEditor() }
async function open(row: ProductRow, quick = false) {
  busy.value = true
  try { const record = await ofetch<ProductDetail>(`/api/admin/products/${encodeURIComponent(row.id)}`); if (quick) quickDetail.value = record; else { detail.value = record; editorKey.value++; focusEditor() } } catch { notice.value = 'Não foi possível abrir o produto. Tente novamente.' } finally { busy.value = false }
}
const duplicateAttempts = new Map<string, string>()
async function duplicate(row: ProductRow) {
  if (busy.value) return
  busy.value = true
  const key = duplicateAttempts.get(row.id) ?? crypto.randomUUID(); duplicateAttempts.set(row.id, key)
  try { const record = await ofetch<ProductDetail>('/api/admin/products/action', { method: 'POST', body: { action: 'duplicate', payload: { id: row.id, operationId: key } } }); detail.value = record; editorKey.value++; await refresh(); notice.value = 'Cópia criada em rascunho, com novos SKUs, estoque zerado e sem copiar fotografias. Você pode editar abaixo.'; duplicateAttempts.delete(row.id); focusEditor() } catch { notice.value = 'Não foi possível duplicar. Tente novamente; a mesma tentativa será reutilizada.' } finally { busy.value = false }
}
async function saved(mode: 'published' | 'another' | 'draft', record: ProductDetail) {
  await refresh()
  if (mode !== 'another') detail.value = record
  if (mode === 'another') { newProduct(); notice.value = 'Produto publicado. Tudo pronto para o próximo cadastro.' }
}
async function quickSaved() { quickDetail.value = undefined; await refresh(); notice.value = 'Preço e estoque atualizados.' }
</script>
<template>
  <div class="admin-section">
    <div class="quick-toolbar"><h2>{{ detail ? 'Editar produto' : 'Novo produto' }}</h2><button type="button" class="admin-button-secondary" :disabled="busy" @click="newProduct">Novo produto</button></div><p v-if="notice" class="admin-feedback" role="status">{{ notice }}</p>
    <AdminProductEditor :key="editorKey" :initial="detail" :categories="categories" @saved="saved" @category="refresh()" />
    <section class="admin-panel admin-section" aria-label="Produtos cadastrados"><h2 class="quick-list-title">Produtos cadastrados</h2><div class="quick-filters"><label class="admin-field"><span>Buscar por nome ou SKU</span><input v-model="search" type="search" placeholder="Nome ou SKU"></label><label class="admin-field"><span>Filtrar categoria</span><select v-model="category"><option value="">Todas as categorias</option><option v-for="item in categories" :key="item.id" :value="item.id">{{ item.name }}</option></select></label><label class="admin-field"><span>Filtrar situação</span><select v-model="statusFilter"><option value="">Todas as situações</option><option value="published">Publicado</option><option value="draft">Rascunho</option><option value="archived">Desativado</option></select></label></div><p v-if="error" role="alert">Não foi possível consultar a lista. <button class="admin-inline-link" @click="refresh()">Tentar novamente</button></p><div class="quick-product-list"><article v-for="row in data?.products" :key="row.id" class="quick-product-card"><div class="quick-card-heading"><StoreImage :src="row.imageUrl" :alt="row.name" :width="320" :height="320" sizes="64px" class="size-16 rounded-xl object-cover" /><div><h3>{{ row.name }}</h3><p>{{ row.category }} · {{ labels[row.status] }}</p><strong>{{ money(row.price_cents) }} · {{ row.stock }} peças</strong></div></div><div class="quick-card-actions"><button type="button" class="admin-inline-link" :disabled="busy" @click="open(row)">Editar produto</button><button type="button" class="admin-inline-link" :disabled="busy" @click="open(row, true)">Preço e estoque</button><button type="button" class="admin-inline-link" :disabled="busy" @click="duplicate(row)">Duplicar produto</button></div><AdminQuickPriceStock v-if="quickDetail?.product.id === row.id" :key="quickDetail.product.revision" :detail="quickDetail" @saved="quickSaved" @close="quickDetail = undefined" /></article></div><p v-if="!data?.products.length && !error" class="admin-muted">Nenhum produto encontrado. Seu primeiro cadastro pode começar no formulário acima.</p><div v-if="(data?.total ?? 0) > 24" class="quick-card-actions"><button class="admin-button-secondary" :disabled="offset === 0" @click="offset = Math.max(0, offset - 24)">Anteriores</button><span>{{ offset + 1 }}–{{ Math.min(offset + 24, data?.total ?? 0) }} de {{ data?.total }}</span><button class="admin-button-secondary" :disabled="offset + 24 >= (data?.total ?? 0)" @click="offset += 24">Próximos</button></div></section>
  </div>
</template>
<style scoped>.quick-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px}.quick-toolbar h2,.quick-list-title{font-size:20px;font-weight:900}.quick-filters{display:grid;gap:12px}.quick-product-list{display:grid;gap:14px}.quick-product-card{min-width:0;border:1px solid #eee4d6;border-radius:16px;padding:16px}.quick-card-heading{display:flex;gap:14px;align-items:center}.quick-card-heading>div{min-width:0}.quick-card-heading h3{font-weight:900;overflow-wrap:anywhere}.quick-card-heading p{font-size:12px;color:#806f62}.quick-card-actions{display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin-top:12px}@media(min-width:768px){.quick-filters{grid-template-columns:2fr 1fr 1fr}.quick-product-list{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>
