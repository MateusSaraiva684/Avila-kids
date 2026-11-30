import { adminContext } from '../../services/identity-context'
import { commerceResponse } from '../../services/store-context'
export default defineEventHandler(event => commerceResponse(async () => {
  const { db, actor } = await adminContext(event)
  return db.prepare('SELECT name,email,twoFactorEnabled FROM auth_user WHERE id=?').bind(actor).first<{ name: string; email: string; twoFactorEnabled: number }>()
}))
