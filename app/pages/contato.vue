<script setup lang="ts">
useSeoMeta({ title: 'Contato' })
</script>

<template>
  <section class="mx-auto max-w-4xl space-y-8 py-5" aria-labelledby="contato">
    <div><p class="eyebrow">Vamos conversar?</p><h1 id="contato" class="section-title mt-4">O carinho começa no atendimento.</h1><p class="mt-5 max-w-xl leading-relaxed text-caramel">Estamos preparando os canais oficiais da Ávila Kids. As informações abaixo serão publicadas após confirmação da loja.</p></div>
    <div class="grid gap-5 sm:grid-cols-2">
      <div class="card space-y-5"><span class="grid size-12 place-items-center rounded-full bg-rose"><UiIcon name="message" /></span><h2 class="font-display text-2xl">Uma conversa pelo WhatsApp</h2><p class="text-sm leading-relaxed text-caramel">O número oficial ainda não foi disponibilizado. O atendimento por aqui será liberado em uma próxima etapa.</p><BaseButton disabled>WhatsApp em breve</BaseButton></div>
      <div class="card space-y-5"><span class="grid size-12 place-items-center rounded-full bg-sky"><UiIcon name="location" /></span><h2 class="font-display text-2xl">Nossa loja física</h2><p class="text-sm leading-relaxed text-caramel">Endereço, horário de funcionamento e orientações para visita serão incluídos após confirmação.</p><PromoBadge tone="sky">Informações em preparação</PromoBadge></div>
    </div>
  </section>
</template>
