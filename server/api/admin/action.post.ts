import { adminContext } from '../../services/identity-context'
import { adjustStock, changeOrder, extendReservation, physicalSale, recordPayment, saveAdminCustomer, saveCategory, saveCoupon, saveProduct, saveVariant } from '../../services/admin'
import { boundedBody, commerceResponse, sameOrigin } from '../../services/store-context'
import { choice, object } from '../../services/validation'
import { saveBanner, saveSettings } from '../../services/store-content'
// O middleware HTTP 503 permanece soberano até validação completa e liberação explícita.
export default defineEventHandler(event => commerceResponse(async () => {
  sameOrigin(event)
  const { db, actor } = await adminContext(event)
  const data = object(await boundedBody(event))
  const actions = { extend: extendReservation, category: saveCategory, product: saveProduct, variant: saveVariant, stock: adjustStock, coupon: saveCoupon, order: changeOrder, sale: physicalSale, payment: recordPayment, banner: saveBanner, settings: saveSettings, customer: saveAdminCustomer }
  const action = choice(data.action, ['extend', 'category', 'product', 'variant', 'stock', 'coupon', 'order', 'sale', 'payment', 'banner', 'settings', 'customer'])
  return actions[action](db, actor, data.payload)
}))
