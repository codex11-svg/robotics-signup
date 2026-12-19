# Deployment Guide — Robotics Workshop Registration Site

**Stack:** React + Vite + Tailwind (frontend) • Supabase (Auth + Postgres) • Vercel (hosting)

The site works **without** Supabase (localStorage demo mode). Connect Supabase to make
registrations shared across devices and to secure the admin panel with a real login.

The Supabase project and database schema are already set up for this app:

- Project: `robotics-workshop-registration` (`veegzbrwdnrozsahckga`)
- Region: Mumbai (`ap-south-1`)
- Dashboard: <https://supabase.com/dashboard/project/veegzbrwdnrozsahckga>
- Local credentials are in `.env.local` (ignored by Git).
- Vercel project: `robotics-workshop-registration`; its Supabase environment
  variables are configured for Production, Preview, and Development.
- Local Vercel project linking is in `.vercel/project.json` (ignored by Git).

---

## Step 1 — Supabase database (already configured)

The schema in [`supabase/schema.sql`](./supabase/schema.sql) has been applied to the
project. It creates the `teams`, `members`, and `admins` tables, Row Level Security
policies, and registration RPC functions.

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

## Step 3 — Connect the frontend

The local `.env.local` and Vercel project are already configured with both variables.
The publishable key is intended for browser use and is restricted by the database's
Row Level Security; never use a `service_role` key here.

## Step 4 — Deploy on Vercel

```bash
npm run build        # verify the production build
```

The Vercel project is configured for **Vite** (`npm run build`, output directory
`dist`) with public access enabled. This workspace has no Git remote, so automatic
Git deployments are not linked yet. To deploy directly from this workspace, authenticate
the Vercel CLI with `npx vercel login`, then run `npx vercel --prod`; the local project
link is already set. Alternatively, connect the project to the repository in Vercel
to deploy automatically on pushes. The included `vercel.json` handles SPA routing.

---

## How it works

| Feature | Behavior |
|---|---|
| Public registration | Anyone can register — `INSERT` is allowed, reads are locked down by RLS |
| Duplicate prevention | `check_duplicate()` RPC checks email / phone / team name server-side |
| Team pass | Stored on-device; **"Find my pass"** retrieves it on any device by Registration ID |
| Secure team invites | Signed links (SHA-256 integrity + 6-char code, 72h expiry, revocable) — leader confirms every join |
| Admin login | Supabase Auth (email + password) + `admins` table gate via `am_i_admin()` |
| Admin panel | Create teams, add/remove members, delete teams, export CSV — all enforced by RLS |
| Local fallback | Without env vars, everything runs on localStorage (single device) |

## Security notes

- The **anon key is safe to ship** in the browser — Row Level Security is the real guard.
  Never expose the `service_role` key in frontend code.
- Registration IDs act as credentials for pass lookup — treat them like passwords.
- Invite links never contain the Registration ID or leader's personal details.
- Admin accounts are created manually in the dashboard; public sign-up stays disabled.

## Tests

```bash
npx tsx tests/teamJoin.test.ts   # 32 protocol/security tests
npm run build                    # TypeScript + production build
```
