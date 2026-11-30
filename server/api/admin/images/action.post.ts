import { adminContext } from '../../../services/identity-context'
import { boundedBody, commerceResponse, sameOrigin, storeEnv } from '../../../services/store-context'
import { beginImageUpload, cleanupImages, completeImageUpload, orderImages, removeImage } from '../../../services/product-images'
import { choice, object, text } from '../../../services/validation'
export default defineEventHandler(event => commerceResponse(async () => {
  sameOrigin(event)
  const { db, actor } = await adminContext(event), data = object(await boundedBody(event)), env = storeEnv(event)
  const action = choice(data.action, ['sign', 'complete', 'remove', 'order', 'cleanup'])
  if (action === 'sign') { await cleanupImages(db, actor, env); return beginImageUpload(db, actor, env, data) }
  if (action === 'complete') return completeImageUpload(db, actor, env, data)
  if (action === 'remove') return removeImage(db, actor, env, text(data.id, 128))
  if (action === 'order') return orderImages(db, actor, data)
  return cleanupImages(db, actor, env)
}))
