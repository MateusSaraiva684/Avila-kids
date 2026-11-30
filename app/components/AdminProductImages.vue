<script setup lang="ts">
import { ofetch } from 'ofetch'
import { prepareImage } from '~/utils/prepare-image'
const props = defineProps<{ productId?: string; name: string; ensureProduct?: () => Promise<string>; disabled?: boolean }>()
const emit = defineEmits<{ changed: [] }>()
interface Photo { id: string; url: string; alt: string }
interface Pending { key: string; file: File; preview: string; blob?: Blob; id?: string; result?: { version: number; signature: string }; progress: number; state: string; error: string; cancelled: boolean; xhr?: XMLHttpRequest }
interface Ticket { id: string; publicId: string; params: Record<string, string>; signature: string; apiKey: string; uploadUrl: string }
const photos = ref<Photo[]>([]), queue = ref<Pending[]>([]), notice = ref(''), busy = ref(false), dragging = ref(false)
const coverKey = ref('')
const picker = ref<HTMLInputElement>(), camera = ref<HTMLInputElement>()
async function call(action: string, payload: Record<string, unknown> = {}) { return ofetch('/api/admin/images/action', { method: 'POST', body: { action, ...payload } }) }
function errorMessage(e: unknown) { return (e as { data?: { statusMessage?: string }; message?: string }).data?.statusMessage ?? (e as Error).message ?? 'Operação não concluída. Tente novamente.' }
async function load() { if (!props.productId) { photos.value = []; return }; try { photos.value = (await ofetch<{ images: Photo[] }>('/api/admin/images', { query: { productId: props.productId } })).images } catch (e) { notice.value = errorMessage(e) } }
watch(() => props.productId, load)
onMounted(async () => { await load(); try { await call('cleanup') } catch (e) { notice.value = errorMessage(e) } })
onBeforeUnmount(() => { for (const item of queue.value) { item.cancelled = true; item.xhr?.abort(); URL.revokeObjectURL(item.preview) } })
function select(files: FileList | File[] | null) {
  if (!files) return
  for (const file of Array.from(files)) {
    if (photos.value.length + queue.value.filter(i => i.state !== 'done' && i.state !== 'cancelled').length >= 8) { notice.value = 'Use até 8 fotografias por produto.'; break }
    if (queue.value.some(i => i.file.name === file.name && i.file.size === file.size && i.file.lastModified === file.lastModified && !['done', 'cancelled'].includes(i.state))) continue
    queue.value.push({ key: crypto.randomUUID(), file, preview: URL.createObjectURL(file), progress: 0, state: 'ready', error: '', cancelled: false })
  }
}
function picked(event: Event) { const input = event.target as HTMLInputElement; select(input.files); input.value = '' }
function drop(event: DragEvent) { dragging.value = false; select(event.dataTransfer?.files ?? null) }
async function cancel(item: Pending) {
  item.cancelled = true; item.xhr?.abort(); item.state = 'cancelled'
  if (item.id) try { await call('remove', { id: item.id }); await load(); emit('changed') } catch (e) { item.error = errorMessage(e) }
}
async function send(item: Pending) {
  busy.value = true; item.error = ''; item.cancelled = false; item.state = 'preparing'
  try {
    item.blob ??= await prepareImage(item.file)
    if (item.cancelled) return
    if (!item.result) {
      // Reutiliza o mesmo resultado para repetir somente a persistência, sem duplicar o upload.
      if (item.id) { await call('remove', { id: item.id }); item.id = undefined }
      const productId = props.productId || await props.ensureProduct?.()
      if (!productId) throw new Error('Informe nome e categoria para enviar as fotografias.')
      const ticket = await call('sign', { productId }) as Ticket
      item.id = ticket.id
      if (item.cancelled) { await cancel(item); return }
      const body = new FormData()
      for (const [key, value] of Object.entries(ticket.params)) body.append(key, value)
      body.append('signature', ticket.signature); body.append('api_key', ticket.apiKey); body.append('file', item.blob, 'fotografia.webp')
      item.state = 'uploading'; item.progress = 0
      item.result = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest(); item.xhr = xhr
        xhr.open('POST', ticket.uploadUrl); xhr.timeout = 120000
        xhr.upload.onprogress = e => { if (e.lengthComputable) item.progress = Math.round(e.loaded * 100 / e.total) }
        xhr.onerror = xhr.ontimeout = () => reject(new Error('Falha na conexão. Tente novamente.'))
        xhr.onabort = () => reject(new Error('Envio cancelado.'))
        xhr.onload = () => { try { const result = JSON.parse(xhr.responseText); if (xhr.status < 200 || xhr.status >= 300) throw new Error('Cloudinary recusou a fotografia. Confira o formato e tente novamente.'); resolve({ version: result.version, signature: result.signature }) } catch (e) { reject(e) } }
        xhr.send(body)
      })
    }
    if (item.cancelled) { await cancel(item); return }
    item.state = 'verifying'
    await call('complete', { id: item.id, ...item.result, alt: props.name })
    item.state = 'done'; item.progress = 100; await load(); emit('changed')
  } catch (e) { if (!item.cancelled) { item.state = 'error'; item.error = errorMessage(e) } }
  finally { item.xhr = undefined; busy.value = false }
}
async function sendAll() {
  for (const item of queue.value) { if (['ready', 'error'].includes(item.state)) await send(item) }
  const complete = queue.value.every(i => ['done', 'cancelled'].includes(i.state))
  if (complete && photos.value.length) {
    const uploaded = queue.value.filter(i => i.state === 'done' && i.id).map(i => i.id!)
    const ids = [...photos.value.filter(p => !uploaded.includes(p.id)).map(p => p.id), ...uploaded.filter(id => photos.value.some(p => p.id === id))]
    const cover = queue.value.find(i => i.key === coverKey.value)?.id
    if (cover && ids.includes(cover)) { ids.splice(ids.indexOf(cover), 1); ids.unshift(cover) }
    try { await call('order', { productId: props.productId, ids }); await load() } catch (e) { notice.value = errorMessage(e); return false }
  }
  if (complete) { for (const item of queue.value) URL.revokeObjectURL(item.preview); queue.value = []; coverKey.value = '' }
  return complete
}
function movePending(item: Pending, direction: number) {
  const index = queue.value.indexOf(item), target = index + direction
  if (target < 0 || target >= queue.value.length) return
  queue.value.splice(index, 1); queue.value.splice(target, 0, item)
}
defineExpose({ flush: sendAll, hasPending: () => queue.value.some(i => !['done', 'cancelled'].includes(i.state)) })
async function remove(photo: Photo) {
  busy.value = true
  try { await call('remove', { id: photo.id }); notice.value = 'Fotografia removida.'; await load(); emit('changed') } catch (e) { notice.value = errorMessage(e); await load(); emit('changed') } finally { busy.value = false }
}
async function move(index: number, target: number) {
  if (target < 0 || target >= photos.value.length) return
  const ordered = [...photos.value], [photo] = ordered.splice(index, 1); ordered.splice(target, 0, photo!)
  busy.value = true
  try { await call('order', { productId: props.productId, ids: ordered.map(i => i.id) }); await load(); emit('changed') } catch (e) { notice.value = errorMessage(e) } finally { busy.value = false }
}
</script>
<template>
  <section class="admin-panel admin-form" aria-label="Fotografias do produto">
    <div class="admin-form-heading"><div><p class="admin-eyebrow">FOTOGRAFIAS</p><h2>Fotografias</h2></div><span>{{ photos.length }}/8</span></div>
    <p>A primeira foto é a principal. Você pode selecionar agora; as fotos serão enviadas ao salvar.</p>
    <div class="admin-photo-drop" :class="{ 'is-dragging': dragging }" @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="drop">
      <p>Arraste as fotografias aqui ou escolha no aparelho.</p>
      <input ref="picker" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" multiple class="sr-only" aria-label="Selecionar fotografias" @change="picked">
      <input ref="camera" type="file" accept="image/*" capture="environment" class="sr-only" aria-label="Tirar fotografia" @change="picked">
      <button type="button" class="admin-button-secondary" :disabled="busy || disabled" @click="picker?.click()">Selecionar fotos</button>
      <button type="button" class="admin-button-secondary" :disabled="busy || disabled" @click="camera?.click()">Usar câmera</button>
      <small>JPEG, PNG ou WebP. HEIC/HEIF quando o navegador permitir a conversão. Redução automática para 1600 pixels.</small>
    </div>
    <p v-if="notice" role="status" class="admin-feedback">{{ notice }}</p>
    <ol class="admin-photo-grid"><li v-for="(photo, index) in photos" :key="photo.id" class="admin-photo-card"><StoreImage :src="photo.url" :alt="photo.alt" :width="320" :height="320" /><strong>{{ index === 0 ? 'Foto principal' : `Foto ${index + 1}` }}</strong><div class="admin-photo-actions"><button type="button" :disabled="busy || disabled || index === 0" class="admin-inline-link" @click="move(index, 0)">Principal</button><button type="button" :disabled="busy || disabled || index === 0" aria-label="Mover fotografia antes" @click="move(index, index - 1)">←</button><button type="button" :disabled="busy || disabled || index === photos.length - 1" aria-label="Mover fotografia depois" @click="move(index, index + 1)">→</button><button type="button" :disabled="busy || disabled" class="admin-inline-link" @click="remove(photo)">Excluir</button></div></li></ol>
    <ul class="admin-photo-grid"><li v-for="item in queue.filter(i => i.state !== 'done')" :key="item.key" class="admin-photo-card"><img :src="item.preview" alt="Prévia antes do envio"><span class="break-all">{{ item.file.name }}</span><div v-if="['ready', 'error'].includes(item.state)" class="admin-photo-actions"><button type="button" :disabled="busy || disabled" class="admin-inline-link" @click="coverKey = item.key">{{ coverKey === item.key ? 'Principal selecionada' : 'Definir principal' }}</button><button type="button" :disabled="busy || disabled" aria-label="Mover prévia antes" @click="movePending(item, -1)">←</button><button type="button" :disabled="busy || disabled" aria-label="Mover prévia depois" @click="movePending(item, 1)">→</button></div><progress :value="item.progress" max="100" :aria-label="`Progresso de ${item.file.name}`" /><span role="status">{{ { ready: 'Pronta para enviar', preparing: 'Preparando…', uploading: `Enviando ${item.progress}%`, verifying: 'Verificando fotografia…', error: 'Falha no envio', cancelled: 'Cancelada' }[item.state] }}</span><p v-if="item.error" role="alert">{{ item.error }}</p><button v-if="item.state === 'error'" type="button" :disabled="busy || disabled" class="admin-inline-link" @click="sendAll">Tentar novamente</button><button v-if="!['cancelled'].includes(item.state)" type="button" class="admin-inline-link" @click="cancel(item)">Cancelar</button></li></ul>
    <button type="button" class="admin-button" :disabled="busy || disabled || !queue.some(i => ['ready', 'error'].includes(i.state))" @click="sendAll">{{ busy ? 'Enviando…' : 'Enviar fotografias' }}</button>
    
  </section>
</template>
<style scoped>
.admin-photo-drop { display:flex; flex-wrap:wrap; gap:12px; padding:16px; border:2px dashed #e5d8bb; border-radius:18px; background:#fffcf5; }
.admin-photo-drop p,.admin-photo-drop small { flex-basis:100%; }
.admin-photo-drop.is-dragging { background:#fff2c5; }
.admin-photo-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(120px,1fr)); gap:16px; list-style:none; padding:0; }
.admin-photo-card { display:flex; flex-direction:column; gap:10px; border:1px solid #eee4d6; border-radius:16px; padding:12px; min-width:0; }
.admin-photo-card img { width:100%; aspect-ratio:1; object-fit:contain; border-radius:10px; }
.admin-photo-card progress { width:100%; accent-color:#b17b14; }
.admin-photo-actions { display:flex; flex-wrap:wrap; gap:12px; }
</style>
