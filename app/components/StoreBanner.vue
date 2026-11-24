<script setup lang="ts">
const { content } = await useDesignDemo()
</script>

<template>
  <section class="store-banner" :class="{ 'store-banner-demo': content }" aria-labelledby="boas-vindas">
    <div class="hero-copy">
      <p class="eyebrow">Para vestir novas descobertas</p>
      <h1 id="boas-vindas">Pequenos estilos,<br><span>grandes aventuras!</span></h1>
    </div>
    <p class="hero-description">Moda infantil e juvenil com conforto, cor e personalidade.</p>
    <div class="hero-media" :class="{ 'hero-media-photo': content }">
      <img v-if="content" :src="content.banner.src" :srcset="`${content.banner.smallSrc} 480w, ${content.banner.src} 960w`" sizes="(min-width: 1024px) 304px, (min-width: 640px) 320px, (min-width: 360px) 44vw, 112px" :width="content.banner.width" :height="content.banner.height" :alt="content.banner.alt" loading="eager" decoding="async" class="hero-demo-image">
      <template v-else>
        <span aria-hidden="true" class="hero-orbit" />
        <UiIcon name="hanger" class="relative size-12 text-caramel/70 sm:size-20" />
        <p class="relative mt-3 text-xs font-bold text-caramel sm:text-sm">Um novo look por aqui.</p>
        <p class="relative mt-1 text-xs text-caramel">Fotografia em preparação</p>
      </template>
    </div>
    <div class="hero-action">
      <NuxtLink to="/produtos" class="button-primary"><span>Conhecer a coleção</span> <UiIcon name="arrow" /></NuxtLink>
    </div>
    <span aria-hidden="true" class="hero-confetti hero-confetti-one" />
    <span aria-hidden="true" class="hero-confetti hero-confetti-two" />
  </section>
</template>
