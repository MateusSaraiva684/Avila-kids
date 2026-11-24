import type { SavedCartLine } from '#shared/utils/cart'
export function useShopping() {
  const cart = useState<SavedCartLine[]>('shopping-cart', () => [])
  const favorites = useState<string[]>('shopping-favorites', () => [])
  const ready = useState('shopping-ready', () => false)
  const signedIn = useState('account-signedin', () => false)
  const favoriteBusy = useState('favorite-busy', () => false)
  const favoriteError = useState('favorite-error', () => '')
  function add(line: SavedCartLine) {
    const prior = cart.value.find(i => i.variantId === line.variantId)
    if (prior) prior.quantity = Math.min(99, prior.quantity + line.quantity)
    else if (cart.value.length < 30) cart.value.push(line)
  }
  async function favorite(slug: string) {
    if (favoriteBusy.value || !ready.value) return
    const previous = [...favorites.value]
    favoriteError.value = ''
    if (favorites.value.includes(slug)) favorites.value = favorites.value.filter(s => s !== slug)
    else if (favorites.value.length < 50) favorites.value.push(slug)
    if (signedIn.value) {
      favoriteBusy.value = true
      try { await $fetch('/api/account/favorites', { method: 'PUT', body: { slug, active: favorites.value.includes(slug) } }) }
      catch { favorites.value = previous; favoriteError.value = 'Não foi possível salvar o favorito na conta. Tente novamente.' }
      finally { favoriteBusy.value = false }
    }
  }
  return { cart, favorites, ready, add, favorite, favoriteBusy, favoriteError }
}
