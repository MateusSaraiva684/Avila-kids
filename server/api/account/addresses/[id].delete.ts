import { removeAddress } from '../../../services/customer'
import { customerContext } from '../../../services/identity-context'
import { commerceResponse, sameOrigin } from '../../../services/store-context'
export default defineEventHandler(event => commerceResponse(async () => {
  sameOrigin(event)
  const { db, customer } = await customerContext(event)
  await removeAddress(db, customer.id, getRouterParam(event, 'id') ?? '')
  return { removed: true }
}))
