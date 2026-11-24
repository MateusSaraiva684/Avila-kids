<script setup lang="ts">
import type { AdminField } from './AdminRecordForm.vue'
import { money } from '~/utils/money'
// A guarda de servidor controla o opt-in administrativo; sem flag, permanece 503.
const tabs = ['Visão geral', 'Produtos', 'Categorias', 'Estoque', 'Pedidos', 'Vendas presenciais', 'Clientes', 'Promoções', 'Relatórios', 'Histórico']
const tab = ref('Visão geral')
const { data, error, refresh } = await useFetch('/api/admin')
const message = ref('')
const busy = ref(false)
const saleLines = ref<{ variantId: string; quantity: number }[]>([])
const selectedVariant = ref('')
const salePayment = ref('pix')
let saleKey = ''
const receipt = ref<Record<string, unknown> | null>(null)
const range = reactive({ from: '', to: '' })
type RowKey = 'products' | 'categories' | 'stock' | 'orders' | 'customers' | 'coupons' | 'logs'
const rows = (name: RowKey): Record<string, unknown>[] => data.value?.[name] ?? []
const opts = (name: RowKey, label: string) => rows(name).map(r => ({ value: String(r.id), label: String(r[label]) }))
const field = (key: string, label: string, optional = false, type: 'text' | 'number' = 'text'): AdminField => ({ key, label, optional, type })
const categoryFields = computed<AdminField[]>(() => [field('id', 'Registro para editar (opcional)', true), field('name', 'Nome'), field('slug', 'Identificador no endereço'), { key: 'status', label: 'Situação', options: [{ value: 'active', label: 'Ativa' }, { value: 'archived', label: 'Desativada' }] }])
const productFields = computed<AdminField[]>(() => [field('id', 'Registro para editar (opcional)', true), field('name', 'Nome'), field('slug', 'Identificador no endereço'), { key: 'categoryId', label: 'Categoria', options: opts('categories', 'name') }, field('description', 'Descrição', true), field('priceCents', 'Preço em centavos', false, 'number'), field('costCents', 'Custo em centavos', true, 'number'), field('promotionalPriceCents', 'Preço promocional em centavos', true, 'number'), { key: 'status', label: 'Situação', options: [{ value: 'draft', label: 'Rascunho' }, { value: 'published', label: 'Publicado' }, { value: 'archived', label: 'Desativado' }] }])
const variantFields = computed<AdminField[]>(() => [field('id', 'Registro para editar (opcional)', true), { key: 'productId', label: 'Produto', options: opts('products', 'name') }, field('sku', 'SKU manual'), field('size', 'Tamanho'), field('color', 'Cor'), field('priceCents', 'Preço específico em centavos', true, 'number'), { key: 'status', label: 'Situação', options: [{ value: 'active', label: 'Ativa' }, { value: 'archived', label: 'Desativada' }] }])
const stockFields = computed<AdminField[]>(() => [{ key: 'variantId', label: 'Variação', options: opts('stock', 'sku') }, field('quantity', 'Quantidade (ajuste aceita negativo)', false, 'number'), { key: 'kind', label: 'Movimentação', options: [{ value: 'receipt', label: 'Entrada' }, { value: 'adjustment', label: 'Ajuste' }] }, field('operationRef', 'Referência'), field('reason', 'Motivo')])
const couponFields: AdminField[] = [field('id', 'Registro para editar (opcional)', true), field('code', 'Código'), { key: 'type', label: 'Tipo', options: [{ value: 'percentage', label: 'Percentual' }, { value: 'fixed', label: 'Valor em centavos' }] }, field('value', 'Desconto', false, 'number'), field('minimumSubtotalCents', 'Subtotal mínimo em centavos', true, 'number'), { key: 'startsAt', label: 'Início · horário de Fortaleza', type: 'datetime-local' }, { key: 'expiresAt', label: 'Fim · horário de Fortaleza', type: 'datetime-local' }, field('maxUses', 'Limite de usos', true, 'number'), field('maxUsesPerCustomer', 'Limite por cliente cadastrado', true, 'number'), { key: 'allowStacking', label: 'Acumular com promoção', options: [{ value: 'false', label: 'Não' }, { value: 'true', label: 'Sim' }] }, { key: 'onlineOnly', label: 'Canal de uso', options: [{ value: 'true', label: 'Somente site' }, { value: 'false', label: 'Site e loja' }] }, { key: 'status', label: 'Situação', options: [{ value: 'active', label: 'Ativo' }, { value: 'disabled', label: 'Desativado' }] }]
async function action(name: string, payload: Record<string, unknown>) {
  busy.value = true; message.value = ''
  try { const result = await $fetch('/api/admin/action', { method: 'POST', body: { action: name, payload } }); try { await refresh(); message.value = 'Registro salvo.' } catch { message.value = 'Registro salvo. Atualize a página para conferir os dados.' }; return result }
  catch (e) { message.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Operação não concluída.' }
  finally { busy.value = false }
}
function extend(id: unknown) { return action('extend', { id, idempotencyKey: crypto.randomUUID() }) }
function addSaleLine() {
  const prior = saleLines.value.find(i => i.variantId === selectedVariant.value)
  if (prior) prior.quantity = Math.min(99, prior.quantity + 1)
  else saleLines.value.push({ variantId: selectedVariant.value, quantity: 1 })
  saleKey = ''
}
const saleTotal = computed(() => saleLines.value.reduce((sum, line) => sum + line.quantity * Number(data.value?.stock.find(v => v.id === line.variantId)?.priceCents ?? 0), 0))
let pendingWrite: { name: string; payload: string; key: string } | undefined
async function save(name: string, payload: Record<string, unknown>) {
  const body = { ...payload }
  if (name === 'coupon') { body.allowStacking = payload.allowStacking === 'true'; body.onlineOnly = payload.onlineOnly !== 'false' }
  if (name === 'order' && body.street) {
    body.deliveryAddress = { street: body.street, number: body.number, district: body.district, city: body.city, region: body.region, postalCode: body.postalCode }
  }
  if (['stock', 'payment'].includes(name)) {
    const serialized = JSON.stringify(body)
    if (pendingWrite?.name !== name || pendingWrite.payload !== serialized) pendingWrite = { name, payload: serialized, key: crypto.randomUUID() }
    body.idempotencyKey = pendingWrite.key
  }
  const result = await action(name, body)
  if (result) pendingWrite = undefined
  return result
}
async function sell() {
  saleKey ||= crypto.randomUUID()
  const result = await action('sale', { items: saleLines.value, fulfillment: 'pickup', payment: salePayment.value, notes: '', coupon: '', idempotencyKey: saleKey }) as { id?: string } | undefined
  if (result?.id) {
    try { receipt.value = await $fetch(`/api/admin/receipt/${result.id}`) } catch { message.value = 'Venda registrada. O comprovante não pôde ser carregado; consulte o histórico.' }
    saleLines.value = []; saleKey = ''
  }
}
async function period() {
  if (!range.from || !range.to) return
  try { data.value = await $fetch('/api/admin', { query: { from: Math.floor(new Date(`${range.from}T00:00:00-03:00`).getTime() / 1000), to: Math.floor(new Date(`${range.to}T00:00:00-03:00`).getTime() / 1000) + 86400 } }) }
  catch { message.value = 'Não foi possível consultar o período. Confira as datas.' }
}
const orderFields = computed<AdminField[]>(() => [{ key: 'id', label: 'Pedido', options: opts('orders', 'id') }, { key: 'status', label: 'Ação', options: [{ value: 'confirmed', label: 'Confirmar e reservar por 24 horas' }, { value: 'fulfilled', label: 'Concluir venda' }, { value: 'cancelled', label: 'Cancelar e liberar reserva' }] }, field('shippingCents', 'Frete acordado em centavos', true, 'number'), field('street', 'Rua para entrega', true), field('number', 'Número', true), field('district', 'Bairro', true), field('city', 'Cidade', true), field('region', 'UF', true), field('postalCode', 'CEP (8 dígitos)', true)])
const revenue = computed(() => data.value?.reports.channel.reduce((sum, r) => sum + Number(r.totalCents), 0) ?? 0)
</script>
<template>
  <section class="space-y-6"><div class="page-intro"><p class="eyebrow">Gestão Ávila Kids</p><h1 class="section-title">Cuidar de cada descoberta.</h1><p>Operações reais da loja, com acesso restrito.</p></div><nav class="flex flex-wrap gap-2" aria-label="Gestão"><button v-for="item in tabs" :key="item" class="nav-link" :aria-pressed="tab === item" @click="tab = item">{{ item }}</button></nav><p v-if="error" role="alert">Painel indisponível. A sessão precisa de autorização e MFA.</p><p role="status">{{ message }}</p>
    <template v-if="data">
      <div v-if="tab === 'Visão geral'" class="grid gap-4 sm:grid-cols-3"><div class="rounded-3xl bg-honey p-6"><p>Vendas concluídas no período</p><p class="mt-3 text-2xl font-black">{{ money(revenue) }}</p></div><div class="rounded-3xl bg-sky p-6"><p>Produtos carregados</p><p class="mt-3 text-2xl font-black">{{ data.products.length }}</p></div><div class="rounded-3xl bg-rose p-6"><p>Solicitações aguardando atendimento</p><p class="mt-3 text-2xl font-black">{{ data.orders.filter(o => o.status === 'draft').length }}</p></div></div>
      <div v-if="tab === 'Produtos'" class="space-y-5"><AdminRecordForm title="Produto" :fields="productFields" :busy="busy" @save="save('product', $event)" /><AdminRecordForm title="Tamanhos, cores e SKU" :fields="variantFields" :busy="busy" @save="save('variant', $event)" /><UiStatus message="Fotografias indisponíveis enquanto o armazenamento não for habilitado e validado." /><AdminDataTable :rows="rows('products')" :columns="[{ key: 'id', label: 'Registro' }, { key: 'name', label: 'Nome' }, { key: 'status', label: 'Situação' }, { key: 'price_cents', label: 'Preço (centavos)' }]" /></div>
      <div v-if="tab === 'Categorias'" class="space-y-5"><AdminRecordForm title="Categoria" :fields="categoryFields" :busy="busy" @save="save('category', $event)" /><AdminDataTable :rows="rows('categories')" :columns="[{ key: 'id', label: 'Registro' }, { key: 'name', label: 'Nome' }, { key: 'status', label: 'Situação' }]" /></div>
      <div v-if="tab === 'Estoque'" class="space-y-5"><AdminRecordForm title="Movimentar estoque" :fields="stockFields" :busy="busy" @save="save('stock', $event)" /><AdminDataTable :rows="rows('stock')" :columns="[{ key: 'sku', label: 'SKU' }, { key: 'name', label: 'Produto' }, { key: 'physical_quantity', label: 'Físico' }, { key: 'reserved_quantity', label: 'Reservado' }, { key: 'available_quantity', label: 'Disponível' }]" /></div>
      <div v-if="tab === 'Pedidos'" class="space-y-5"><AdminRecordForm title="Atender pedido" :fields="orderFields" :busy="busy" @save="save('order', $event)" /><p>Para entregas, preencha o endereço confirmado com o cliente e o frete acordado. Confirmar reserva as peças por 24 horas.</p><AdminDataTable :rows="rows('orders')" :columns="[{ key: 'id', label: 'Pedido' }, { key: 'status', label: 'Situação' }, { key: 'contact_name', label: 'Nome' }, { key: 'contact_phone', label: 'Contato' }, { key: 'total_cents', label: 'Total (centavos)' }]" /><button v-for="order in data.orders.filter(o => o.status === 'confirmed')" :key="String(order.id)" class="button-secondary" @click="extend(order.id)">Prorrogar {{ order.id }} por 24h</button></div>
      <div v-if="tab === 'Vendas presenciais'" class="space-y-5"><div class="space-y-4 rounded-3xl bg-white p-6"><h2 class="text-xl font-extrabold">Nova venda</h2><label class="store-field">Peça<select v-model="selectedVariant"><option value="">Selecione</option><option v-for="v in data.stock" :key="String(v.id)" :value="String(v.id)">{{ v.name }} · {{ v.size }} · {{ v.color }} · {{ v.sku }}</option></select></label><button class="button-secondary" :disabled="!selectedVariant" @click="addSaleLine()">Adicionar peça</button><label v-for="(line, index) in saleLines" :key="index" class="store-field">{{ data.stock.find(v => v.id === line.variantId)?.sku }} · quantidade<input v-model.number="line.quantity" type="number" min="1" max="99" @change="saleKey = ''"></label><label class="store-field">Pagamento<select v-model="salePayment" @change="saleKey = ''"><option value="pix">Pix</option><option value="cash">Dinheiro</option><option value="card_external">Cartão externo</option><option value="other">Outro</option></select></label><p class="text-xl font-black">Total: {{ money(saleTotal) }}</p><button class="button-primary" :disabled="busy || !saleLines.length" @click="sell">Confirmar venda e pagamento</button></div><div v-if="receipt" class="rounded-3xl bg-white p-6"><h2 class="text-xl font-extrabold">Comprovante simples</h2><p class="mt-3">Venda registrada e pagamento anotado. Consulte o histórico para conferir os valores.</p><p class="break-all">{{ (receipt.order as Record<string, unknown>)?.id }}</p><p>Total: {{ money(Number((receipt.order as Record<string, unknown>)?.total_cents)) }}</p><p>{{ receipt.notice }}</p></div><AdminDataTable :rows="rows('orders').filter(o => o.channel === 'physical')" :columns="[{ key: 'id', label: 'Venda' }, { key: 'status', label: 'Situação' }, { key: 'total_cents', label: 'Total (centavos)' }]" /></div>
      <AdminDataTable v-if="tab === 'Clientes'" :rows="rows('customers')" :columns="[{ key: 'name', label: 'Nome' }, { key: 'email', label: 'E-mail' }, { key: 'phone', label: 'Telefone' }]" />
      <div v-if="tab === 'Promoções'" class="space-y-5"><AdminRecordForm title="Cupom" :fields="couponFields" :busy="busy" @save="save('coupon', $event)" /><p>O cupom só é utilizado na confirmação do pedido. Configure o canal e o acúmulo com promoção ao criá-lo.</p><AdminDataTable :rows="rows('coupons')" :columns="[{ key: 'code', label: 'Código' }, { key: 'discount_value', label: 'Desconto' }, { key: 'status', label: 'Situação' }]" /></div>
      <div v-if="tab === 'Relatórios'" class="space-y-5"><form class="flex flex-wrap items-end gap-4" @submit.prevent="period"><label class="store-field">De<input v-model="range.from" type="date" required></label><label class="store-field">Até<input v-model="range.to" type="date" required></label><button class="button-secondary">Consultar período</button></form><p>Somente vendas concluídas; datas de Fortaleza. Totais por peça e categoria são brutos, antes do cupom geral e do frete.</p><div v-for="(reportRows, name) in data.reports" :key="name"><h2 class="mb-3 text-xl font-bold">{{ name }}</h2><AdminDataTable :rows="reportRows" :columns="Object.keys(reportRows[0] ?? {}).map(key => ({ key, label: key }))" /></div></div>
      <AdminDataTable v-if="tab === 'Histórico'" :rows="rows('logs')" :columns="[{ key: 'created_at', label: 'Data UTC' }, { key: 'operation', label: 'Ação' }, { key: 'entity', label: 'Registro' }, { key: 'entity_id', label: 'Identificador' }, { key: 'actor_ref', label: 'Responsável' }]" />
    </template>
  </section>
</template>
