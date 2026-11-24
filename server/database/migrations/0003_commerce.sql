-- Extensão aditiva; sem seeds ou migração remota automática.
ALTER TABLE products ADD COLUMN cost_cents INTEGER CHECK(cost_cents BETWEEN 0 AND 2000000000);
ALTER TABLE coupons ADD COLUMN allow_stacking INTEGER NOT NULL DEFAULT 0 CHECK(allow_stacking IN (0,1));
ALTER TABLE coupons ADD COLUMN online_only INTEGER NOT NULL DEFAULT 1 CHECK(online_only IN (0,1));
CREATE TABLE order_requests (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders(id),
  payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
  contact_name TEXT NOT NULL CHECK(length(contact_name) BETWEEN 1 AND 200),
  contact_phone TEXT NOT NULL CHECK(length(contact_phone)=0 OR length(contact_phone) BETWEEN 8 AND 24),
  payment_intent TEXT NOT NULL CHECK(payment_intent IN ('cash','pix','card_external','other')),
  notes TEXT NOT NULL DEFAULT '' CHECK(length(notes)<=1000),
  expires_at INTEGER NOT NULL DEFAULT (unixepoch()+86400),
  sealed INTEGER NOT NULL DEFAULT 0 CHECK(sealed IN (0,1)),
  CHECK(expires_at>0)
) STRICT;
CREATE INDEX request_expiry ON order_requests(expires_at);
CREATE TRIGGER request_no_delete BEFORE DELETE ON order_requests BEGIN SELECT RAISE(ABORT,'request_immutable'); END;
CREATE TRIGGER request_frozen BEFORE UPDATE ON order_requests WHEN OLD.sealed=1 BEGIN SELECT RAISE(ABORT,'request_immutable'); END;
CREATE TRIGGER request_seal BEFORE UPDATE OF sealed ON order_requests WHEN NEW.sealed=1 BEGIN
  SELECT RAISE(ABORT,'invalid_request') WHERE NOT EXISTS(SELECT 1 FROM orders o WHERE o.id=NEW.order_id AND o.status='draft'
    AND o.subtotal_cents=(SELECT sum(total_cents) FROM order_items WHERE order_id=o.id));
END;
CREATE TRIGGER request_confirmation BEFORE UPDATE OF status ON orders WHEN OLD.status='draft' AND NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT,'request_expired') WHERE EXISTS(SELECT 1 FROM order_requests r WHERE r.order_id=OLD.id AND (r.sealed<>1 OR r.expires_at<=unixepoch()));
END;
CREATE TRIGGER request_item_insert BEFORE INSERT ON order_items WHEN EXISTS(SELECT 1 FROM order_requests WHERE order_id=NEW.order_id AND sealed=1) BEGIN SELECT RAISE(ABORT,'request_frozen'); END;
CREATE TRIGGER request_item_update BEFORE UPDATE ON order_items WHEN EXISTS(SELECT 1 FROM order_requests WHERE order_id=OLD.order_id AND sealed=1) BEGIN SELECT RAISE(ABORT,'request_frozen'); END;
CREATE TRIGGER request_item_delete BEFORE DELETE ON order_items WHEN EXISTS(SELECT 1 FROM order_requests WHERE order_id=OLD.order_id AND sealed=1) BEGIN SELECT RAISE(ABORT,'request_frozen'); END;
CREATE TRIGGER coupon_confirm BEFORE UPDATE OF status ON orders WHEN OLD.status='draft' AND NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT,'coupon_invalid') WHERE EXISTS (
    SELECT 1 FROM coupon_redemptions r JOIN coupons c ON c.id=r.coupon_id WHERE r.order_id=NEW.id AND (
      r.status<>'pending' OR c.status<>'active' OR c.starts_at>unixepoch() OR c.expires_at<=unixepoch()
      OR NEW.subtotal_cents<c.minimum_subtotal_cents OR (c.online_only=1 AND NEW.channel<>'online')
      OR (c.max_uses IS NOT NULL AND (SELECT count(*) FROM coupon_redemptions used WHERE used.coupon_id=c.id AND used.status='consumed')>=c.max_uses)
      OR (c.max_uses_per_customer IS NOT NULL AND (NEW.customer_id IS NULL OR (SELECT count(*) FROM coupon_redemptions used JOIN orders u ON u.id=used.order_id WHERE used.coupon_id=c.id AND used.status='consumed' AND u.customer_id=NEW.customer_id)>=c.max_uses_per_customer))));
END;
CREATE TRIGGER coupon_consume AFTER UPDATE OF status ON orders WHEN OLD.status='draft' AND NEW.status='confirmed' BEGIN
  UPDATE coupon_redemptions SET status='consumed' WHERE order_id=NEW.id AND status='pending';
END;
CREATE TRIGGER coupon_release AFTER UPDATE OF status ON orders WHEN NEW.status IN ('cancelled','expired') AND OLD.status<>NEW.status BEGIN
  UPDATE coupon_redemptions SET status='released' WHERE order_id=NEW.id AND status IN ('pending','consumed');
END;
CREATE TRIGGER redemption_insert BEFORE INSERT ON coupon_redemptions BEGIN
  SELECT RAISE(ABORT,'invalid_redemption') WHERE NEW.status<>'pending' OR (SELECT status FROM orders WHERE id=NEW.order_id)<>'draft';
END;
CREATE TRIGGER redemption_update BEFORE UPDATE ON coupon_redemptions BEGIN
  SELECT RAISE(ABORT,'redemption_immutable') WHERE NEW.id IS NOT OLD.id OR NEW.coupon_id IS NOT OLD.coupon_id OR NEW.order_id IS NOT OLD.order_id OR NEW.discount_cents IS NOT OLD.discount_cents
    OR NOT ((OLD.status='pending' AND NEW.status='consumed' AND (SELECT status FROM orders WHERE id=NEW.order_id)='confirmed')
      OR (OLD.status IN ('pending','consumed') AND NEW.status='released' AND (SELECT status FROM orders WHERE id=NEW.order_id) IN ('cancelled','expired')));
END;
CREATE TRIGGER redemption_delete BEFORE DELETE ON coupon_redemptions BEGIN SELECT RAISE(ABORT,'redemption_immutable'); END;
CREATE TABLE storefront_rate_limits (
  key TEXT PRIMARY KEY NOT NULL,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL CHECK(attempts>0)
) STRICT;

CREATE UNIQUE INDEX one_coupon_per_order ON coupon_redemptions(order_id);
CREATE TRIGGER request_totals_frozen BEFORE UPDATE ON orders
WHEN EXISTS(SELECT 1 FROM order_requests WHERE order_id=OLD.id AND sealed=1) BEGIN
 SELECT RAISE(ABORT,'request_totals_frozen') WHERE NEW.subtotal_cents<>OLD.subtotal_cents OR NEW.discount_cents<>OLD.discount_cents
   OR NEW.channel<>OLD.channel OR NEW.customer_id IS NOT OLD.customer_id;
END;
CREATE TRIGGER payment_guard BEFORE INSERT ON payment_records BEGIN
 SELECT RAISE(ABORT,'payment_idempotency_mismatch') WHERE EXISTS(SELECT 1 FROM payment_records p WHERE p.idempotency_key=NEW.idempotency_key AND
   (p.order_id IS NOT NEW.order_id OR p.kind IS NOT NEW.kind OR p.amount_cents IS NOT NEW.amount_cents OR p.method IS NOT NEW.method OR p.status IS NOT NEW.status));
 SELECT RAISE(ABORT,'payment_invalid_state') WHERE NOT EXISTS(SELECT 1 FROM payment_records p WHERE p.idempotency_key=NEW.idempotency_key)
   AND (NEW.kind='payment' OR EXISTS(SELECT 1 FROM payment_records original WHERE original.id=NEW.original_payment_id AND original.order_id=NEW.order_id))
   AND NEW.status='recorded' AND ((SELECT status FROM orders WHERE id=NEW.order_id) NOT IN ('confirmed','fulfilled')
   OR (NEW.kind='payment' AND NEW.amount_cents+coalesce((SELECT sum(amount_cents) FROM payment_records WHERE order_id=NEW.order_id AND kind='payment' AND status='recorded'),0)>(SELECT total_cents FROM orders WHERE id=NEW.order_id))
   OR (NEW.kind='refund' AND NEW.amount_cents+coalesce((SELECT sum(amount_cents) FROM payment_records WHERE original_payment_id=NEW.original_payment_id AND status='recorded'),0)>coalesce((SELECT amount_cents FROM payment_records WHERE id=NEW.original_payment_id AND kind='payment' AND status='recorded'),0)));
END;
CREATE TRIGGER payment_update BEFORE UPDATE ON payment_records BEGIN SELECT RAISE(ABORT,'payment_immutable'); END;
CREATE TRIGGER payment_delete BEFORE DELETE ON payment_records BEGIN SELECT RAISE(ABORT,'payment_immutable'); END;
