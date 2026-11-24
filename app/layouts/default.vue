<script setup lang="ts">
const { enabled: designDemoEnabled } = await useDesignDemo()
</script>

<template>
  <div class="store-layout flex min-h-screen flex-col">
    <a href="#conteudo" class="sr-only fixed left-3 top-3 z-50 rounded-xl bg-honey p-3 focus:not-sr-only">Pular para o conteúdo</a>
    <header class="store-header relative z-20 bg-white">
      <div class="page-shell header-grid">
        <MobileNavigation class="justify-self-start" />
        <NuxtLink to="/" aria-label="Ávila Kids — início" class="header-brand"><BrandLogo priority compact /></NuxtLink>
        <nav aria-label="Sua área" class="header-actions">
          <NuxtLink to="/favoritos" aria-label="Favoritos" class="icon-link"><UiIcon name="heart" class="size-6" /></NuxtLink>
          <NuxtLink to="/carrinho" aria-label="Carrinho" class="icon-link"><UiIcon name="bag" class="size-6" /></NuxtLink>
          <NuxtLink to="/entrar" class="desktop-account icon-link gap-2"><UiIcon name="user" /><span class="text-sm">Minha conta</span></NuxtLink>
        </nav>
        <SearchField class="header-search" />
      </div>
      <div class="hidden border-t border-caramel/10 lg:block">
        <nav aria-label="Navegação principal" class="page-shell flex min-h-12 items-center justify-center gap-5">
          <NuxtLink class="nav-link" to="/produtos">Toda a coleção</NuxtLink>
          <NuxtLink class="nav-link" to="/categorias">Bebês, infantil e juvenil</NuxtLink>
          <NuxtLink class="nav-link" to="/#promocoes">Promoções em preparação</NuxtLink>
          <NuxtLink class="nav-link" to="/sobre">Nossa história</NuxtLink>
          <NuxtLink class="nav-link" to="/contato">Contato</NuxtLink>
        </nav>
      </div>
    </header>
    <div v-if="designDemoEnabled" class="design-demo-strip page-shell"><DesignDemoNotice /></div>
    <main id="conteudo" tabindex="-1" class="page-shell min-w-0 flex-1 py-5 sm:py-8"><slot /></main>
    <footer class="mt-10 border-t border-caramel/10 bg-white">
      <div class="page-shell grid gap-8 py-9 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr] lg:py-12">
        <div><BrandLogo /><p class="mt-4 max-w-xs text-sm leading-relaxed text-caramel">Conforto, cor e personalidade para crescer e descobrir.</p></div>
        <nav aria-label="Institucional"><h2 class="footer-title">Nosso universo</h2><NuxtLink class="footer-link" to="/sobre">A Ávila Kids</NuxtLink><NuxtLink class="footer-link" to="/contato">Loja e atendimento</NuxtLink><NuxtLink class="footer-link" to="/categorias">Categorias</NuxtLink></nav>
        <nav aria-label="Sua conta"><h2 class="footer-title">Seu cantinho</h2><NuxtLink class="footer-link" to="/entrar">Minha conta</NuxtLink><NuxtLink class="footer-link" to="/favoritos">Favoritos</NuxtLink><NuxtLink class="footer-link" to="/carrinho">Carrinho</NuxtLink></nav>
        <div><h2 class="footer-title">Perto de você</h2><p class="mt-4 text-sm leading-relaxed text-caramel">O contato oficial de WhatsApp será publicado em breve.</p><NuxtLink class="text-link mt-2" to="/contato">Sobre o atendimento <UiIcon name="arrow" /></NuxtLink></div>
      </div>
      <div class="border-t border-caramel/10"><div class="page-shell flex flex-wrap justify-between gap-2 py-5 text-xs text-caramel"><p>Ávila Kids · Infantil e juvenil</p><p>Loja virtual em preparação</p></div></div>
    </footer>
    <MobileBottomNavigation />
  </div>
</template>
