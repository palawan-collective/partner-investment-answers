import type { ActivityNotification, Proposal, UserRole } from '../types/app';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface ServerWorkspace {
  proposals: Proposal[];
  notifications: ActivityNotification[];
  updatedAt?: string;
  updatedBy?: string;
}

const TOKEN_KEY = 'mq_server_token';

export function getServerToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setServerToken(token: string | null, remember = true) {
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    if (token) {
      (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
    }
  } catch {
    // Storage unavailable; the session just won't be remembered.
  }
}

async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T> {
  const res = await fetch(path, {
    method: options.method || 'GET',
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status}).`;
    const error = new Error(message) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as T;
}

export function registerAccount(input: { name: string; email: string; password: string }) {
  return api<{ token: string; user: AuthUser }>('/api/auth/register', {
    method: 'POST',
    body: input,
  });
}

export function loginAccount(input: { email: string; password: string }) {
  return api<{ token: string; user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: input,
  });
}

export function fetchMe(token: string) {
  return api<{ user: AuthUser }>('/api/auth/me', { token });
}

export function logoutAccount(token: string) {
  return api<{ ok: boolean }>('/api/auth/logout', { method: 'POST', token });
}

export function fetchWorkspace(token: string) {
  return api<{ workspace: ServerWorkspace | null }>('/api/workspace', { token });
}

export function saveWorkspace(
  token: string,
  workspace: { proposals: Proposal[]; notifications: ActivityNotification[] }
) {
  return api<{ ok: boolean; updatedAt: string }>('/api/workspace', {
    method: 'PUT',
    token,
    body: workspace,
  });
}

export function fetchUsers(token: string) {
  return api<{ users: AuthUser[] }>('/api/auth/users', { token });
}

export function createUser(
  token: string,
  input: { name: string; email: string; password: string }
) {
  return api<{ user: AuthUser }>('/api/auth/users', { method: 'POST', token, body: input });
}
