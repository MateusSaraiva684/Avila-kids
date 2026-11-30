<script setup lang="ts">
useSeoMeta({ title: 'Pequenos estilos, grandes aventuras' })
const { enabled: designDemoEnabled } = await useDesignDemo()
const { data: catalog } = await useFetch('/api/catalog')
const { data: store } = await useFetch('/api/store/content')
const promotions = computed(() => catalog.value?.products.filter(p => p.promotional) ?? [])
</script>

<template>
  <div class="space-y-8 sm:space-y-12">
    <StoreBanner />
    <section aria-labelledby="categorias-inicio">
      <h2 id="categorias-inicio" class="sr-only">Explore nossas categorias</h2>
      <CategoryShortcuts />
    </section>
    <section aria-labelledby="destaques" class="space-y-4 sm:space-y-6">
      <div class="section-heading"><div><p class="eyebrow">Feito para acompanhar cada fase</p><h2 id="destaques" class="section-title"><span class="heading-spark" aria-hidden="true">✦</span> Destaques da Ávila Kids</h2></div><NuxtLink to="/produtos" class="text-link">Ver a vitrine <UiIcon name="arrow" /></NuxtLink></div>
      <div v-if="catalog?.products.length" class="grid grid-cols-2 gap-4 lg:grid-cols-4"><CatalogCard v-for="product in catalog.products.slice(0, 4)" :key="product.id" :product="product" /></div>
      <p v-else-if="!designDemoEnabled" class="text-sm text-caramel">Catálogo em preparação — compras ainda indisponíveis.</p>
      <DesignDemoShowcase v-if="!catalog?.enabled" />
    </section>
    <section id="promocoes" aria-labelledby="ofertas" class="promo-panel scroll-mt-6">
      <div><PromoBadge tone="rose">Novidades pelo caminho</PromoBadge><h2 id="ofertas" class="section-title mt-4">Mais cor.<br>Novos encontros.</h2><p class="mt-3 max-w-md text-sm leading-relaxed text-caramel">As oportunidades da Ávila Kids vão ganhar um cantinho especial.</p></div>
      <div v-if="promotions.length" class="grid grid-cols-2 gap-4"><CatalogCard v-for="product in promotions" :key="product.id" :product="product" /></div><EmptyState v-else title="Nenhuma promoção publicada" description="Volte em breve para conferir novas ofertas." />
    </section>
    <section aria-labelledby="loja-fisica" class="grid items-center gap-6 lg:grid-cols-2 lg:gap-12">
      <MediaPlaceholder label="Nosso cantinho de verdade" note="Espaço reservado para fotografia original da loja física" tone="sky" class="rounded-3xl" />
      <div><p class="eyebrow">Da nossa loja para a sua rotina</p><h2 id="loja-fisica" class="section-title">O mesmo carinho.<br><span class="text-[#BC3866]">Um novo jeito de estar perto.</span></h2><p class="mt-4 text-sm leading-relaxed text-caramel">A Ávila Kids é uma loja física de moda infantil e juvenil unissex. Estamos preparando um novo espaço para você conhecer as peças e acompanhar cada descoberta.</p><NuxtLink class="text-link mt-4" to="/sobre">Conheça nossa história <UiIcon name="arrow" /></NuxtLink></div>
    </section>
    <section aria-labelledby="atendimento" class="flex flex-col gap-5 rounded-3xl bg-sky/60 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div><p class="eyebrow">A gente adora uma boa conversa</p><h2 id="atendimento" class="mt-2 text-2xl font-extrabold">Vamos falar de novas descobertas?</h2><p class="mt-3 max-w-xl text-sm leading-relaxed text-caramel">Nosso atendimento pelo WhatsApp está em preparação. O contato oficial será publicado em breve.</p></div>
      <div class="shrink-0"><a v-if="store?.settings?.whatsappPhone" :href="`https://wa.me/${store.settings.whatsappPhone}`" class="button-primary" target="_blank" rel="noopener noreferrer">Conversar pelo WhatsApp</a><p v-else>Atendimento ainda não configurado.</p><NuxtLink class="mt-2 block py-2 text-center text-xs text-caramel underline underline-offset-4" to="/contato">Informações de atendimento</NuxtLink></div>
    </section>
  </div>
</template>
