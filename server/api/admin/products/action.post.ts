import { adminContext } from '../../../services/identity-context'
import { boundedBody, commerceResponse, sameOrigin } from '../../../services/store-context'
import { choice, object } from '../../../services/validation'
import { duplicateProduct, prepareProductDraft, quickPriceStock, saveQuickProduct } from '../../../services/quick-products'
export default defineEventHandler(event => commerceResponse(async () => {
  sameOrigin(event)
  const { db, actor } = await adminContext(event), data = object(await boundedBody(event, 65536))
  const action = choice(data.action, ['save', 'prepare', 'duplicate', 'quick'])
  return { save: saveQuickProduct, prepare: prepareProductDraft, duplicate: duplicateProduct, quick: quickPriceStock }[action](db, actor, data.payload)
}))
