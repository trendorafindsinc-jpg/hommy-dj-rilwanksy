-- RLS Nation: replace the DJ/Lucia administrator model with one owner.
-- Apply only after taking a Neon backup. This file is intentionally NOT run by the app.
BEGIN;

LOCK TABLE admin_users IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM admin_users WHERE role = 'dj') THEN
    RAISE EXCEPTION 'No DJ owner account exists; refusing to remove administrator accounts.';
  END IF;
END $$;

-- Keep the oldest DJ account and its existing bcrypt password hash.
DELETE FROM admin_users
WHERE id NOT IN (
  SELECT id FROM admin_users
  WHERE role = 'dj'
  ORDER BY created_at ASC NULLS LAST, id ASC
  LIMIT 1
);

ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE admin_users DROP CONSTRAINT IF EXISTS admin_users_role_check;
ALTER TABLE admin_users DROP COLUMN IF EXISTS role;

-- Enforce one owner account at the database level.
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_single_owner_idx
  ON admin_users ((TRUE));

CREATE TABLE IF NOT EXISTS admin_sessions (
  id BIGSERIAL PRIMARY KEY,
  admin_user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS admin_sessions_active_lookup_idx
  ON admin_sessions (token_hash, expires_at)
  WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS auth_login_attempts (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  ip_address INET,
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS auth_login_attempts_email_time_idx
  ON auth_login_attempts (email, attempted_at DESC);

CREATE INDEX IF NOT EXISTS auth_login_attempts_ip_time_idx
  ON auth_login_attempts (ip_address, attempted_at DESC);

COMMIT;
