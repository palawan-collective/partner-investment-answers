import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Download,
  LogOut,
  Moon,
  Plus,
  Search,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  ActivityNotification,
  EncryptedVaultEnvelope,
  Proposal,
  ServerCapabilities,
  StorageBackend,
  StoredUserSummary,
  UserProfile,
  WorkspaceVaultData,
} from './types/app';
import {
  decryptVaultData,
  encryptVaultData,
} from './lib/crypto';
import {
  clearAutoDeviceKey,
  clearVaultStorage,
  getActiveUserId,
  getAutoDeviceKeyIfPresent,
  getOrCreateAutoDeviceKey,
  getSavedTheme,
  getStoredUsersDirectory,
  loadEncryptedEnvelope,
  persistTheme,
  saveEncryptedEnvelope,
  saveWorkspaceEncrypted,
  setActiveUserId,
  unlockWorkspaceEncrypted,
} from './lib/storage';
import {
  buildCsvExport,
  buildMarkdownExport,
  formatDateTime,
  sendBrowserPushNotification,
  triggerFileDownload,
} from './lib/format';
import { createStarterNotifications, createStarterProposals, sanitizeVaultWithoutMockData } from './lib/seedData';
import { pullRemoteEnvelope, pushRemoteEnvelope } from './lib/cloudSync';
import {
  fetchMe,
  fetchWorkspace,
  getServerToken,
  logoutAccount,
  saveWorkspace,
  setServerToken,
  type AuthUser,
} from './lib/serverApi';
import { HomeLandingPage } from './components/HomeLandingPage';
import { SiteFooter } from './components/SiteFooter';
import { OnboardingFlow } from './components/OnboardingFlow';
import { VaultLockScreen } from './components/VaultLockScreen';
import { AccountSwitchScreen } from './components/AccountSwitchScreen';
import { ProposalsDashboard } from './components/ProposalsDashboard';
import { QuestionWorkspace } from './components/QuestionWorkspace';
import { MediaLinksHub } from './components/MediaLinksHub';
import { AdminSettingsModal } from './components/AdminSettingsModal';
import { NewProposalModal } from './components/NewProposalModal';
import { AuthScreen } from './components/AuthScreen';
import { TeamModal } from './components/TeamModal';

type ActiveTab = 'qa' | 'dashboard' | 'media';
const PASSKEY_SESSION_KEY = 'merqato_home_passkey_unlocked';
const HOME_ACCESS_PASSKEY = '5309';

function readInviteFromHash(): { vaultId: string; passphrase: string } | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return null;
  const params = new URLSearchParams(hash);
  const vaultId = params.get('join');
  const passphrase = params.get('key');
  if (!vaultId || !passphrase) return null;
  return { vaultId, passphrase };
}

function profileFromUser(user: AuthUser, isDark: boolean): UserProfile {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    email: user.email,
    websiteUrl: 'https://merqato.digital/',
    locationLabel: 'Palawan, Philippines',
    notificationsEnabled: true,
    pushGranted: false,
    currencyPrimary: 'PHP',
    themePreference: isDark ? 'dark' : 'light',
    storageBackend: 'local-e2ee',
    vaultId: 'server-workspace',
    onboardingCompleted: true,
    createdAt: new Date().toISOString(),
  };
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => getSavedTheme() === 'dark');
  const [homeUnlocked, setHomeUnlocked] = useState<boolean>(
    () => typeof sessionStorage !== 'undefined' && sessionStorage.getItem(PASSKEY_SESSION_KEY) === '1'
  );
  const [booting, setBooting] = useState(true);
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null);
  const [existingEnvelope, setExistingEnvelope] = useState<EncryptedVaultEnvelope | null>(null);
  const [vaultData, setVaultData] = useState<WorkspaceVaultData | null>(null);
  const [activePassphrase, setActivePassphrase] = useState<string>('');
  const [hasCustomLock, setHasCustomLock] = useState<boolean>(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [storedUsers, setStoredUsers] = useState<StoredUserSummary[]>(() =>
    getStoredUsersDirectory()
  );
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState('');

  const [activeTab, setActiveTab] = useState<ActiveTab>('qa');
  const [selectedProposalId, setSelectedProposalId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewProposalModal, setShowNewProposalModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showAdminSettings, setShowAdminSettings] = useState(false);

  // Cross-device auto sync (Cloudflare KV)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncStatusMessage, setSyncStatusMessage] = useState('');
  const [syncReady, setSyncReady] = useState(false);
  const syncBootstrappedRef = useRef<string | null>(null);
  const lastRemoteSerializedRef = useRef('');
  const syncTimerRef = useRef<number | null>(null);

  // Email/password server session
  const [serverUser, setServerUser] = useState<AuthUser | null>(null);
  const [serverToken, setServerTokenState] = useState<string | null>(() => getServerToken());
  const [serverBooting, setServerBooting] = useState(true);
  const [serverBootError, setServerBootError] = useState('');
  const [serverSaveState, setServerSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle'
  );
  const serverSaveTimerRef = useRef<number | null>(null);
  const saveInFlightRef = useRef(false);
  const latestVaultRef = useRef<WorkspaceVaultData | null>(null);
  const lastWorkspaceUpdatedAtRef = useRef('');

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    persistTheme(isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    // A server session (email/password) handles booting instead of the local vault.
    if (getServerToken()) {
      setBooting(false);
      return;
    }
    let active = true;
    async function init() {
      try {
        const activeUser = getActiveUserId();
        const dir = getStoredUsersDirectory();
        setStoredUsers(dir);

        const healthRes = await fetch('/api/health')
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (!active) return;
        if (healthRes) setCapabilities(healthRes);

        // Invite link: #join=<workspace code>&key=<workspace passphrase>
        const invite = readInviteFromHash();
        if (invite) {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
          setHomeUnlocked(true);
          try {
            await handleJoinWorkspace(invite.vaultId, invite.passphrase);
            return;
          } catch {
            // Fall through to the normal sign-in flow if the invite is stale.
          }
        }

        if (activeUser) {
          const envelope = await loadEncryptedEnvelope(activeUser);
          if (!active) return;
          if (envelope) {
            setExistingEnvelope(envelope);
            setPendingUserId(activeUser);
            const autoKey = getAutoDeviceKeyIfPresent(activeUser);
            if (autoKey) {
              try {
                const decrypted = await decryptVaultData<WorkspaceVaultData>(envelope, autoKey);
                if (!active) return;
                const { cleaned: nextData, changed } = sanitizeVaultWithoutMockData(decrypted);
                setActivePassphrase(autoKey);
                setHasCustomLock(false);
                setVaultData(nextData);
                if (changed) {
                  saveWorkspaceEncrypted(nextData, autoKey).catch(() => {});
                }
                setSelectedProposalId(nextData.proposals[0]?.id || '');
                setActiveTab('qa');
                if (nextData.profile.themePreference) {
                  setIsDark(nextData.profile.themePreference === 'dark');
                }
              } catch {
                setHasCustomLock(true);
              }
            } else {
              setHasCustomLock(true);
            }
          } else {
            setActiveUserId(null);
            if (dir.length === 0) setShowOnboarding(true);
          }
          return;
        }

        // No active user logged in
        if (dir.length > 0) {
          // Stay logged out on AccountSwitchScreen
          return;
        }

        // Check legacy single-vault migration if directory is empty
        const legacyEnvelope = await loadEncryptedEnvelope();
        if (!active) return;
        if (legacyEnvelope) {
          setExistingEnvelope(legacyEnvelope);
          const legacyKey = getAutoDeviceKeyIfPresent();
          if (legacyKey) {
            try {
              const decrypted = await decryptVaultData<WorkspaceVaultData>(
                legacyEnvelope,
                legacyKey
              );
              if (!active) return;
              const { cleaned: nextData } = sanitizeVaultWithoutMockData(decrypted);
              const scopedKey = getOrCreateAutoDeviceKey(nextData.profile.id);
              await saveWorkspaceEncrypted(nextData, scopedKey);
              setActiveUserId(nextData.profile.id);
              setStoredUsers(getStoredUsersDirectory());
              setActivePassphrase(scopedKey);
              setHasCustomLock(false);
              setVaultData(nextData);
              setSelectedProposalId(nextData.proposals[0]?.id || '');
              setActiveTab('qa');
            } catch {
              setHasCustomLock(true);
            }
          } else {
            setHasCustomLock(true);
          }
        } else {
          setShowOnboarding(true);
        }
      } finally {
        if (active) setBooting(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  // ---- Email/password server session ----
  const applyServerSession = async (token: string, user: AuthUser) => {
    const result = await fetchWorkspace(token);
    const workspace = result.workspace;
    lastWorkspaceUpdatedAtRef.current = workspace?.updatedAt || '';

    setServerToken(token);
    setServerTokenState(token);
    setServerUser(user);
    setActiveUserId(user.id);
    setHomeUnlocked(true);
    setShowOnboarding(false);
    setEditingProfile(false);

    const proposals =
      workspace && workspace.proposals.length
        ? workspace.proposals
        : createStarterProposals(user.name, user.id);
    const data: WorkspaceVaultData = {
      profile: profileFromUser(user, isDark),
      proposals,
      notifications: workspace?.notifications || [],
    };
    setVaultData(data);
    setSelectedProposalId(proposals[0]?.id || '');
    setActiveTab('qa');
    if (!workspace) {
      saveWorkspace(token, { proposals, notifications: [] }).catch(() => {});
    }
    // Legacy local vaults are no longer merged automatically (opt-in only).
    if (localStorage.getItem('mq_legacy_import_enabled') === '1') {
      await importLegacyWorkspace(token, data);
    }
  };

  const pushServerWorkspace = async (token: string, data: WorkspaceVaultData) => {
    saveInFlightRef.current = true;
    try {
      const result = await saveWorkspace(token, {
        proposals: data.proposals,
        notifications: data.notifications,
      });
      lastWorkspaceUpdatedAtRef.current = result.updatedAt;
      setServerSaveState('saved');
    } catch {
      setServerSaveState('error');
      // Keep the latest data and retry shortly instead of losing the edit.
      window.setTimeout(() => {
        const latest = latestVaultRef.current;
        if (latest) scheduleServerSave(latest);
      }, 5000);
    } finally {
      saveInFlightRef.current = false;
    }
  };

  const scheduleServerSave = (data: WorkspaceVaultData) => {
    const token = serverToken;
    if (!token) return;
    if (serverSaveTimerRef.current) window.clearTimeout(serverSaveTimerRef.current);
    setServerSaveState('saving');
    serverSaveTimerRef.current = window.setTimeout(() => {
      serverSaveTimerRef.current = null;
      void pushServerWorkspace(token, data);
    }, 1200);
  };

  const importLegacyWorkspace = async (token: string, current: WorkspaceVaultData) => {
    if (localStorage.getItem('mq_legacy_imported') === '1') return;
    const candidates: Array<{ envelope: EncryptedVaultEnvelope; key: string }> = [];
    const legacyEnvelope = await loadEncryptedEnvelope();
    const legacyKey = getAutoDeviceKeyIfPresent();
    if (legacyEnvelope && legacyKey) candidates.push({ envelope: legacyEnvelope, key: legacyKey });
    for (const entry of getStoredUsersDirectory()) {
      const envelope = await loadEncryptedEnvelope(entry.userId);
      const key = getAutoDeviceKeyIfPresent(entry.userId);
      if (envelope && key) candidates.push({ envelope, key });
    }

    let proposals = current.proposals;
    let notifications = current.notifications;
    let imported = 0;
    const contentScore = (p: Proposal) =>
      p.questions.reduce((n, q) => n + q.answers.length + q.comments.length, 0) +
      (p.partnerExpectations?.length || 0);
    for (const candidate of candidates) {
      try {
        const data = await decryptVaultData<WorkspaceVaultData>(candidate.envelope, candidate.key);
        for (const proposal of data.proposals) {
          const index = proposals.findIndex((p) => p.id === proposal.id);
          if (index === -1) {
            proposals = [...proposals, proposal];
            imported += 1;
          } else {
            const existing = proposals[index];
            const legacyHasMore =
              contentScore(proposal) > contentScore(existing) ||
              Date.parse(proposal.updatedAt) > Date.parse(existing.updatedAt);
            if (legacyHasMore) {
              proposals = proposals.map((p, i) => (i === index ? proposal : p));
              imported += 1;
            }
          }
        }
        notifications = [...data.notifications, ...notifications]
          .filter((n, i, arr) => arr.findIndex((x) => x.id === n.id) === i)
          .slice(0, 50);
      } catch {
        // Skip vaults we cannot decrypt on this device.
      }
    }

    localStorage.setItem('mq_legacy_imported', '1');
    if (imported > 0) {
      const merged: WorkspaceVaultData = { ...current, proposals, notifications };
      setVaultData(merged);
      setSelectedProposalId(proposals[0]?.id || '');
      await saveWorkspace(token, { proposals, notifications });
    }
  };

  useEffect(() => {
    let active = true;
    setServerBootError('');
    (async () => {
      const token = getServerToken();
      if (!token) {
        if (active) setServerBooting(false);
        return;
      }
      try {
        const me = await fetchMe(token);
        if (!active) return;
        await applyServerSession(token, me.user);
      } catch (err) {
        const status = (err as { status?: number })?.status;
        if (status === 401) {
          setServerToken(null);
          if (active) setServerTokenState(null);
        } else if (active) {
          setServerBootError(
            err instanceof Error ? err.message : 'Could not reach the server.'
          );
        }
      } finally {
        if (active) setServerBooting(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    latestVaultRef.current = vaultData;
  }, [vaultData]);

  // Near-real-time refresh: check the shared workspace every 15 seconds.
  useEffect(() => {
    if (!serverUser || !serverToken) return;
    let cancelled = false;
    const tick = async () => {
      if (document.visibilityState !== 'visible') return;
      if (serverSaveTimerRef.current || saveInFlightRef.current) return;
      try {
        const result = await fetchWorkspace(serverToken);
        const ws = result.workspace;
        if (cancelled || !ws || !ws.updatedAt) return;
        if (ws.updatedAt === lastWorkspaceUpdatedAtRef.current) return;
        lastWorkspaceUpdatedAtRef.current = ws.updatedAt;
        const current = latestVaultRef.current;
        if (!current) return;
        setVaultData({ ...current, proposals: ws.proposals, notifications: ws.notifications });
        setSelectedProposalId((prev) =>
          ws.proposals.some((p) => p.id === prev) ? prev : ws.proposals[0]?.id || ''
        );
      } catch {
        // Keep the last known data; the next tick retries.
      }
    };
    const interval = window.setInterval(tick, 15000);
    tick();
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [serverUser, serverToken]);

  // Best-effort flush when the tab is hidden so the last edit is not lost.
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState !== 'hidden') return;
      const timer = serverSaveTimerRef.current;
      const data = latestVaultRef.current;
      const token = serverToken;
      if (!timer || !data || !token) return;
      window.clearTimeout(timer);
      serverSaveTimerRef.current = null;
      void pushServerWorkspace(token, data);
    };
    document.addEventListener('visibilitychange', flush);
    return () => document.removeEventListener('visibilitychange', flush);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverToken]);

  // ---- Cross-device auto sync: pull the newest vault once, then push changes ----
  const activeVaultId = vaultData?.profile.vaultId || '';
  const syncPassphrase = vaultData?.syncPassphrase || '';
  const cloudSyncAvailable = Boolean(capabilities?.cloudflareConfigured && syncPassphrase);

  useEffect(() => {
    if (!activeVaultId || !syncPassphrase || !capabilities?.cloudflareConfigured) {
      setSyncReady(false);
      return;
    }
    if (syncBootstrappedRef.current === activeVaultId) return;
    syncBootstrappedRef.current = activeVaultId;
    let cancelled = false;
    setSyncReady(false);
    setSyncStatus('syncing');
    setSyncStatusMessage('Checking Cloudflare for a newer copy...');

    (async () => {
      try {
        const remote = await pullRemoteEnvelope(activeVaultId);
        if (cancelled) return;
        const localUpdatedAt = existingEnvelope?.updatedAt || '';
        const localTime = localUpdatedAt ? Date.parse(localUpdatedAt) : 0;
        const remoteTime = remote ? Date.parse(remote.updatedAt) : 0;

        if (remote && remoteTime > localTime) {
          const remoteData = await decryptVaultData<WorkspaceVaultData>(remote, syncPassphrase);
          const { cleaned } = sanitizeVaultWithoutMockData(remoteData);
          if (cancelled) return;
          lastRemoteSerializedRef.current = JSON.stringify(cleaned);
          await persistVault(cleaned, activePassphrase);
          if (cleaned.profile.themePreference) {
            setIsDark(cleaned.profile.themePreference === 'dark');
          }
          if (!cleaned.proposals.some((p) => p.id === selectedProposalId)) {
            setSelectedProposalId(cleaned.proposals[0]?.id || '');
          }
          setSyncStatus('synced');
          setSyncStatusMessage(`Pulled latest from Cloudflare · ${formatDateTime(remote.updatedAt)}`);
        } else {
          if (remote && remoteTime === localTime) {
            lastRemoteSerializedRef.current = JSON.stringify(vaultData);
          }
          setSyncStatus('synced');
        }
      } catch (err) {
        if (!cancelled) {
          setSyncStatus('error');
          setSyncStatusMessage(err instanceof Error ? err.message : 'Sync failed');
        }
      } finally {
        if (!cancelled) setSyncReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVaultId, syncPassphrase, capabilities?.cloudflareConfigured]);

  useEffect(() => {
    if (!syncReady || !vaultData || !activeVaultId || !syncPassphrase) return;
    if (!capabilities?.cloudflareConfigured) return;
    const serialized = JSON.stringify(vaultData);
    if (serialized === lastRemoteSerializedRef.current) return;

    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    const dataToPush = vaultData;
    const pass = syncPassphrase;

    syncTimerRef.current = window.setTimeout(async () => {
      syncTimerRef.current = null;
      setSyncStatus('syncing');
      try {
        const env = await encryptVaultData(dataToPush, pass, dataToPush.profile.vaultId);
        const syncedAt = await pushRemoteEnvelope(env);
        lastRemoteSerializedRef.current = JSON.stringify(dataToPush);
        setSyncStatus('synced');
        setSyncStatusMessage(`Saved to Cloudflare · ${formatDateTime(syncedAt)}`);
      } catch (err) {
        setSyncStatus('error');
        setSyncStatusMessage(err instanceof Error ? err.message : 'Sync failed');
      }
    }, 2500);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [vaultData, syncReady, activeVaultId, syncPassphrase, capabilities?.cloudflareConfigured]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (vaultData) setShowAdminSettings((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [vaultData]);

  const handleToggleTheme = (target?: 'light' | 'dark') => {
    const nextDark = target ? target === 'dark' : !isDark;
    setIsDark(nextDark);
    if (vaultData && activePassphrase) {
      const updated: WorkspaceVaultData = {
        ...vaultData,
        profile: { ...vaultData.profile, themePreference: nextDark ? 'dark' : 'light' },
      };
      setVaultData(updated);
      saveWorkspaceEncrypted(updated, activePassphrase).catch(() => {});
    }
  };

  const persistVault = async (next: WorkspaceVaultData, pass = activePassphrase) => {
    setVaultData(next);
    if (serverUser) {
      scheduleServerSave(next);
      return;
    }
    if (pass) {
      const env = await saveWorkspaceEncrypted(next, pass);
      setExistingEnvelope(env);
      setStoredUsers(getStoredUsersDirectory());
    }
  };

  const handleOnboardingComplete = async (result: {
    profile: UserProfile;
    proposals: Proposal[];
    startProposalId: string;
  }) => {
    const isEditingCurrent = editingProfile && vaultData?.profile.id === result.profile.id;
    const pass =
      isEditingCurrent && activePassphrase
        ? activePassphrase
        : getOrCreateAutoDeviceKey(result.profile.id);
    const notifications = isEditingCurrent
      ? vaultData.notifications
      : createStarterNotifications();
    const freshData: WorkspaceVaultData = {
      profile: result.profile,
      proposals: result.proposals,
      notifications,
      lastSyncedAt: new Date().toISOString(),
    };
    setActiveUserId(result.profile.id);
    setPendingUserId(result.profile.id);
    setActivePassphrase(pass);
    setHasCustomLock(!getAutoDeviceKeyIfPresent(result.profile.id));
    await persistVault(freshData, pass);
    setShowOnboarding(false);
    setEditingProfile(false);
    setSelectedProposalId(result.startProposalId);
    setActiveTab('qa');
  };

  const handleUnlockVault = async (passphrase: string) => {
    const decrypted = await unlockWorkspaceEncrypted(passphrase, pendingUserId || undefined);
    const { cleaned: nextData, changed } = sanitizeVaultWithoutMockData(decrypted);
    setActiveUserId(nextData.profile.id);
    setPendingUserId(nextData.profile.id);
    setActivePassphrase(passphrase);
    setVaultData(nextData);
    if (changed) {
      await persistVault(nextData, passphrase);
    }
    setSelectedProposalId(nextData.proposals[0]?.id || '');
    setActiveTab('qa');
    if (nextData.profile.themePreference) {
      setIsDark(nextData.profile.themePreference === 'dark');
    }
  };

  const handleImportEncryptedFromLock = async (file: File, passphrase: string) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as EncryptedVaultEnvelope;
    const decrypted = await decryptVaultData<WorkspaceVaultData>(parsed, passphrase);
    const { cleaned: nextData, changed } = sanitizeVaultWithoutMockData(decrypted);
    if (changed) {
      await saveWorkspaceEncrypted(nextData, passphrase);
    } else {
      await saveEncryptedEnvelope(parsed, nextData.profile.id);
      setExistingEnvelope(parsed);
    }
    setActiveUserId(nextData.profile.id);
    setPendingUserId(nextData.profile.id);
    setActivePassphrase(passphrase);
    setVaultData(nextData);
    setStoredUsers(getStoredUsersDirectory());
    setSelectedProposalId(nextData.proposals[0]?.id || '');
    setActiveTab('qa');
  };

  const handleResetVault = async () => {
    const targetId = pendingUserId || vaultData?.profile.id;
    await clearVaultStorage(targetId);
    clearAutoDeviceKey(targetId);
    setExistingEnvelope(null);
    setPendingUserId(null);
    setVaultData(null);
    setActivePassphrase('');
    const remaining = getStoredUsersDirectory();
    setStoredUsers(remaining);
    if (remaining.length === 0) {
      setEditingProfile(false);
      setShowOnboarding(true);
    }
  };

  const handleSetCustomLockPassphrase = async (passphrase: string) => {
    if (!vaultData) return;
    clearAutoDeviceKey(vaultData.profile.id);
    setActivePassphrase(passphrase);
    setHasCustomLock(true);
    await persistVault(vaultData, passphrase);
  };

  const handleClearCustomLock = async () => {
    if (!vaultData) return;
    const autoKey = getOrCreateAutoDeviceKey(vaultData.profile.id);
    setActivePassphrase(autoKey);
    setHasCustomLock(false);
    await persistVault(vaultData, autoKey);
  };

  const handleLockVault = () => {
    setVaultData(null);
    setActivePassphrase('');
    setShowAdminSettings(false);
    setShowNotifications(false);
    setShowExportMenu(false);
  };

  const handleLogout = () => {
    if (serverToken) {
      logoutAccount(serverToken).catch(() => {});
      setServerToken(null);
      setServerTokenState(null);
    }
    if (serverSaveTimerRef.current) {
      window.clearTimeout(serverSaveTimerRef.current);
      serverSaveTimerRef.current = null;
    }
    setServerUser(null);
    setActiveUserId(null);
    setVaultData(null);
    setActivePassphrase('');
    setExistingEnvelope(null);
    setPendingUserId(null);
    setHasCustomLock(false);
    setShowAdminSettings(false);
    setShowNotifications(false);
    setShowExportMenu(false);
    setSwitchError('');
    setStoredUsers(getStoredUsersDirectory());
  };

  const handleVerifyHomePasskey = (code: string): boolean => {
    if (code.trim() !== HOME_ACCESS_PASSKEY) {
      return false;
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(PASSKEY_SESSION_KEY, '1');
    }
    setHomeUnlocked(true);
    return true;
  };

  const handleReturnToHome = () => {
    if (serverUser) {
      setActiveTab('qa');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(PASSKEY_SESSION_KEY);
    }
    setHomeUnlocked(false);
  };

  const handleSelectStoredUser = async (user: StoredUserSummary) => {
    setSwitchError('');
    const envelope = await loadEncryptedEnvelope(user.userId);
    if (!envelope) {
      setSwitchError(`No encrypted vault found for ${user.name}.`);
      return;
    }
    const autoKey = getAutoDeviceKeyIfPresent(user.userId);
    if (autoKey) {
      try {
        const decrypted = await decryptVaultData<WorkspaceVaultData>(envelope, autoKey);
        const { cleaned: nextData, changed } = sanitizeVaultWithoutMockData(decrypted);
        setActiveUserId(nextData.profile.id);
        setPendingUserId(nextData.profile.id);
        setExistingEnvelope(envelope);
        setActivePassphrase(autoKey);
        setHasCustomLock(false);
        setVaultData(nextData);
        if (changed) {
          await persistVault(nextData, autoKey);
        }
        setSelectedProposalId(nextData.proposals[0]?.id || '');
        setActiveTab('qa');
        if (nextData.profile.themePreference) {
          setIsDark(nextData.profile.themePreference === 'dark');
        }
        return;
      } catch {
        // Fall through to passphrase prompt
      }
    }
    setPendingUserId(user.userId);
    setExistingEnvelope(envelope);
    setHasCustomLock(true);
  };

  const pushActivity = (
    current: WorkspaceVaultData,
    proposal: Proposal,
    actionText: string,
    kind: ActivityNotification['kind']
  ): ActivityNotification[] => {
    const item: ActivityNotification = {
      id: `notif_${Date.now()}`,
      proposalId: proposal.id,
      proposalTitle: proposal.title,
      actorName: current.profile.name,
      actionText,
      createdAt: new Date().toISOString(),
      read: false,
      kind,
    };
    sendBrowserPushNotification(
      `${proposal.title}`,
      `${current.profile.name} ${actionText}`,
      current.profile.notificationsEnabled
    );
    return [item, ...current.notifications].slice(0, 50);
  };

  const handleUpdateProposal = (
    updatedProposal: Proposal,
    activity?: { actionText: string; kind: 'answer' | 'comment' | 'media' | 'proposal' }
  ) => {
    if (!vaultData) return;
    const nextProposals = vaultData.proposals.map((p) =>
      p.id === updatedProposal.id ? updatedProposal : p
    );
    const nextNotifs = activity
      ? pushActivity(vaultData, updatedProposal, activity.actionText, activity.kind)
      : vaultData.notifications;

    persistVault({
      ...vaultData,
      proposals: nextProposals,
      notifications: nextNotifs,
    });
  };

  const handleCreateProposal = (proposal: Proposal) => {
    if (!vaultData) return;
    const nextNotifs = pushActivity(
      vaultData,
      proposal,
      'created a new alignment proposal.',
      'proposal'
    );
    persistVault({
      ...vaultData,
      proposals: [proposal, ...vaultData.proposals],
      notifications: nextNotifs,
    });
    setSelectedProposalId(proposal.id);
    setShowNewProposalModal(false);
    setActiveTab('qa');
  };

  const handleDeleteProposal = (proposalId: string) => {
    if (!vaultData || vaultData.proposals.length <= 1) return;
    const nextProposals = vaultData.proposals.filter((p) => p.id !== proposalId);
    persistVault({ ...vaultData, proposals: nextProposals });
    if (selectedProposalId === proposalId) {
      setSelectedProposalId(nextProposals[0]?.id || '');
    }
  };

  const handleExportEncrypted = async () => {
    if (!vaultData || !activePassphrase) return;
    const env = await encryptVaultData(vaultData, activePassphrase, vaultData.profile.vaultId);
    triggerFileDownload(
      `merqato-align-${vaultData.profile.vaultId}.merqato.enc`,
      JSON.stringify(env, null, 2),
      'application/json'
    );
    setShowExportMenu(false);
  };

  const handleExportMarkdown = () => {
    if (!vaultData) return;
    triggerFileDownload(
      `merqato-align-brief-${new Date().toISOString().slice(0, 10)}.md`,
      buildMarkdownExport(vaultData.proposals),
      'text/markdown;charset=utf-8'
    );
    setShowExportMenu(false);
  };

  const handleExportCsv = () => {
    if (!vaultData) return;
    triggerFileDownload(
      `merqato-align-proposals-${new Date().toISOString().slice(0, 10)}.csv`,
      buildCsvExport(vaultData.proposals),
      'text/csv;charset=utf-8'
    );
    setShowExportMenu(false);
  };

  const handleExportJson = () => {
    if (!vaultData) return;
    triggerFileDownload(
      `merqato-align-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(vaultData, null, 2),
      'application/json'
    );
    setShowExportMenu(false);
  };

  const handleImportPackageInWorkspace = async (file: File) => {
    if (!vaultData) return;
    const raw = await file.text();
    const parsed = JSON.parse(raw);

    let imported: WorkspaceVaultData;
    if (parsed && parsed.algorithm === 'AES-GCM-256' && parsed.ciphertext) {
      imported = await decryptVaultData<WorkspaceVaultData>(
        parsed as EncryptedVaultEnvelope,
        activePassphrase
      );
    } else if (parsed && Array.isArray(parsed.proposals)) {
      imported = parsed as WorkspaceVaultData;
    } else {
      throw new Error('Unrecognized file format. Use a .merqato.enc or .json backup.');
    }

    const existingMap = new Map(vaultData.proposals.map((p) => [p.id, p]));
    for (const inc of imported.proposals) {
      existingMap.set(inc.id, inc);
    }
    const mergedProposals = Array.from(existingMap.values());
    const syncNotif: ActivityNotification = {
      id: `notif_import_${Date.now()}`,
      proposalId: mergedProposals[0]?.id || '',
      proposalTitle: 'Partner Package Sync',
      actorName: imported.profile?.name || 'Remote Partner',
      actionText: `synced ${imported.proposals.length} proposal(s) from ${file.name}.`,
      createdAt: new Date().toISOString(),
      read: false,
      kind: 'sync',
    };

    sendBrowserPushNotification(
      'Partner Update Imported',
      syncNotif.actionText,
      vaultData.profile.notificationsEnabled
    );

    await persistVault({
      ...vaultData,
      proposals: mergedProposals,
      notifications: [syncNotif, ...vaultData.notifications].slice(0, 50),
      lastSyncedAt: new Date().toISOString(),
    });
  };

  const handleChangeStorageBackend = (backend: StorageBackend) => {
    if (!vaultData) return;
    persistVault({
      ...vaultData,
      profile: { ...vaultData.profile, storageBackend: backend },
    });
  };

  const handlePushRemote = async (target: 'neon' | 'cloudflare'): Promise<string> => {
    if (!vaultData || !activePassphrase) throw new Error('Vault is locked.');
    const pass = vaultData.syncPassphrase || activePassphrase;
    const envelope = await encryptVaultData(vaultData, pass, vaultData.profile.vaultId);
    const res = await fetch(`/api/storage/${target}/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vaultId: envelope.vaultId,
        ciphertext: envelope.ciphertext,
        iv: envelope.iv,
        salt: envelope.salt,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Failed to push to ${target}`);
    const nextData: WorkspaceVaultData = { ...vaultData, lastSyncedAt: data.syncedAt };
    if (target === 'cloudflare') {
      lastRemoteSerializedRef.current = JSON.stringify(nextData);
      setSyncStatus('synced');
      setSyncStatusMessage(`Saved to Cloudflare · ${formatDateTime(data.syncedAt)}`);
    }
    await persistVault(nextData);
    return `Encrypted vault pushed to ${target === 'neon' ? 'Neon PostgreSQL' : 'Cloudflare'} (${formatDateTime(data.syncedAt)}).`;
  };

  const handlePullRemote = async (target: 'neon' | 'cloudflare'): Promise<string> => {
    if (!vaultData || !activePassphrase) throw new Error('Vault is locked.');
    const res = await fetch(
      `/api/storage/${target}/pull/${encodeURIComponent(vaultData.profile.vaultId)}`
    );
    const data = await res.json();
    if (!res.ok || !data.vault) throw new Error(data.error || `Failed to pull from ${target}`);
    const remoteEnv: EncryptedVaultEnvelope = {
      version: 1,
      vaultId: data.vault.vault_id || data.vault.vaultId || vaultData.profile.vaultId,
      algorithm: 'AES-GCM-256',
      kdf: 'PBKDF2-SHA256',
      salt: data.vault.salt,
      iv: data.vault.iv,
      ciphertext: data.vault.ciphertext,
      updatedAt: data.vault.updated_at || data.vault.updatedAt || new Date().toISOString(),
    };
    const pass = vaultData.syncPassphrase || activePassphrase;
    const decrypted = await decryptVaultData<WorkspaceVaultData>(remoteEnv, pass);
    const nextData: WorkspaceVaultData = {
      ...decrypted,
      lastSyncedAt: new Date().toISOString(),
    };
    if (target === 'cloudflare') {
      lastRemoteSerializedRef.current = JSON.stringify(nextData);
      setSyncStatus('synced');
      setSyncStatusMessage(`Pulled from Cloudflare · ${formatDateTime(remoteEnv.updatedAt)}`);
    }
    await persistVault(nextData);
    return `Restored latest vault from ${target === 'neon' ? 'Neon PostgreSQL' : 'Cloudflare'}.`;
  };

  const handleSetSyncPassphrase = (pass: string) => {
    if (!vaultData) return;
    persistVault({ ...vaultData, syncPassphrase: pass });
    setSyncStatus('idle');
    setSyncStatusMessage('');
  };

  const handleJoinWorkspace = async (vaultId: string, passphrase: string) => {
    const remote = await pullRemoteEnvelope(vaultId.trim());
    if (!remote) {
      throw new Error('No workspace found with that code. Check the code and try again.');
    }
    const decrypted = await decryptVaultData<WorkspaceVaultData>(remote, passphrase);
    const { cleaned } = sanitizeVaultWithoutMockData(decrypted);
    if (getStoredUsersDirectory().some((u) => u.userId === cleaned.profile.id)) {
      throw new Error(
        'This workspace is already on this device. Open it from the sign-in screen and use Pull in Admin settings.'
      );
    }
    const joined: WorkspaceVaultData = { ...cleaned, syncPassphrase: passphrase };
    const deviceKey = getOrCreateAutoDeviceKey(joined.profile.id);
    await saveWorkspaceEncrypted(joined, deviceKey);
    setActiveUserId(joined.profile.id);
    setPendingUserId(joined.profile.id);
    setActivePassphrase(deviceKey);
    setHasCustomLock(false);
    setVaultData(joined);
    setStoredUsers(getStoredUsersDirectory());
    setShowOnboarding(false);
    setEditingProfile(false);
    setSelectedProposalId(joined.proposals[0]?.id || '');
    setActiveTab('qa');
    syncBootstrappedRef.current = joined.profile.vaultId;
    lastRemoteSerializedRef.current = JSON.stringify(joined);
    setSyncStatus('synced');
    setSyncStatusMessage(`Joined workspace · ${formatDateTime(remote.updatedAt)}`);
  };

  const activeProposal = useMemo(() => {
    if (!vaultData || vaultData.proposals.length === 0) return null;
    return (
      vaultData.proposals.find((p) => p.id === selectedProposalId) ||
      vaultData.proposals[0]
    );
  }, [vaultData, selectedProposalId]);

  const unreadCount = useMemo(
    () => (vaultData?.notifications || []).filter((n) => !n.read).length,
    [vaultData]
  );

  const syncStatusLabel =
    syncStatus === 'syncing'
      ? 'Syncing...'
      : syncStatus === 'error'
      ? `Sync error: ${syncStatusMessage}`
      : syncStatus === 'synced'
      ? syncStatusMessage || 'Up to date'
      : 'Auto-sync ready';

  if (serverBooting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F2EA] text-[#151719] dark:bg-[#24292F] dark:text-[#F7F2EA]">
        <span className="font-display-condensed text-lg">Loading workspace...</span>
      </div>
    );
  }

  if (!serverUser && serverBootError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F2EA] px-4 text-[#151719] dark:bg-[#24292F] dark:text-[#F7F2EA]">
        <div className="w-full max-w-md rounded-2xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-6 text-center">
          <p className="text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]">
            Connection problem
          </p>
          <h1 className="mt-1 font-display-condensed text-2xl">Could not load the workspace</h1>
          <p className="mt-2 text-sm text-[#4A4E54] dark:text-[#B8B4AC]">{serverBootError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#B60212] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#96020F]"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!serverUser) {
    return (
      <AuthScreen
        isDark={isDark}
        onToggleTheme={() => handleToggleTheme()}
        onAuthenticated={(token, user) => {
          applyServerSession(token, user).catch((err) => {
            setServerBootError(
              err instanceof Error ? err.message : 'Could not load the workspace.'
            );
          });
        }}
      />
    );
  }

  if (!homeUnlocked) {
    return (
      <HomeLandingPage
        isDark={isDark}
        onToggleTheme={() => handleToggleTheme()}
        onVerifyPasskey={handleVerifyHomePasskey}
      />
    );
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F2EA] text-[#151719] dark:bg-[#24292F] dark:text-[#F7F2EA]">
        <span className="font-display-condensed text-lg">Loading workspace...</span>
      </div>
    );
  }

  if (showOnboarding && !serverUser) {
    return (
      <OnboardingFlow
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        initialProfile={editingProfile ? vaultData?.profile : undefined}
        existingProposals={editingProfile ? vaultData?.proposals : undefined}
        onComplete={handleOnboardingComplete}
        onReturnToHome={handleReturnToHome}
        onJoinWorkspace={handleJoinWorkspace}
        onCancelIfReturning={
          editingProfile && vaultData
            ? () => {
                setShowOnboarding(false);
                setEditingProfile(false);
              }
            : storedUsers.length > 0
            ? () => {
                setShowOnboarding(false);
                setEditingProfile(false);
              }
            : undefined
        }
      />
    );
  }

  if (!vaultData && existingEnvelope && !serverUser) {
    return (
      <VaultLockScreen
        isDark={isDark}
        onToggleTheme={() => handleToggleTheme()}
        vaultId={existingEnvelope.vaultId}
        updatedAt={existingEnvelope.updatedAt}
        onUnlock={handleUnlockVault}
        onImportEncryptedFile={handleImportEncryptedFromLock}
        onResetVault={handleResetVault}
        onReturnToHome={handleReturnToHome}
      />
    );
  }

  if (!vaultData && storedUsers.length > 0 && !serverUser) {
    return (
      <AccountSwitchScreen
        isDark={isDark}
        onToggleTheme={() => handleToggleTheme()}
        users={storedUsers}
        onSelectUser={handleSelectStoredUser}
        onCreateNewProfile={() => {
          setEditingProfile(false);
          setShowOnboarding(true);
        }}
        onReturnToHome={handleReturnToHome}
        errorMessage={switchError}
      />
    );
  }

  if (!vaultData) {
    if (serverUser) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F2EA] text-[#151719] dark:bg-[#24292F] dark:text-[#F7F2EA]">
          <span className="font-display-condensed text-lg">Loading workspace...</span>
        </div>
      );
    }
    return (
      <OnboardingFlow
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onComplete={handleOnboardingComplete}
        onReturnToHome={handleReturnToHome}
        onJoinWorkspace={handleJoinWorkspace}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F2EA] text-[#151719] dark:bg-[#24292F] dark:text-[#F7F2EA] transition-colors">
      {/* Uniform 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9]/95 dark:bg-[#1B1F24]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-3.5">
          {/* Zone 1: Brand Title (returns to Home Page) */}
          <button
            type="button"
            onClick={handleReturnToHome}
            aria-label="Return to home page"
            className="flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#B60212] hover:opacity-85 transition-opacity"
          >
            <span className="font-display-condensed text-xl tracking-tight text-[#151719] dark:text-[#F7F2EA]">
              merqato.digital
            </span>
          </button>

          {/* Zone 2: Clean Partner Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {[
              { id: 'qa' as ActiveTab, label: 'Project Q&A' },
              { id: 'dashboard' as ActiveTab, label: 'All Proposals' },
              { id: 'media' as ActiveTab, label: 'Media & Links' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                  activeTab === item.id
                    ? 'border-b-2 border-[#B60212] text-[#151719] dark:text-[#F7F2EA] font-semibold'
                    : 'text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212] dark:hover:text-[#E7CCB1]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={() => setShowNewProposalModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B60212] px-3.5 sm:px-4 py-2 text-xs font-semibold text-white hover:bg-[#96020F] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>New Proposal</span>
          </button>
        </div>
      </header>

      {/* Even 3-Column Mobile & Small-Tablet Tab Strip */}
      <div className="grid grid-cols-3 gap-1 md:hidden border-b border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-4 sm:px-6 py-2">
        {[
          { id: 'qa' as ActiveTab, label: 'Project Q&A' },
          { id: 'dashboard' as ActiveTab, label: 'All Proposals' },
          { id: 'media' as ActiveTab, label: 'Media & Links' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`rounded-md px-2 py-2 text-center text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === item.id
                ? 'bg-[#B60212] text-white'
                : 'text-[#4A4E54] dark:text-[#B8B4AC] hover:bg-[#F7F2EA] dark:hover:bg-[#24292F]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Workspace Utility Toolbar (Search, Dark Mode, Push Alerts, Export, User Switch) */}
      <div className="border-b border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F]">
        <div className="mx-auto flex max-w-6xl flex-col lg:flex-row lg:items-center justify-between gap-2.5 px-4 sm:px-6 lg:px-8 py-2.5">
          <div className="relative w-full lg:flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3 sm:top-2.5 h-4 w-4 text-[#4A4E54] dark:text-[#B8B4AC]" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search questions, answers, links..."
              className="min-h-[42px] sm:min-h-[36px] w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] pl-9 pr-8 py-2 text-base sm:text-xs focus:border-[#B60212] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-2.5 sm:top-2 text-[#4A4E54] hover:text-[#B60212]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 min-[460px]:grid-cols-4 sm:flex sm:flex-wrap sm:items-center sm:justify-end gap-2 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => handleToggleTheme()}
              className="inline-flex h-10 sm:h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3 text-xs font-medium hover:border-[#B60212] transition-colors whitespace-nowrap"
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5 text-[#CD7C32]" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[#24292F]" />
              )}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifications((v) => !v);
                  setShowExportMenu(false);
                }}
                className="inline-flex h-10 sm:h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3 text-xs font-medium hover:border-[#B60212] transition-colors whitespace-nowrap"
              >
                <Bell className="h-3.5 w-3.5 text-[#B60212]" />
                <span>Updates</span>
                {unreadCount > 0 && (
                  <span className="font-mono-tabular font-bold text-[#B60212] dark:text-[#E7CCB1]">
                    ({unreadCount})
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 z-40 mt-2 w-[min(21rem,calc(100vw-2rem))] sm:w-96 rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 shadow-lg">
                  <div className="flex items-center justify-between border-b border-[#E2D9CB] dark:border-[#3B424B] pb-2.5">
                    <span className="text-xs font-bold">Activity &amp; Push Updates</span>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            persistVault({
                              ...vaultData,
                              notifications: vaultData.notifications.map((n) => ({
                                ...n,
                                read: true,
                              })),
                            })
                          }
                          className="text-[11px] font-semibold text-[#B60212] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowNotifications(false)}
                        className="text-[#4A4E54] hover:text-[#B60212]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                    {vaultData.notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                        No activity updates yet.
                      </p>
                    ) : (
                      vaultData.notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (n.proposalId) {
                              setSelectedProposalId(n.proposalId);
                              setActiveTab('qa');
                            }
                            persistVault({
                              ...vaultData,
                              notifications: vaultData.notifications.map((item) =>
                                item.id === n.id ? { ...item, read: true } : item
                              ),
                            });
                            setShowNotifications(false);
                          }}
                          className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                            n.read
                              ? 'border-transparent bg-transparent opacity-80'
                              : 'border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F]'
                          }`}
                        >
                          <p className="text-xs leading-snug">
                            <span className="font-semibold">{n.actorName}</span> {n.actionText}
                          </p>
                          <p className="mt-1 text-[11px] text-[#4A4E54] dark:text-[#B8B4AC] font-mono-tabular">
                            {n.proposalTitle} · {formatDateTime(n.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowExportMenu((v) => !v);
                  setShowNotifications(false);
                }}
                className="inline-flex h-10 sm:h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3 text-xs font-medium hover:border-[#B60212] transition-colors whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#CD7C32]" />
                <span>Export</span>
              </button>
              {showExportMenu && (
                <div className="absolute right-0 z-40 mt-2 w-52 rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-1.5 shadow-lg">
                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="w-full rounded-md px-3 py-2 text-left text-xs font-semibold hover:bg-[#F7F2EA] dark:hover:bg-[#24292F]"
                  >
                    Markdown Q&amp;A Brief (.md)
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="w-full rounded-md px-3 py-2 text-left text-xs hover:bg-[#F7F2EA] dark:hover:bg-[#24292F]"
                  >
                    Proposals Ledger (.csv)
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="w-full rounded-md px-3 py-2 text-left text-xs hover:bg-[#F7F2EA] dark:hover:bg-[#24292F]"
                  >
                    Readable JSON (.json)
                  </button>
                  {!serverUser && (
                    <button
                      type="button"
                      onClick={handleExportEncrypted}
                      className="w-full rounded-md px-3 py-2 text-left text-xs hover:bg-[#F7F2EA] dark:hover:bg-[#24292F]"
                    >
                      Encrypted Backup (.merqato.enc)
                    </button>
                  )}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out or switch isolated user profile"
              className="inline-flex h-10 sm:h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3 text-xs font-medium hover:border-[#B60212] transition-colors whitespace-nowrap"
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#B60212]" />
              <span className="max-w-[90px] sm:max-w-[110px] truncate">{vaultData.profile.name}</span>
              <LogOut className="h-3 w-3 shrink-0 text-[#4A4E54] dark:text-[#B8B4AC]" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'qa' && activeProposal && (
          <div className="space-y-5">
            {vaultData.proposals.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <span className="text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC] whitespace-nowrap">
                  Project:
                </span>
                {vaultData.proposals.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProposalId(p.id)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      p.id === activeProposal.id
                        ? 'border-[#B60212] bg-[#B60212] text-white'
                        : 'border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] hover:border-[#B60212]'
                    }`}
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            )}

            <QuestionWorkspace
              key={`${vaultData.profile.id}_${activeProposal.id}`}
              proposal={activeProposal}
              profile={vaultData.profile}
              capabilities={capabilities}
              searchQuery={searchQuery}
              onBackToDashboard={() => setActiveTab('dashboard')}
              onUpdateProposal={handleUpdateProposal}
            />
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-medium text-[#B60212] dark:text-[#E7CCB1]">
                {vaultData.profile.name} · {vaultData.profile.role} · {vaultData.profile.locationLabel}
              </p>
              <h1 className="mt-1 font-display-condensed text-3xl text-balance">
                All Business Proposals
              </h1>
            </div>

            <ProposalsDashboard
              proposals={vaultData.proposals}
              searchQuery={searchQuery}
              onSelectProposal={(id) => {
                setSelectedProposalId(id);
                setActiveTab('qa');
              }}
              onOpenNewProposal={() => setShowNewProposalModal(true)}
              onDeleteProposal={handleDeleteProposal}
            />
          </div>
        )}

        {activeTab === 'media' && (
          <MediaLinksHub
            proposals={vaultData.proposals}
            searchQuery={searchQuery}
            onOpenProposal={(id) => {
              setSelectedProposalId(id);
              setActiveTab('qa');
            }}
          />
        )}
      </main>

      <SiteFooter
        isDark={isDark}
        workspaceActions={{
          onReturnToHome: handleReturnToHome,
          onEditProfile: () => {
            setEditingProfile(true);
            setShowOnboarding(true);
          },
          onLogout: handleLogout,
          onOpenAdmin: () => setShowAdminSettings(true),
        }}
      />

      {showNewProposalModal && (
        <NewProposalModal
          authorName={vaultData.profile.name}
          ownerUserId={vaultData.profile.id}
          onClose={() => setShowNewProposalModal(false)}
          onCreate={handleCreateProposal}
        />
      )}

      {showAdminSettings && serverUser && serverToken && (
        <TeamModal
          token={serverToken}
          currentUser={serverUser}
          onClose={() => setShowAdminSettings(false)}
        />
      )}

      {showAdminSettings && !serverUser && (
        <AdminSettingsModal
          vaultData={vaultData}
          capabilities={capabilities}
          hasCustomLock={hasCustomLock}
          onClose={() => setShowAdminSettings(false)}
          onChangeStorageBackend={handleChangeStorageBackend}
          onSetCustomLockPassphrase={handleSetCustomLockPassphrase}
          onClearCustomLock={handleClearCustomLock}
          onExportEncrypted={handleExportEncrypted}
          onImportPackage={handleImportPackageInWorkspace}
          onPushRemote={handlePushRemote}
          onPullRemote={handlePullRemote}
          onSetSyncPassphrase={handleSetSyncPassphrase}
          syncStatusLabel={syncStatusLabel}
          onLockVault={handleLockVault}
          onReopenOnboarding={() => {
            setEditingProfile(true);
            setShowOnboarding(true);
          }}
        />
      )}
    </div>
  );
}
