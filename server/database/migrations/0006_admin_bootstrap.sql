-- Preparação LOCAL: aplicar remotamente somente após autorização futura.
CREATE TABLE admin_bootstrap_claims (
 singleton INTEGER PRIMARY KEY NOT NULL CHECK(singleton=1),
 user_id TEXT NOT NULL UNIQUE REFERENCES auth_user(id),
 actor_ref TEXT NOT NULL CHECK(length(trim(actor_ref)) BETWEEN 1 AND 255),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
DROP TRIGGER admin_requires_mfa;
CREATE TRIGGER admin_requires_mfa BEFORE INSERT ON admin_memberships BEGIN
 SELECT RAISE(ABORT,'admin_requires_verified_email_and_mfa') WHERE NOT EXISTS(
  SELECT 1 FROM auth_user u JOIN auth_two_factor f ON f.userId=u.id
  WHERE u.id=NEW.user_id AND u.emailVerified=1 AND u.twoFactorEnabled=1 AND f.verified=1);
END;
CREATE TRIGGER bootstrap_guard BEFORE INSERT ON admin_bootstrap_claims BEGIN
 SELECT RAISE(ABORT,'bootstrap_unavailable') WHERE EXISTS(SELECT 1 FROM admin_memberships)
  OR NOT EXISTS(SELECT 1 FROM auth_user u JOIN auth_two_factor f ON f.userId=u.id
   WHERE u.id=NEW.user_id AND u.emailVerified=1 AND u.twoFactorEnabled=1 AND f.verified=1);
END;
CREATE TRIGGER bootstrap_apply AFTER INSERT ON admin_bootstrap_claims BEGIN
 INSERT INTO admin_memberships(user_id) VALUES(NEW.user_id);
 INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref)
  VALUES('admin:first-bootstrap','admin.bootstrap.claim','admin',NEW.user_id,NEW.actor_ref);
END;
CREATE TRIGGER bootstrap_no_update BEFORE UPDATE ON admin_bootstrap_claims BEGIN SELECT RAISE(ABORT,'bootstrap_immutable'); END;
CREATE TRIGGER bootstrap_no_delete BEFORE DELETE ON admin_bootstrap_claims BEGIN SELECT RAISE(ABORT,'bootstrap_immutable'); END;
-- Qualquer mudança de senha revoga sessões e desafios MFA na mesma instrução SQLite.
CREATE INDEX audit_password_changes ON audit_logs(created_at) WHERE operation='auth.password.changed';
CREATE TRIGGER credential_password_changed AFTER UPDATE OF password ON auth_account
WHEN NEW.password IS NOT OLD.password BEGIN
 DELETE FROM auth_session WHERE userId=NEW.userId;
 DELETE FROM auth_verification WHERE identifier IN (SELECT '2fa-attempts-' || identifier FROM auth_verification WHERE value=NEW.userId);
 DELETE FROM auth_verification WHERE value=NEW.userId AND identifier LIKE '2fa-%';
 INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref)
  VALUES(lower(hex(randomblob(16))),'auth.password.changed','auth_user',NEW.userId,NEW.userId);
END;
