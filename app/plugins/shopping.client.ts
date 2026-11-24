import type { AccountData } from '#shared/types/account'
import { restoreCart, restoreFavorites } from '#shared/utils/cart'
export default defineNuxtPlugin((nuxtApp) => {
  const { cart, favorites, ready } = useShopping()
  const signedIn = useState('account-signedin', () => false)
  nuxtApp.hook('app:mounted', async () => {
    try {
      cart.value = restoreCart(JSON.parse(localStorage.getItem('avila-cart-v1') ?? '[]'))
      favorites.value = restoreFavorites(JSON.parse(localStorage.getItem('avila-favorites-v1') ?? '[]'))
    }
    catch { /* Armazenamento indisponível ou antigo: inicia vazio. */ }
    try {
      const config = await $fetch('/api/store/config')
      if (config.auth) {
        const account = await $fetch<AccountData>('/api/account')
        favorites.value = account.favorites.map(f => f.slug)
        signedIn.value = true
      }
    }
    catch { /* Visitantes continuam com favoritos neste dispositivo. */ }
    ready.value = true
    watch(cart, value => { try { localStorage.setItem('avila-cart-v1', JSON.stringify(value)) } catch { /* Memória continua disponível. */ } }, { deep: true })
    watch(favorites, value => { try { localStorage.setItem('avila-favorites-v1', JSON.stringify(value)) } catch { /* Memória continua disponível. */ } }, { deep: true })
  })
})
