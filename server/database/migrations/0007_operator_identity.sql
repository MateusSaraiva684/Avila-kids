-- Preparação local da Fase 09; nenhuma aplicação remota automática.
-- Comprovação operacional independente NÃO equivale a e-mail verificado pelo provedor.
CREATE TABLE admin_owner_attestations (
 singleton INTEGER PRIMARY KEY NOT NULL CHECK(singleton=1),
 user_id TEXT NOT NULL UNIQUE REFERENCES auth_user(id),
 approval_id TEXT NOT NULL UNIQUE,
 operator_ref TEXT NOT NULL CHECK(length(operator_ref) BETWEEN 1 AND 128),
 evidence_sha256 TEXT NOT NULL CHECK(length(evidence_sha256)=64 AND evidence_sha256 NOT GLOB '*[^0-9a-f]*'),
 owner_approval_sha256 TEXT NOT NULL CHECK(length(owner_approval_sha256)=64 AND owner_approval_sha256 NOT GLOB '*[^0-9a-f]*'),
 method TEXT NOT NULL CHECK(method='independent-mailbox-and-cloudflare-control-v1'),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TRIGGER owner_attestation_guard BEFORE INSERT ON admin_owner_attestations BEGIN
 SELECT RAISE(ABORT,'attestation_unavailable') WHERE EXISTS(SELECT 1 FROM admin_memberships)
  OR EXISTS(SELECT 1 FROM admin_bootstrap_claims)
  OR NOT EXISTS(SELECT 1 FROM auth_user u JOIN auth_two_factor f ON f.userId=u.id
   WHERE u.id=NEW.user_id AND u.twoFactorEnabled=1 AND f.verified=1);
END;
CREATE TRIGGER owner_attestation_audit AFTER INSERT ON admin_owner_attestations BEGIN
 INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref,metadata_json)
 VALUES('admin:owner-attestation','admin.owner.attested','auth_user',NEW.user_id,NEW.operator_ref,
  json_object('operation_id',NEW.approval_id,'reason_code',NEW.method));
 INSERT INTO admin_bootstrap_claims(singleton,user_id,actor_ref) VALUES(1,NEW.user_id,NEW.operator_ref);
END;
-- Envelope efêmero do operador. Cada INSERT é uma transação SQLite única;
-- triggers aplicam a ação/auditoria e apagam o envelope antes do commit.
-- Só hash Better Auth, nunca senha em texto. Nenhum endpoint usa esta tabela.
CREATE TABLE admin_operator_commands (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(id) BETWEEN 16 AND 128),
 action TEXT NOT NULL CHECK(action IN ('provision','recover-password')),
 user_id TEXT NOT NULL CHECK(length(user_id) BETWEEN 1 AND 128),
 account_id TEXT, name TEXT, email TEXT,
 password_hash TEXT NOT NULL CHECK(length(password_hash)=161 AND substr(password_hash,33,1)=':'),
 operator_ref TEXT NOT NULL CHECK(length(operator_ref) BETWEEN 1 AND 128),
 proof_sha256 TEXT NOT NULL CHECK(length(proof_sha256)=64 AND proof_sha256 NOT GLOB '*[^0-9a-f]*'),
 CHECK((action='provision' AND account_id IS NOT NULL AND name IS NOT NULL AND email IS NOT NULL)
  OR (action='recover-password' AND account_id IS NULL AND name IS NULL AND email IS NULL))
) STRICT;
CREATE TRIGGER operator_command_guard BEFORE INSERT ON admin_operator_commands BEGIN
 SELECT RAISE(ABORT,'provision_unavailable') WHERE NEW.action='provision' AND
  (EXISTS(SELECT 1 FROM admin_memberships) OR EXISTS(SELECT 1 FROM admin_bootstrap_claims)
   OR EXISTS(SELECT 1 FROM audit_logs WHERE id='admin:operator-provision'));
 SELECT RAISE(ABORT,'recovery_unavailable') WHERE NEW.action='recover-password' AND NOT EXISTS(
  SELECT 1 FROM admin_memberships m JOIN admin_bootstrap_claims b ON b.user_id=m.user_id
   JOIN auth_user u ON u.id=m.user_id JOIN auth_two_factor f ON f.userId=u.id
   JOIN auth_account a ON a.userId=u.id AND a.providerId='credential'
  WHERE u.id=NEW.user_id AND u.twoFactorEnabled=1 AND f.verified=1
   AND (f.lockedUntil IS NULL OR f.lockedUntil<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))
   AND (u.emailVerified=1 OR EXISTS(SELECT 1 FROM admin_owner_attestations x WHERE x.user_id=u.id)));
END;
CREATE TRIGGER operator_command_apply AFTER INSERT ON admin_operator_commands BEGIN
 INSERT INTO auth_user(id,name,email,emailVerified,twoFactorEnabled,createdAt,updatedAt)
  SELECT NEW.user_id,NEW.name,NEW.email,0,0,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NEW.action='provision';
 INSERT INTO auth_account(id,accountId,providerId,userId,password,createdAt,updatedAt)
  SELECT NEW.account_id,NEW.user_id,'credential',NEW.user_id,NEW.password_hash,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NEW.action='provision';
 UPDATE auth_account SET password=NEW.password_hash,updatedAt=strftime('%Y-%m-%dT%H:%M:%fZ','now')
  WHERE userId=NEW.user_id AND providerId='credential' AND NEW.action='recover-password';
 INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref,metadata_json) VALUES(
  CASE WHEN NEW.action='provision' THEN 'admin:operator-provision' ELSE 'admin:recover:'||NEW.id END,
  CASE WHEN NEW.action='provision' THEN 'admin.operator.provision' ELSE 'admin.operator.password_recovered' END,
  'auth_user',NEW.user_id,NEW.operator_ref,json_object('operation_id',NEW.id,'reason_code',NEW.proof_sha256));
 DELETE FROM auth_verification WHERE value=NEW.user_id AND NEW.action='recover-password';
 DELETE FROM admin_operator_commands WHERE id=NEW.id;
END;
CREATE TRIGGER owner_attestation_no_update BEFORE UPDATE ON admin_owner_attestations BEGIN SELECT RAISE(ABORT,'attestation_immutable'); END;
CREATE TRIGGER owner_attestation_no_delete BEFORE DELETE ON admin_owner_attestations BEGIN SELECT RAISE(ABORT,'attestation_immutable'); END;
DROP TRIGGER admin_requires_mfa;
CREATE TRIGGER admin_requires_mfa BEFORE INSERT ON admin_memberships BEGIN
 SELECT RAISE(ABORT,'admin_requires_identity_and_mfa') WHERE NOT EXISTS(
  SELECT 1 FROM auth_user u JOIN auth_two_factor f ON f.userId=u.id
  WHERE u.id=NEW.user_id AND u.twoFactorEnabled=1 AND f.verified=1
   AND (u.emailVerified=1 OR EXISTS(SELECT 1 FROM admin_owner_attestations a WHERE a.user_id=u.id)));
END;
DROP TRIGGER bootstrap_guard;
CREATE TRIGGER bootstrap_guard BEFORE INSERT ON admin_bootstrap_claims BEGIN
 SELECT RAISE(ABORT,'bootstrap_unavailable') WHERE EXISTS(SELECT 1 FROM admin_memberships)
  OR NOT EXISTS(SELECT 1 FROM auth_user u JOIN auth_two_factor f ON f.userId=u.id
   WHERE u.id=NEW.user_id AND u.twoFactorEnabled=1 AND f.verified=1
    AND (u.emailVerified=1 OR EXISTS(SELECT 1 FROM admin_owner_attestations a WHERE a.user_id=u.id)));
END;
