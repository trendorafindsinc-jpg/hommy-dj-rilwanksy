-- RLS Nation: single-owner authentication and complete initial schema.
-- Idempotent for the current empty owner table and for the legacy DJ/Lucia schema.
-- Take a Neon snapshot before applying to production.
BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Preserve the earliest DJ account on legacy installations. An empty legacy
-- table is a valid first-run state; populated tables without a DJ owner fail closed.
DO $$
DECLARE
  has_role BOOLEAN;
  account_count INTEGER;
  dj_count INTEGER;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='admin_users' AND column_name='role'
  ) INTO has_role;
  SELECT COUNT(*) INTO account_count FROM admin_users;

  IF has_role AND account_count > 0 THEN
    SELECT COUNT(*) INTO dj_count FROM admin_users WHERE role='dj';
    IF dj_count = 0 THEN
      RAISE EXCEPTION 'Administrator rows exist but no DJ owner was found; refusing destructive migration.';
    END IF;
    DELETE FROM admin_users
    WHERE id NOT IN (
      SELECT id FROM admin_users
      WHERE role='dj'
      ORDER BY created_at ASC NULLS LAST,id ASC
      LIMIT 1
    );
  ELSIF NOT has_role AND account_count > 1 THEN
    RAISE EXCEPTION 'More than one owner row exists; resolve manually before migration.';
  END IF;
END $$;

ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE admin_users DROP COLUMN IF EXISTS role;
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_single_owner_idx ON admin_users ((TRUE));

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
  ON admin_sessions(token_hash,expires_at) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS auth_login_attempts (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  ip_address INET,
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS auth_login_attempts_email_time_idx
  ON auth_login_attempts(email,attempted_at DESC);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id BIGSERIAL PRIMARY KEY,
  admin_user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS password_reset_tokens_active_idx
  ON password_reset_tokens(token_hash,expires_at) WHERE used_at IS NULL;

CREATE TABLE IF NOT EXISTS content_items (
  id BIGSERIAL PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('music','event','gallery')),
  title TEXT NOT NULL,
  detail TEXT DEFAULT '',
  url TEXT DEFAULT '',
  description TEXT DEFAULT '',
  event_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE content_items
  ADD COLUMN IF NOT EXISTS artist TEXT DEFAULT 'Hommy DJ Rilwanksy',
  ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'Mix',
  ADD COLUMN IF NOT EXISTS artwork_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS platform TEXT DEFAULT 'Audiomack',
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS published BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS booking_enquiries (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_date DATE,
  message TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ad_campaigns (
  id BIGSERIAL PRIMARY KEY,
  artist_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  song_title TEXT NOT NULL,
  streaming_url TEXT NOT NULL,
  artwork_url TEXT DEFAULT '',
  campaign_type TEXT NOT NULL DEFAULT 'featured',
  budget_ngn INTEGER NOT NULL DEFAULT 0,
  duration_days INTEGER NOT NULL DEFAULT 7,
  status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','active','paused','completed','rejected')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','pending','paid','refunded')),
  starts_at DATE,
  ends_at DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO schema_migrations(version) VALUES('001_owner_only_admin') ON CONFLICT DO NOTHING;
COMMIT;
