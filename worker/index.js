// Cloudflare Worker: serves the built SPA, handles email/password accounts
// and the shared workspace, and keeps the legacy encrypted vault sync API.

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
};

const MAX_PAYLOAD_BYTES = 20 * 1024 * 1024; // KV value limit is 25 MiB
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const PBKDF2_ITERATIONS = 12000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function randomHex(bytes = 16) {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function hashPassword(password, saltHex) {
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    keyMaterial,
    256
  );
  return { hash: bytesToHex(new Uint8Array(bits)), salt: bytesToHex(salt) };
}

async function getUser(env, email) {
  return env.VAULT_KV.get(`user:${String(email).toLowerCase()}`, 'json');
}

async function putUser(env, user) {
  await env.VAULT_KV.put(`user:${user.email.toLowerCase()}`, JSON.stringify(user));
}

async function createSession(env, email) {
  const token = randomHex(32);
  await env.VAULT_KV.put(
    `session:${token}`,
    JSON.stringify({ email: email.toLowerCase(), createdAt: new Date().toISOString() }),
    { expirationTtl: SESSION_TTL_SECONDS }
  );
  return token;
}

async function getSessionUser(request, env) {
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return { error: json({ error: 'Sign in required.' }, 401) };
  const session = await env.VAULT_KV.get(`session:${token}`, 'json');
  if (!session) return { error: json({ error: 'Session expired. Sign in again.' }, 401) };
  const user = await getUser(env, session.email);
  if (!user) return { error: json({ error: 'Account not found.' }, 401) };
  return { user, token };
}

function publicUser(user) {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

async function readJsonBody(request) {
  const raw = await request.text();
  if (raw.length > MAX_PAYLOAD_BYTES) {
    const err = new Error('Payload too large.');
    err.status = 413;
    throw err;
  }
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error('Invalid JSON body.');
    err.status = 400;
    throw err;
  }
}

function bodyError(err) {
  return json({ error: err instanceof Error ? err.message : 'Invalid request.' }, err?.status || 400);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

    // ---- Accounts ----
    if (pathname === '/api/auth/register' && request.method === 'POST') {
      let body;
      try {
        body = await readJsonBody(request);
      } catch (err) {
        return bodyError(err);
      }
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body?.password === 'string' ? body.password : '';
      const name = typeof body?.name === 'string' ? body.name.trim() : '';
      if (!EMAIL_RE.test(email)) return json({ error: 'Enter a valid email address.' }, 400);
      if (password.length < 6) return json({ error: 'Password must be at least 6 characters.' }, 400);
      if (name.length < 2) return json({ error: 'Enter your name.' }, 400);
      if (await getUser(env, email)) {
        return json({ error: 'An account with this email already exists. Sign in instead.' }, 409);
      }
      const existing = await env.VAULT_KV.list({ prefix: 'user:', limit: 1 });
      if (existing.keys.length > 0) {
        return json(
          { error: 'This site already has an admin. Ask the admin to create your account.' },
          403
        );
      }
      const { hash, salt } = await hashPassword(password);
      const user = {
        id: `usr_${randomHex(6)}`,
        email,
        name,
        role: 'Admin',
        passwordHash: hash,
        salt,
        createdAt: new Date().toISOString(),
      };
      await putUser(env, user);
      const token = await createSession(env, email);
      return json({ token, user: publicUser(user) });
    }

    if (pathname === '/api/auth/login' && request.method === 'POST') {
      let body;
      try {
        body = await readJsonBody(request);
      } catch (err) {
        return bodyError(err);
      }
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body?.password === 'string' ? body.password : '';
      const user = await getUser(env, email);
      if (!user) return json({ error: 'Email or password is incorrect.' }, 401);
      const { hash } = await hashPassword(password, user.salt);
      if (hash !== user.passwordHash) {
        return json({ error: 'Email or password is incorrect.' }, 401);
      }
      const token = await createSession(env, email);
      return json({ token, user: publicUser(user) });
    }

    if (pathname === '/api/auth/me' && request.method === 'GET') {
      const auth = await getSessionUser(request, env);
      if (auth.error) return auth.error;
      return json({ user: publicUser(auth.user) });
    }

    if (pathname === '/api/auth/logout' && request.method === 'POST') {
      const auth = await getSessionUser(request, env);
      if (!auth.error) await env.VAULT_KV.delete(`session:${auth.token}`);
      return json({ ok: true });
    }

    if (pathname === '/api/auth/users' && request.method === 'GET') {
      const auth = await getSessionUser(request, env);
      if (auth.error) return auth.error;
      const list = await env.VAULT_KV.list({ prefix: 'user:' });
      const users = [];
      for (const key of list.keys) {
        const u = await env.VAULT_KV.get(key.name, 'json');
        if (u) users.push(publicUser(u));
      }
      users.sort((a, b) => a.name.localeCompare(b.name));
      return json({ users });
    }

    if (pathname === '/api/auth/users' && request.method === 'POST') {
      const auth = await getSessionUser(request, env);
      if (auth.error) return auth.error;
      if (auth.user.role !== 'Admin') {
        return json({ error: 'Only the admin can add team members.' }, 403);
      }
      let body;
      try {
        body = await readJsonBody(request);
      } catch (err) {
        return bodyError(err);
      }
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body?.password === 'string' ? body.password : '';
      const name = typeof body?.name === 'string' ? body.name.trim() : '';
      if (!EMAIL_RE.test(email)) return json({ error: 'Enter a valid email address.' }, 400);
      if (password.length < 6) return json({ error: 'Password must be at least 6 characters.' }, 400);
      if (name.length < 2) return json({ error: "Enter the person's name." }, 400);
      if (await getUser(env, email)) {
        return json({ error: 'An account with this email already exists.' }, 409);
      }
      const { hash, salt } = await hashPassword(password);
      const user = {
        id: `usr_${randomHex(6)}`,
        email,
        name,
        role: 'Partner',
        passwordHash: hash,
        salt,
        createdAt: new Date().toISOString(),
      };
      await putUser(env, user);
      return json({ user: publicUser(user) });
    }

    // ---- Shared workspace ----
    if (pathname === '/api/workspace' && request.method === 'GET') {
      const auth = await getSessionUser(request, env);
      if (auth.error) return auth.error;
      const workspace = await env.VAULT_KV.get('workspace:main', 'json');
      return json({ workspace: workspace || null });
    }

    if (pathname === '/api/workspace' && request.method === 'PUT') {
      const auth = await getSessionUser(request, env);
      if (auth.error) return auth.error;
      let body;
      try {
        body = await readJsonBody(request);
      } catch (err) {
        return bodyError(err);
      }
      const proposals = Array.isArray(body?.proposals) ? body.proposals : null;
      const notifications = Array.isArray(body?.notifications) ? body.notifications : [];
      if (!proposals) return json({ error: 'Missing proposals.' }, 400);
      const updatedAt = new Date().toISOString();
      await env.VAULT_KV.put(
        'workspace:main',
        JSON.stringify({ proposals, notifications, updatedAt, updatedBy: auth.user.name })
      );
      return json({ ok: true, updatedAt });
    }

    // ---- Legacy encrypted vault sync ----
    if (pathname === '/api/storage/cloudflare/push' && request.method === 'POST') {
      let body;
      try {
        body = await readJsonBody(request);
      } catch (err) {
        return bodyError(err);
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
