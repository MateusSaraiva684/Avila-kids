<template>
  <div class="space-y-8">
    <nav aria-label="Área do cliente" class="flex flex-wrap gap-2">
      <NuxtLink class="nav-link" to="/minha-conta">Minha conta</NuxtLink>
      <NuxtLink class="nav-link" to="/minha-conta/enderecos">Endereços</NuxtLink>
      <NuxtLink class="nav-link" to="/minha-conta/pedidos">Pedidos</NuxtLink>
    </nav>
    <slot />
  </div>
</template>
