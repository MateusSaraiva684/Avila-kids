import { storeEnv } from '../../services/store-context'
import { shopSettings } from '../../services/store-content'
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const env = storeEnv(event)
  if (env.STORE_ENABLED !== 'true' || !env.DB) return { enabled: false, settings: null, banners: [] }
  const settings = await shopSettings(env.DB)
  const banners = (await env.DB.prepare('SELECT id,title,description,image_url AS imageUrl,link_path AS linkPath FROM store_banners WHERE active=1 ORDER BY sort_order,id').all<{ id: string; title: string; description: string; imageUrl: string | null; linkPath: string }>()).results
  return { enabled: true, settings: { name: settings.name, whatsappPhone: settings.whatsappPhone, address: settings.address, hours: settings.hours, about: settings.about }, banners }
})
