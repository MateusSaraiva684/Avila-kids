<script setup lang="ts">
useSeoMeta({ title: 'Sobre a Ávila Kids' })
const { data: store } = await useFetch('/api/store/content')
</script>

<template>
  <section class="grid items-center gap-7 lg:grid-cols-2 lg:gap-12" aria-labelledby="sobre">
    <div><p class="eyebrow">De pertinho, em cada descoberta</p><h1 id="sobre" class="section-title mt-4">Pequenas escolhas.<br><span class="text-[#BC3866]">Grandes histórias.</span></h1><p class="mt-6 leading-relaxed text-caramel">Somos a Ávila Kids, uma loja física de moda infantil e adolescente unissex. Nosso espaço online está sendo preparado para aproximar você das peças e do atendimento da loja.</p><p class="mt-4 leading-relaxed text-caramel">Em breve, este cantinho terá as fotografias e a história da nossa boutique.</p><NuxtLink class="text-link mt-6" to="/contato">Sobre o atendimento <UiIcon name="arrow" /></NuxtLink></div>
    <div v-if="store?.settings" class="space-y-4"><p v-if="store.settings.about" class="whitespace-pre-line">{{ store.settings.about }}</p><p v-if="store.settings.address" class="whitespace-pre-line">{{ store.settings.address }}</p><p v-if="store.settings.hours" class="whitespace-pre-line">{{ store.settings.hours }}</p></div><MediaPlaceholder v-else label="Um pedacinho da Ávila Kids" note="Espaço reservado para fotografia original da loja" tone="sky" class="rounded-3xl" />
  </section>
</template>
