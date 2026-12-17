// Cloudflare Worker: serves the built SPA and the encrypted vault sync API.
// The vault API only ever stores client-side encrypted ciphertext blobs.

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
};

const MAX_PAYLOAD_BYTES = 20 * 1024 * 1024; // KV value limit is 25 MiB

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/health' && request.method === 'GET') {
      return json({
        ok: true,
        openRouterConfigured: false,
        neonConfigured: false,
        cloudflareConfigured: true,
        allowedModels: [],
      });
    }

    if (pathname === '/api/storage/cloudflare/push' && request.method === 'POST') {
      const raw = await request.text();
      if (raw.length > MAX_PAYLOAD_BYTES) {
        return json({ error: 'Encrypted vault payload is too large (max 20 MB).' }, 413);
      }
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return json({ error: 'Invalid JSON body.' }, 400);
      }
      const vaultId = typeof body?.vaultId === 'string' ? body.vaultId.trim() : '';
      const ciphertext = typeof body?.ciphertext === 'string' ? body.ciphertext : '';
      const iv = typeof body?.iv === 'string' ? body.iv : '';
      const salt = typeof body?.salt === 'string' ? body.salt : '';
      if (!vaultId || !ciphertext || !iv || !salt) {
        return json({ error: 'Missing encrypted vault payload fields.' }, 400);
      }
      if (vaultId.length > 128) {
        return json({ error: 'Invalid vault ID.' }, 400);
      }
      const updatedAt = new Date().toISOString();
      await env.VAULT_KV.put(
        `vault:${vaultId}`,
        JSON.stringify({ vault_id: vaultId, ciphertext, iv, salt, updated_at: updatedAt })
      );
      return json({ ok: true, syncedAt: updatedAt });
    }

    const pullMatch = pathname.match(/^\/api\/storage\/cloudflare\/pull\/([^/]+)$/);
    if (pullMatch && request.method === 'GET') {
      const vaultId = decodeURIComponent(pullMatch[1]);
      const stored = await env.VAULT_KV.get(`vault:${vaultId}`);
      if (!stored) {
        return json({ error: 'No encrypted vault found for this ID on Cloudflare.' }, 404);
      }
      try {
        return json({ ok: true, vault: JSON.parse(stored) });
      } catch {
        return json({ error: 'Stored vault payload is unreadable.' }, 500);
      }
    }

    if (pathname.startsWith('/api/')) {
      return json({ error: `API route not found: ${request.method} ${pathname}` }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
