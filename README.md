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

The vault API only stores ciphertext, so every partner needs the same vault
ID and passphrase to read the shared workspace:

1. One partner creates the workspace and sets a vault passphrase.
2. Export the encrypted vault (`.merqato.enc`) and send it to the partner.
3. The partner imports it on the lock screen with the same passphrase.
4. Both can now use **Admin settings → Cloudflare Free Account Sync → Push /
   Pull** to exchange updates through the deployed KV store.

Without a shared vault, import/export of packages still merges proposals
manually.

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
