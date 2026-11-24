-- Cada transição abaixo é uma instrução SQLite atômica, inclusive triggers aninhadas.
CREATE TRIGGER variant_balance AFTER INSERT ON product_variants BEGIN
  INSERT INTO inventory_balances(variant_id) VALUES(NEW.id);
END;
CREATE TRIGGER balance_zero BEFORE INSERT ON inventory_balances
WHEN NEW.physical_quantity <> 0 OR NEW.reserved_quantity <> 0 BEGIN
  SELECT RAISE(ABORT,'balances_start_at_zero');
END;
CREATE TRIGGER balance_reconcile BEFORE UPDATE ON inventory_balances BEGIN
  SELECT RAISE(ABORT,'balance_requires_ledger') WHERE NEW.variant_id <> OLD.variant_id
    OR NEW.physical_quantity <> COALESCE((SELECT sum(physical_delta) FROM inventory_movements WHERE variant_id = NEW.variant_id),0)
    OR NEW.reserved_quantity <> COALESCE((SELECT sum(reserved_delta) FROM inventory_movements WHERE variant_id = NEW.variant_id),0);
END;
CREATE TRIGGER balance_no_delete BEFORE DELETE ON inventory_balances BEGIN SELECT RAISE(ABORT,'balance_immutable'); END;
CREATE TRIGGER movement_idempotency BEFORE INSERT ON inventory_movements BEGIN
  SELECT RAISE(ABORT,'idempotency_payload_mismatch') WHERE EXISTS (
    SELECT 1 FROM inventory_movements m WHERE m.idempotency_key = NEW.idempotency_key AND
    (m.variant_id IS NOT NEW.variant_id OR m.kind IS NOT NEW.kind OR m.reservation_id IS NOT NEW.reservation_id
      OR m.physical_delta IS NOT NEW.physical_delta OR m.reserved_delta IS NOT NEW.reserved_delta
      OR m.source IS NOT NEW.source OR m.operation_ref IS NOT NEW.operation_ref OR m.reason IS NOT NEW.reason OR m.actor_ref IS NOT NEW.actor_ref));
  SELECT RAISE(ABORT,'movement_reservation_mismatch') WHERE NEW.reservation_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM stock_reservations r JOIN order_items i ON i.id = r.order_item_id JOIN orders o ON o.id = i.order_id
    WHERE r.id = NEW.reservation_id AND r.variant_id = NEW.variant_id AND NEW.source = o.channel AND NEW.operation_ref = o.id
    AND ((NEW.kind = 'reserve' AND r.status = 'active' AND NEW.reserved_delta = r.quantity)
      OR (NEW.kind = 'release' AND r.status IN ('released','expired') AND NEW.reserved_delta = -r.quantity)
      OR (NEW.kind = 'sale_reserved' AND r.status = 'consumed' AND NEW.physical_delta = -r.quantity)));
END;
CREATE TRIGGER movement_apply AFTER INSERT ON inventory_movements BEGIN
  UPDATE inventory_balances SET physical_quantity = physical_quantity + NEW.physical_delta,
    reserved_quantity = reserved_quantity + NEW.reserved_delta, updated_at = unixepoch()
    WHERE variant_id = NEW.variant_id AND physical_quantity + NEW.physical_delta BETWEEN 0 AND 1000000000
      AND reserved_quantity + NEW.reserved_delta BETWEEN 0 AND physical_quantity + NEW.physical_delta;
  -- UPDATE sem linhas NÃO é erro por si só; transformar em falha real da instrução/batch.
  SELECT RAISE(ABORT,'insufficient_stock_or_missing_balance') WHERE changes() <> 1;
END;
CREATE TRIGGER movement_no_update BEFORE UPDATE ON inventory_movements BEGIN SELECT RAISE(ABORT,'movement_immutable'); END;
CREATE TRIGGER movement_no_delete BEFORE DELETE ON inventory_movements BEGIN SELECT RAISE(ABORT,'movement_immutable'); END;
CREATE TRIGGER reservation_insert_guard BEFORE INSERT ON stock_reservations BEGIN
  SELECT RAISE(ABORT,'invalid_reservation') WHERE NEW.status <> 'active' OR NEW.id <> NEW.order_item_id OR NOT EXISTS (
    SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.id = NEW.order_item_id
      AND i.variant_id = NEW.variant_id AND i.quantity = NEW.quantity AND o.status = 'confirmed'
      AND NEW.expires_at = o.reservation_expires_at AND NEW.expires_at > unixepoch());
END;
CREATE TRIGGER reservation_book AFTER INSERT ON stock_reservations BEGIN
  INSERT INTO inventory_movements(id,variant_id,reservation_id,kind,physical_delta,reserved_delta,source,operation_ref,idempotency_key,reason,actor_ref)
    SELECT 'reserve:' || NEW.id, NEW.variant_id, NEW.id, 'reserve', 0, NEW.quantity, o.channel, o.id,
      'reserve:' || NEW.id, 'order_confirmation', o.actor_ref FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.id = NEW.order_item_id;
END;
CREATE TRIGGER reservation_transition BEFORE UPDATE ON stock_reservations BEGIN
  SELECT RAISE(ABORT,'reservation_identity_immutable') WHERE NEW.id IS NOT OLD.id OR NEW.order_item_id IS NOT OLD.order_item_id
    OR NEW.variant_id IS NOT OLD.variant_id OR NEW.quantity IS NOT OLD.quantity OR NEW.expires_at IS NOT OLD.expires_at OR NEW.created_at IS NOT OLD.created_at;
  SELECT RAISE(ABORT,'invalid_reservation_transition') WHERE NEW.status <> OLD.status AND
    (OLD.status <> 'active' OR NOT EXISTS (SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.id = OLD.order_item_id
      AND ((NEW.status = 'consumed' AND o.status = 'fulfilled' AND OLD.expires_at > unixepoch())
        OR (NEW.status = 'released' AND o.status = 'cancelled') OR (NEW.status = 'expired' AND o.status = 'expired'))));
END;
CREATE TRIGGER reservation_finish AFTER UPDATE OF status ON stock_reservations WHEN NEW.status <> OLD.status BEGIN
  INSERT INTO inventory_movements(id,variant_id,reservation_id,kind,physical_delta,reserved_delta,source,operation_ref,idempotency_key,reason,actor_ref)
    SELECT 'finish:' || NEW.id, NEW.variant_id, NEW.id, CASE WHEN NEW.status = 'consumed' THEN 'sale_reserved' ELSE 'release' END,
      CASE WHEN NEW.status = 'consumed' THEN -NEW.quantity ELSE 0 END, -NEW.quantity, o.channel, o.id,
      'finish:' || NEW.id, NEW.status, o.actor_ref FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.id = NEW.order_item_id;
END;
CREATE TRIGGER reservation_no_delete BEFORE DELETE ON stock_reservations BEGIN SELECT RAISE(ABORT,'reservation_immutable'); END;
CREATE TRIGGER order_initial BEFORE INSERT ON orders WHEN NEW.status <> 'draft' BEGIN SELECT RAISE(ABORT,'order_must_start_draft'); END;
CREATE TRIGGER order_history_initial AFTER INSERT ON orders BEGIN
  INSERT INTO order_status_history(order_id,to_status,actor_ref) VALUES(NEW.id,NEW.status,NEW.actor_ref);
END;
CREATE TRIGGER order_transition BEFORE UPDATE ON orders BEGIN
  SELECT RAISE(ABORT,'order_identity_immutable') WHERE NEW.id IS NOT OLD.id OR NEW.idempotency_key IS NOT OLD.idempotency_key OR NEW.created_at IS NOT OLD.created_at;
  SELECT RAISE(ABORT,'order_snapshot_immutable') WHERE OLD.status <> 'draft' AND
    (NEW.customer_id IS NOT OLD.customer_id OR NEW.channel IS NOT OLD.channel OR NEW.subtotal_cents IS NOT OLD.subtotal_cents
      OR NEW.discount_cents IS NOT OLD.discount_cents OR NEW.shipping_cents IS NOT OLD.shipping_cents OR NEW.total_cents IS NOT OLD.total_cents
      OR NEW.currency IS NOT OLD.currency OR NEW.fulfillment_method IS NOT OLD.fulfillment_method
      OR NEW.delivery_address_json IS NOT OLD.delivery_address_json OR NEW.reservation_expires_at IS NOT OLD.reservation_expires_at);
  SELECT RAISE(ABORT,'invalid_order_transition') WHERE NEW.status <> OLD.status AND NOT (
    (OLD.status = 'draft' AND NEW.status IN ('confirmed','cancelled')) OR (OLD.status = 'confirmed' AND NEW.status IN ('fulfilled','cancelled','expired')));
  SELECT RAISE(ABORT,'invalid_order_confirmation') WHERE OLD.status <> NEW.status AND NEW.status = 'confirmed' AND
    (NOT EXISTS(SELECT 1 FROM order_items WHERE order_id = NEW.id)
      OR NEW.subtotal_cents <> (SELECT sum(total_cents) FROM order_items WHERE order_id = NEW.id)
      OR NEW.reservation_expires_at IS NULL OR NEW.reservation_expires_at <= unixepoch()
      OR (NEW.fulfillment_method = 'delivery' AND NEW.delivery_address_json IS NULL)
      OR EXISTS(SELECT 1 FROM order_items i JOIN product_variants v ON v.id = i.variant_id JOIN products p ON p.id = v.product_id
        WHERE i.order_id = NEW.id AND (v.status <> 'active' OR v.deleted_at IS NOT NULL OR p.status <> 'published' OR p.deleted_at IS NOT NULL)));
  SELECT RAISE(ABORT,'invalid_order_fulfillment') WHERE OLD.status <> NEW.status AND NEW.status = 'fulfilled' AND
    (NOT EXISTS(SELECT 1 FROM order_items WHERE order_id = NEW.id) OR EXISTS(
      SELECT 1 FROM order_items i LEFT JOIN stock_reservations r ON r.order_item_id = i.id WHERE i.order_id = NEW.id
      AND (r.id IS NULL OR r.status <> 'active' OR r.expires_at <= unixepoch())));
  SELECT RAISE(ABORT,'order_not_expired') WHERE OLD.status <> NEW.status AND NEW.status = 'expired' AND NEW.reservation_expires_at > unixepoch();
END;
CREATE TRIGGER order_confirm AFTER UPDATE OF status ON orders WHEN OLD.status <> NEW.status AND NEW.status = 'confirmed' BEGIN
  INSERT INTO stock_reservations(id,order_item_id,variant_id,quantity,expires_at)
    SELECT id,id,variant_id,quantity,NEW.reservation_expires_at FROM order_items WHERE order_id = NEW.id ORDER BY variant_id;
END;
CREATE TRIGGER order_finish AFTER UPDATE OF status ON orders WHEN OLD.status <> NEW.status AND NEW.status IN ('fulfilled','cancelled','expired') BEGIN
  UPDATE stock_reservations SET status = CASE NEW.status WHEN 'fulfilled' THEN 'consumed' WHEN 'cancelled' THEN 'released' ELSE 'expired' END,
    updated_at = unixepoch() WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id = NEW.id) AND status = 'active';
END;
CREATE TRIGGER order_history AFTER UPDATE OF status ON orders WHEN OLD.status <> NEW.status BEGIN
  INSERT INTO order_status_history(order_id,from_status,to_status,actor_ref) VALUES(NEW.id,OLD.status,NEW.status,NEW.actor_ref);
END;
CREATE TRIGGER order_no_delete BEFORE DELETE ON orders BEGIN SELECT RAISE(ABORT,'order_immutable'); END;
CREATE TRIGGER item_insert_guard BEFORE INSERT ON order_items BEGIN
  SELECT RAISE(ABORT,'order_items_frozen') WHERE (SELECT status FROM orders WHERE id = NEW.order_id) <> 'draft';
END;
CREATE TRIGGER item_update_guard BEFORE UPDATE ON order_items BEGIN
  SELECT RAISE(ABORT,'order_items_frozen') WHERE NEW.id IS NOT OLD.id OR NEW.order_id IS NOT OLD.order_id OR (SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft';
END;
CREATE TRIGGER item_delete_guard BEFORE DELETE ON order_items BEGIN
  SELECT RAISE(ABORT,'order_items_frozen') WHERE (SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft';
END;
CREATE TRIGGER history_no_update BEFORE UPDATE ON order_status_history BEGIN SELECT RAISE(ABORT,'history_immutable'); END;
CREATE TRIGGER history_no_delete BEFORE DELETE ON order_status_history BEGIN SELECT RAISE(ABORT,'history_immutable'); END;
CREATE TRIGGER audit_metadata BEFORE INSERT ON audit_logs BEGIN
  SELECT RAISE(ABORT,'audit_metadata_key_not_allowed') WHERE EXISTS (
    SELECT 1 FROM json_each(NEW.metadata_json) WHERE key NOT IN ('changed_fields','reason_code','operation_id','channel'));
END;
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_logs BEGIN SELECT RAISE(ABORT,'audit_immutable'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_logs BEGIN SELECT RAISE(ABORT,'audit_immutable'); END;
