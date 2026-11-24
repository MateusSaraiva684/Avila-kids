import { adminContext } from '../../services/identity-context'
import { commerceResponse } from '../../services/store-context'
export default defineEventHandler(event => commerceResponse(async () => {
  await adminContext(event)
  return { authorized: true }
}))
