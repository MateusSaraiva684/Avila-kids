import { saveAddress } from '../../services/customer'
import { customerContext } from '../../services/identity-context'
import { boundedBody, commerceResponse, sameOrigin } from '../../services/store-context'
export default defineEventHandler(event => commerceResponse(async () => {
  sameOrigin(event)
  const { db, customer } = await customerContext(event)
  return saveAddress(db, customer.id, await boundedBody(event))
}))
