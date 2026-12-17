import React, { useState } from 'react';
import {
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  KeyRound,
  Link2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { ServerCapabilities, StorageBackend, WorkspaceVaultData } from '../types/app';
import { formatDateTime } from '../lib/format';

interface AdminSettingsModalProps {
  vaultData: WorkspaceVaultData;
  capabilities: ServerCapabilities | null;
  hasCustomLock: boolean;
  onClose: () => void;
  onChangeStorageBackend: (backend: StorageBackend) => void;
  onSetCustomLockPassphrase: (passphrase: string) => Promise<void>;
  onClearCustomLock: () => Promise<void>;
  onExportEncrypted: () => Promise<void>;
  onImportPackage: (file: File) => Promise<void>;
  onPushRemote: (target: 'neon' | 'cloudflare') => Promise<string>;
  onPullRemote: (target: 'neon' | 'cloudflare') => Promise<string>;
  onSetSyncPassphrase: (passphrase: string) => void;
  syncStatusLabel?: string;
  onLockVault: () => void;
  onReopenOnboarding: () => void;
}

export const AdminSettingsModal: React.FC<AdminSettingsModalProps> = ({
  vaultData,
  capabilities,
  hasCustomLock,
  onClose,
  onChangeStorageBackend,
  onSetCustomLockPassphrase,
  onClearCustomLock,
  onExportEncrypted,
  onImportPackage,
  onPushRemote,
  onPullRemote,
  onSetSyncPassphrase,
  syncStatusLabel,
  onLockVault,
  onReopenOnboarding,
}) => {
  const [newPass, setNewPass] = useState('');
  const [syncPass, setSyncPass] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSaveSyncPass = (e: React.FormEvent) => {
    e.preventDefault();
    if (syncPass.trim().length < 6) {
      setStatusMsg('Workspace passphrase must be at least 6 characters.');
      return;
    }
    onSetSyncPassphrase(syncPass.trim());
    setSyncPass('');
    setStatusMsg('Workspace passphrase saved. Cross-device sync starts automatically.');
  };

  const handleSavePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.trim().length < 6) {
      setStatusMsg('Passphrase must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      await onSetCustomLockPassphrase(newPass.trim());
      setNewPass('');
      setStatusMsg('Custom E2EE lock passphrase enabled.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to update passphrase.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMsg('');
    try {
      await onImportPackage(file);
      setStatusMsg(`Imported ${file.name} into workspace.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const runSync = async (fn: () => Promise<string>) => {
    setBusy(true);
    setStatusMsg('');
    try {
      const msg = await fn();
      setStatusMsg(msg);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-6 space-y-6 my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E2D9CB] dark:border-[#3B424B] pb-4">
          <div>
            <p className="text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]">
              Hidden Admin Settings · Not Shown to Partners
            </p>
            <h2 className="font-display-condensed text-2xl flex items-center gap-2 mt-1">
              <ShieldCheck className="h-5 w-5 text-[#B60212]" />
              <span>Encryption, Storage Backend &amp; Sync Controls</span>
            </h2>
            <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
              Vault ID <span className="font-mono-tabular">{vaultData.profile.vaultId}</span> · AES-256-GCM
              {vaultData.lastSyncedAt ? ` · Last Synced ${formatDateTime(vaultData.lastSyncedAt)}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin settings"
            className="rounded p-1.5 text-[#4A4E54] hover:text-[#B60212]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Storage Backend Selector */}
        <div>
          <h3 className="text-xs font-bold mb-2">Where Encrypted Data Lives</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                id: 'local-e2ee' as StorageBackend,
                title: 'Local E2EE Vault',
                desc: '100% browser IndexedDB. Zero external server.',
                status: 'Active on Device',
              },
              {
                id: 'neon-e2ee' as StorageBackend,
                title: 'Neon Free Plan',
                desc: 'Encrypted ciphertext rows in Neon PostgreSQL.',
                status: capabilities?.neonConfigured ? 'Configured' : 'Set NEON_DATABASE_URL',
              },
              {
                id: 'cloudflare-e2ee' as StorageBackend,
                title: 'Cloudflare Free Account',
                desc: 'Encrypted blobs via Workers / KV.',
                status: capabilities?.cloudflareConfigured ? 'Configured' : 'Set CLOUDFLARE_SYNC_URL',
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeStorageBackend(opt.id)}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  vaultData.profile.storageBackend === opt.id
                    ? 'border-[#B60212] bg-[#F7F2EA] dark:bg-[#24292F]'
                    : 'border-[#E2D9CB] dark:border-[#3B424B]'
                }`}
              >
                <p className="text-xs font-bold">{opt.title}</p>
                <p className="mt-1 text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">{opt.desc}</p>
                <p className="mt-2 text-[11px] font-medium text-[#CD7C32] dark:text-[#E7CCB1]">
                  {opt.status}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Cross-Device Workspace */}
        <div className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold">Cross-Device Workspace</p>
            <span
              className={`text-[11px] font-semibold ${
                vaultData.syncPassphrase
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-[#CD7C32]'
              }`}
            >
              {vaultData.syncPassphrase ? syncStatusLabel || 'Auto-sync on' : 'Not connected'}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-[#4A4E54] dark:text-[#B8B4AC]">
            Set a workspace passphrase once, then send your partner the invite link. They click
            it and start answering - no codes to type. Answers and comments then sync
            automatically between devices.
          </p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-md border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-2.5 py-1.5 font-mono-tabular text-[11px]">
              {vaultData.profile.vaultId}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(vaultData.profile.vaultId);
                setStatusMsg('Workspace code copied.');
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#D8CFC0] dark:border-[#3B424B] px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#B60212]"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </button>
          </div>
          <form onSubmit={handleSaveSyncPass} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="password"
              value={syncPass}
              onChange={(e) => setSyncPass(e.target.value)}
              placeholder={
                vaultData.syncPassphrase
                  ? 'Change workspace passphrase'
                  : 'Set workspace passphrase (6+ chars)'
              }
              className="min-w-0 flex-1 rounded-md border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3 py-1.5 text-xs focus:border-[#B60212] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-md bg-[#151719] dark:bg-[#E7CCB1] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#151719]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{vaultData.syncPassphrase ? 'Update' : 'Enable'}</span>
            </button>
          </form>
          <p className="text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
            Note: if two devices edit at the same moment, the last save wins.
          </p>
          {vaultData.syncPassphrase && (
            <div className="space-y-1.5 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-2.5">
              <button
                type="button"
                onClick={() => {
                  const link = `${window.location.origin}/#join=${encodeURIComponent(
                    vaultData.profile.vaultId
                  )}&key=${encodeURIComponent(vaultData.syncPassphrase || '')}`;
                  navigator.clipboard?.writeText(link);
                  setStatusMsg(
                    'Invite link copied. Share it privately - anyone with the link can open this workspace.'
                  );
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#B60212] px-3 py-2 text-xs font-semibold text-[#B60212] dark:border-[#E7CCB1]/40 dark:text-[#E7CCB1] hover:bg-[#B60212] hover:text-white transition-colors sm:w-auto"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Copy partner invite link</span>
              </button>
              <p className="text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                Send this link to your partner - they just click it and start answering. Anyone
                with the link can open the workspace, so share it privately.
              </p>
            </div>
          )}
        </div>

        {/* Neon / Cloudflare Sync Actions */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] p-4 space-y-2.5">
            <p className="text-xs font-bold">Neon Free Plan Sync</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || !capabilities?.neonConfigured}
                onClick={() => runSync(() => onPushRemote('neon'))}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#B60212] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-45"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                <span>Push</span>
              </button>
              <button
                type="button"
                disabled={busy || !capabilities?.neonConfigured}
                onClick={() => runSync(() => onPullRemote('neon'))}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
              >
                <CloudDownload className="h-3.5 w-3.5" />
                <span>Pull</span>
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] p-4 space-y-2.5">
            <p className="text-xs font-bold">Cloudflare Free Account Sync</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || !capabilities?.cloudflareConfigured}
                onClick={() => runSync(() => onPushRemote('cloudflare'))}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#B60212] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-45"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                <span>Push</span>
              </button>
              <button
                type="button"
                disabled={busy || !capabilities?.cloudflareConfigured}
                onClick={() => runSync(() => onPullRemote('cloudflare'))}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
              >
                <CloudDownload className="h-3.5 w-3.5" />
                <span>Pull</span>
              </button>
            </div>
          </div>
        </div>

        {/* Optional Passphrase Lock + Partner File Exchange */}
        <div className="grid gap-4 sm:grid-cols-2 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
          <form onSubmit={handleSavePassphrase} className="space-y-2">
            <label className="block text-xs font-bold">
              Optional Vault Lock Passphrase ({hasCustomLock ? 'Enabled' : 'Auto-Unlocked'})
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Set passphrase (min 6 chars)"
                className="flex-1 rounded-md border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-1.5 text-xs font-mono-tabular"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-md bg-[#151719] dark:bg-[#E7CCB1] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#151719]"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Set</span>
              </button>
            </div>
            {hasCustomLock && (
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onLockVault}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#B60212] hover:underline"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Lock Vault Now</span>
                </button>
                <button
                  type="button"
                  onClick={onClearCustomLock}
                  className="text-xs text-[#4A4E54] dark:text-[#B8B4AC] hover:underline"
                >
                  Switch to Auto-Unlock
                </button>
              </div>
            )}
          </form>

          <div className="space-y-2">
            <p className="text-xs font-bold">Encrypted Package Exchange (.merqato.enc)</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportEncrypted}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-1.5 text-xs font-semibold hover:border-[#B60212]"
              >
                <Download className="h-3.5 w-3.5 text-[#B60212]" />
                <span>Export .merqato.enc</span>
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-1.5 text-xs font-semibold hover:border-[#B60212]">
                <Upload className="h-3.5 w-3.5 text-[#CD7C32]" />
                <span>Import Package</span>
                <input
                  type="file"
                  accept=".enc,.json"
                  onChange={handleFileImport}
                  className="hidden"
                />
              </label>
            </div>
            <p className="text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
              OpenRouter AI:{' '}
              {capabilities?.openRouterConfigured
                ? 'Configured in server env'
                : 'Using built-in templates (set OPENROUTER_API_KEY)'}
            </p>
          </div>
        </div>

        {statusMsg && (
          <p className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#E7CCB1]/25 dark:bg-[#24292F] px-3.5 py-2 text-xs font-medium">
            {statusMsg}
          </p>
        )}

        <div className="flex items-center justify-between border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onReopenOnboarding();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Re-run Partner Onboarding</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#B60212] px-4 py-2 text-xs font-semibold text-white hover:bg-[#96020F]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
