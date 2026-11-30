<script setup lang="ts">
import { money } from '~/utils/money'
import { percentageChange } from '#shared/utils/admin-period'
const props = defineProps<{ dashboard: { metrics: Record<string, unknown>; alerts: Record<string, unknown>[]; recentOrders: Record<string, unknown>[] }; series: { day: string; totalCents: number }[]; busy?: boolean }>()
const metrics = computed(() => [
  { label: 'Faturamento', value: money(Number(props.dashboard.metrics.revenueCents)), comparison: percentageChange(Number(props.dashboard.metrics.revenueCents), Number(props.dashboard.metrics.previousRevenueCents)), icon: 'bag', tone: 'butter', note: 'Vendas concluídas no período' },
  { label: 'Pedidos', value: Number(props.dashboard.metrics.orderCount).toLocaleString('pt-BR'), comparison: percentageChange(Number(props.dashboard.metrics.orderCount), Number(props.dashboard.metrics.previousOrderCount)), icon: 'cart', tone: 'pink', note: 'Recebidos no período' },
  { label: 'Produtos cadastrados', value: Number(props.dashboard.metrics.productCount).toLocaleString('pt-BR'), comparison: null, icon: 'box', tone: 'mint', note: 'Total atual no catálogo' },
  { label: 'Estoque baixo', value: Number(props.dashboard.metrics.lowStockCount).toLocaleString('pt-BR'), comparison: null, icon: 'alert', tone: 'lilac', note: 'Variações para acompanhar' },
])
const status: Record<string, string> = { draft: 'Aguardando atendimento', confirmed: 'Confirmado', fulfilled: 'Concluído', cancelled: 'Cancelado', expired: 'Expirado' }
function date(value: unknown) { return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' }).format(new Date(Number(value) * 1000)) }
const quick = [{ label: 'Novo produto', hint: 'Uma nova descoberta', icon: 'plus', path: '/admin/produtos?novo=produto', tone: 'butter' }, { label: 'Nova venda', hint: 'Registrar no balcão', icon: 'cart', path: '/admin/vendas', tone: 'pink' }, { label: 'Criar promoção', hint: 'Um motivo para voltar', icon: 'tag', path: '/admin/promocoes?novo=cupom', tone: 'mint' }, { label: 'Relatórios', hint: 'Seu negócio em números', icon: 'bars', path: '/admin/relatorios', tone: 'lilac' }]
</script>
<template>
  <div class="admin-dashboard" :aria-busy="busy">
    <section class="admin-metrics" aria-label="Indicadores da loja">
      <article v-for="metric in metrics" :key="metric.label" class="admin-metric" :class="'metric-' + metric.tone">
        <span class="admin-feature-icon" :class="'tone-' + metric.tone"><AdminIcon :name="metric.icon" /></span>
        <div class="admin-metric-copy">
          <p>{{ metric.label }}</p><strong>{{ metric.value }}</strong>
          <span v-if="metric.comparison !== null" class="admin-comparison" :class="{ 'is-negative': metric.comparison < 0 }" title="Comparação com o período anterior de mesma duração"><AdminIcon name="trend" />{{ metric.comparison > 0 ? '+' : '' }}{{ metric.comparison.toLocaleString('pt-BR') }}%<small>vs. período anterior</small></span>
          <small v-else class="admin-metric-note">{{ metric.note }}</small>
        </div>
        <AdminIcon v-if="metric.tone === 'mint' || metric.tone === 'lilac'" :name="metric.tone === 'mint' ? 'shirt' : 'box'" class="admin-metric-watermark" />
      </article>
    </section>
    <div class="admin-dashboard-primary">
      <section class="admin-panel admin-sales">
        <div class="admin-panel-heading"><h2><AdminIcon name="bars" />Evolução das vendas</h2><strong class="admin-chart-total">{{ money(Number(dashboard.metrics.revenueCents)) }}</strong></div>
        <AdminSalesChart :points="series" />
      </section>
      <section class="admin-panel admin-quick-panel" aria-label="Ações rápidas">
        <div class="admin-panel-heading"><div><h2>Ações rápidas</h2><p>O que vamos fazer hoje?</p></div></div>
        <div class="admin-quick-grid"><NuxtLink v-for="item in quick" :key="item.label" :to="item.path" class="admin-quick-action" :class="'quick-' + item.tone"><span class="admin-feature-icon" :class="'tone-' + item.tone"><AdminIcon :name="item.icon" /></span><strong>{{ item.label }}</strong><small>{{ item.hint }}</small></NuxtLink></div>
      </section>
    </div>
    <div class="admin-dashboard-secondary">
      <section class="admin-panel admin-stock-panel">
        <div class="admin-panel-heading"><h2><AdminIcon name="bell" />Alertas de estoque</h2><NuxtLink to="/admin/estoque" class="admin-inline-link">Ver todos<AdminIcon name="arrow" /></NuxtLink></div>
        <div v-if="dashboard.alerts.length" class="admin-stock-alerts"><NuxtLink v-for="item in dashboard.alerts" :key="String(item.id)" to="/admin/estoque" class="admin-stock-alert"><StoreImage v-if="item.imageUrl" :src="String(item.imageUrl)" :alt="String(item.imageAlt || item.name)" :width="56" :height="64" sizes="56px" /><span v-else class="admin-product-placeholder"><AdminIcon name="box" /></span><span class="admin-stock-copy"><strong>{{ item.name }}</strong><small>Tam. {{ item.size }} · {{ item.color }}</small></span><span class="admin-status is-low">{{ item.available }} un.</span></NuxtLink></div>
        <div v-else class="admin-empty"><span class="admin-empty-icon"><AdminIcon name="check" /></span><strong>Tudo em ordem no estoque.</strong><p>Os alertas aparecerão aqui quando necessário.</p></div>
      </section>
      <section class="admin-panel admin-orders-panel">
        <div class="admin-panel-heading"><h2><AdminIcon name="cart" />Pedidos recentes</h2><NuxtLink to="/admin/pedidos" class="admin-inline-link">Ver todos<AdminIcon name="arrow" /></NuxtLink></div>
        <div v-if="dashboard.recentOrders.length" class="admin-recent-orders"><NuxtLink v-for="order in dashboard.recentOrders" :key="String(order.id)" :to="`/admin/pedidos?pedido=${encodeURIComponent(String(order.id))}`" class="admin-recent-order"><span class="admin-order-copy"><strong >{{ order.code }}</strong><small>{{ order.customerName || (order.channel === 'physical' ? 'Venda no balcão' : 'Cliente não informado') }}</small></span><span class="admin-status" :class="'is-' + order.status">{{ status[String(order.status)] ?? order.status }}</span><span class="admin-order-price"><strong>{{ money(Number(order.total_cents)) }}</strong><small>{{ date(order.created_at) }}</small></span></NuxtLink></div>
        <div v-else class="admin-empty"><span class="admin-empty-icon"><AdminIcon name="cart" /></span><strong>Nenhum pedido neste período.</strong><p>Novas solicitações aparecerão aqui.</p></div>
      </section>
    </div>
  </div>
</template>
