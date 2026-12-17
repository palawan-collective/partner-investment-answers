import React, { useState } from 'react';
import { Lock, Moon, RotateCcw, ShieldCheck, Sun, Upload } from 'lucide-react';
import { PalawanCollectiveLogo } from './BrandMark';

interface VaultLockScreenProps {
  isDark: boolean;
  onToggleTheme: () => void;
  vaultId: string;
  updatedAt: string;
  onUnlock: (passphrase: string) => Promise<void>;
  onImportEncryptedFile: (file: File, passphrase: string) => Promise<void>;
  onResetVault: () => Promise<void>;
  onReturnToHome?: () => void;
}

export const VaultLockScreen: React.FC<VaultLockScreenProps> = ({
  isDark,
  onToggleTheme,
  vaultId,
  updatedAt,
  onUnlock,
  onImportEncryptedFile,
  onResetVault,
  onReturnToHome,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphrase.trim()) {
      setError('Enter your vault passphrase to decrypt local data.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onUnlock(passphrase);
    } catch {
      setError('Incorrect passphrase or corrupted encrypted envelope.');
      setLoading(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!passphrase.trim()) {
      setError('Enter the shared passphrase first, then choose the .merqato.enc file.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onImportEncryptedFile(file, passphrase);
    } catch {
      setError('Could not decrypt that file with the entered passphrase.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F7F2EA] text-[#151719] dark:bg-[#24292F] dark:text-[#F7F2EA] px-6 py-8">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <button
          type="button"
          onClick={onReturnToHome}
          className="flex items-center focus-visible:outline-2 focus-visible:outline-[#B60212] hover:opacity-85 transition-opacity"
        >
          <span className="font-display-condensed text-xl tracking-tight">merqato.digital</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-[#D8CFC0] dark:border-[#3B424B] px-3 text-xs font-medium"
        >
          {isDark ? <Sun className="h-4 w-4 text-[#CD7C32]" /> : <Moon className="h-4 w-4" />}
          <span>{isDark ? 'Light Paper' : 'Dark Slate'}</span>
        </button>
      </div>

      <div className="mx-auto w-full max-w-md rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-7">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#B60212]/10 text-[#B60212]">
            <Lock className="h-5 w-5" />
          </div>
          <PalawanCollectiveLogo isDark={isDark} className="h-10 w-auto object-contain" />
        </div>

        <h1 className="font-display-condensed text-2xl">Unlock Encrypted Vault</h1>
        <p className="mt-1.5 text-xs text-[#4A4E54] dark:text-[#B8B4AC] leading-relaxed">
          Vault <span className="font-mono-tabular">{vaultId}</span> · AES-256-GCM · Updated{' '}
          <span className="tabular-nums">{new Date(updatedAt).toLocaleString()}</span>
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="unlock-pass" className="mb-1.5 block text-xs font-semibold">
              Passphrase
            </label>
            <input
              id="unlock-pass"
              type="password"
              autoFocus
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter your local vault passphrase"
              className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-sm font-mono-tabular focus:border-[#B60212] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-md border border-[#B60212]/40 bg-[#B60212]/10 px-3 py-2 text-xs text-[#B60212] dark:text-[#F7F2EA]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#B60212] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#96020F] transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{loading ? 'Decrypting...' : 'Decrypt & Open Workspace'}</span>
          </button>
        </form>

        <div className="mt-5 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4 flex items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212]">
            <Upload className="h-3.5 w-3.5" />
            <span>Import .merqato.enc</span>
            <input type="file" accept=".enc,.json" onChange={handleImport} className="hidden" />
          </label>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Start Fresh</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onResetVault}
              className="text-xs font-semibold text-[#B60212] underline"
            >
              Confirm Erase Local Vault
            </button>
          )}
        </div>
      </div>

      <footer className="mx-auto text-center text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
        Zero-knowledge local encryption ·{' '}
        <a
          href="https://merqato.digital/"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-[#B60212]"
        >
          merqato.digital
        </a>
      </footer>
    </div>
  );
};
