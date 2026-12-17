import React from 'react';
import { ArrowRight, Moon, Plus, Sun, UserCheck } from 'lucide-react';
import type { StoredUserSummary } from '../types/app';
import { formatDateTime } from '../lib/format';
import { PalawanCollectiveLogo } from './BrandMark';
import { SiteFooter } from './SiteFooter';

interface AccountSwitchScreenProps {
  isDark: boolean;
  onToggleTheme: () => void;
  users: StoredUserSummary[];
  onSelectUser: (user: StoredUserSummary) => Promise<void>;
  onCreateNewProfile: () => void;
  onReturnToHome?: () => void;
  errorMessage?: string;
}

export const AccountSwitchScreen: React.FC<AccountSwitchScreenProps> = ({
  isDark,
  onToggleTheme,
  users,
  onSelectUser,
  onCreateNewProfile,
  onReturnToHome,
  errorMessage,
}) => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F2EA] text-[#151719] dark:bg-[#24292F] dark:text-[#F7F2EA] transition-colors">
      <header className="sticky top-0 z-30 border-b border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9]/95 dark:bg-[#1B1F24]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-3.5">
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
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 text-xs font-medium"
          >
            {isDark ? <Sun className="h-3.5 w-3.5 text-[#CD7C32]" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]">
              Isolated Encrypted Profiles
            </p>
            <h1 className="mt-1 font-display-condensed text-3xl sm:text-4xl">
              Sign in or switch partner profile
            </h1>
            <p className="mt-1.5 text-sm text-[#4A4E54] dark:text-[#B8B4AC]">
              Each user has an isolated encrypted workspace on this device. Your saved proposals and answers stay intact when you log out.
            </p>
          </div>
          <PalawanCollectiveLogo isDark={isDark} className="h-20 sm:h-24 w-auto object-contain shrink-0" />
        </div>

        {errorMessage && (
          <p className="mb-4 rounded-lg border border-[#B60212]/40 bg-[#B60212]/10 px-4 py-2.5 text-xs text-[#B60212] dark:text-[#F7F2EA]">
            {errorMessage}
          </p>
        )}

        <div className="space-y-3">
          {users.map((user) => (
            <button
              key={user.userId}
              type="button"
              onClick={() => onSelectUser(user)}
              className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-5 text-left hover:border-[#B60212] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E7CCB1]/40 dark:bg-[#24292F] text-[#B60212] dark:text-[#E7CCB1]">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display-condensed text-xl text-[#151719] dark:text-[#F7F2EA] truncate">
                    {user.name}
                  </p>
                  <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC] truncate">
                    {user.role} · {user.locationLabel} · Updated{' '}
                    <span className="font-mono-tabular">{formatDateTime(user.updatedAt)}</span>
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#B60212] px-4 py-2 text-xs font-semibold text-white shrink-0">
                <span>Sign In</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          ))}
        </div>

        <div className="mt-6 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
            Need a separate partner account on this device?
          </p>
          <button
            type="button"
            onClick={onCreateNewProfile}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-4 py-2 text-xs font-semibold hover:border-[#B60212] transition-colors"
          >
            <Plus className="h-4 w-4 text-[#B60212]" />
            <span>Create New Profile</span>
          </button>
        </div>
      </main>

      <SiteFooter isDark={isDark} onLogoClick={onReturnToHome} />
    </div>
  );
};
