-- Loja Ávila Kids: sem seeds, credenciais, auth ou dependência da API acadêmica.
-- Valores em centavos BRL; timestamps INTEGER Unix UTC; STRICT evita afinidades permissivas.
CREATE TABLE categories (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) BETWEEN 1 AND 128),
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
  slug TEXT NOT NULL UNIQUE CHECK(length(trim(slug)) BETWEEN 1 AND 160),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()) CHECK(created_at >= 0),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()) CHECK(updated_at >= created_at),
  deleted_at INTEGER CHECK(deleted_at >= created_at)
) STRICT;
CREATE TABLE products (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) BETWEEN 1 AND 128),
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 200),
  slug TEXT NOT NULL UNIQUE CHECK(length(trim(slug)) BETWEEN 1 AND 200),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 10000),
  price_cents INTEGER NOT NULL CHECK(price_cents BETWEEN 0 AND 2000000000),
  promotional_price_cents INTEGER CHECK(promotional_price_cents BETWEEN 0 AND price_cents),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()) CHECK(created_at >= 0),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()) CHECK(updated_at >= created_at),
  deleted_at INTEGER CHECK(deleted_at >= created_at)
) STRICT;
CREATE INDEX products_category_status ON products(category_id,status);
CREATE TABLE product_variants (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) BETWEEN 1 AND 128),
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  sku TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(sku) BETWEEN 1 AND 64 AND sku = upper(trim(sku)) AND sku NOT GLOB '*[^A-Z0-9_-]*'),
  size TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(size)) BETWEEN 1 AND 40),
  color TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(color)) BETWEEN 1 AND 80),
  price_cents INTEGER CHECK(price_cents BETWEEN 0 AND 2000000000),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()) CHECK(created_at >= 0),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()) CHECK(updated_at >= created_at),
  deleted_at INTEGER CHECK(deleted_at >= created_at),
  UNIQUE(product_id,size,color), UNIQUE(id,product_id)
) STRICT;
CREATE TABLE product_images (
  id TEXT PRIMARY KEY NOT NULL,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  variant_id TEXT,
  object_key TEXT NOT NULL UNIQUE CHECK(length(object_key) BETWEEN 1 AND 512 AND instr(object_key,'://') = 0 AND substr(object_key,1,1) <> '/'),
  mime_type TEXT NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp','image/avif')),
  byte_size INTEGER NOT NULL CHECK(byte_size BETWEEN 1 AND 20971520),
  width INTEGER NOT NULL CHECK(width BETWEEN 1 AND 20000),
  height INTEGER NOT NULL CHECK(height BETWEEN 1 AND 20000),
  alt_text TEXT NOT NULL CHECK(length(trim(alt_text)) BETWEEN 1 AND 300),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK(sort_order >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','archived')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY(variant_id,product_id) REFERENCES product_variants(id,product_id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX product_images_product_order ON product_images(product_id,sort_order);
CREATE INDEX product_images_variant ON product_images(variant_id);
CREATE TABLE customers (
  id TEXT PRIMARY KEY NOT NULL,
  auth_subject TEXT UNIQUE CHECK(length(auth_subject) BETWEEN 1 AND 255),
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 200),
  email TEXT CHECK(length(email) BETWEEN 3 AND 254),
  phone TEXT CHECK(length(phone) BETWEEN 8 AND 24),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()) CHECK(updated_at >= created_at),
  deleted_at INTEGER CHECK(deleted_at >= created_at)
) STRICT;
CREATE TABLE customer_addresses (
  id TEXT PRIMARY KEY NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  recipient_name TEXT NOT NULL CHECK(length(trim(recipient_name)) BETWEEN 1 AND 200),
  street TEXT NOT NULL CHECK(length(trim(street)) BETWEEN 1 AND 200),
  number TEXT NOT NULL CHECK(length(trim(number)) BETWEEN 1 AND 30),
  complement TEXT CHECK(length(complement) <= 120),
  district TEXT NOT NULL CHECK(length(trim(district)) BETWEEN 1 AND 120),
  city TEXT NOT NULL CHECK(length(trim(city)) BETWEEN 1 AND 120),
  region TEXT NOT NULL CHECK(length(region) = 2),
  postal_code TEXT NOT NULL CHECK(length(postal_code) = 8 AND postal_code NOT GLOB '*[^0-9]*'),
  country TEXT NOT NULL DEFAULT 'BR' CHECK(country = 'BR'),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  deleted_at INTEGER
) STRICT;
CREATE INDEX customer_addresses_customer ON customer_addresses(customer_id);
CREATE TABLE orders (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) BETWEEN 1 AND 128),
  idempotency_key TEXT NOT NULL UNIQUE CHECK(length(idempotency_key) BETWEEN 1 AND 200),
  customer_id TEXT REFERENCES customers(id) ON DELETE RESTRICT,
  channel TEXT NOT NULL CHECK(channel IN ('online','physical')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','confirmed','fulfilled','cancelled','expired')),
  fulfillment_method TEXT NOT NULL CHECK(fulfillment_method IN ('pickup','delivery')),
  delivery_address_json TEXT CHECK(json_valid(delivery_address_json) AND json_type(delivery_address_json) = 'object' AND length(delivery_address_json) <= 2000),
  currency TEXT NOT NULL DEFAULT 'BRL' CHECK(currency = 'BRL'),
  subtotal_cents INTEGER NOT NULL CHECK(subtotal_cents BETWEEN 0 AND 2000000000),
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK(discount_cents BETWEEN 0 AND subtotal_cents),
  shipping_cents INTEGER NOT NULL DEFAULT 0 CHECK(shipping_cents BETWEEN 0 AND 2000000000),
  total_cents INTEGER NOT NULL CHECK(total_cents = subtotal_cents - discount_cents + shipping_cents AND total_cents BETWEEN 0 AND 2000000000),
  reservation_expires_at INTEGER CHECK(reservation_expires_at >= created_at),
  actor_ref TEXT CHECK(length(actor_ref) BETWEEN 1 AND 255),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()) CHECK(updated_at >= created_at)
) STRICT;
CREATE INDEX orders_customer_created ON orders(customer_id,created_at);
CREATE INDEX orders_channel_status ON orders(channel,status,created_at);
CREATE TABLE order_items (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  sku_snapshot TEXT NOT NULL CHECK(length(sku_snapshot) BETWEEN 1 AND 64),
  name_snapshot TEXT NOT NULL CHECK(length(name_snapshot) BETWEEN 1 AND 200),
  size_snapshot TEXT NOT NULL CHECK(length(size_snapshot) BETWEEN 1 AND 40),
  color_snapshot TEXT NOT NULL CHECK(length(color_snapshot) BETWEEN 1 AND 80),
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 1000000),
  unit_price_cents INTEGER NOT NULL CHECK(unit_price_cents BETWEEN 0 AND 2000000000),
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK(discount_cents BETWEEN 0 AND quantity * unit_price_cents),
  total_cents INTEGER GENERATED ALWAYS AS (quantity * unit_price_cents - discount_cents) STORED CHECK(total_cents BETWEEN 0 AND 2000000000),
  UNIQUE(order_id,variant_id), UNIQUE(id,variant_id)
) STRICT;
CREATE INDEX order_items_variant ON order_items(variant_id);
CREATE TABLE inventory_balances (
  variant_id TEXT PRIMARY KEY NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  physical_quantity INTEGER NOT NULL DEFAULT 0 CHECK(physical_quantity BETWEEN 0 AND 1000000000),
  reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK(reserved_quantity BETWEEN 0 AND physical_quantity),
  available_quantity INTEGER GENERATED ALWAYS AS (physical_quantity - reserved_quantity) STORED,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TABLE stock_reservations (
  id TEXT PRIMARY KEY NOT NULL,
  order_item_id TEXT NOT NULL UNIQUE,
  variant_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 1000000),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','consumed','released','expired')),
  expires_at INTEGER NOT NULL CHECK(expires_at > created_at),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()) CHECK(updated_at >= created_at),
  FOREIGN KEY(order_item_id,variant_id) REFERENCES order_items(id,variant_id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX reservations_status_expiry ON stock_reservations(status,expires_at);
CREATE INDEX reservations_variant ON stock_reservations(variant_id);
CREATE TABLE inventory_movements (
  id TEXT PRIMARY KEY NOT NULL,
  variant_id TEXT NOT NULL REFERENCES inventory_balances(variant_id) ON DELETE RESTRICT,
  reservation_id TEXT REFERENCES stock_reservations(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK(kind IN ('receipt','adjustment','reserve','release','sale_reserved')),
  physical_delta INTEGER NOT NULL CHECK(physical_delta BETWEEN -1000000000 AND 1000000000),
  reserved_delta INTEGER NOT NULL DEFAULT 0 CHECK(reserved_delta BETWEEN -1000000000 AND 1000000000),
  source TEXT NOT NULL CHECK(source IN ('inventory','online','physical')),
  operation_ref TEXT NOT NULL CHECK(length(operation_ref) BETWEEN 1 AND 200),
  idempotency_key TEXT NOT NULL UNIQUE CHECK(length(idempotency_key) BETWEEN 1 AND 200),
  reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 200),
  actor_ref TEXT CHECK(length(actor_ref) BETWEEN 1 AND 255),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK((kind = 'receipt' AND physical_delta > 0 AND reserved_delta = 0 AND reservation_id IS NULL AND source = 'inventory')
     OR (kind = 'adjustment' AND physical_delta <> 0 AND reserved_delta = 0 AND reservation_id IS NULL AND source = 'inventory')
     OR (kind = 'reserve' AND physical_delta = 0 AND reserved_delta > 0 AND reservation_id IS NOT NULL)
     OR (kind = 'release' AND physical_delta = 0 AND reserved_delta < 0 AND reservation_id IS NOT NULL)
     OR (kind = 'sale_reserved' AND physical_delta < 0 AND reserved_delta = physical_delta AND reservation_id IS NOT NULL))
) STRICT;
CREATE INDEX movements_variant_created ON inventory_movements(variant_id,created_at);
CREATE UNIQUE INDEX movement_reservation_start ON inventory_movements(reservation_id) WHERE kind = 'reserve';
CREATE UNIQUE INDEX movement_reservation_finish ON inventory_movements(reservation_id) WHERE kind IN ('release','sale_reserved');
CREATE TABLE order_status_history (
  id INTEGER PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  from_status TEXT,
  to_status TEXT NOT NULL CHECK(to_status IN ('draft','confirmed','fulfilled','cancelled','expired')),
  actor_ref TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX history_order_created ON order_status_history(order_id,created_at);
CREATE TABLE payment_records (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK(kind IN ('payment','refund')),
  original_payment_id TEXT,
  amount_cents INTEGER NOT NULL CHECK(amount_cents BETWEEN 1 AND 2000000000),
  method TEXT NOT NULL CHECK(method IN ('cash','pix','card_external','other')),
  status TEXT NOT NULL CHECK(status IN ('pending','recorded','voided')),
  idempotency_key TEXT NOT NULL UNIQUE,
  external_reference TEXT UNIQUE CHECK(length(external_reference) <= 200),
  recorded_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(id,order_id),
  FOREIGN KEY(original_payment_id,order_id) REFERENCES payment_records(id,order_id) ON DELETE RESTRICT,
  CHECK((kind = 'payment' AND original_payment_id IS NULL) OR (kind = 'refund' AND original_payment_id IS NOT NULL))
) STRICT;
CREATE INDEX payments_order_status ON payment_records(order_id,status);
CREATE INDEX payments_original ON payment_records(original_payment_id);
CREATE TABLE expenses (
  id TEXT PRIMARY KEY NOT NULL,
  category TEXT NOT NULL CHECK(length(trim(category)) BETWEEN 1 AND 80),
  description TEXT NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 300),
  amount_cents INTEGER NOT NULL CHECK(amount_cents BETWEEN 1 AND 2000000000),
  status TEXT NOT NULL CHECK(status IN ('pending','paid','voided')),
  incurred_at INTEGER NOT NULL CHECK(incurred_at >= 0),
  paid_at INTEGER CHECK(paid_at >= incurred_at),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  actor_ref TEXT,
  CHECK(status <> 'paid' OR paid_at IS NOT NULL)
) STRICT;
CREATE INDEX expenses_incurred_status ON expenses(incurred_at,status);
CREATE TABLE coupons (
  id TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(code) BETWEEN 1 AND 40 AND code = upper(trim(code)) AND code NOT GLOB '*[^A-Z0-9_-]*'),
  discount_type TEXT NOT NULL CHECK(discount_type IN ('fixed','percentage')),
  discount_value INTEGER NOT NULL CHECK(discount_value > 0 AND ((discount_type = 'percentage' AND discount_value <= 100) OR (discount_type = 'fixed' AND discount_value <= 2000000000))),
  minimum_subtotal_cents INTEGER NOT NULL DEFAULT 0 CHECK(minimum_subtotal_cents BETWEEN 0 AND 2000000000),
  starts_at INTEGER NOT NULL CHECK(starts_at >= 0),
  expires_at INTEGER NOT NULL CHECK(expires_at > starts_at),
  max_uses INTEGER CHECK(max_uses > 0),
  max_uses_per_customer INTEGER CHECK(max_uses_per_customer > 0),
  status TEXT NOT NULL CHECK(status IN ('active','disabled','archived')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TABLE coupon_redemptions (
  id TEXT PRIMARY KEY NOT NULL,
  coupon_id TEXT NOT NULL REFERENCES coupons(id) ON DELETE RESTRICT,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  discount_cents INTEGER NOT NULL CHECK(discount_cents BETWEEN 1 AND 2000000000),
  status TEXT NOT NULL CHECK(status IN ('pending','consumed','released')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(coupon_id,order_id)
) STRICT;
CREATE INDEX redemptions_order ON coupon_redemptions(order_id);
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  operation TEXT NOT NULL CHECK(length(operation) BETWEEN 1 AND 80),
  entity TEXT NOT NULL CHECK(length(entity) BETWEEN 1 AND 80),
  entity_id TEXT NOT NULL CHECK(length(entity_id) BETWEEN 1 AND 128),
  actor_ref TEXT CHECK(length(actor_ref) BETWEEN 1 AND 255),
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json) AND json_type(metadata_json) = 'object' AND length(metadata_json) <= 2048),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX audit_entity_created ON audit_logs(entity,entity_id,created_at);
