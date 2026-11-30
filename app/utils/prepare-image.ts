export async function prepareImage(file: File): Promise<Blob> {
  if (!/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name) || file.size > 20 * 1024 * 1024 || !file.size) throw new Error('Escolha JPEG, PNG ou WebP de até 20 MB. HEIC depende do suporte do aparelho.')
  const url = URL.createObjectURL(file), image = new Image()
  try {
    image.src = url
    try { await image.decode() } catch { throw new Error('Este aparelho não consegue abrir a fotografia. No iPhone, exporte como JPEG ou use Câmera → Formatos → Mais Compatível.') }
    if (image.naturalWidth * image.naturalHeight > 60_000_000) throw new Error('Fotografia muito grande. Exporte uma versão menor.')
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível preparar a imagem neste navegador.')
    // O decodificador do navegador aplica EXIF; redesenhar remove EXIF/GPS e animação.
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.85))
    if (!blob || blob.size > 5 * 1024 * 1024) throw new Error('A fotografia precisa ter até 5 MB após a preparação.')
    return blob
  } finally { URL.revokeObjectURL(url) }
}
