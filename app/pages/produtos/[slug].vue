<script setup lang="ts">
import { money } from '~/utils/money'
const route = useRoute()
const { data, error } = await useFetch('/api/catalog', { query: { slug: String(route.params.slug) } })
const product = computed(() => data.value?.products[0])
if (data.value?.enabled && !product.value) throw createError({ statusCode: 404, statusMessage: 'Produto não encontrado' })
useSeoMeta({ title: () => product.value?.name ?? 'Detalhes do produto' })
const variantId = ref('')
const quantity = ref(1)
const selected = computed(() => product.value?.variants.find(v => v.id === variantId.value))
const notice = ref('')
const { add, favorites, favorite, ready, favoriteBusy, favoriteError } = useShopping()
function addToCart() {
  if (!product.value || !selected.value?.available || !Number.isInteger(quantity.value) || quantity.value < 1 || quantity.value > 99) return
  add({ variantId: selected.value.id, quantity: quantity.value, slug: product.value.slug, name: product.value.name, size: selected.value.size, color: selected.value.color, priceCents: selected.value.priceCents })
  notice.value = 'Peça adicionada ao carrinho. Disponibilidade e preço serão conferidos na solicitação.'
}
</script>
<template>
  <section v-if="product" class="grid gap-8 lg:grid-cols-2">
    <MediaPlaceholder label="Fotografia em breve" note="Esta peça ainda não tem fotografia publicada." class="rounded-3xl" />
    <div class="space-y-5 rounded-3xl bg-white p-6"><p class="eyebrow">{{ product.category }}</p><h1 class="section-title">{{ product.name }}</h1><p class="whitespace-pre-line">{{ product.description }}</p><p class="text-2xl font-extrabold">{{ money(selected?.priceCents ?? product.priceCents) }}</p>
      <form class="space-y-4" @submit.prevent="addToCart"><label class="store-field">Tamanho e cor<select v-model="variantId" required><option value="" disabled>Escolha uma opção</option><option v-for="v in product.variants" :key="v.id" :value="v.id" :disabled="!v.available">{{ v.size }} · {{ v.color }}{{ v.available ? '' : ' · indisponível' }}</option></select></label><label class="store-field">Quantidade<input v-model.number="quantity" type="number" min="1" max="99" required></label><button class="button-primary" :disabled="!selected?.available">Adicionar ao carrinho</button></form>
      <button class="button-secondary" :disabled="!ready || favoriteBusy" :aria-pressed="favorites.includes(product.slug)" @click="favorite(product.slug)">{{ favorites.includes(product.slug) ? 'Remover dos favoritos' : 'Salvar nos favoritos' }}</button><p role="status">{{ notice }}</p><p role="alert">{{ favoriteError }}</p><NuxtLink to="/carrinho" class="text-link">Conferir carrinho</NuxtLink>
    </div>
  </section>
  <PagePlaceholder v-else title="Detalhes do produto" :description="error ? 'Não foi possível carregar a peça.' : 'O catálogo real ainda não está disponível.'" />
</template>
