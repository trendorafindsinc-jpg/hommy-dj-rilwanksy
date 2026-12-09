# Hommy DJ Rilwanksy — RLS Nation Music Ent.

Official DJ website and private owner dashboard for Hommy DJ Rilwanksy. Tagline: **Vibes of D Party**.

## Stack
- Vite static frontend
- Vercel serverless API routes
- Neon Postgres
- bcrypt password hashing
- Random opaque, database-backed admin sessions

## Required Vercel environment variables
- `DATABASE_URL` — Neon connection string
- `SETUP_TOKEN` — temporary key for first owner account creation; remove it immediately after setup

## Owner access
There is one owner account: Hommy DJ Rilwanksy. There is no public registration, Lucia administrator account, Lucia Core/OIDC login, or marketing-team access. Lucia maintains the technical infrastructure separately.

For a fresh database, apply `migrations/001_owner_only_admin.sql`, then visit `/admin/setup` and enter the temporary setup key, owner email, and a strong password of at least 12 characters. Setup is locked after the first owner account is created. Remove `SETUP_TOKEN` from all Vercel environments after setup.

The migration is idempotent for the current empty-owner database and legacy installations. On a legacy installation with a DJ account, it preserves the earliest DJ account and its bcrypt hash while removing other administrator rows. It refuses to proceed if populated legacy accounts exist without a DJ owner. Take and verify a Neon snapshot before applying it.

## Local development
```bash
npm install
npm run dev
```

Set `DATABASE_URL` locally before using the API. Apply reviewed migrations before running the app; API requests do not create or alter database tables.

## Admin routes
- `/admin` — owner sign-in
- `/admin/setup` — one-time first-owner setup
- `/admin/reset` — one-time password reset using a Lucia Care code

## Lucia Care password assistance
The owner can message Lucia Care on WhatsApp: [Message Lucia Care](https://wa.me/2348083904910?text=Hello%20Lucia%20Care%2C%20I%20need%20assistance%20changing%20the%20password%20for%20my%20RLS%20Nation%20owner%20account.).

Lucia Care verifies the owner's identity, runs `node scripts/create-password-reset-token.mjs` in a trusted environment with the production `DATABASE_URL`, and sends the generated one-time code to the verified owner. The code expires after 30 minutes and is stored only as a SHA-256 hash. The owner enters it at `/admin/reset` and chooses the new password directly on the HTTPS website. The API stores a bcrypt hash, consumes the code, and revokes every active session. Never ask for or accept a password in WhatsApp or chat. Never paste the production database URL into a chat.

## Database tables
- `admin_users`, `admin_sessions`, `auth_login_attempts`, `password_reset_tokens`
- `content_items`, `booking_enquiries`, `ad_campaigns`
- `schema_migrations` tracks applied schema versions

## Public functionality
- Audiomack catalogue and album link
- Published events and gallery items
- Booking enquiry form stored in Neon and forwarded to WhatsApp
- Artist promotion requests and campaign management

Business records remain RLS Nation data. Apply production migrations only after a verified snapshot and an approved maintenance window.
