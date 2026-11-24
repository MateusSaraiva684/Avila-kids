import { movementStatement, orderTransitionStatement } from '../repositories/inventory'
import type { StockMovementInput } from '../repositories/inventory'

/** Somente biblioteca servidor/testes locais. Não oferece autenticação ou endpoint. */
export async function recordStockMovement(db: D1Database, input: StockMovementInput): Promise<void> {
  if (!Number.isSafeInteger(input.quantity) || input.quantity === 0 || (input.kind === 'receipt' && input.quantity < 0)) {
    throw new Error('Invalid stock quantity')
  }
  await movementStatement(db, input).run()
}

export async function transitionOrder(db: D1Database, id: string, status: 'confirmed' | 'fulfilled' | 'cancelled' | 'expired'): Promise<void> {
  const row = await orderTransitionStatement(db, id, status).first<{ id: string; status: string }>()
  if (!row) throw new Error('Order not found')
}

/** Reserva e consome em um batch, com as mesmas triggers nos canais físico e online. */
export async function reserveAndFulfillOrder(db: D1Database, id: string): Promise<void> {
  const results = await db.batch<{ id: string; status: string }>([
    orderTransitionStatement(db, id, 'confirmed'),
    orderTransitionStatement(db, id, 'fulfilled'),
  ])
  if (!results.every(result => result.results.length === 1)) throw new Error('Order not found')
}
