# RLS Nation admin and database change plan

## Agreed operating model
- Hommy DJ Rilwanksy is the only business administrator and account owner.
- No Lucia account, Lucia dashboard, Lucia business permissions, Lucia Core/OIDC, or marketing-team account.
- Lucia is the technical service provider and maintains GitHub, Vercel, and Neon infrastructure separately.
- The owner controls music, releases, events, gallery, bookings, and artist promotion campaigns.
- No public self-registration. Initial owner access is provisioned through a one-time setup key.
- Password changes are handled by Lucia Care through a one-time reset code. The owner sets the new password directly on the HTTPS site; Lucia Care never asks for or receives the password.
- Business records remain RLS Nation data.

## Database schema
The versioned migration manages:
- Owner identity: `admin_users`
- Opaque sessions: `admin_sessions`
- Login throttling history: `auth_login_attempts`
- Single-use reset codes: `password_reset_tokens`
- Business data: `content_items`, `booking_enquiries`, `ad_campaigns`
- Migration ledger: `schema_migrations`

API routes no longer create or alter tables at runtime.

## Migration behavior and safety
1. Create and verify a Neon snapshot before applying the migration.
2. The migration supports the current empty owner table and legacy DJ/Lucia installations.
3. On legacy data, it preserves the earliest DJ owner and their existing bcrypt hash, removes other admin rows, and refuses to proceed if populated accounts exist without a DJ owner.
4. On an empty owner table, it prepares the schema for one-time owner setup.
5. Existing business tables and records are retained; missing business columns/tables are added idempotently.
6. Apply the migration to a non-production Neon branch first, verify all tables and owner setup, then apply to production.

## Password reset procedure
1. Verify the owner's identity through Lucia Care.
2. Run `node scripts/create-password-reset-token.mjs` in a trusted environment with the production `DATABASE_URL`.
3. The script invalidates earlier unused reset codes, creates a random 256-bit code with a 30-minute expiry, and stores only its SHA-256 hash.
4. Send the one-time code to the verified owner; never request their password.
5. The owner enters the code and new password at `/admin/reset` over HTTPS.
6. The API hashes the password with bcrypt, consumes the reset code, and revokes every active session.

## Implementation checklist
- [x] One-owner setup API and dashboard; no public registration.
- [x] Opaque random sessions; only SHA-256 token hashes stored in Neon.
- [x] Session revocation on sign-out.
- [x] Email-based login throttling with generic credential errors and 30-day attempt retention.
- [x] Public visibility filtering for music, events, and gallery.
- [x] Lucia Care WhatsApp support link: 0808 390 4910.
- [x] Single-use 30-minute password-reset code flow with session revocation.
- [x] Versioned migration for owner/auth and business tables.
- [ ] Non-production migration and application smoke tests.
- [ ] Production migration, first owner setup, and deployment.

## Production boundaries
No production migration or deployment should occur until the staging migration and build are verified, the Neon snapshot is confirmed, and the owner email/setup process is ready.
