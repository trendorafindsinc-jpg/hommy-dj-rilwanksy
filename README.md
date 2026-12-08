# Hommy DJ Rilwanksy — RLS Nation Music Ent.

Official DJ website and private content dashboard for Hommy DJ Rilwanksy. Tagline: **Vibes of D Party**.

## Stack
- Vite static frontend
- Vercel serverless API routes
- Neon Postgres
- bcrypt password hashing + signed JWT sessions
- Separate DJ and Lucia administrator accounts

## Required Vercel environment variables
- `DATABASE_URL` — Neon connection string
- `SESSION_SECRET` — long random signing secret
- `SETUP_TOKEN` — one-time key for initial account creation

The first visit to `/admin/setup` creates two distinct accounts (DJ and Lucia). This endpoint locks permanently once the first two accounts exist. Keep the setup key private and rotate/remove it from Vercel after setup.

## Local development
```bash
npm install
npm run dev
```
Set the three environment variables locally before using the admin APIs.

## Admin
- `/admin` — sign in
- `/admin/setup` — one-time first-run setup

## Public functionality
- Audiomack catalogue and album link
- Events published from admin dashboard
- Booking enquiry form stored in Neon and forwarded to WhatsApp
- Social profiles and WhatsApp contact links

## Notes
Spotify and YouTube Music links can be added to the catalogue through the dashboard. Audiomack is the initial featured platform. Track links and artist-provided profile details are supplied by the owner.
