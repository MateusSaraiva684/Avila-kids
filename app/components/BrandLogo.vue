<script setup lang="ts">
withDefaults(defineProps<{ priority?: boolean; compact?: boolean }>(), { priority: false, compact: false })
</script>

<template>
  <picture :class="compact ? 'brand-logo-compact block max-w-full shrink-0' : 'block w-28 max-w-full shrink-0 sm:w-36'">
    <source srcset="/images/brand/logo-avila-kids-224.webp 224w, /images/brand/logo-avila-kids-445.webp 445w" :sizes="compact ? '(min-width: 360px) 116px, 108px' : '(min-width: 640px) 144px, 112px'" type="image/webp">
    <img src="/images/brand/logo-avila-kids.jpg" width="445" height="400" alt="Ávila Kids — abelhinha em aquarela segurando um coração amarelo" :loading="priority ? 'eager' : 'lazy'" :fetchpriority="priority ? 'high' : 'auto'" decoding="async" class="block h-auto w-full rounded-xl bg-white">
  </picture>
</template>
