# Deployment Guide — Robotics Workshop Registration Site

**Stack:** React + Vite + Tailwind (frontend) • Supabase (Auth + Postgres) • Vercel (hosting)

The site works **without** Supabase (localStorage demo mode). Connect Supabase to make
registrations shared across devices and to secure the admin panel with a real login.

The Supabase project and database schema are already set up for this app:

- Project: `robotics-workshop-registration` (`veegzbrwdnrozsahckga`)
- Region: Mumbai (`ap-south-1`)
- Dashboard: <https://supabase.com/dashboard/project/veegzbrwdnrozsahckga>
- Local credentials are in `.env.local` (ignored by Git).
- Vercel project: `robotics-signup`, linked to
  [`codex11-svg/robotics-signup`](https://github.com/codex11-svg/robotics-signup);
  its Supabase environment variables are configured for Production, Preview, and
  Development.
- Live site: <https://robotics-signup-codex11-svgs-projects.vercel.app>
- Local Vercel project linking is in `.vercel/project.json` (ignored by Git).

---

## Step 1 — Supabase database (already configured)

The schema in [`supabase/schema.sql`](./supabase/schema.sql) has been applied to the
project. It creates the `teams`, `members`, and `admins` tables, Row Level Security
policies, and registration RPC functions.

Existing deployments should apply the migrations in `supabase/migrations/` in order:
1. [`20261221_team_approval_whatsapp.sql`](./supabase/migrations/20261221_team_approval_whatsapp.sql)
2. [`20261221_payment_attendance_scanner.sql`](./supabase/migrations/20261221_payment_attendance_scanner.sql)
3. [`20261224_harden_security_fees_and_indexes.sql`](./supabase/migrations/20261224_harden_security_fees_and_indexes.sql)

## Step 2 — Create the admin user

1. **Authentication → Users → Add user** → enter the organizer's email + a strong
   password → **Create user**
2. Copy the new user's **UUID** from the users list
3. **SQL Editor → New query** → run (replace the placeholders):

```sql
insert into public.admins (user_id, email)
values ('<USER_UUID>', '<admin@email.com>');
```

4. **Authentication → Providers → Email** → turn **OFF** "Allow new users to sign up"
   (so only admins can ever log in)

In the admin panel (`/#admin`), an organizer can add a `chat.whatsapp.com` invite link
and approve each team. The link then appears on that team's pass; teams can refresh
approval status or wait for the automatic refresh.

## Step 2b — Create a scanner user (mobile attendance)

Scanners use the separate `/#scanner` panel on a mobile device to mark attendance by
Registration ID and export the attendance CSV.

1. **Authentication → Users → Add user** → enter the scanner's email + password →
   **Create user**
2. Copy the new user's **UUID** from the users list
3. **SQL Editor → New query** → run (replace the placeholders):

```sql
insert into public.scanners (user_id, email)
values ('<USER_UUID>', '<scanner@email.com>');
```

4. **Authentication → Providers → Email** → turn **OFF** "Allow new users to sign up"
   (so only admins/scanners can ever log in)

## Step 3 — Connect the frontend

The local `.env.local` and Vercel project are already configured with both variables.
The publishable key is intended for browser use and is restricted by the database's
Row Level Security; never use a `service_role` key here.

## Step 4 — Deploy on Vercel

```bash
npm run build        # verify the production build
```

The Vercel project is configured for **Vite** (`npm run build`, output directory
`dist`) with public access enabled and is linked to the GitHub `main` branch.
Pushing to `main` triggers a production deployment. The local project link is also
set in `.vercel/project.json` for Vercel CLI use. The included `vercel.json` handles
SPA routing.

---

## How it works

| Feature | Behavior |
|---|---|
| Public registration | `register_team()` saves the team and initial members atomically without exposing public `SELECT` access |
| Duplicate prevention | `check_duplicate()` RPC checks email / phone / team name server-side |
| Team pass | Stored on-device; **"Find my pass"** retrieves it on any device by Registration ID |
| Team approval | Admin approves a team and adds its WhatsApp group link; it appears on the registered team's pass |
| Secure team invites | Signed links (SHA-256 integrity + 6-char code, 72h expiry, revocable) — leader confirms every join |
| Admin login | Supabase Auth (email + password) + `admins` table gate via `am_i_admin()` |
| Admin panel | Create teams, approve registrations with WhatsApp access, add/remove members, delete teams, export CSV — all enforced by RLS |
| Scanner panel | Mobile-only attendance: mark attendance by Registration ID and export attendance CSV — scanners cannot create or approve teams |
| Local fallback | Without env vars, everything runs on localStorage (single device) |

## Security notes

- The **anon key is safe to ship** in the browser — Row Level Security is the real guard.
  Never expose the `service_role` key in frontend code.
- Registration IDs act as credentials for pass lookup — treat them like passwords.
- Invite links never contain the leader's personal contact details (email, phone, college); they carry only the team ID, team name, seats taken, expiry, invite code, and integrity hash.
- Admin accounts are created manually in the dashboard; public sign-up stays disabled.

## Tests

```bash
npx tsx tests/teamJoin.test.ts   # 32 protocol/security tests
npm run build                    # TypeScript + production build
```
