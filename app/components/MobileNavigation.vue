<script setup lang="ts">
const route = useRoute()
const disclosure = ref<HTMLDetailsElement>()
const trigger = ref<HTMLElement>()
function closeMenu(returnFocus = false) {
  if (disclosure.value) disclosure.value.open = false
  if (returnFocus) trigger.value?.focus()
}
watch(() => route.fullPath, () => closeMenu())
</script>

<template>
  <details ref="disclosure" class="mobile-menu lg:hidden" @keydown.esc="closeMenu(true)">
    <summary ref="trigger" class="icon-link cursor-pointer list-none" aria-label="Abrir menu"><UiIcon name="menu" /><span class="sr-only">Menu</span></summary>
    <div class="absolute inset-x-0 top-full z-30 border-y border-caramel/20 bg-white p-4 shadow-lg max-h-[65dvh] overflow-y-auto">
      <nav aria-label="Navegação mobile" class="page-shell grid gap-1">
        <NuxtLink class="nav-link justify-between" to="/produtos">Todos os produtos <UiIcon name="arrow" /></NuxtLink>
        <NuxtLink class="nav-link" to="/categorias">Categorias</NuxtLink>
        <NuxtLink class="nav-link" to="/#promocoes" @click="closeMenu()">Promoções em preparação</NuxtLink>
        <NuxtLink class="nav-link" to="/sobre">Nossa história</NuxtLink>
        <NuxtLink class="nav-link" to="/contato">Contato</NuxtLink>
        <NuxtLink class="nav-link" to="/favoritos">Favoritos</NuxtLink>
        <NuxtLink class="nav-link" to="/entrar">Minha conta</NuxtLink>
      </nav>
    </div>
  </details>
</template>
