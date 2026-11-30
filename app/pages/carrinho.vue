<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
import { money } from '~/utils/money'
useSeoMeta({ title: 'Carrinho', robots: 'noindex, nofollow' })
const { cart, ready } = useShopping()
const { data: config } = await useFetch('/api/store/config')
const total = computed(() => cart.value.reduce((sum, i) => sum + i.quantity * i.priceCents, 0))
const form = reactive({ name: '', phone: '', fulfillment: 'pickup', payment: 'pix', notes: '', coupon: '' })
const busy = ref(false)
const message = ref('')
const result = ref<{ id: string; code: string; totalCents: number; whatsappUrl: string; message: string } | null>(null)
let attempt: { payload: string; key: string } | undefined
async function submit() {
  busy.value = true
  message.value = ''
  const body = { ...form, items: cart.value.map(i => ({ variantId: i.variantId, quantity: i.quantity })) }
  const payload = JSON.stringify(body)
  if (attempt?.payload !== payload) attempt = { payload, key: crypto.randomUUID() }
  try {
    result.value = await clientFetch('/api/store/requests', { method: 'POST', body: { ...body, idempotencyKey: attempt.key } })
  }
  catch (error) {
    const e = error as { data?: { statusMessage?: string } }
    message.value = e.data?.statusMessage ?? 'Não foi possível registrar a solicitação. Tente novamente.'
  }
  finally { busy.value = false }
}
</script>
<template>
  <section class="mx-auto max-w-3xl space-y-6">
    <div class="page-intro"><p class="eyebrow">Suas descobertas</p><h1 class="section-title">Meu carrinho</h1><p class="mt-3">O frete será combinado no WhatsApp. A solicitação depende de confirmação da loja.</p></div>
    <p v-if="!ready" role="status">Carregando seu carrinho…</p>
    <template v-else-if="cart.length && !result">
      <ul class="space-y-4"><li v-for="(item, index) in cart" :key="item.variantId" class="rounded-3xl bg-white p-5"><NuxtLink :to="`/produtos/${item.slug}`" class="font-extrabold">{{ item.name }}</NuxtLink><StoreImage v-if="item.imageUrl" :src="item.imageUrl" :alt="item.name" :width="320" :height="320" sizes="80px" class="mt-3 size-20 rounded-xl object-cover" /><p>{{ item.size }} · {{ item.color }} · {{ money(item.priceCents) }} por peça</p><div class="mt-3 flex flex-wrap items-end gap-4"><label class="store-field">Quantidade<input v-model.number="item.quantity" type="number" min="1" max="99" required></label><button class="text-link" @click="cart.splice(index, 1)">Remover</button></div></li></ul>
      <p class="text-xl font-extrabold">Subtotal estimado: {{ money(total) }}</p><p>Preços, cupom e disponibilidade são conferidos ao registrar a solicitação.</p>
      <form v-if="config?.ordering" class="grid gap-4 rounded-3xl bg-white p-6 sm:grid-cols-2" @submit.prevent="submit">
        <label class="store-field">Seu nome<input v-model="form.name" autocomplete="name" maxlength="200" required></label><label class="store-field">Telefone com DDD<input v-model="form.phone" type="tel" autocomplete="tel" maxlength="24" required></label>
        <label class="store-field">Recebimento<select v-model="form.fulfillment"><option value="pickup">Retirada na loja</option><option value="delivery">Entrega · frete a combinar</option></select></label><label class="store-field">Pagamento pretendido<select v-model="form.payment"><option value="pix">Pix</option><option value="cash">Dinheiro</option><option value="card_external">Cartão no atendimento</option><option value="other">Combinar com a loja</option></select></label>
        <label class="store-field">Cupom (opcional)<input v-model="form.coupon" maxlength="40"></label><label class="store-field">Observações (opcional)<textarea v-model="form.notes" maxlength="1000" /></label>
        <p class="sm:col-span-2">Coletamos nome e telefone para atender esta solicitação. Não informe senhas ou dados de cartão. A solicitação vence em 24 horas; estoque só é reservado após confirmação da loja.</p>
        <button class="button-primary" :disabled="busy">{{ busy ? 'Registrando…' : 'Confirmar solicitação' }}</button><p role="alert">{{ message }}</p>
      </form>
      <UiStatus v-else message="Solicitações pelo WhatsApp ainda indisponíveis. Seu carrinho permanece salvo neste dispositivo." />
    </template>
    <div v-else-if="result" class="space-y-4 rounded-3xl bg-white p-6" role="status"><h2 class="text-xl font-extrabold">Solicitação registrada</h2><p class="break-all">Pedido: {{ result.code }}</p><p>Total das peças: {{ money(result.totalCents) }}. Frete a combinar.</p><p>{{ result.message }}</p><a class="button-primary" :href="result.whatsappUrl" target="_blank" rel="noopener noreferrer">Abrir atendimento no WhatsApp</a><p>A mensagem ainda precisa ser enviada por você. A abertura do aplicativo não confirma o pedido.</p><button class="text-link" @click="result = null">Voltar ao carrinho</button></div>
    <EmptyState v-else title="Seu carrinho está vazio" description="Escolha uma peça, seu tamanho e sua cor para começar." />
    <NuxtLink to="/produtos" class="text-link">Conhecer a vitrine</NuxtLink>
  </section>
</template>
