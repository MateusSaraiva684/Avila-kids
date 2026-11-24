import { updateCustomer } from '../../services/customer'
import { customerContext } from '../../services/identity-context'
import { boundedBody, commerceResponse, sameOrigin } from '../../services/store-context'
export default defineEventHandler(event => commerceResponse(async () => {
  sameOrigin(event)
  const { db, customer } = await customerContext(event)
  await updateCustomer(db, customer.id, await boundedBody(event))
  return { saved: true }
}))
