import { customerContext } from '../../services/identity-context'
import { CommerceError } from '../../services/validation'
import { createOrderRequest, parseRequest, whatsappLink } from '../../services/orders'
import { boundedBody, commerceResponse, publicRateLimit, sameOrigin, storeDB, storeEnv } from '../../services/store-context'
export default defineEventHandler(async (event) => {
  const db = storeDB(event)
  sameOrigin(event)
  await publicRateLimit(event, db)
  return commerceResponse(async () => {
    const input = parseRequest(await boundedBody(event))
    // Verificar contato antes de persistir; nenhum pedido fica órfão por falta de configuração.
    whatsappLink(storeEnv(event).WHATSAPP_PHONE ?? '', { id: '', totalCents: 0 })
    let customerId: string | null = null
    if (storeEnv(event).AUTH_ENABLED === 'true') {
      try { customerId = (await customerContext(event)).customer.id }
      catch (error) { if (!(error instanceof CommerceError) || error.status !== 401) throw error }
    }
    const order = await createOrderRequest(db, input, customerId)
    return { ...order, whatsappUrl: whatsappLink(storeEnv(event).WHATSAPP_PHONE ?? '', order), message: 'Solicitação registrada. Abrir o WhatsApp não comprova envio nem confirmação. Validade: 24 horas.' }
  })
})
