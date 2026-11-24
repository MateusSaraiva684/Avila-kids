import { saveFavorite } from '../../services/customer'
import { customerContext } from '../../services/identity-context'
import { boundedBody, commerceResponse, sameOrigin } from '../../services/store-context'
import { object, slug } from '../../services/validation'
export default defineEventHandler(event => commerceResponse(async () => {
  sameOrigin(event)
  const { db, customer } = await customerContext(event)
  const body = object(await boundedBody(event))
  await saveFavorite(db, customer.id, slug(body.slug), body.active === true)
  return { saved: true }
}))
