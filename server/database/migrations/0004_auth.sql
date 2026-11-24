-- Better Auth 1.7.27, nomes isolados do domínio. Datas do adapter SQLite em TEXT ISO 8601 UTC.
CREATE TABLE auth_user (
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
 emailVerified INTEGER NOT NULL DEFAULT 0 CHECK(emailVerified IN (0,1)), image TEXT,
 createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL,
 twoFactorEnabled INTEGER DEFAULT 0 CHECK(twoFactorEnabled IN (0,1))
) STRICT;
CREATE TABLE auth_session (
 id TEXT PRIMARY KEY NOT NULL, expiresAt TEXT NOT NULL, token TEXT NOT NULL UNIQUE,
 createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, ipAddress TEXT, userAgent TEXT,
 userId TEXT NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE
) STRICT;
CREATE INDEX auth_session_user ON auth_session(userId);
CREATE TABLE auth_account (
 id TEXT PRIMARY KEY NOT NULL, accountId TEXT NOT NULL, providerId TEXT NOT NULL,
 userId TEXT NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
 accessToken TEXT, refreshToken TEXT, idToken TEXT, accessTokenExpiresAt TEXT, refreshTokenExpiresAt TEXT,
 scope TEXT, password TEXT, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL,
 UNIQUE(providerId,accountId)
) STRICT;
CREATE INDEX auth_account_user ON auth_account(userId);
CREATE TABLE auth_verification (
 id TEXT PRIMARY KEY NOT NULL, identifier TEXT NOT NULL, value TEXT NOT NULL,
 expiresAt TEXT NOT NULL, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
) STRICT;
CREATE INDEX auth_verification_identifier ON auth_verification(identifier);
CREATE TABLE auth_rate_limit (id TEXT PRIMARY KEY NOT NULL, key TEXT NOT NULL UNIQUE, count INTEGER NOT NULL, lastRequest INTEGER NOT NULL) STRICT;
CREATE TABLE auth_two_factor (
 id TEXT PRIMARY KEY NOT NULL, secret TEXT NOT NULL, backupCodes TEXT NOT NULL,
 userId TEXT NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
 verified INTEGER DEFAULT 1, failedVerificationCount INTEGER DEFAULT 0, lockedUntil TEXT
) STRICT;
CREATE INDEX auth_two_factor_user ON auth_two_factor(userId);
CREATE INDEX auth_two_factor_secret ON auth_two_factor(secret);
CREATE TABLE admin_memberships (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES auth_user(id),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TRIGGER admin_requires_mfa BEFORE INSERT ON admin_memberships BEGIN
 SELECT RAISE(ABORT,'admin_requires_mfa') WHERE NOT EXISTS(SELECT 1 FROM auth_user u JOIN auth_two_factor f ON f.userId=u.id WHERE u.id=NEW.user_id AND u.twoFactorEnabled=1 AND f.verified=1);
END;
-- Bootstrap revoga as sessões preexistentes, inclusive as sem segundo fator.
CREATE TRIGGER admin_revoke_sessions AFTER INSERT ON admin_memberships BEGIN
 DELETE FROM auth_session WHERE userId=NEW.user_id;
 INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(lower(hex(randomblob(16))),'admin.bootstrap','admin',NEW.user_id,'owner:local-bootstrap');
END;
CREATE TABLE admin_mfa_sessions (
 session_id TEXT PRIMARY KEY NOT NULL REFERENCES auth_session(id) ON DELETE CASCADE,
 verified_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TABLE customer_favorites (
 customer_id TEXT NOT NULL REFERENCES customers(id), product_id TEXT NOT NULL REFERENCES products(id),
 PRIMARY KEY(customer_id,product_id)
) STRICT;
