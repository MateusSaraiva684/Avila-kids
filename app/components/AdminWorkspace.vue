<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
import type { AdminField } from './AdminRecordForm.vue'
import { money } from '~/utils/money'
import { adminSection } from '#shared/utils/admin-navigation'
import { presetPeriod, salesSeries } from '#shared/utils/admin-period'
const route = useRoute(), router = useRouter()
const section = computed(() => adminSection(route.path))
const tab = computed(() => section.value?.label === 'Promoções e cupons' ? 'Promoções' : section.value?.label ?? 'Visão geral')
const range = ref(presetPeriod('month'))
const { data, error, refresh, status } = await useFetch('/api/admin', { query: computed(() => ({ from: range.value.from, to: range.value.to })), watch: false, immediate: tab.value !== 'Produtos' })
const loading = computed(() => tab.value !== 'Produtos' && status.value === 'pending')
watch(tab, next => { if (next !== 'Produtos') refresh() })
const notices = useState('admin-notifications', () => ({ stock: 0, orders: 0, loaded: false }))
watch(data, value => { if (import.meta.client && value) notices.value = { stock: Number(value.dashboard.metrics.lowStockCount), orders: Number(value.dashboard.metrics.pendingOrderCount), loaded: true } }, { immediate: true })
const chartSeries = computed(() => salesSeries((data.value?.reports.daily ?? []).map(row => ({ day: String(row.day), totalCents: Number(row.totalCents) })), range.value.from, range.value.to))
const selectedOrder = ref<Record<string, unknown>>()
const detailId = computed(() => typeof route.query.pedido === 'string' ? route.query.pedido : '')
function showDetails(row: Record<string, unknown>) {
  selectedOrder.value = { ...row, contact_name: row.customerName || row.contact_name }
  editing.order = { id: String(row.id) }; editing.payment = { orderId: String(row.id) }
  return router.push({ path: '/admin/pedidos', query: { pedido: String(row.id) } }) }
function closeDetails() { return router.replace({ path: '/admin/pedidos' }) }
const confirmation = ref({ open: false, message: '' })
let confirmationResolver: ((accepted: boolean) => void) | undefined
function askConfirmation(message: string) { confirmation.value = { open: true, message }; return new Promise<boolean>(resolve => { confirmationResolver = resolve }) }
function finishConfirmation(accepted: boolean) { confirmation.value.open = false; confirmationResolver?.(accepted); confirmationResolver = undefined }
onBeforeUnmount(() => confirmationResolver?.(false))
const message = ref(''), ordersRefresh = ref(0)
const busy = ref(false), actionFailed = ref(false)
const editing = reactive<Record<string, Record<string, unknown>>>({})
function edit(kind: string, row: Record<string, unknown>) {
  const mapped: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) mapped[key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase())] = value
  if (kind === 'coupon') { mapped.type = row.discount_type; mapped.value = row.discount_value; mapped.allowStacking = row.allow_stacking === 1; mapped.onlineOnly = row.online_only === 1 }
  if (kind === 'variant') mapped.priceCents = row.variantPriceCents
  if (kind === 'banner') mapped.active = row.active === 1
  editing[kind] = mapped
  nextTick(() => { const form = document.getElementById('admin-form-' + kind); form?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }); form?.querySelector<HTMLInputElement>('input, select, textarea')?.focus({ preventScroll: true }) })
}

const saleLines = ref<{ variantId: string; quantity: number }[]>([])
const selectedVariant = ref('')
const salePayment = ref('pix')
let saleKey = ''
const receipt = ref<Record<string, unknown> | null>(null)

const reportLabels: Record<string, string> = { daily: 'Diário', weekly: 'Semanal', monthly: 'Mensal', channel: 'Por canal', product: 'Por produto', category: 'Por categoria', payment: 'Por pagamento', movements: 'Movimentações' }
type RowKey = 'products' | 'categories' | 'stock' | 'orders' | 'customers' | 'coupons' | 'logs' | 'banners' | 'lowStock'
const rows = (name: RowKey): Record<string, unknown>[] => data.value?.[name] ?? []
const opts = (name: RowKey, label: string) => {
  const records = [...rows(name)]
  if (name === 'orders' && selectedOrder.value && !records.some(r => r.id === selectedOrder.value?.id)) records.push(selectedOrder.value)
  return records.map(r => ({ value: String(r.id), label: name === 'orders' ? `${r.code} · ${r.contact_name || 'Venda'} · ${money(Number(r.total_cents))}` : String(r[label]) }))
}
const field = (key: string, label: string, optional = false, type: 'text' | 'number' | 'money' = 'text'): AdminField => ({ key, label, optional, type })
const bannerFields: AdminField[] = [field('id', '', true), field('title', 'Título'), field('description', 'Descrição', true), field('imageUrl', 'URL HTTPS da imagem (opcional)', true), field('linkPath', 'Link interno da loja'), field('sortOrder', 'Ordem', true, 'number'), { key: 'active', label: 'Publicação', options: [{ value: 'true', label: 'Publicado' }, { value: 'false', label: 'Oculto' }] }]
const settingsFields: AdminField[] = [field('name', 'Nome da loja'), field('whatsappPhone', 'WhatsApp com 55 e DDD', true), field('address', 'Endereço da loja física', true), field('hours', 'Horário de funcionamento', true), field('about', 'Sobre a loja', true), field('lowStockThreshold', 'Avisar estoque abaixo ou igual a', false, 'number'), { key: 'customerRegistration', label: 'Cadastro opcional de clientes', options: [{ value: 'true', label: 'Permitir' }, { value: 'false', label: 'Fechado' }] }]
const customerFields: AdminField[] = [field('id', '', true), field('name', 'Nome'), field('email', 'E-mail', true), field('phone', 'Telefone', true)]
const paymentFields = computed<AdminField[]>(() => [{ key: 'orderId', label: 'Pedido', options: opts('orders', 'id') }, field('amountCents', 'Valor recebido (R$)', false, 'money'), { key: 'method', label: 'Meio de pagamento', options: [{ value: 'pix', label: 'Pix' }, { value: 'cash', label: 'Dinheiro' }, { value: 'card_external', label: 'Cartão externo' }, { value: 'other', label: 'Outro' }] }])
const categoryFields = computed<AdminField[]>(() => [field('id', 'Registro para editar (opcional)', true), field('name', 'Nome'), field('slug', 'Identificador no endereço'), { key: 'status', label: 'Situação', options: [{ value: 'active', label: 'Ativa' }, { value: 'archived', label: 'Desativada' }] }])
const stockFields = computed<AdminField[]>(() => [{ key: 'variantId', label: 'Variação', options: opts('stock', 'sku') }, field('quantity', 'Quantidade (ajuste aceita negativo)', false, 'number'), { key: 'kind', label: 'Movimentação', options: [{ value: 'receipt', label: 'Entrada' }, { value: 'adjustment', label: 'Ajuste' }] }, field('operationRef', 'Referência'), field('reason', 'Motivo')])
const couponFields: AdminField[] = [field('id', 'Registro para editar (opcional)', true), field('code', 'Código'), { key: 'type', label: 'Tipo', options: [{ value: 'percentage', label: 'Percentual' }, { value: 'fixed', label: 'Valor em reais' }] }, field('value', 'Desconto', false, 'number'), field('minimumSubtotalCents', 'Subtotal mínimo (R$)', true, 'money'), { key: 'startsAt', label: 'Início · horário de Fortaleza', type: 'datetime-local' }, { key: 'expiresAt', label: 'Fim · horário de Fortaleza', type: 'datetime-local' }, field('maxUses', 'Limite de usos', true, 'number'), field('maxUsesPerCustomer', 'Limite por cliente cadastrado', true, 'number'), { key: 'allowStacking', label: 'Acumular com promoção', options: [{ value: 'false', label: 'Não' }, { value: 'true', label: 'Sim' }] }, { key: 'onlineOnly', label: 'Canal de uso', options: [{ value: 'true', label: 'Somente site' }, { value: 'false', label: 'Site e loja' }] }, { key: 'status', label: 'Situação', options: [{ value: 'active', label: 'Ativo' }, { value: 'disabled', label: 'Desativado' }] }]
async function action(name: string, payload: Record<string, unknown>) {
  busy.value = true; message.value = ''; actionFailed.value = false
  try { const result = await clientFetch('/api/admin/action', { method: 'POST', body: { action: name, payload } }); try { ordersRefresh.value++; await refresh(); message.value = 'Registro salvo.' } catch { message.value = 'Registro salvo. Atualize a página para conferir os dados.' }; return result }
  catch (e) { actionFailed.value = true; message.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Operação não concluída.' }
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
  if (name === 'order' && payload.status === 'cancelled' && !await askConfirmation('Cancelar este pedido e liberar suas reservas de estoque?')) return
  if (name === 'stock' && Number(payload.quantity) < 0 && !await askConfirmation('Confirmar a redução do estoque? A movimentação ficará registrada no histórico.')) return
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
  if (result) { pendingWrite = undefined; if (name === 'product') editing.product = { ...body, id: (result as { id: string }).id } }
  return result
}
async function sell() {
  if (!await askConfirmation('Confirmar esta venda presencial e o pagamento recebido? O estoque será movimentado e a operação será auditada.')) return
  saleKey ||= crypto.randomUUID()
  const result = await action('sale', { items: saleLines.value, fulfillment: 'pickup', payment: salePayment.value, notes: '', coupon: '', idempotencyKey: saleKey }) as { id?: string } | undefined
  if (result?.id) {
    const receiptPath: string = `/api/admin/receipt/${encodeURIComponent(result.id)}`
    try { receipt.value = await clientFetch<Record<string, unknown>>(receiptPath) } catch { message.value = 'Venda registrada. O comprovante não pôde ser carregado; consulte o histórico.' }
    saleLines.value = []; saleKey = ''
  }
}
async function period(next: { from: number; to: number; start: string; end: string }) {
  range.value = next
  ordersRefresh.value++; await refresh()
  if (error.value) message.value = 'Não foi possível consultar o período. Tente novamente.'
}
function removeSaleLine(index: number) { saleLines.value.splice(index, 1); saleKey = '' }
const reportColumns: Record<string, string> = { day: 'Dia', week: 'Semana', month: 'Mês', sales: 'Vendas', totalCents: 'Total', grossCents: 'Valor bruto', receivedCents: 'Recebido', channel: 'Canal', sku: 'SKU', name: 'Nome', quantity: 'Quantidade', method: 'Pagamento', kind: 'Tipo', source: 'Origem', physicalDelta: 'Variação física', reservedDelta: 'Reservado', movements: 'Movimentações' }
const orderFields = computed<AdminField[]>(() => [{ key: 'id', label: 'Pedido', options: opts('orders', 'id') }, { key: 'status', label: 'Ação', options: [{ value: 'confirmed', label: 'Confirmar e reservar por 24 horas' }, { value: 'fulfilled', label: 'Concluir venda' }, { value: 'cancelled', label: 'Cancelar e liberar reserva' }] }, field('shippingCents', 'Frete acordado (R$)', true, 'money'), field('street', 'Rua para entrega', true), field('number', 'Número', true), field('district', 'Bairro', true), field('city', 'Cidade', true), field('region', 'UF', true), field('postalCode', 'CEP (8 dígitos)', true)])
</script>
<template>
  <section>
    <div class="admin-page-heading" :class="{ 'is-overview': tab === 'Visão geral' }"><div><p class="admin-eyebrow">ÁVILA KIDS · GESTÃO</p><h1 v-if="tab === 'Visão geral'" class="admin-greeting">Olá, Avila! 👋</h1><h1 v-else>{{ section?.label ?? tab }}</h1><p>{{ tab === 'Visão geral' ? 'Bem-vindo ao painel da Ávila Kids.' : 'Cada detalhe da sua loja, no lugar certo.' }}</p></div><AdminPeriodFilter v-if="tab === 'Visão geral' || tab === 'Relatórios'" :start="range.start" :end="range.end" :busy="loading" @change="period" /></div>
    <p v-if="error && tab !== 'Produtos'" role="alert" class="admin-feedback is-error">Não foi possível carregar o painel. <button class="admin-inline-link" @click="refresh()">Tentar novamente</button></p>
    <p v-if="message" role="status" class="admin-feedback" :class="{ 'is-error': actionFailed }">{{ message }}</p>
    <p v-if="loading" role="status" class="admin-loading"><AdminIcon name="clock" />Atualizando os dados da sua loja…</p>
    <AdminProducts v-if="tab === 'Produtos'" />
    <template v-if="data && !error && tab !== 'Produtos'">
      <AdminDashboard v-if="tab === 'Visão geral'" :dashboard="data.dashboard" :series="chartSeries" :busy="loading" />
      <div v-if="tab === 'Categorias'" class="admin-section"><AdminRecordForm id="admin-form-category" title="Categoria" :fields="categoryFields" :initial="editing.category" :busy="busy" @save="save('category', $event)" /><AdminDataTable :rows="rows('categories')" editable :columns="[{ key: 'id', label: 'Registro' }, { key: 'name', label: 'Nome' }, { key: 'status', label: 'Situação' }]" @edit="edit('category', $event)" /></div>
      <div v-if="tab === 'Estoque'" class="admin-section"><p class="admin-section-note" role="status">{{ data.dashboard.metrics.lowStockCount }} variações com estoque baixo. Aviso para {{ data.settings.lowStockThreshold }} unidades ou menos.</p><AdminRecordForm id="admin-form-stock" title="Movimentar estoque" :fields="stockFields" :busy="busy" @save="save('stock', $event)" /><AdminDataTable :rows="rows('stock')" :columns="[{ key: 'imageUrl', label: 'Foto' }, { key: 'sku', label: 'SKU' }, { key: 'name', label: 'Produto' }, { key: 'physical_quantity', label: 'Físico' }, { key: 'reserved_quantity', label: 'Reservado' }, { key: 'available_quantity', label: 'Disponível' }]" /></div>
      <div v-if="tab === 'Pedidos'" class="admin-section"><AdminOrders :refresh-key="ordersRefresh" @details="showDetails" /><AdminRecordForm title="Registrar pagamento manual" :initial="editing.payment" :fields="paymentFields" :busy="busy" @save="save('payment', $event)" /><AdminRecordForm title="Atender pedido" :initial="editing.order" :fields="orderFields" :busy="busy" @save="save('order', $event)" /><p>Para entregas, preencha o endereço confirmado com o cliente e o frete acordado. Confirmar reserva as peças por 24 horas.</p><button v-for="order in data.orders.filter(o => o.status === 'confirmed')" :key="String(order.id)" class="button-secondary" @click="extend(order.id)">Prorrogar {{ order.code }} por 24h</button></div>
      <div v-if="tab === 'Vendas presenciais'" class="admin-section"><div class="admin-panel admin-form"><h2 class="text-xl font-extrabold">Nova venda</h2><label class="store-field">Peça<select v-model="selectedVariant"><option value="">Selecione</option><option v-for="v in data.stock" :key="String(v.id)" :value="String(v.id)">{{ v.name }} · {{ v.size }} · {{ v.color }} · {{ v.sku }}</option></select></label><button class="button-secondary" :disabled="!selectedVariant" @click="addSaleLine()">Adicionar peça</button><div v-for="(line, index) in saleLines" :key="line.variantId" class="admin-sale-item"><label class="admin-field">{{ data.stock.find(v => v.id === line.variantId)?.sku }} · quantidade<input v-model.number="line.quantity" type="number" min="1" max="99" @change="saleKey = ''"></label><button type="button" class="admin-icon-button" aria-label="Remover peça da venda" @click="removeSaleLine(index)"><AdminIcon name="close" /></button></div><label class="store-field">Pagamento<select v-model="salePayment" @change="saleKey = ''"><option value="pix">Pix</option><option value="cash">Dinheiro</option><option value="card_external">Cartão externo</option><option value="other">Outro</option></select></label><p class="text-xl font-black">Total: {{ money(saleTotal) }}</p><button class="button-primary" :disabled="busy || !saleLines.length" @click="sell">Confirmar venda e pagamento</button></div><div v-if="receipt" class="admin-panel admin-section"><h2 class="text-xl font-extrabold">Comprovante simples</h2><p class="mt-3">Venda registrada e pagamento anotado. Consulte o histórico para conferir os valores.</p><p class="break-all">{{ (receipt.order as Record<string, unknown>)?.code }}</p><p>Total: {{ money(Number((receipt.order as Record<string, unknown>)?.total_cents)) }}</p><p>{{ receipt.notice }}</p></div><AdminDataTable :rows="rows('orders').filter(o => o.channel === 'physical')" :columns="[{ key: 'code', label: 'Venda' }, { key: 'status', label: 'Situação' }, { key: 'total_cents', label: 'Total (R$)' }]" /></div>
      <div v-if="tab === 'Clientes'" class="admin-section"><AdminRecordForm id="admin-form-customer" title="Cliente" :fields="customerFields" :initial="editing.customer" :busy="busy" @save="save('customer', $event)" /><AdminDataTable :rows="rows('customers')" editable :columns="[{ key: 'name', label: 'Nome' }, { key: 'email', label: 'E-mail' }, { key: 'phone', label: 'Telefone' }]" @edit="edit('customer', $event)" /></div>
      <div v-if="tab === 'Promoções'" class="admin-section"><AdminRecordForm id="admin-form-coupon" title="Cupom" :fields="couponFields" :initial="editing.coupon" :busy="busy" @save="save('coupon', $event)" /><p>O cupom só é utilizado na confirmação do pedido. Configure o canal e o acúmulo com promoção ao criá-lo.</p><AdminDataTable :rows="rows('coupons')" editable :columns="[{ key: 'code', label: 'Código' }, { key: 'discount_value', label: 'Desconto' }, { key: 'status', label: 'Situação' }]" @edit="edit('coupon', $event)" /></div>
      <div v-if="tab === 'Banners'" class="admin-section"><AdminRecordForm id="admin-form-banner" title="Banner" :fields="bannerFields" :initial="editing.banner" :busy="busy" @save="save('banner', $event)" /><AdminDataTable :rows="rows('banners')" editable :columns="[{ key: 'title', label: 'Título' }, { key: 'active', label: 'Publicado' }]" @edit="edit('banner', $event)" /></div>
      <AdminRecordForm v-if="tab === 'Configurações'" title="Configurações da loja" :fields="settingsFields" :initial="data.settings" :busy="busy" @save="save('settings', $event)" />
      <div v-if="tab === 'Relatórios'" class="admin-section"><p>Somente vendas concluídas; datas de Fortaleza. Totais por peça e categoria são brutos, antes do cupom geral e do frete.</p><div v-for="(reportRows, name) in data.reports" :key="name" class="admin-report-section"><h2 class="mb-3 text-xl font-bold">{{ reportLabels[String(name)] ?? name }}</h2><AdminDataTable :rows="reportRows" :columns="Object.keys(reportRows[0] ?? {}).map(key => ({ key, label: reportColumns[key] ?? key }))" /></div></div>
      <AdminDataTable v-if="tab === 'Histórico'" :rows="rows('logs')" :columns="[{ key: 'created_at', label: 'Data · Fortaleza' }, { key: 'operation', label: 'Ação' }, { key: 'entity', label: 'Registro' }, { key: 'entity_id', label: 'Identificador' }, { key: 'actor_ref', label: 'Responsável' }]" />
    </template>
    <AdminConfirmDialog :open="confirmation.open" :message="confirmation.message" @confirm="finishConfirmation(true)" @cancel="finishConfirmation(false)" />
    <AdminOrderDetails v-if="detailId" :key="detailId" :order-id="detailId" @close="closeDetails" />
  </section>
</template>
