import { adminEnrollmentContext } from '../../services/identity-context'
import { commerceResponse } from '../../services/store-context'
export default defineEventHandler(event => commerceResponse(async () => {
  const { db, identity } = await adminEnrollmentContext(event)
  const factor = await db.prepare('SELECT verified FROM auth_two_factor WHERE userId=? AND verified=1').bind(identity.user.id).first()
  return { owner: true, enrolled: !!factor }
}))
