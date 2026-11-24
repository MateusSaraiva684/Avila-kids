export interface StockMovementInput {
  variantId: string
  kind: 'receipt' | 'adjustment'
  quantity: number
  operationRef: string
  idempotencyKey: string
  reason: string
  actorRef?: string
}

export function movementStatement(db: D1Database, input: StockMovementInput): D1PreparedStatement {
  return db.prepare(`INSERT INTO inventory_movements
    (id,variant_id,kind,physical_delta,source,operation_ref,idempotency_key,reason,actor_ref)
    VALUES(?,?,?,?,'inventory',?,?,?,?) ON CONFLICT(idempotency_key) DO NOTHING`)
    .bind(crypto.randomUUID(), input.variantId, input.kind, input.quantity, input.operationRef,
      input.idempotencyKey, input.reason, input.actorRef ?? null)
}

export function orderTransitionStatement(db: D1Database, orderId: string, status: 'confirmed' | 'fulfilled' | 'cancelled' | 'expired') {
  return db.prepare('UPDATE orders SET status = ?, updated_at = unixepoch() WHERE id = ? RETURNING id,status').bind(status, orderId)
}
