-- Referências apenas; mantém intactas as oito migrações e as imagens por URL.
ALTER TABLE product_images ADD COLUMN cloudinary_public_id TEXT;
ALTER TABLE product_images ADD COLUMN cloudinary_asset_id TEXT;
ALTER TABLE product_images ADD COLUMN secure_url TEXT;
ALTER TABLE product_images ADD COLUMN cloudinary_version INTEGER;
ALTER TABLE product_images ADD COLUMN format TEXT;
CREATE UNIQUE INDEX product_images_cloudinary_id ON product_images(cloudinary_public_id) WHERE cloudinary_public_id IS NOT NULL;
CREATE TABLE image_uploads (
 id TEXT PRIMARY KEY NOT NULL,
 product_id TEXT NOT NULL REFERENCES products(id),
 actor_ref TEXT NOT NULL,
 public_id TEXT NOT NULL UNIQUE CHECK(public_id GLOB 'avila-kids/products/*'),
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','active','deleting','deleted')),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 expires_at INTEGER NOT NULL,
 deleted_at INTEGER
) STRICT;
CREATE INDEX image_uploads_cleanup ON image_uploads(state,expires_at);
CREATE TRIGGER product_image_upload_guard BEFORE INSERT ON product_images WHEN NEW.cloudinary_public_id IS NOT NULL BEGIN
 SELECT RAISE(ABORT,'invalid_upload_intent') WHERE NOT EXISTS(
  SELECT 1 FROM image_uploads WHERE id=NEW.id AND product_id=NEW.product_id AND public_id=NEW.cloudinary_public_id AND state='pending' AND expires_at>unixepoch());
 SELECT RAISE(ABORT,'image_limit') WHERE (SELECT count(*) FROM product_images WHERE product_id=NEW.product_id AND status='published')>=8;
END;
