<script setup lang="ts">
import { ofetch } from 'ofetch'
import type { ProductDetail, ProductEditInput } from '#shared/types/product-editor'
import { brMoneyInput, commonColors, commonSizes, grossMargin, parseBRMoney } from '#shared/utils/product-form'
const props = defineProps<{ initial?: ProductDetail; categories: { id: string; name: string; status: string }[] }>()
const emit = defineEmits<{ saved: [mode: 'published' | 'another' | 'draft', detail: ProductDetail]; category: [] }>()
interface Row { id?: string; key: string; size: string; color: string; sku: string; price: string; quantity: number; expected: number; reserved: number; enabled: boolean; excluded?: boolean }
const model = reactive({ id: '', revision: 0, name: '', category: '', description: '', price: '', cost: '', promotion: '', threshold: '', notes: '', imageWidth: null as number | null, imageHeight: null as number | null, imageUrl: '', imageAlt: '', status: 'draft' as 'draft' | 'published' | 'archived' })
const sizes = ref<string[]>([]), colors = ref<string[]>([]), rows = ref<Row[]>([]), customSize = ref(''), customColor = ref(''), defaultQuantity = ref(0), rememberCategory = ref(false), categoryName = ref(''), categoryBusy = ref(false), busy = ref(false), message = ref(''), savedNotice = ref(''), errors = reactive<Record<string, string>>({})
const ready = ref(false)
const images = ref<{ flush(): Promise<boolean>; hasPending(): boolean }>()
let prepareKey = '', saveAttempt: { serialized: string; payload: ProductEditInput } | undefined
function load(detail?: ProductDetail) {
  const p = detail?.product
  Object.assign(model, { id: p?.id ?? '', revision: p?.revision ?? 0, name: p?.name ?? '', category: p?.category_id ?? '', description: p?.description ?? '', price: brMoneyInput(p?.price_cents), cost: brMoneyInput(p?.cost_cents), promotion: brMoneyInput(p?.promotional_price_cents), threshold: p?.low_stock_threshold == null ? '' : String(p.low_stock_threshold), notes: p?.internal_notes ?? '', imageWidth: p?.imageWidth ?? null, imageHeight: p?.imageHeight ?? null, imageUrl: p?.imageUrl ?? '', imageAlt: p?.imageAlt ?? '', status: p?.status ?? 'draft' })
  rows.value = detail?.variants.map(v => ({ id: v.id, key: v.id, size: v.size, color: v.color, sku: v.sku, price: brMoneyInput(v.price_cents), quantity: v.physical_quantity, expected: v.physical_quantity, reserved: v.reserved_quantity, enabled: v.status === 'active' })) ?? []
  sizes.value = [...new Set(rows.value.filter(v => v.enabled && v.size !== 'Único').map(v => v.size))]
  colors.value = [...new Set(rows.value.filter(v => v.enabled && v.color !== 'Única').map(v => v.color))]
  for (const row of rows.value) row.excluded = !(sizes.value.length ? sizes.value.includes(row.size) : row.size === 'Único') || !(colors.value.length ? colors.value.includes(row.color) : row.color === 'Única')
  if (!rows.value.length) combinations()
}
load(props.initial)
onMounted(() => { ready.value = true; try { if (!model.id) { const last = localStorage.getItem('avila-last-category'); if (last && props.categories.some(c => c.id === last)) { model.category = last; rememberCategory.value = true } } } catch { rememberCategory.value = false } })
const sizeChoices = computed(() => [...new Set([...commonSizes, ...sizes.value, ...rows.value.map(r => r.size).filter(s => s !== 'Único')])])
const colorChoices = computed(() => [...new Set([...commonColors, ...colors.value, ...rows.value.map(r => r.color).filter(s => s !== 'Única')])])
const total = computed(() => rows.value.filter(r => r.enabled).reduce((sum, r) => sum + (Number.isFinite(Number(r.quantity)) ? Number(r.quantity) : 0), 0))
const margin = computed(() => grossMargin(parseBRMoney(model.cost), parseBRMoney(model.promotion || model.price)))
function combinations() {
  const selectedSizes = sizes.value.length ? sizes.value : ['Único'], selectedColors = colors.value.length ? colors.value : ['Única']
  if (selectedSizes.length * selectedColors.length > 80) { errors.variants = 'Use até 80 combinações.'; return }
  delete errors.variants
  const selected = new Set<string>()
  for (const size of selectedSizes) for (const color of selectedColors) {
    const key = `${size}\0${color}`; selected.add(key)
    const prior = rows.value.find(r => r.size === size && r.color === color)
    if (prior) { if (prior.excluded) prior.enabled = true; prior.excluded = false }
    else rows.value.push({ key: crypto.randomUUID(), size, color, sku: '', price: '', quantity: defaultQuantity.value, expected: 0, reserved: 0, enabled: true })
  }
  rows.value = rows.value.filter(row => row.id || selected.has(`${row.size}\0${row.color}`))
  for (const row of rows.value) if (!selected.has(`${row.size}\0${row.color}`)) { row.enabled = false; row.excluded = true }
}
function toggle(kind: 'size' | 'color', value: string) { const list = kind === 'size' ? sizes : colors; list.value = list.value.includes(value) ? list.value.filter(s => s !== value) : [...list.value, value]; combinations() }
function custom(kind: 'size' | 'color') { const field = kind === 'size' ? customSize : customColor, value = field.value.trim(); if (!value) return; toggle(kind, value); field.value = '' }
function applyQuantity() { if (!Number.isSafeInteger(defaultQuantity.value) || defaultQuantity.value < 0) { errors.variants = 'Informe uma quantidade inteira positiva ou zero.'; return }; for (const row of rows.value) if (row.enabled) row.quantity = defaultQuantity.value }
async function createCategory() {
  if (!categoryName.value.trim() || categoryBusy.value) return
  categoryBusy.value = true
  try { const result = await ofetch<{ id: string }>('/api/admin/action', { method: 'POST', body: { action: 'category', payload: { name: categoryName.value.trim(), status: 'active' } } }); emit('category'); model.category = result.id; categoryName.value = ''; document.querySelector<HTMLDetailsElement>('.quick-inline-category')?.removeAttribute('open'); savedNotice.value = 'Categoria criada.' }
  catch (e) { message.value = failure(e) } finally { categoryBusy.value = false }
}
function failure(e: unknown) { return (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Não foi possível salvar. Seus dados foram mantidos; tente novamente.' }
async function ensureProduct() {
  if (model.id) return model.id
  if (!model.name.trim() || !model.category) throw new Error('Informe nome e categoria para enviar as fotografias.')
  prepareKey ||= crypto.randomUUID()
  const detail = await ofetch<ProductDetail>('/api/admin/products/action', { method: 'POST', body: { action: 'prepare', payload: { operationId: prepareKey, name: model.name, categoryId: model.category } } })
  model.id = detail.product.id; model.revision = detail.product.revision
  return model.id
}
function validate(mode: 'published' | 'another' | 'draft') {
  for (const key of Object.keys(errors)) Reflect.deleteProperty(errors, key)
  if (!model.name.trim()) errors.name = 'Informe o nome do produto.'
  if (!model.category) errors.category = 'Selecione ou crie uma categoria.'
  for (const [key, label] of [['price', 'Preço de venda'], ['cost', 'Custo'], ['promotion', 'Preço promocional']] as const) {
    const cents = parseBRMoney(model[key]); if (cents != null && (!Number.isSafeInteger(cents) || cents < 0 || cents > 2_000_000_000)) errors[key] = `${label}: use valores como 49,90.`
  }
  if (mode !== 'draft' && !(Number(parseBRMoney(model.price)) > 0)) errors.price = 'Informe o preço de venda para publicar.'
  if (model.promotion && Number(parseBRMoney(model.promotion)) > Number(parseBRMoney(model.price))) errors.promotion = 'A promoção não pode superar o preço de venda.'
  if (rows.value.length > 80 || rows.value.some(r => !Number.isSafeInteger(Number(r.quantity)) || Number(r.quantity) < 0 || Number(r.quantity) > 1_000_000 || (r.price && !Number.isSafeInteger(parseBRMoney(r.price))))) errors.variants = 'Confira as quantidades e os preços das combinações.'
  if (mode !== 'draft' && !rows.value.some(r => r.enabled)) errors.variants = 'Ative pelo menos uma combinação.'
  if (model.threshold && (!Number.isInteger(Number(model.threshold)) || Number(model.threshold) < 0 || Number(model.threshold) > 1000)) errors.threshold = 'Use um limite entre 0 e 1000.'
  return !Object.keys(errors).length
}
async function save(mode: 'published' | 'another' | 'draft') {
  if (busy.value) return
  message.value = ''; savedNotice.value = ''
  if (!validate(mode)) { message.value = 'Confira os campos sinalizados.'; return }
  busy.value = true
  try {
    if (images.value?.hasPending()) {
      await ensureProduct()
      if (!await images.value.flush()) { message.value = 'Algumas fotos não foram enviadas. Tente novamente ou remova as fotos com erro antes de salvar.'; return }
    }
    if (model.imageUrl) {
      const dimensions = await new Promise<{ width: number; height: number } | null>(resolve => { const image = new Image(); const timer = setTimeout(() => resolve(null), 3000); image.onload = () => { clearTimeout(timer); resolve({ width: image.naturalWidth, height: image.naturalHeight }) }; image.onerror = () => { clearTimeout(timer); resolve(null) }; image.src = model.imageUrl }); model.imageWidth = dimensions?.width ?? null; model.imageHeight = dimensions?.height ?? null
    }
    const body: Omit<ProductEditInput, 'operationId'> = { ...(model.id ? { id: model.id, expectedRevision: model.revision } : {}), name: model.name, categoryId: model.category, description: model.description, priceCents: parseBRMoney(model.price) ?? 0, costCents: parseBRMoney(model.cost), promotionalPriceCents: parseBRMoney(model.promotion), lowStockThreshold: model.threshold === '' ? null : Number(model.threshold), internalNotes: model.notes, status: mode === 'draft' ? (model.status === 'archived' ? 'archived' : 'draft') : 'published', imageWidth: model.imageWidth, imageHeight: model.imageHeight, imageUrl: model.imageUrl || null, imageAlt: model.imageAlt || model.name, variants: rows.value.map(r => ({ ...(r.id ? { id: r.id } : {}), key: r.key, size: r.size, color: r.color, sku: r.sku || undefined, priceCents: parseBRMoney(r.price), quantity: Number(r.quantity), expectedPhysical: r.expected, enabled: r.enabled })) }
    const serialized = JSON.stringify(body)
    if (saveAttempt?.serialized !== serialized) saveAttempt = { serialized, payload: { ...body, operationId: crypto.randomUUID() } }
    const detail = await ofetch<ProductDetail>('/api/admin/products/action', { method: 'POST', body: { action: 'save', payload: saveAttempt.payload } })
    try { if (rememberCategory.value) localStorage.setItem('avila-last-category', model.category); else localStorage.removeItem('avila-last-category') } catch { rememberCategory.value = false }
    saveAttempt = undefined; prepareKey = ''; load(detail); savedNotice.value = mode === 'draft' ? 'Rascunho salvo.' : 'Produto salvo e publicado.'
    emit('saved', mode, detail)
  } catch (e) { message.value = failure(e) } finally { busy.value = false }
}
</script>
<template>
  <form id="quick-product-form" class="quick-product admin-section" aria-label="Cadastro rápido de produto" :data-ready="ready" :aria-busy="busy || !ready" novalidate @submit.prevent="save('published')">
    <p v-if="message" class="admin-feedback is-error" role="alert">{{ message }}</p><p v-if="savedNotice" class="admin-feedback" role="status">{{ savedNotice }}</p>
    <fieldset :disabled="busy || !ready" class="quick-information admin-panel admin-form"><legend class="sr-only">Informações do produto</legend><h2>Informações do produto</h2><div class="admin-form-grid"><label class="admin-field"><span>Nome do produto</span><input v-model="model.name" maxlength="200" autocomplete="off" :aria-invalid="!!errors.name" placeholder="Ex.: Conjunto floral"><small v-if="errors.name" class="quick-error">{{ errors.name }}</small></label><label class="admin-field"><span>Categoria</span><select v-model="model.category" :aria-invalid="!!errors.category"><option value="">Selecione</option><option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}{{ category.status !== 'active' ? ' (desativada)' : '' }}</option></select><small v-if="errors.category" class="quick-error">{{ errors.category }}</small></label></div><details class="quick-inline-category"><summary>Criar categoria aqui</summary><div class="quick-add-inline"><label class="admin-field"><span>Nome da nova categoria</span><input v-model="categoryName" maxlength="120" @keydown.enter.prevent="createCategory"></label><button type="button" class="admin-button-secondary" :disabled="categoryBusy || !categoryName.trim()" @click="createCategory">Criar categoria</button></div></details><label class="quick-checkbox"><input v-model="rememberCategory" type="checkbox">Lembrar esta categoria nos próximos cadastros</label><label class="admin-field"><span>Descrição <small>opcional</small></span><textarea v-model="model.description" rows="2" maxlength="10000" placeholder="Tecido, acabamento e outros detalhes da peça" /></label></fieldset>
    <AdminProductImages ref="images" :product-id="model.id || undefined" :name="model.name" :ensure-product="ensureProduct" :disabled="busy || !ready" />
    <fieldset :disabled="busy || !ready" class="admin-panel admin-form"><legend class="sr-only">Preços</legend><h2>Preços</h2><div class="quick-prices"><AdminMoneyInput v-model="model.cost" label="Preço de custo" optional :error="errors.cost" /><AdminMoneyInput v-model="model.price" label="Preço de venda" :error="errors.price" /><AdminMoneyInput v-model="model.promotion" label="Preço promocional" optional :error="errors.promotion" /></div><p v-if="margin != null" class="quick-margin">Margem bruta: <strong>{{ margin.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) }}%</strong><small>Antes de taxas, frete e outras despesas. Não representa lucro líquido.</small></p><p class="admin-muted">Os preços são aplicados a todas as combinações. Valores específicos ficam nas opções avançadas.</p></fieldset>
    <fieldset :disabled="busy || !ready" class="admin-panel admin-form"><legend class="sr-only">Tamanhos, cores e estoque</legend><h2>Tamanhos, cores e estoque</h2><div><h3>Tamanhos</h3><div class="quick-chips"><button v-for="size in sizeChoices" :key="size" type="button" :aria-pressed="sizes.includes(size)" @click="toggle('size', size)">{{ size }}</button></div><div class="quick-add-inline"><label class="admin-field"><span>Tamanho personalizado</span><input v-model="customSize" maxlength="40" placeholder="Ex.: 18–24 meses" @keydown.enter.prevent="custom('size')"></label><button type="button" class="admin-button-secondary" :disabled="!customSize.trim()" @click="custom('size')">Adicionar</button></div></div><div><h3>Cores</h3><div class="quick-chips"><button v-for="color in colorChoices" :key="color" type="button" :aria-pressed="colors.includes(color)" @click="toggle('color', color)">{{ color }}</button></div><div class="quick-add-inline"><label class="admin-field"><span>Cor personalizada</span><input v-model="customColor" maxlength="80" placeholder="Ex.: Azul marinho" @keydown.enter.prevent="custom('color')"></label><button type="button" class="admin-button-secondary" :disabled="!customColor.trim()" @click="custom('color')">Adicionar</button></div></div><p class="admin-muted">Sem tamanho ou cor selecionados, usamos uma opção única.</p><div class="quick-add-inline"><label class="admin-field"><span>Quantidade padrão</span><input v-model.number="defaultQuantity" type="number" inputmode="numeric" min="0" max="1000000" step="1"></label><button type="button" class="admin-button-secondary" @click="applyQuantity">Aplicar às combinações</button></div><p v-if="errors.variants" role="alert" class="quick-error">{{ errors.variants }}</p><div class="quick-stock-grid"><div v-for="row in rows" :key="row.key" class="quick-stock-row" :class="{ 'is-disabled': !row.enabled }"><label class="quick-combination"><input v-model="row.enabled" type="checkbox"><span>{{ row.size }} · {{ row.color }}</span></label><label class="admin-field"><span>Quantidade física</span><input v-model.number="row.quantity" :disabled="!row.enabled" type="number" inputmode="numeric" min="0" max="1000000" step="1" :aria-label="`Estoque ${row.size} ${row.color}`"></label><small v-if="row.id">{{ row.reserved }} reservadas · {{ Math.max(0, row.quantity - row.reserved) }} disponíveis</small></div></div><p class="quick-stock-total">Estoque físico das combinações ativas: <strong>{{ total }} peças</strong></p></fieldset>
    <details class="admin-panel quick-advanced"><summary>Opções avançadas</summary><fieldset :disabled="busy || !ready" class="admin-form"><div class="admin-form-grid"><label class="admin-field"><span>Avisar estoque baixo com até <small>opcional</small></span><input v-model="model.threshold" type="number" inputmode="numeric" min="0" max="1000" placeholder="Usar configuração da loja"><small v-if="errors.threshold" class="quick-error">{{ errors.threshold }}</small></label><label class="admin-field"><span>Fotografia por URL <small>alternativa</small></span><input v-model="model.imageUrl" type="url" placeholder="https://..."></label><label class="admin-field"><span>Descrição da foto por URL</span><input v-model="model.imageAlt" maxlength="300"></label><label class="admin-field"><span>Informações internas <small>opcional</small></span><textarea v-model="model.notes" rows="2" maxlength="3000" /></label><label v-if="model.id" class="admin-field"><span>Situação ao salvar rascunho</span><select v-model="model.status"><option value="draft">Rascunho</option><option value="published">Publicado</option><option value="archived">Desativado</option></select></label></div><h3>SKU e preço por combinação</h3><p class="admin-muted">Deixe o SKU vazio para gerar automaticamente. Preço vazio usa o valor geral.</p><div v-for="row in rows" :key="row.key" class="quick-variant-options"><strong>{{ row.size }} · {{ row.color }}</strong><label class="admin-field"><span>SKU manual</span><input v-model="row.sku" maxlength="64" placeholder="Gerado automaticamente" :aria-label="`SKU ${row.size} ${row.color}`"></label><AdminMoneyInput v-model="row.price" :label="`Preço específico ${row.size} ${row.color}`" optional /></div><p>Cupons e regras adicionais continuam em <NuxtLink to="/admin/promocoes" class="admin-inline-link">Promoções e cupons</NuxtLink>.</p></fieldset></details>
    <div class="quick-save-bar"><span v-if="busy" role="status">Salvando produto e fotografias…</span><button type="submit" class="admin-button" :disabled="busy || !ready">Salvar e publicar</button><button type="button" class="admin-button-secondary" :disabled="busy || !ready" @click="save('another')">Salvar e cadastrar outro</button><button type="button" class="admin-inline-link" :disabled="busy || !ready" @click="save('draft')">Salvar rascunho</button></div>
  </form>
</template>
<style scoped>
.quick-product h2{font-size:18px;font-weight:900}.quick-product h3{font-size:14px;font-weight:800;margin-bottom:10px}.quick-prices{display:grid;gap:14px}.quick-margin{padding:12px;background:#edf3e4;border-radius:12px}.quick-margin small{display:block;color:#657852;font-size:11px}.quick-checkbox,.quick-combination{display:flex;align-items:center;gap:10px}.quick-checkbox{font-size:12px}.quick-checkbox input,.quick-combination input{width:20px;height:20px;accent-color:#b17b14;flex-shrink:0}.quick-add-inline{display:flex;align-items:end;gap:10px;margin-top:12px;flex-wrap:wrap}.quick-add-inline .admin-field{flex:1;min-width:120px}.quick-chips{display:flex;flex-wrap:wrap;gap:8px}.quick-chips button{min-width:44px;min-height:44px;border:1px solid #e6dece;border-radius:12px;padding:8px 12px;background:#fff}.quick-chips button[aria-pressed=true]{background:#fff0bf;border-color:#c99b30;font-weight:900}.quick-stock-grid{display:grid;gap:10px}.quick-stock-row{border:1px solid #eee4d6;border-radius:14px;padding:12px;display:grid;grid-template-columns:1fr 110px;gap:8px;align-items:center;min-width:0}.quick-stock-row small{grid-column:1/-1;color:#806f62}.quick-stock-row.is-disabled{opacity:.6}.quick-stock-row input[type=number]{min-width:0;width:100%}.quick-combination{font-weight:800;overflow-wrap:anywhere}.quick-stock-total{font-size:15px}.quick-error{color:#9c352d;font-size:12px}.quick-advanced summary,.quick-inline-category summary{font-weight:800;cursor:pointer;min-height:36px;display:list-item}.quick-advanced[open] summary{margin-bottom:16px}.quick-variant-options{display:grid;gap:12px;padding:12px 0;border-bottom:1px solid #eee4d6}.quick-save-bar{position:sticky;bottom:82px;z-index:20;display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:14px;background:#fffdf5;border:1px solid #e6dece;border-radius:16px;box-shadow:0 -4px 20px #382a230a}.quick-save-bar>span{flex-basis:100%;font-size:12px}@media(min-width:640px){.quick-prices{grid-template-columns:repeat(3,minmax(0,1fr))}.quick-stock-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.quick-variant-options{grid-template-columns:1fr 1fr 1fr;align-items:end}}@media(min-width:1024px){.quick-save-bar{bottom:16px}}
</style>
