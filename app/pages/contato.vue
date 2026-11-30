<script setup lang="ts">
useSeoMeta({ title: 'Contato' })
const { data: store } = await useFetch('/api/store/content')
</script>

<template>
  <section v-if="store?.settings" class="mx-auto max-w-4xl space-y-6 py-5"><h1 class="section-title">Fale com {{ store.settings.name }}</h1><p v-if="store.settings.address" class="whitespace-pre-line">{{ store.settings.address }}</p><p v-if="store.settings.hours" class="whitespace-pre-line">{{ store.settings.hours }}</p><p v-if="store.settings.about" class="whitespace-pre-line">{{ store.settings.about }}</p><a v-if="store.settings.whatsappPhone" :href="`https://wa.me/${store.settings.whatsappPhone}`" class="button-primary" target="_blank" rel="noopener noreferrer">Conversar pelo WhatsApp</a><p v-else>Atendimento pelo WhatsApp ainda não configurado.</p></section>
  <section v-else class="mx-auto max-w-4xl space-y-8 py-5" aria-labelledby="contato">
    <div><p class="eyebrow">Vamos conversar?</p><h1 id="contato" class="section-title mt-4">O carinho começa no atendimento.</h1><p class="mt-5 max-w-xl leading-relaxed text-caramel">Estamos preparando os canais oficiais da Ávila Kids. As informações abaixo serão publicadas após confirmação da loja.</p></div>
    <div class="grid gap-5 sm:grid-cols-2">
      <div class="card space-y-5"><span class="grid size-12 place-items-center rounded-full bg-rose"><UiIcon name="message" /></span><h2 class="font-display text-2xl">Uma conversa pelo WhatsApp</h2><p class="text-sm leading-relaxed text-caramel">O número oficial ainda não foi disponibilizado. O atendimento por aqui será liberado em uma próxima etapa.</p><BaseButton disabled>WhatsApp em breve</BaseButton></div>
      <div class="card space-y-5"><span class="grid size-12 place-items-center rounded-full bg-sky"><UiIcon name="location" /></span><h2 class="font-display text-2xl">Nossa loja física</h2><p class="text-sm leading-relaxed text-caramel">Endereço, horário de funcionamento e orientações para visita serão incluídos após confirmação.</p><PromoBadge tone="sky">Informações em preparação</PromoBadge></div>
    </div>
  </section>
</template>
