# MerQato Align

End-to-end encrypted Q&A alignment workspace and proposal tracker by MerQato Digital
for founders, partners, and remote teams.

Live: https://partners.merqato.digital

## Stack

- React 19 + TypeScript + Vite + Tailwind CSS 4
- Optional Express server (`server.ts`) for AI question drafting (OpenRouter),
  Neon PostgreSQL vault sync, and Cloudflare sync
- Client-side AES-GCM-256 encrypted vault (zero-knowledge; the server only ever
  stores ciphertext)

## Local development

```bash
npm install --legacy-peer-deps
npm run dev        # Express + Vite middleware on http://localhost:3000
```

`--legacy-peer-deps` is required because of a peer dependency conflict between
`vite@8`, `@tailwindcss/vite`, and the `esbuild` version pulled in by `tsx`.

## Build

```bash
npm run build      # outputs static site to dist/
```

## Deploy (Cloudflare Worker + KV)

No VPS or long-running server is needed. One Worker serves the built SPA and
the `/api/*` routes: `worker/index.js` handles encrypted vault sync, and
static assets come from `dist/` via the `ASSETS` binding. Encrypted blobs are
stored in the `VAULT_KV` KV namespace.

```bash
npm run build
npx wrangler deploy
```

Requirements: Wrangler authenticated to the MerQato Digital Cloudflare account
(`npx wrangler login`) and the `merqato.digital` zone on that account.

## Partner sharing workflow

The vault API only stores ciphertext, so every partner needs the same
workspace code and workspace passphrase:

1. On one device, open **Admin settings → Cross-Device Workspace** and set a
   workspace passphrase.
2. Copy the workspace code and send it with the passphrase to your partner.
3. On the other device, open the site, enter the home access code, and choose
   **Already have a workspace on another device?** in onboarding.
4. Enter the workspace code and passphrase once. The app then pulls the latest
   copy on open and pushes changes automatically.

Caveat: sync is last-write-wins. If two devices edit at the exact same moment,
the later save replaces the earlier one.

Without a shared workspace, import/export of `.merqato.enc` packages still
merges proposals manually.

## Integration status

| Capability | Status |
| --- | --- |
| Landing page / Q&A workspace / encrypted local vault | Deployed (static) |
| Custom domain `partners.merqato.digital` | Deployed |
| Cloudflare vault sync (`/api/storage/cloudflare/*`) | Deployed (Workers KV `VAULT_KV`) |
| AI question drafting (`/api/openrouter/*`) | Not deployed (needs a Worker function + `OPENROUTER_API_KEY`) |
| Neon vault sync (`/api/storage/neon/*`) | Not deployed (needs `NEON_DATABASE_URL`) |

AI drafting is optional; the app remains usable without it.
Passkeys and the encrypted vault are origin-bound, so data created on another
origin (for example `localhost:3000`) does not automatically appear on the
deployed domain.
