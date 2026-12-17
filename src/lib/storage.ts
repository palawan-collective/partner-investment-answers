import type {
  EncryptedVaultEnvelope,
  StoredUserSummary,
  WorkspaceVaultData,
} from '../types/app';
import { decryptVaultData, encryptVaultData } from './crypto';

const DB_NAME = 'merqato_align_e2ee_db';
const STORE_NAME = 'vaults';
const LEGACY_VAULT_RECORD_KEY = 'primary_vault';
const FALLBACK_LS_KEY = 'merqato_align_e2ee_fallback';
const THEME_LS_KEY = 'merqato_align_theme';
const ACTIVE_USER_LS_KEY = 'merqato_align_active_user_id';
const USERS_DIR_LS_KEY = 'merqato_align_users_dir';
const DEVICE_KEY_PREFIX = 'merqato_align_device_key_';
const LEGACY_DEVICE_KEY_LS = 'merqato_align_device_key';

function vaultRecordKeyForUser(userId: string): string {
  return `vault_user_${userId}`;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

async function idbPut(key: string, value: EncryptedVaultEnvelope): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem(`${FALLBACK_LS_KEY}_${key}`, JSON.stringify(value));
  }
}

async function idbGet(key: string): Promise<EncryptedVaultEnvelope | null> {
  try {
    const db = await openVaultDb();
    const result = await new Promise<EncryptedVaultEnvelope | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as EncryptedVaultEnvelope) || null);
      req.onerror = () => reject(req.error);
    });
    if (result) return result;
  } catch {
    // Fallback below
  }

  const raw =
    localStorage.getItem(`${FALLBACK_LS_KEY}_${key}`) ||
    (key === LEGACY_VAULT_RECORD_KEY ? localStorage.getItem(FALLBACK_LS_KEY) : null);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as EncryptedVaultEnvelope;
  } catch {
    return null;
  }
}

export function getActiveUserId(): string | null {
  return localStorage.getItem(ACTIVE_USER_LS_KEY);
}

export function setActiveUserId(userId: string | null): void {
  if (userId) {
    localStorage.setItem(ACTIVE_USER_LS_KEY, userId);
  } else {
    localStorage.removeItem(ACTIVE_USER_LS_KEY);
  }
}

export function getStoredUsersDirectory(): StoredUserSummary[] {
  const raw = localStorage.getItem(USERS_DIR_LS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUserSummary[]) : [];
  } catch {
    return [];
  }
}

export function upsertStoredUserSummary(summary: StoredUserSummary): void {
  const existing = getStoredUsersDirectory().filter((u) => u.userId !== summary.userId);
  localStorage.setItem(USERS_DIR_LS_KEY, JSON.stringify([summary, ...existing]));
}

export async function saveEncryptedEnvelope(
  envelope: EncryptedVaultEnvelope,
  userId?: string
): Promise<void> {
  const key = userId ? vaultRecordKeyForUser(userId) : LEGACY_VAULT_RECORD_KEY;
  await idbPut(key, envelope);
  if (userId) {
    setActiveUserId(userId);
  }
}

export async function loadEncryptedEnvelope(
  userId?: string
): Promise<EncryptedVaultEnvelope | null> {
  if (userId) {
    return idbGet(vaultRecordKeyForUser(userId));
  }
  const activeId = getActiveUserId();
  if (activeId) {
    const activeEnv = await idbGet(vaultRecordKeyForUser(activeId));
    if (activeEnv) return activeEnv;
  }
  // Legacy single-vault fallback only when no userId/activeId exists
  return idbGet(LEGACY_VAULT_RECORD_KEY);
}

export async function clearVaultStorage(userId?: string): Promise<void> {
  const targetKey = userId ? vaultRecordKeyForUser(userId) : LEGACY_VAULT_RECORD_KEY;
  localStorage.removeItem(`${FALLBACK_LS_KEY}_${targetKey}`);
  if (!userId) {
    localStorage.removeItem(FALLBACK_LS_KEY);
    localStorage.removeItem(ACTIVE_USER_LS_KEY);
  } else if (getActiveUserId() === userId) {
    localStorage.removeItem(ACTIVE_USER_LS_KEY);
  }
  if (userId) {
    const remaining = getStoredUsersDirectory().filter((u) => u.userId !== userId);
    localStorage.setItem(USERS_DIR_LS_KEY, JSON.stringify(remaining));
  }
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(targetKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function saveWorkspaceEncrypted(
  data: WorkspaceVaultData,
  passphrase: string
): Promise<EncryptedVaultEnvelope> {
  const envelope = await encryptVaultData(data, passphrase, data.profile.vaultId);
  envelope.userId = data.profile.id;
  await saveEncryptedEnvelope(envelope, data.profile.id);
  upsertStoredUserSummary({
    userId: data.profile.id,
    name: data.profile.name,
    role: data.profile.role,
    locationLabel: data.profile.locationLabel,
    vaultId: data.profile.vaultId,
    updatedAt: envelope.updatedAt,
  });
  return envelope;
}

export async function unlockWorkspaceEncrypted(
  passphrase: string,
  userId?: string
): Promise<WorkspaceVaultData> {
  const envelope = await loadEncryptedEnvelope(userId);
  if (!envelope) {
    throw new Error('No encrypted vault found for this user.');
  }
  return decryptVaultData<WorkspaceVaultData>(envelope, passphrase);
}

export function getSavedTheme(): 'light' | 'dark' {
  const saved = localStorage.getItem(THEME_LS_KEY);
  return saved === 'dark' ? 'dark' : 'light';
}

export function persistTheme(theme: 'light' | 'dark'): void {
  localStorage.setItem(THEME_LS_KEY, theme);
  if (typeof document !== 'undefined') {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }
}

export function getOrCreateAutoDeviceKey(userId?: string): string {
  const lsKey = userId ? `${DEVICE_KEY_PREFIX}${userId}` : LEGACY_DEVICE_KEY_LS;
  const existing = localStorage.getItem(lsKey);
  if (existing && existing.length >= 16) {
    return existing;
  }
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(lsKey, key);
  return key;
}

export function getAutoDeviceKeyIfPresent(userId?: string): string | null {
  if (userId) {
    return localStorage.getItem(`${DEVICE_KEY_PREFIX}${userId}`);
  }
  return localStorage.getItem(LEGACY_DEVICE_KEY_LS);
}

export function clearAutoDeviceKey(userId?: string): void {
  if (userId) {
    localStorage.removeItem(`${DEVICE_KEY_PREFIX}${userId}`);
  } else {
    localStorage.removeItem(LEGACY_DEVICE_KEY_LS);
  }
}
