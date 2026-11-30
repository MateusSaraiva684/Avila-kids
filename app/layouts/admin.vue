<script setup lang="ts">
import { ofetch as clientFetch } from 'ofetch'
import { adminSection } from '#shared/utils/admin-navigation'
const route = useRoute()
const compact = ref(false), drawer = ref<HTMLDialogElement>(), failure = ref(''), signingOut = ref(false)
const notices = useState('admin-notifications', () => ({ stock: 0, orders: 0, loaded: false }))
function closePopovers() { if (import.meta.client) document.querySelectorAll<HTMLDetailsElement>('.admin-popover[open]').forEach(node => { node.open = false }); drawer.value?.close() }
watch(() => route.fullPath, closePopovers)
const total = computed(() => notices.value.stock + notices.value.orders)
const title = computed(() => route.path === '/admin/configurar-mfa' ? 'Segurança da conta' : adminSection(route.path)?.label ?? 'Administração')
function toggleMenu() { if (window.matchMedia('(min-width: 1024px)').matches) compact.value = !compact.value; else drawer.value?.showModal() }
function resized() { if (window.innerWidth >= 1024) drawer.value?.close() }
onMounted(() => window.addEventListener('resize', resized))
onBeforeUnmount(() => window.removeEventListener('resize', resized))
async function logout() {
  signingOut.value = true; failure.value = ''
  try { await clientFetch('/api/auth/sign-out', { method: 'POST', body: {} }); notices.value = { stock: 0, orders: 0, loaded: false }; clearNuxtData(); await navigateTo('/entrar?destino=admin') }
  catch { failure.value = 'Não foi possível sair. Tente novamente.' }
  finally { signingOut.value = false }
}
</script>
<template>
  <div class="admin-shell" :class="{ 'sidebar-compact': compact }">
    <a href="#admin-content" class="admin-skip">Pular para o conteúdo</a>
    <aside class="admin-sidebar"><NuxtLink to="/admin" class="admin-brand" aria-label="Ávila Kids — painel"><BrandLogo priority compact /><span>ÁVILA KIDS<small>GESTÃO DA LOJA</small></span></NuxtLink><AdminNavigation :compact="compact" /><button class="admin-nav-item admin-sidebar-exit" aria-label="Sair da conta" :disabled="signingOut" @click="logout"><AdminIcon name="logout" /><span>Sair da conta</span></button><p class="admin-sidebar-note">Pequenos detalhes.<br>Grandes descobertas.</p></aside>
    <div class="admin-body">
      <header class="admin-header"><button class="admin-icon-button" aria-label="Abrir ou recolher menu" :aria-expanded="drawer?.open || false" @click="toggleMenu"><AdminIcon name="menu" /></button><NuxtLink to="/admin" class="admin-mobile-brand" aria-label="Ávila Kids — início do painel"><BrandLogo priority compact /><span>Ávila Kids<small>Moda Infantil e Juvenil</small></span></NuxtLink><div class="admin-breadcrumb"><span>Administração</span><AdminIcon name="chevron" /><strong>{{ title }}</strong></div><div class="admin-header-actions"><details class="admin-popover"><summary class="admin-icon-button" aria-label="Central de notificações"><AdminIcon name="bell" /><span v-if="total" class="admin-notice-dot" /></summary><div class="admin-popover-panel"><h2>Notificações</h2><p v-if="!notices.loaded" class="admin-muted">Abra a visão geral para atualizar os avisos da loja.</p><p v-else-if="!total" class="admin-muted">Tudo em dia por aqui.</p><NuxtLink v-if="notices.stock" to="/admin/estoque" class="admin-notice"><AdminIcon name="alert" /><span>{{ notices.stock }} variações com estoque baixo<small>Conferir estoque</small></span></NuxtLink><NuxtLink v-if="notices.orders" to="/admin/pedidos" class="admin-notice"><AdminIcon name="bag" /><span>{{ notices.orders }} pedidos aguardando atendimento<small>Ver pedidos</small></span></NuxtLink></div></details><details class="admin-popover"><summary class="admin-avatar" aria-label="Menu da conta administrativa"><AdminIcon name="user" /></summary><div class="admin-popover-panel admin-profile-menu"><strong>Sua conta administrativa</strong><NuxtLink to="/admin/minha-conta"><AdminIcon name="user" />Minha conta</NuxtLink><NuxtLink to="/admin/configuracoes"><AdminIcon name="settings" />Configurações</NuxtLink><a href="/" target="_blank" rel="noopener"><AdminIcon name="external" />Visualizar loja</a><button :disabled="signingOut" @click="logout"><AdminIcon name="logout" />{{ signingOut ? 'Saindo…' : 'Sair da conta' }}</button></div></details></div></header>
      <main id="admin-content" tabindex="-1" class="admin-content"><p v-if="failure" class="admin-feedback is-error" role="alert">{{ failure }}</p><slot /></main>
      <footer class="admin-footer">Ávila Kids <span>Um olhar atento para o seu negócio.</span></footer>
    </div>
    <nav class="admin-bottom-nav" aria-label="Atalhos administrativos"><NuxtLink to="/admin" exact-active-class="is-active"><span><AdminIcon name="home" /></span>Início</NuxtLink><NuxtLink to="/admin/produtos" exact-active-class="is-active"><span><AdminIcon name="box" /></span>Produtos</NuxtLink><NuxtLink to="/admin/pedidos" exact-active-class="is-active"><span><AdminIcon name="cart" /></span>Pedidos</NuxtLink><NuxtLink to="/admin/relatorios" exact-active-class="is-active"><span><AdminIcon name="bars" /></span>Relatórios</NuxtLink><button :class="{ 'is-active': !['/admin', '/admin/produtos', '/admin/pedidos', '/admin/relatorios'].includes(route.path) }" @click="drawer?.showModal()"><span><AdminIcon name="more" /></span>Mais</button></nav>
    <dialog ref="drawer" class="admin-drawer" aria-labelledby="admin-menu-title" @click="(event) => { if (event.target === drawer) drawer.close() }"><div class="admin-drawer-heading"><h2 id="admin-menu-title">Sua loja, organizada.</h2><button class="admin-icon-button" aria-label="Fechar menu" @click="drawer?.close()"><AdminIcon name="close" /></button></div><AdminNavigation @navigate="drawer?.close()" /><button class="admin-nav-item" :disabled="signingOut" @click="logout"><AdminIcon name="logout" />Sair da conta</button></dialog>
  </div>
</template>
<style src="~/assets/css/admin.css" />
