-- Permitir somente prorrogação atômica de reservas ainda válidas, limitada a 7 dias.
DROP TRIGGER order_transition;
CREATE TRIGGER order_transition BEFORE UPDATE ON orders BEGIN
  SELECT RAISE(ABORT,'order_identity_immutable') WHERE NEW.id IS NOT OLD.id OR NEW.idempotency_key IS NOT OLD.idempotency_key OR NEW.created_at IS NOT OLD.created_at;
  SELECT RAISE(ABORT,'order_snapshot_immutable') WHERE OLD.status <> 'draft' AND
    (NEW.customer_id IS NOT OLD.customer_id OR NEW.channel IS NOT OLD.channel OR NEW.subtotal_cents IS NOT OLD.subtotal_cents
      OR NEW.discount_cents IS NOT OLD.discount_cents OR NEW.shipping_cents IS NOT OLD.shipping_cents OR NEW.total_cents IS NOT OLD.total_cents
      OR NEW.currency IS NOT OLD.currency OR NEW.fulfillment_method IS NOT OLD.fulfillment_method
      OR NEW.delivery_address_json IS NOT OLD.delivery_address_json
      OR (NEW.reservation_expires_at IS NOT OLD.reservation_expires_at AND NOT (OLD.status='confirmed' AND NEW.status='confirmed' AND OLD.reservation_expires_at>unixepoch() AND NEW.reservation_expires_at>OLD.reservation_expires_at AND NEW.reservation_expires_at<=unixepoch()+604800)));
  SELECT RAISE(ABORT,'invalid_order_transition') WHERE NEW.status <> OLD.status AND NOT (
    (OLD.status = 'draft' AND NEW.status IN ('confirmed','cancelled')) OR (OLD.status = 'confirmed' AND NEW.status IN ('fulfilled','cancelled','expired')));
  SELECT RAISE(ABORT,'invalid_order_confirmation') WHERE OLD.status <> NEW.status AND NEW.status = 'confirmed' AND
    (NOT EXISTS(SELECT 1 FROM order_items WHERE order_id = NEW.id)
      OR NEW.subtotal_cents <> (SELECT sum(total_cents) FROM order_items WHERE order_id = NEW.id)
      OR NEW.reservation_expires_at IS NULL OR NEW.reservation_expires_at <= unixepoch()
      OR (NEW.fulfillment_method = 'delivery' AND NEW.delivery_address_json IS NULL)
      OR EXISTS(SELECT 1 FROM order_items i JOIN product_variants v ON v.id = i.variant_id JOIN products p ON p.id = v.product_id
        WHERE i.order_id = NEW.id AND (v.status <> 'active' OR v.deleted_at IS NOT NULL OR p.status <> 'published' OR p.deleted_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM categories c WHERE c.id=p.category_id AND c.status='active' AND c.deleted_at IS NULL))));
  SELECT RAISE(ABORT,'invalid_order_fulfillment') WHERE OLD.status <> NEW.status AND NEW.status = 'fulfilled' AND
    (NOT EXISTS(SELECT 1 FROM order_items WHERE order_id = NEW.id) OR EXISTS(
      SELECT 1 FROM order_items i LEFT JOIN stock_reservations r ON r.order_item_id = i.id WHERE i.order_id = NEW.id
      AND (r.id IS NULL OR r.status <> 'active' OR r.expires_at <= unixepoch())));
  SELECT RAISE(ABORT,'order_not_expired') WHERE OLD.status <> NEW.status AND NEW.status = 'expired' AND NEW.reservation_expires_at > unixepoch();
END;
DROP TRIGGER reservation_transition;
CREATE TRIGGER reservation_transition BEFORE UPDATE ON stock_reservations BEGIN
  SELECT RAISE(ABORT,'reservation_identity_immutable') WHERE NEW.id IS NOT OLD.id OR NEW.order_item_id IS NOT OLD.order_item_id
    OR NEW.variant_id IS NOT OLD.variant_id OR NEW.quantity IS NOT OLD.quantity OR NEW.created_at IS NOT OLD.created_at
    OR (NEW.expires_at IS NOT OLD.expires_at AND NOT (OLD.status='active' AND NEW.status='active' AND OLD.expires_at>unixepoch() AND NEW.expires_at>OLD.expires_at AND EXISTS(SELECT 1 FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.id=OLD.order_item_id AND o.status='confirmed' AND o.reservation_expires_at=NEW.expires_at)));
  SELECT RAISE(ABORT,'invalid_reservation_transition') WHERE NEW.status <> OLD.status AND
    (OLD.status <> 'active' OR NOT EXISTS (SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.id = OLD.order_item_id
      AND ((NEW.status = 'consumed' AND o.status = 'fulfilled' AND OLD.expires_at > unixepoch())
        OR (NEW.status = 'released' AND o.status = 'cancelled') OR (NEW.status = 'expired' AND o.status = 'expired'))));
END;
CREATE TRIGGER order_extend AFTER UPDATE OF reservation_expires_at ON orders
WHEN OLD.status='confirmed' AND NEW.status='confirmed' AND NEW.reservation_expires_at>OLD.reservation_expires_at BEGIN
 UPDATE stock_reservations SET expires_at=NEW.reservation_expires_at,updated_at=unixepoch()
 WHERE status='active' AND order_item_id IN (SELECT id FROM order_items WHERE order_id=NEW.id);
END;
