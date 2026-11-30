-- Códigos comerciais são referências públicas, nunca credenciais. UUIDs permanecem intactos.
CREATE TABLE order_commercial_codes (
 number INTEGER PRIMARY KEY AUTOINCREMENT,
 order_id TEXT NOT NULL UNIQUE REFERENCES orders(id)
) STRICT;
INSERT INTO order_commercial_codes(order_id) SELECT id FROM orders ORDER BY created_at,id;
CREATE TRIGGER order_commercial_code AFTER INSERT ON orders BEGIN
 INSERT INTO order_commercial_codes(order_id) VALUES(NEW.id);
END;
CREATE TRIGGER order_code_no_update BEFORE UPDATE ON order_commercial_codes BEGIN SELECT RAISE(ABORT,'order_code_immutable'); END;
CREATE TRIGGER order_code_no_delete BEFORE DELETE ON order_commercial_codes BEGIN SELECT RAISE(ABORT,'order_code_immutable'); END;
-- Referência pública da peça no momento do pedido, sem criar página pública do pedido.
CREATE TABLE order_item_links (
 order_item_id TEXT PRIMARY KEY NOT NULL REFERENCES order_items(id),
 product_slug TEXT NOT NULL
) STRICT;
INSERT INTO order_item_links SELECT i.id,p.slug FROM order_items i JOIN product_variants v ON v.id=i.variant_id JOIN products p ON p.id=v.product_id;
CREATE TRIGGER order_item_link AFTER INSERT ON order_items BEGIN
 INSERT INTO order_item_links SELECT NEW.id,p.slug FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=NEW.variant_id;
END;
CREATE TRIGGER order_link_no_update BEFORE UPDATE ON order_item_links BEGIN SELECT RAISE(ABORT,'order_link_immutable'); END;
CREATE TRIGGER order_link_no_delete BEFORE DELETE ON order_item_links BEGIN SELECT RAISE(ABORT,'order_link_immutable'); END;
CREATE TABLE order_coupon_labels (
 order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders(id),
 coupon_code TEXT NOT NULL
) STRICT;
INSERT INTO order_coupon_labels SELECT r.order_id,c.code FROM coupon_redemptions r JOIN coupons c ON c.id=r.coupon_id;
CREATE TRIGGER order_coupon_label AFTER INSERT ON coupon_redemptions BEGIN
 INSERT INTO order_coupon_labels SELECT NEW.order_id,code FROM coupons WHERE id=NEW.coupon_id;
END;
CREATE TRIGGER order_coupon_label_no_update BEFORE UPDATE ON order_coupon_labels BEGIN SELECT RAISE(ABORT,'order_coupon_label_immutable'); END;
CREATE TRIGGER order_coupon_label_no_delete BEFORE DELETE ON order_coupon_labels BEGIN SELECT RAISE(ABORT,'order_coupon_label_immutable'); END;
ALTER TABLE product_public_images ADD COLUMN width INTEGER CHECK(width BETWEEN 1 AND 20000);
ALTER TABLE product_public_images ADD COLUMN height INTEGER CHECK(height BETWEEN 1 AND 20000);
