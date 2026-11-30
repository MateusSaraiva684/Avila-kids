<script setup lang="ts">
import type { AccountData } from '#shared/types/account'
import { money } from '~/utils/money'
useSeoMeta({ title: 'Meus pedidos', robots: 'noindex, nofollow' })
const { data } = await useFetch<AccountData>('/api/account')
const labels: Record<string, string> = { draft: 'Solicitação aguardando atendimento', confirmed: 'Confirmado pela loja · reservado', fulfilled: 'Concluído', cancelled: 'Cancelado', expired: 'Reserva expirada' }
</script>
<template>
  <NuxtLayout name="account"><section class="space-y-6"><h1 class="section-title">Meus pedidos</h1><template v-if="data?.profile"><p>Somente solicitações feitas enquanto você estava conectado aparecem aqui.</p><ul v-if="data.orders.length" class="space-y-4"><li v-for="order in data.orders" :key="order.id" class="space-y-2 rounded-3xl bg-white p-5"><StoreImage v-if="order.imageUrl" :src="order.imageUrl" alt="Fotografia atual de uma peça do pedido" :width="320" :height="320" sizes="80px" class="size-20 rounded-xl object-cover" /><p class="break-all font-bold">{{ order.code }}</p><p>{{ labels[order.status] }} · {{ money(order.total_cents) }}</p><p>{{ new Date(order.created_at * 1000).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' }) }}</p></li></ul><EmptyState v-else title="Nenhuma solicitação vinculada" description="Suas próximas solicitações aparecerão aqui." /></template><NuxtLink v-else class="text-link" to="/entrar">Entrar para consultar pedidos</NuxtLink></section></NuxtLayout>
</template>
