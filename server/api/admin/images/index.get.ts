import { adminContext } from '../../../services/identity-context'
import { commerceResponse } from '../../../services/store-context'
import { listProductImages } from '../../../services/product-images'
import { text } from '../../../services/validation'
export default defineEventHandler(event => commerceResponse(async () => {
  const { db } = await adminContext(event)
  return { images: await listProductImages(db, text(getQuery(event).productId, 128)) }
}))
