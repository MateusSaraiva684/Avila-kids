<script setup lang="ts">
const route = useRoute()
const items = [
  { label: 'Início', to: '/', icon: 'home' },
  { label: 'Categorias', to: '/categorias', icon: 'grid' },
  { label: 'Favoritos', to: '/favoritos', icon: 'heart' },
  { label: 'Carrinho', to: '/carrinho', icon: 'bag' },
  { label: 'Conta', to: '/entrar', icon: 'user' },
] as const
function isActive(to: string) {
  if (to === '/entrar') return ['/entrar', '/cadastro'].includes(route.path) || route.path.startsWith('/minha-conta')
  return route.path === to
}
</script>

<template>
  <nav aria-label="Navegação inferior" class="mobile-bottom-nav">
    <NuxtLink v-for="item in items" :key="item.to" :to="item.to" :aria-current="isActive(item.to) ? 'page' : undefined" class="bottom-nav-link" :class="{ 'is-active': isActive(item.to) }">
      <span class="bottom-nav-icon"><UiIcon :name="item.icon" class="size-6" /></span>
      <span>{{ item.label }}</span>
    </NuxtLink>
  </nav>
</template>
