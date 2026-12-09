# RLS Nation admin and database change plan

## Agreed operating model
- Hommy DJ Rilwanksy is the only business administrator and account owner.
- No Lucia account, Lucia dashboard, Lucia business permissions, Lucia Core/OIDC, or marketing-team account.
- Lucia is the technical service provider and maintains GitHub, Vercel, and Neon infrastructure separately.
- The owner controls music, releases, events, gallery, bookings, and artist promotion campaigns.
- No public self-registration. Initial owner access is provisioned through a one-time setup process.
- Password-change support is provided through [Lucia Care on WhatsApp](https://wa.me/2348083904910?text=Hello%20Lucia%20Care%2C%20I%20need%20assistance%20changing%20the%20password%20for%20my%20RLS%20Nation%20owner%20account.). Lucia Care must never request the current or new password in chat. Use a secure assisted update, store only a bcrypt hash, and revoke all existing sessions.
- Business records remain RLS Nation data.

## Planned database shape
Existing business tables remain in place:
- `content_items`
- `booking_enquiries`
- `ad_campaigns`

The administrator model becomes one owner row in `admin_users`, with no role column. Session records are stored in `admin_sessions`; failed login history is stored in `auth_login_attempts`.

## Migration safety
1. Take and verify a Neon backup before applying the migration.
2. Apply `migrations/001_owner_only_admin.sql` manually in a controlled maintenance window.
3. The migration preserves the oldest existing `role='dj'` account and its bcrypt password hash, deletes the Lucia/other administrator rows, and refuses to proceed if no DJ owner row exists.
4. Verify the owner can sign in before removing any legacy setup configuration.
5. Keep the business tables and their records unchanged.

The migration is a reviewed SQL artifact only. It is not executed automatically by Vercel API requests.

## Implementation status
- [x] One-owner setup API and dashboard form; no public registration.
- [x] Opaque random sessions with SHA-256 hashes stored in Neon.
- [x] Session revocation on sign-out.
- [x] Email-based login throttling and generic credential errors.
- [x] Public visibility filtering for music, events, and gallery.
- [x] Dashboard copy updated to remove DJ/Lucia role distinctions.
- [x] Password-change support link to Lucia Care WhatsApp (0808 390 4910) added to the owner sign-in screen and README. The secure assisted update procedure must still be implemented before production use.
- [ ] Move remaining runtime schema DDL into versioned migrations.
- [ ] Test on a non-production database before production migration.

## Operational boundary
No Neon database has been changed and no deployment has been triggered by this work. The SQL migration must not be applied until the owner approves the backup and maintenance step.
