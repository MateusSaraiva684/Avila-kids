import { text } from './validation'
/** Uso somente por operador/CLI e testes, nunca publicado como rota HTTP. */
export async function bootstrapFirstAdmin(db: D1Database, userId: string, operatorRef: string) {
  await db.prepare('INSERT INTO admin_bootstrap_claims(singleton,user_id,actor_ref) VALUES(1,?,?)')
    .bind(text(userId, 128), text(operatorRef, 255)).run()
  return { promoted: true }
}
