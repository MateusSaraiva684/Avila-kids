import { expireRequests } from '../../services/orders'
import { customerData } from '../../services/customer'
import { customerContext } from '../../services/identity-context'
import { commerceResponse } from '../../services/store-context'
export default defineEventHandler(event => commerceResponse(async () => {
  const { db, customer } = await customerContext(event)
  await expireRequests(db)
  return customerData(db, customer.id)
}))
