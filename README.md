# Hommy DJ Rilwanksy — RLS Nation Music Ent.

Official DJ website and private owner dashboard for Hommy DJ Rilwanksy. Tagline: **Vibes of D Party**.

## Stack
- Vite static frontend
- Vercel serverless API routes
- Neon Postgres
- bcrypt password hashing
- Opaque, database-backed admin sessions

## Required Vercel environment variables
- `DATABASE_URL` — Neon connection string
- `SETUP_TOKEN` — one-time key for initial owner account creation

The dashboard has one owner account: Hommy DJ Rilwanksy. There is no public registration, Lucia admin account, Lucia Core/OIDC login, or marketing-team access. Lucia provides and maintains the technical infrastructure separately.

## Initial owner setup
Visit `/admin/setup` and enter the one-time setup key, owner email, and a strong password of at least 12 characters. Setup is locked after the first owner account is created. Remove or rotate `SETUP_TOKEN` in Vercel after setup.

For an existing installation, review and back up the Neon database, then apply `migrations/001_owner_only_admin.sql` before deploying the owner-only authentication code. The migration preserves the existing DJ owner account and bcrypt hash while removing the Lucia administrator account. Do not run it against a fresh database.

## Local development
```bash
npm install
npm run dev
```
Set the required environment variables locally before using the admin APIs.

## Admin
- `/admin` — owner sign-in
- `/admin/setup` — one-time owner setup

## Public functionality
- Audiomack catalogue and album link
- Events and gallery published from the owner dashboard
- Booking enquiry form stored in Neon and forwarded to WhatsApp
- Artist promotion requests and campaign management

## Security and operations
- Passwords are stored as bcrypt hashes, never plaintext.
- Sessions are random opaque tokens; only SHA-256 token hashes are stored in Neon.
- Sessions expire after seven days and are revoked on sign-out.
- Login failures are throttled by account email.
- For password changes, the owner can message Lucia Care on WhatsApp: [Message Lucia Care](https://wa.me/2348083904910?text=Hello%20Lucia%20Care%2C%20I%20need%20assistance%20changing%20the%20password%20for%20my%20RLS%20Nation%20owner%20account.). Lucia Care must use a secure password-update procedure, never request or accept the current/new password in chat, store only a bcrypt hash, and revoke all active sessions after the change.
- Versioned SQL migrations are being introduced. Do not apply production migrations without a verified backup and explicit approval.

## Notes
Spotify and YouTube Music links can be added to the catalogue through the dashboard. Audiomack is the initial featured platform. Track links and artist-provided profile details are supplied by the owner.
