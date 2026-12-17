import type { EncryptedVaultEnvelope } from '../types/app';

// Client helpers for the encrypted vault sync API served by worker/index.js.
// The server only ever receives ciphertext; encryption/decryption stays here.

export async function pullRemoteEnvelope(
  vaultId: string
): Promise<EncryptedVaultEnvelope | null> {
  const res = await fetch(`/api/storage/cloudflare/pull/${encodeURIComponent(vaultId)}`, {
    headers: { accept: 'application/json' },
  });
  if (res.status === 404) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error((data && data.error) || `Cloudflare pull failed (${res.status}).`);
  }
  const vault = data?.vault;
  if (!vault || !vault.ciphertext || !vault.salt || !vault.iv) return null;
  return {
    version: 1,
    vaultId: vault.vault_id || vault.vaultId || vaultId,
    algorithm: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    salt: vault.salt,
    iv: vault.iv,
    ciphertext: vault.ciphertext,
    updatedAt: vault.updated_at || vault.updatedAt || new Date().toISOString(),
  };
}

export async function pushRemoteEnvelope(
  envelope: EncryptedVaultEnvelope
): Promise<string> {
  const res = await fetch('/api/storage/cloudflare/push', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      vaultId: envelope.vaultId,
      ciphertext: envelope.ciphertext,
      iv: envelope.iv,
      salt: envelope.salt,
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error((data && data.error) || `Cloudflare push failed (${res.status}).`);
  }
  return data?.syncedAt || new Date().toISOString();
}
