# MerQato Align

Partner Q&A alignment workspace and proposal tracker by MerQato Digital for
founders, partners, and remote teams.

Live: https://partners.merqato.digital

## Stack

- React 19 + TypeScript + Vite + Tailwind CSS 4
- Cloudflare Worker (`worker/index.js`) serving the built SPA, email/password
  accounts, and the shared workspace API
- Cloudflare Workers KV (`VAULT_KV`) for accounts, sessions, and workspace data
- Legacy: client-side AES-GCM-256 encrypted vaults (kept for migration/import)

## Accounts and access

- The first account created on the site becomes the **Admin**.
- The Admin adds partners under **Admin (footer) → Team** by setting their name,
  email, and a temporary password.
- Everyone signs in at the same site with email + password. There is no email
  verification; **Remember me on this device** keeps the session for 30 days.
- All accounts share one workspace: proposals, answers, comments, and approvals
  are saved to Cloudflare KV automatically after edits.
- A legacy local vault on a device is merged into the shared workspace the
  first time an account signs in there.

## Local development

```bash
npm install --legacy-peer-deps
npm run dev        # Express + Vite middleware on http://localhost:3000
```

For the full account/workspace API locally, run the Worker instead:

```bash
npm run build
npx wrangler dev   # Worker + local KV on http://localhost:8787
```

`--legacy-peer-deps` is required because of a peer dependency conflict between
`vite@8`, `@tailwindcss/vite`, and the `esbuild` version pulled in by `tsx`.

## Build

```bash
npm run build      # outputs static site to dist/
```

## Deploy (Cloudflare Worker + KV)

No VPS or long-running server is needed. One Worker serves the built SPA and
the `/api/*` routes; static assets come from `dist/` via the `ASSETS` binding
and data lives in the `VAULT_KV` KV namespace.

```bash
npm run build
npx wrangler deploy
```

Requirements: Wrangler authenticated to the MerQato Digital Cloudflare account
(`npx wrangler login`) and the `merqato.digital` zone on that account.

## Integration status

| Capability | Status |
| --- | --- |
| Email/password accounts + shared workspace | Deployed (Worker + KV) |
| Auto-save of answers, comments, approvals | Deployed |
| Custom domain `partners.merqato.digital` | Deployed |
| Legacy encrypted vault sync (`/api/storage/cloudflare/*`) | Deployed (migration only) |
| AI question drafting (`/api/openrouter/*`) | Not deployed (needs `OPENROUTER_API_KEY`) |
| Neon vault sync (`/api/storage/neon/*`) | Not deployed (needs `NEON_DATABASE_URL`) |

AI drafting is optional; the app remains usable without it.
