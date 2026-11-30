import { adminContext } from '../../../services/identity-context'
import { commerceResponse } from '../../../services/store-context'
import { productDetail } from '../../../services/quick-products'
import { text } from '../../../services/validation'
export default defineEventHandler(event => commerceResponse(async () => {
  const { db } = await adminContext(event)
  return productDetail(db, text(getRouterParam(event, 'id'), 128))
}))
