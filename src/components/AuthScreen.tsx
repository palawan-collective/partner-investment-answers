import React, { useState } from 'react';
import { ArrowRight, LogIn, Moon, Sun, UserPlus } from 'lucide-react';
import {
  loginAccount,
  registerAccount,
  setServerToken,
  type AuthUser,
} from '../lib/serverApi';

interface AuthScreenProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
}

const INPUT_CLASS =
  'w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-base sm:text-sm text-[#151719] dark:text-[#F7F2EA] focus:border-[#B60212] focus:outline-none';

export const AuthScreen: React.FC<AuthScreenProps> = ({
  isDark,
  onToggleTheme,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result =
        mode === 'register'
          ? await registerAccount({ name: name.trim(), email: email.trim(), password })
          : await loginAccount({ email: email.trim(), password });
      setServerToken(result.token, remember);
      onAuthenticated(result.token, result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F2EA] text-[#151719] dark:bg-[#24292F] dark:text-[#F7F2EA] transition-colors">
      <header className="border-b border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9]/95 dark:bg-[#1B1F24]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8 py-3.5">
          <span className="font-display-condensed text-xl tracking-tight whitespace-nowrap">
            merqato.digital
          </span>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-1.5 text-xs font-semibold"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-6 sm:p-8 shadow-sm">
            <p className="text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]">
              Private Partner Workspace
            </p>
            <h1 className="mt-1 font-display-condensed text-3xl">
              {mode === 'register' ? 'Create the admin account' : 'Welcome back'}
            </h1>
            <p className="mt-1.5 text-sm text-[#4A4E54] dark:text-[#B8B4AC]">
              {mode === 'register'
                ? 'First account on this site becomes the admin. Partners are added by the admin.'
                : 'Sign in with your email and password.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="mb-1.5 block text-sm font-semibold">
                    Your Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. David Smith"
                    autoComplete="name"
                    className={INPUT_CLASS}
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="mb-1.5 block text-sm font-semibold">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="mb-1.5 block text-sm font-semibold">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  className={INPUT_CLASS}
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 accent-[#B60212]"
                />
                <span>Remember me on this device</span>
              </label>

              {error && (
                <p role="alert" className="text-xs font-medium text-[#B60212] dark:text-[#E7CCB1]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy || !email.trim() || password.length < 6 || (mode === 'register' && name.trim().length < 2)}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#B60212] px-5 py-3 text-sm font-semibold text-white hover:bg-[#96020F] disabled:opacity-45 transition-colors"
              >
                {mode === 'register' ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                <span>
                  {busy
                    ? 'Please wait...'
                    : mode === 'register'
                    ? 'Create Admin Account'
                    : 'Sign In'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-4 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setMode((m) => (m === 'login' ? 'register' : 'login'));
                  setError('');
                }}
                className="text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1] hover:underline"
              >
                {mode === 'login'
                  ? 'First time setting this up? Create the admin account'
                  : 'Already have an account? Sign in'}
              </button>
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
            No email verification. Your account is just your email and password.
          </p>
        </div>
      </main>
    </div>
  );
};
