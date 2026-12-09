# FreelanceHub

A merit-based freelancing marketplace: freelancers prove skill through verified email, skill
assessments, an AI interview and portfolio evidence before clients see their rating.

- **Frontend:** React 19 + Vite + Tailwind (installable PWA)
- **Backend:** Express API in the same repo (`server/`), served by `server.ts` locally and by
  `api/*.ts` serverless functions on Vercel
- **Storage:** PostgreSQL when `POSTGRES_URL` (or `DATABASE_URL`) is set, otherwise a shared Vercel
  Blob snapshot when `BLOB_READ_WRITE_TOKEN` is set, otherwise a local JSON snapshot in `.data/`
- **AI:** Gemini for interview grading (local rubric fallback when no key is set)
- **Email:** Resend HTTPS API for verification codes

## Local development

```bash
npm install
cp .env.example .env      # then fill in the values you need
npm run dev               # http://localhost:3000 (Vite + API on the same port)
```

Other scripts: `npm run build` (production bundle), `npm start` (production server, needs
`NODE_ENV=production`), `npm run lint` (`tsc --noEmit`), `npm run export` (CSV/JSON backup of
users, projects, reports and audit logs into `.data/exports/`).

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `POSTGRES_URL` | Production | PostgreSQL connection string (`postgres://…`, e.g. Neon, Supabase, Railway, RDS). `DATABASE_URL` is accepted as an alias. Tables are created automatically on first connect. Without it the app uses `.data/freelancehub.json`, which is lost on redeploy on serverless hosts. |
| `JWT_SECRET` | Production | Session token signing key, **at least 16 characters**. Shorter or missing means a random per-boot secret, so users are logged out on every restart. |
| `ADMIN_PASSCODE` | Recommended | Admin console passcode. If empty, the first visitor claims a passcode (min 8 chars) through the admin claim screen and it is stored in the database. |
| `GEMINI_API_KEY` | Optional | Grades the AI interview. Without it, answers are scored by the local rubric instead. |
| `CORS_ORIGIN` | Recommended | Comma-separated allowed browser origins (or `*`). Set it to your deployed URL, e.g. `https://freelancer.vercel.app`. |
| `APP_URL` | Recommended | Public base URL used in verification email links. Defaults to `http://localhost:3000`. |
| `RESEND_API_KEY` | Required for signup | Sends the 6-digit email verification code (15-minute expiry). Requires `EMAIL_FROM` too. Without both, signup is refused instead of letting an unverified address through. |
| `EMAIL_FROM` | With Resend | Verified sender, e.g. `FreelanceHub <no-reply@yourdomain.com>`. |
| `VITE_API_BASE_URL` | Split hosting only | API origin when the frontend is hosted separately from the API. Leave empty when one server serves both. |

`HOST` and `PORT` only affect the local server process; hosts inject `PORT` themselves.

## Deploy (Vercel + PostgreSQL)

### 1. Database (Postgres)

1. Create a free PostgreSQL database (Neon, Supabase, Railway, Render, or any hosted Postgres).
2. Copy its connection string (`postgres://user:password@host/db?sslmode=require`). URL-encode any
   special characters in the password.
3. Set it as `POSTGRES_URL` (or `DATABASE_URL`) in the app environment. The app creates the
   `freelancehub_snapshots` and `freelancehub_uploads` tables itself on first connect.

### 2. Hosting (Vercel)

1. Push this repo to GitHub, then **Add New → Project** at https://vercel.com/new and import it.
   `vercel.json` already sets the build command (`npm run build`), output directory (`dist`) and
   the SPA rewrite, so no dashboard build overrides are needed.
2. Before the first deploy, add the environment variables above (Production **and** Preview):
   `POSTGRES_URL`, `JWT_SECRET`, `ADMIN_PASSCODE`, `GEMINI_API_KEY`, `CORS_ORIGIN`, `APP_URL`,
   and optionally `RESEND_API_KEY` + `EMAIL_FROM`.
3. Deploy. The API is served from `/api/*` (`api/[...path].ts`) and the SPA from `dist`.
4. Set `CORS_ORIGIN` and `APP_URL` to the final `https://<project>.vercel.app` domain (or custom
   domain) and redeploy so email links and CORS match the live origin.
5. Check `https://<your-domain>/api/health` returns `200`, then sign up once and confirm the
   account appears in the admin console.

CLI alternative, if you prefer:

```bash
npx vercel login
npx vercel --prod        # first run links the project and asks for the same env vars
```

### Notes

- Uploads and the JSON snapshot are stored in PostgreSQL when `POSTGRES_URL` is reachable; on
  Vercel the local filesystem is `/tmp` and is cleared between deployments, so PostgreSQL is
  required for persistent data.
- Verification emails need a verified Resend domain; until then only the development preview code
  path works.
- `.env` is git-ignored. Keep secrets in `.env` locally and in Vercel's environment variables in
  production — never in the repo.
