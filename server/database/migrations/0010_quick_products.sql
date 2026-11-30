-- Incremental: preserva produtos, URLs, SKUs, reservas e movimentos anteriores.
ALTER TABLE products ADD COLUMN revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0);
ALTER TABLE products ADD COLUMN low_stock_threshold INTEGER CHECK(low_stock_threshold BETWEEN 0 AND 1000);
ALTER TABLE products ADD COLUMN internal_notes TEXT NOT NULL DEFAULT '' CHECK(length(internal_notes)<=3000);
CREATE TRIGGER product_revision AFTER UPDATE ON products WHEN NEW.revision=OLD.revision BEGIN
 UPDATE products SET revision=OLD.revision+1 WHERE id=NEW.id;
END;
CREATE TABLE product_edit_operations (
 id TEXT PRIMARY KEY NOT NULL,
 product_id TEXT NOT NULL,
 actor_ref TEXT NOT NULL,
 request_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TABLE product_drafts (
 product_id TEXT PRIMARY KEY NOT NULL REFERENCES products(id),
 actor_ref TEXT NOT NULL,
 expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX product_drafts_expiry ON product_drafts(expires_at);
-- Edições de variações por endpoints anteriores também invalidam formulários desatualizados.
CREATE TRIGGER product_variant_insert_revision AFTER INSERT ON product_variants BEGIN
 UPDATE products SET revision=revision+1 WHERE id=NEW.product_id;
END;
CREATE TRIGGER product_variant_update_revision AFTER UPDATE ON product_variants BEGIN
 UPDATE products SET revision=revision+1 WHERE id=NEW.product_id;
END;
