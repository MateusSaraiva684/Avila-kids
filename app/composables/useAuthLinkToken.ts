/** Token permanece apenas em memória; fragmento removido antes de qualquer requisição. */
export function useAuthLinkToken() {
  const token = shallowRef('')
  const ready = ref(false)
  onMounted(() => {
    token.value = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? ''
    window.history.replaceState(window.history.state, '', window.location.pathname)
    ready.value = true
  })
  onBeforeUnmount(() => { token.value = '' })
  return { token, ready }
}
