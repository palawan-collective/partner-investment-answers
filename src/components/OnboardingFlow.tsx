import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  MapPin,
  Moon,
  Sun,
  UserCheck,
} from 'lucide-react';
import type { Proposal, UserProfile, UserRole } from '../types/app';
import { generateVaultId } from '../lib/crypto';
import { createStarterProposals } from '../lib/seedData';
import { PalawanCollectiveLogo, TooltipHint } from './BrandMark';
import { SiteFooter } from './SiteFooter';

interface OnboardingFlowProps {
  isDark: boolean;
  onToggleTheme: (theme: 'light' | 'dark') => void;
  initialProfile?: UserProfile;
  existingProposals?: Proposal[];
  onComplete: (result: {
    profile: UserProfile;
    proposals: Proposal[];
    startProposalId: string;
  }) => Promise<void>;
  onCancelIfReturning?: () => void;
  onReturnToHome?: () => void;
  onJoinWorkspace?: (vaultId: string, passphrase: string) => Promise<void>;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  isDark,
  onToggleTheme,
  initialProfile,
  existingProposals,
  onComplete,
  onCancelIfReturning,
  onReturnToHome,
  onJoinWorkspace,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [showJoin, setShowJoin] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinPass, setJoinPass] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');

  const [name, setName] = useState(initialProfile?.name || '');
  const [role, setRole] = useState<UserRole>(initialProfile?.role || 'Partner');
  const [locationLabel, setLocationLabel] = useState(
    initialProfile?.locationLabel || 'Palawan, Philippines'
  );
  const [coords, setCoords] = useState<{ lat: number; lng: number } | undefined>(
    initialProfile?.coordinates
  );
  const [email, setEmail] = useState(initialProfile?.email || '');
  const [locating, setLocating] = useState(false);

  const [notificationsEnabled, setNotificationsEnabled] = useState(
    initialProfile?.notificationsEnabled ?? true
  );
  const [pushStatus, setPushStatus] = useState<'default' | 'granted' | 'denied'>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'default'
  );

  const emailValid = useMemo(() => {
    if (!email.trim()) return true;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  }, [email]);

  const nameValid = name.trim().length >= 2;
  const canStart = nameValid && emailValid;

  const progressSteps = [
    { label: 'Enter Name', done: nameValid },
    { label: 'Role & Location', done: nameValid && locationLabel.trim().length > 0 },
    { label: 'Theme & Alerts', done: canStart },
  ];
  const completedCount = progressSteps.filter((s) => s.done).length;
  const progressPercent = Math.round((completedCount / progressSteps.length) * 100);

  const handleDetectLocation = () => {
    if (!('geolocation' in navigator)) {
      setErrorMsg('Location detection is unavailable. Just type your city.');
      return;
    }
    setLocating(true);
    setErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setCoords({ lat, lng });
        setLocationLabel((prev) =>
          prev.trim()
            ? `${prev.split('(')[0].trim()} (${lat}, ${lng})`
            : `Coordinates ${lat}, ${lng}`
        );
        setLocating(false);
      },
      () => {
        setLocating(false);
        setErrorMsg('GPS skipped — typing your city works great.');
      },
      { timeout: 8000 }
    );
  };

  const handleRequestPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setPushStatus(perm);
    if (perm === 'granted') {
      setNotificationsEnabled(true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canStart) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const cleanName = name.trim();
      const userId = initialProfile?.id || `usr_${Date.now()}`;
      const profile: UserProfile = {
        id: userId,
        name: cleanName,
        role,
        email: email.trim(),
        websiteUrl: initialProfile?.websiteUrl || 'https://merqato.digital/',
        locationLabel: locationLabel.trim() || 'Remote',
        coordinates: coords,
        notificationsEnabled,
        pushGranted: pushStatus === 'granted',
        currencyPrimary: 'PHP',
        themePreference: isDark ? 'dark' : 'light',
        storageBackend: initialProfile?.storageBackend || 'local-e2ee',
        vaultId: initialProfile?.vaultId || generateVaultId(),
        onboardingCompleted: true,
        createdAt: initialProfile?.createdAt || new Date().toISOString(),
      };

      const proposals =
        existingProposals && existingProposals.length > 0
          ? existingProposals
          : createStarterProposals(cleanName, userId);

      await onComplete({
        profile,
        proposals,
        startProposalId: proposals[0].id,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start.');
      setSubmitting(false);
    }
  };

  const handleJoinWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onJoinWorkspace) return;
    if (!joinCode.trim() || joinPass.trim().length < 6) {
      setJoinError('Enter the workspace code and the workspace passphrase (6+ characters).');
      return;
    }
    setJoining(true);
    setJoinError('');
    try {
      await onJoinWorkspace(joinCode.trim(), joinPass);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Could not join that workspace.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F2EA] text-[#151719] dark:bg-[#24292F] dark:text-[#F7F2EA] transition-colors">
      <header className="sticky top-0 z-30 border-b border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9]/95 dark:bg-[#1B1F24]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-3.5">
          <button
            type="button"
            onClick={onReturnToHome}
            className="flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-[#B60212] hover:opacity-85 transition-opacity"
          >
            <span className="font-display-condensed text-xl tracking-tight whitespace-nowrap">
              merqato.digital
            </span>
          </button>
          <nav className="hidden md:flex items-center gap-6 text-sm text-[#4A4E54] dark:text-[#B8B4AC]">
            <a
              href="https://merqato.digital/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#B60212] dark:hover:text-[#E7CCB1] whitespace-nowrap"
            >
              merqato.digital
            </a>
            <span className="whitespace-nowrap">Private Partner Q&amp;A</span>
          </nav>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onToggleTheme(isDark ? 'light' : 'dark')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 text-xs font-medium whitespace-nowrap"
            >
              {isDark ? <Sun className="h-3.5 w-3.5 text-[#CD7C32]" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
            {onCancelIfReturning && (
              <button
                type="button"
                onClick={onCancelIfReturning}
                className="text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#151719] whitespace-nowrap"
              >
                Back
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[#B60212] dark:text-[#E7CCB1] mb-1.5">
              Quick Start · {progressPercent}% Ready
            </p>
            <h1 className="font-display-condensed text-3xl sm:text-4xl text-balance leading-tight">
              Set up your profile &amp;{' '}
              <span className="font-editorial-italic font-normal text-[#B60212] dark:text-[#E7CCB1]">
                jump straight into the project.
              </span>
            </h1>
          </div>
          <PalawanCollectiveLogo isDark={isDark} className="h-20 sm:h-24 w-auto object-contain shrink-0" />
        </div>

        {/* Live Progress Indicator */}
        <div className="mb-6 rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4">
          <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-[#E7CCB1]/50 dark:bg-[#2D333B]">
            <div
              className="h-full bg-[#B60212] transition-all duration-200"
              style={{ width: `${Math.max(15, progressPercent)}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            {progressSteps.map((s, idx) => (
              <div key={s.label} className="flex items-center gap-2">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full font-mono-tabular text-[11px] font-semibold ${
                    s.done
                      ? 'bg-[#B60212] text-white'
                      : 'border border-[#D8CFC0] dark:border-[#3B424B] text-[#4A4E54] dark:text-[#B8B4AC]'
                  }`}
                >
                  {s.done ? <Check className="h-3 w-3" /> : idx + 1}
                </span>
                <span className={s.done ? 'font-semibold' : 'text-[#4A4E54] dark:text-[#B8B4AC]'}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-6 sm:p-8 space-y-6"
        >
          {errorMsg && (
            <p className="rounded-lg border border-[#B60212]/40 bg-[#B60212]/10 px-4 py-2.5 text-xs text-[#B60212] dark:text-[#F7F2EA]">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-between border-b border-[#E2D9CB] dark:border-[#3B424B] pb-3">
            <h2 className="font-display-condensed text-xl">Your Profile &amp; Preferences</h2>
            <UserCheck className="h-5 w-5 text-[#B60212]" />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="onb-name" className="text-sm font-semibold">
                  Your Name *
                </label>
                <TooltipHint tip="Appears beside your answers, comments, and shared project images." />
              </div>
              <input
                id="onb-name"
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Mara Santos"
                className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-sm focus:border-[#B60212] focus:outline-none"
              />
              <p className="mt-1.5 text-xs">
                {nameValid ? (
                  <span className="text-emerald-700 dark:text-emerald-400">
                    Ready — attributed as {name.trim()}
                  </span>
                ) : (
                  <span className="text-[#CD7C32]">Enter at least 2 characters to start.</span>
                )}
              </p>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="onb-role" className="text-sm font-semibold">
                  Your Role
                </label>
                <TooltipHint tip="Clarifies whether you are answering as a Partner, Co-Founder, Investor, or Admin." />
              </div>
              <select
                id="onb-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-sm focus:border-[#B60212] focus:outline-none"
              >
                <option value="Partner">Partner</option>
                <option value="Co-Founder">Co-Founder</option>
                <option value="Investor">Investor</option>
                <option value="Advisor">Advisor</option>
                <option value="Admin">Admin</option>
              </select>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="onb-location" className="text-sm font-semibold">
                  City / Location
                </label>
                <TooltipHint tip="Helpful when collaborating across cities or islands." />
              </div>
              <div className="flex gap-2">
                <input
                  id="onb-location"
                  type="text"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="e.g. El Nido, Palawan"
                  className="flex-1 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-sm focus:border-[#B60212] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={locating}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 text-xs font-semibold hover:border-[#B60212] whitespace-nowrap"
                >
                  <MapPin className="h-4 w-4 text-[#B60212]" />
                  <span>{locating ? '...' : 'Pin'}</span>
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="onb-email" className="text-sm font-semibold">
                  Email (Optional)
                </label>
                <TooltipHint tip="Kept privately on your device for exported reports." />
              </div>
              <input
                id="onb-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-sm focus:border-[#B60212] focus:outline-none"
              />
              {!emailValid && (
                <p className="mt-1 text-xs text-[#B60212]">Enter a valid email address.</p>
              )}
            </div>
          </div>

          {/* Theme + Push Row */}
          <div className="grid gap-4 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-5 sm:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold">Appearance</span>
                <TooltipHint tip="Light Paper is the default; switch to Dark Slate anytime." />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onToggleTheme('light')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold ${
                    !isDark
                      ? 'border-[#B60212] bg-[#F7F2EA] text-[#151719]'
                      : 'border-[#3B424B] text-[#B8B4AC]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5 text-[#CD7C32]" />
                  <span>Light Paper</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleTheme('dark')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold ${
                    isDark
                      ? 'border-[#B60212] bg-[#24292F] text-[#F7F2EA]'
                      : 'border-[#D8CFC0] text-[#4A4E54]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark Slate</span>
                </button>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold">Update Notifications</span>
                <TooltipHint tip="Alerts you when new partner answers, comments, or photos arrive." />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleRequestPush}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-2 text-xs font-semibold hover:border-[#B60212]"
                >
                  <Bell className="h-3.5 w-3.5 text-[#B60212]" />
                  <span>{pushStatus === 'granted' ? 'Push Enabled' : 'Enable Push'}</span>
                </button>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                  <input
                    type="checkbox"
                    checked={notificationsEnabled}
                    onChange={(e) => setNotificationsEnabled(e.target.checked)}
                    className="accent-[#B60212]"
                  />
                  <span>In-app alerts</span>
                </label>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#E7CCB1]/20 dark:bg-[#24292F] p-3.5 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
            <span className="font-semibold text-[#151719] dark:text-[#F7F2EA]">Helpful Tip:</span>{' '}
            Your answers are encrypted automatically on your device. You can attach multiple images, Google Drive links, websites, and map pins right inside the first project.
          </div>

          <div className="flex items-center justify-end border-t border-[#E2D9CB] dark:border-[#3B424B] pt-5">
            <button
              type="submit"
              disabled={!canStart || submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#B60212] px-6 py-3 text-sm font-semibold text-white hover:bg-[#96020F] disabled:opacity-45 transition-colors"
            >
              <span>{submitting ? 'Opening Project...' : 'Open First Project & Start Answering'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        {onJoinWorkspace && (
          <section className="mx-auto mt-6 w-full max-w-3xl rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-5">
            <button
              type="button"
              onClick={() => setShowJoin((v) => !v)}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <span>
                <span className="block text-sm font-semibold">
                  Already have a workspace on another device?
                </span>
                <span className="block text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                  Join it with your workspace code and passphrase - no files needed.
                </span>
              </span>
              <span className="text-lg font-bold text-[#B60212] dark:text-[#E7CCB1]">
                {showJoin ? '−' : '+'}
              </span>
            </button>

            {showJoin && (
              <form onSubmit={handleJoinWorkspace} className="mt-4 space-y-3">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Workspace code (from Admin settings on the other device)"
                  className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-sm focus:border-[#B60212] focus:outline-none"
                />
                <input
                  type="password"
                  value={joinPass}
                  onChange={(e) => setJoinPass(e.target.value)}
                  placeholder="Workspace passphrase (shared with your partner)"
                  className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-sm focus:border-[#B60212] focus:outline-none"
                />
                {joinError && (
                  <p role="alert" className="text-xs font-medium text-[#B60212] dark:text-[#E7CCB1]">
                    {joinError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={joining}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#151719] dark:bg-[#E7CCB1] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#151719] disabled:opacity-45 sm:w-auto"
                >
                  <span>{joining ? 'Connecting...' : 'Join Workspace'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}
          </section>
        )}
      </main>
      <SiteFooter isDark={isDark} onLogoClick={onReturnToHome} />
    </div>
  );
};
