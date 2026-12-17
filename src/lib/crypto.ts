import type { EncryptedVaultEnvelope } from '../types/app';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(passphrase: string, saltBytes: Uint8Array): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes as unknown as BufferSource,
      iterations: 150000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVaultData<T>(
  data: T,
  passphrase: string,
  vaultId: string
): Promise<EncryptedVaultEnvelope> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const plaintext = textEncoder.encode(JSON.stringify(data));

  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    plaintext as unknown as BufferSource
  );

  return {
    version: 1,
    vaultId,
    algorithm: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encryptedBuffer)),
    updatedAt: new Date().toISOString(),
  };
}

export async function decryptVaultData<T>(
  envelope: EncryptedVaultEnvelope,
  passphrase: string
): Promise<T> {
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  const key = await deriveAesKey(passphrase, salt);

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    ciphertext as unknown as BufferSource
  );

  const json = textDecoder.decode(decryptedBuffer);
  return JSON.parse(json) as T;
}

export function generateRecoveryPassphrase(): string {
  const words = [
    'palawan', 'crimson', 'paper', 'ochre', 'slate', 'sand',
    'island', 'studio', 'anchor', 'harbor', 'coral', 'ridge',
    'timber', 'beacon', 'compass', 'vault', 'ledger', 'summit',
  ];
  const randomBytes = crypto.getRandomValues(new Uint8Array(4));
  const picked = Array.from(randomBytes).map((b) => words[b % words.length]);
  const suffix = (crypto.getRandomValues(new Uint16Array(1))[0] % 9000) + 1000;
  return `${picked.join('-')}-${suffix}`;
}

export function generateVaultId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return 'mq_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
