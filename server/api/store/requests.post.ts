import { persistedOrderSummary } from '../../services/order-summary'
import { customerContext } from '../../services/identity-context'
import { CommerceError } from '../../services/validation'
import { createOrderRequest, parseRequest, whatsappLink, validateWhatsappPhone } from '../../services/orders'
import { boundedBody, commerceResponse, publicRateLimit, sameOrigin, storeDB, storeEnv } from '../../services/store-context'
import { shopSettings } from '../../services/store-content'
export default defineEventHandler(async (event) => {
  const db = storeDB(event)
  sameOrigin(event)
  await publicRateLimit(event, db)
  return commerceResponse(async () => {
    const input = parseRequest(await boundedBody(event))
    // Verificar contato antes de persistir; nenhum pedido fica órfão por falta de configuração.
    const phone = storeEnv(event).WHATSAPP_PHONE || (await shopSettings(db)).whatsappPhone
    validateWhatsappPhone(phone)
    let customerId: string | null = null
    if (storeEnv(event).AUTH_ENABLED === 'true') {
      try { customerId = (await customerContext(event)).customer.id }
      catch (error) { if (!(error instanceof CommerceError) || error.status !== 401) throw error }
    }
    const order = await createOrderRequest(db, input, customerId)
    const summary = await persistedOrderSummary(db, order.id)
    return { ...order, whatsappUrl: whatsappLink(phone, summary, storeEnv(event).STORE_ORIGIN ?? ''), message: 'Solicitação registrada. Abrir o WhatsApp não comprova envio nem confirmação. Validade: 24 horas.' }
  })
})
