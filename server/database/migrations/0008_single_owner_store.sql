-- Fase 11: controle autenticado da infraestrutura, sem documentos/atestação de e-mail.
-- Migração incremental; preserva todos os dados e registros das fases anteriores.
CREATE TABLE admin_owner (
 singleton INTEGER PRIMARY KEY NOT NULL CHECK(singleton=1),
 user_id TEXT NOT NULL UNIQUE REFERENCES auth_user(id),
 operator_ref TEXT NOT NULL CHECK(length(operator_ref) BETWEEN 1 AND 128),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TRIGGER owner_singleton BEFORE INSERT ON admin_owner BEGIN
 SELECT RAISE(ABORT,'owner_already_exists') WHERE EXISTS(SELECT 1 FROM admin_memberships)
  OR EXISTS(SELECT 1 FROM admin_bootstrap_claims);
END;
CREATE TRIGGER owner_no_update BEFORE UPDATE ON admin_owner BEGIN SELECT RAISE(ABORT,'owner_immutable'); END;
CREATE TRIGGER owner_no_delete BEFORE DELETE ON admin_owner BEGIN SELECT RAISE(ABORT,'owner_immutable'); END;
DROP TRIGGER admin_requires_mfa;
CREATE TRIGGER admin_requires_mfa BEFORE INSERT ON admin_memberships BEGIN
 SELECT RAISE(ABORT,'admin_requires_owner_or_verified_mfa') WHERE NOT EXISTS(SELECT 1 FROM admin_owner WHERE user_id=NEW.user_id)
  AND NOT EXISTS(SELECT 1 FROM auth_user u JOIN auth_two_factor f ON f.userId=u.id WHERE u.id=NEW.user_id AND u.twoFactorEnabled=1 AND f.verified=1
   AND (u.emailVerified=1 OR EXISTS(SELECT 1 FROM admin_owner_attestations a WHERE a.user_id=u.id)));
END;
DROP TRIGGER admin_revoke_sessions;
CREATE TRIGGER admin_revoke_sessions AFTER INSERT ON admin_memberships BEGIN
 DELETE FROM auth_session WHERE userId=NEW.user_id;
 INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(lower(hex(randomblob(16))),'admin.bootstrap','admin',NEW.user_id,
  coalesce((SELECT operator_ref FROM admin_owner WHERE user_id=NEW.user_id),'owner:legacy-bootstrap'));
END;
CREATE TABLE admin_owner_commands (
 id TEXT PRIMARY KEY NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('create','adopt','recover')),
 user_id TEXT NOT NULL, account_id TEXT, name TEXT, email TEXT,
 password_hash TEXT NOT NULL CHECK(length(password_hash)=161 AND substr(password_hash,33,1)=':'),
 operator_ref TEXT NOT NULL CHECK(length(operator_ref) BETWEEN 1 AND 128)
) STRICT;
CREATE TRIGGER owner_command_guard BEFORE INSERT ON admin_owner_commands BEGIN
 SELECT RAISE(ABORT,'owner_already_exists') WHERE NEW.action IN ('create','adopt') AND
  (EXISTS(SELECT 1 FROM admin_owner) OR EXISTS(SELECT 1 FROM admin_memberships) OR EXISTS(SELECT 1 FROM admin_bootstrap_claims));
 SELECT RAISE(ABORT,'candidate_invalid') WHERE NEW.action='adopt' AND NOT EXISTS(
  SELECT 1 FROM auth_user u JOIN auth_account a ON a.userId=u.id WHERE u.id=NEW.user_id AND u.email=NEW.email AND a.providerId='credential' AND a.password=NEW.password_hash);
 SELECT RAISE(ABORT,'owner_recovery_refused') WHERE NEW.action='recover' AND NOT EXISTS(
  SELECT 1 FROM admin_memberships m JOIN auth_user u ON u.id=m.user_id JOIN auth_two_factor f ON f.userId=u.id
  WHERE u.id=NEW.user_id AND u.twoFactorEnabled=1 AND f.verified=1
   AND (EXISTS(SELECT 1 FROM admin_owner WHERE user_id=u.id) OR EXISTS(SELECT 1 FROM admin_bootstrap_claims WHERE user_id=u.id))
   AND (f.lockedUntil IS NULL OR f.lockedUntil<=strftime('%Y-%m-%dT%H:%M:%fZ','now')));
END;
CREATE TRIGGER owner_command_apply AFTER INSERT ON admin_owner_commands BEGIN
 INSERT INTO auth_user(id,name,email,emailVerified,twoFactorEnabled,createdAt,updatedAt)
  SELECT NEW.user_id,NEW.name,NEW.email,0,0,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NEW.action='create';
 INSERT INTO auth_account(id,accountId,providerId,userId,password,createdAt,updatedAt)
  SELECT NEW.account_id,NEW.user_id,'credential',NEW.user_id,NEW.password_hash,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NEW.action='create';
 INSERT INTO admin_owner(singleton,user_id,operator_ref) SELECT 1,NEW.user_id,NEW.operator_ref WHERE NEW.action IN ('create','adopt');
 INSERT INTO admin_memberships(user_id) SELECT NEW.user_id WHERE NEW.action IN ('create','adopt');
 UPDATE auth_account SET password=NEW.password_hash,updatedAt=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE userId=NEW.user_id AND providerId='credential' AND NEW.action='recover';
 INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(
  CASE WHEN NEW.action='recover' THEN 'admin:owner:recover:'||NEW.id ELSE 'admin:owner:create' END,
  CASE WHEN NEW.action='recover' THEN 'admin.owner.password_recovered' ELSE 'admin.owner.created' END,'auth_user',NEW.user_id,NEW.operator_ref);
 DELETE FROM auth_verification WHERE value=NEW.user_id;
 DELETE FROM admin_owner_commands WHERE id=NEW.id;
END;
CREATE TABLE store_settings (
 singleton INTEGER PRIMARY KEY NOT NULL CHECK(singleton=1),
 content_json TEXT NOT NULL CHECK(json_valid(content_json) AND json_type(content_json)='object'),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TABLE store_banners (
 id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 image_url TEXT, link_path TEXT NOT NULL DEFAULT '/produtos', active INTEGER NOT NULL CHECK(active IN (0,1)),
 sort_order INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TABLE product_public_images (
 product_id TEXT PRIMARY KEY NOT NULL REFERENCES products(id), url TEXT NOT NULL, alt TEXT NOT NULL,
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
