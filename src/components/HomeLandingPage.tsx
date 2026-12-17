import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Mail,
  Moon,
  Sun,
} from 'lucide-react';
import { SiteFooter } from './SiteFooter';

interface HomeLandingPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onVerifyPasskey: (passkey: string) => boolean;
}

export const HomeLandingPage: React.FC<HomeLandingPageProps> = ({
  isDark,
  onToggleTheme,
  onVerifyPasskey,
}) => {
  const [passkey, setPasskey] = useState('');
  const [showPasskey, setShowPasskey] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = passkey.trim();
    if (!cleaned) {
      setErrorMsg('Please enter your 4-digit passkey.');
      return;
    }
    const ok = onVerifyPasskey(cleaned);
    if (!ok) {
      setErrorMsg('Invalid passkey. Please check and try again.');
    } else {
      setErrorMsg('');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F2EA] text-[#151719] dark:bg-[#24292F] dark:text-[#F7F2EA] transition-colors">
      {/* Uniform Top Bar matching workspace & tablet/mobile proportions */}
      <header className="sticky top-0 z-30 border-b border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9]/95 dark:bg-[#1B1F24]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-3.5">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="merqato.digital Home"
            className="flex items-center py-1 px-0.5 text-left shrink-0 focus-visible:outline-2 focus-visible:outline-[#B60212] hover:opacity-85 transition-opacity"
          >
            <div className="leading-none">
              <span className="font-display-condensed text-xl tracking-tight text-[#151719] dark:text-[#F7F2EA] block">
                merqato.digital
              </span>
              <span className="text-[10px] font-semibold tracking-[0.18em] text-[#4A4E54] dark:text-[#B8B4AC] uppercase">
                Digital Studio
              </span>
            </div>
          </button>

          <div className="flex items-center gap-3 sm:gap-5">
            <a
              href="https://merqato.digital/"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212] dark:hover:text-[#E7CCB1] transition-colors"
            >
              <Globe className="h-3.5 w-3.5 text-[#B60212]" />
              <span>merqato.digital</span>
            </a>
            <a
              href="mailto:david@merqato.digital"
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212] dark:hover:text-[#E7CCB1] transition-colors"
            >
              <Mail className="h-3.5 w-3.5 text-[#CD7C32]" />
              <span>david@merqato.digital</span>
            </a>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to Light Paper theme' : 'Switch to Dark Slate theme'}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 text-xs font-medium hover:border-[#B60212] transition-colors whitespace-nowrap"
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5 text-[#CD7C32]" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[#24292F]" />
              )}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Hero & Passkey Gate */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="w-full max-w-2xl text-center space-y-3 mb-6 sm:mb-8">
          <p className="text-[11px] sm:text-xs font-semibold tracking-[0.16em] uppercase text-[#B60212] dark:text-[#E7CCB1]">
            Built in Palawan · Private Partner Workspace
          </p>
          <h1 className="font-display-condensed text-3xl sm:text-4xl md:text-5xl text-balance leading-[1.08] text-[#151719] dark:text-[#F7F2EA]">
            We make businesses{' '}
            <span className="font-editorial-italic font-normal text-[#B60212] dark:text-[#E7CCB1]">
              work better.
            </span>
          </h1>
          <p className="mx-auto max-w-xl text-xs sm:text-sm text-[#4A4E54] dark:text-[#B8B4AC] leading-relaxed">
            We combine people, technology, and intelligent automation to solve business problems, create opportunities, and make things happen.
          </p>
        </div>

        {/* Hero Editorial Artwork — uncropped across mobile, tablet, and desktop */}
        <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#1B1F24] shadow-sm">
          <img
            src="/assets/aistudio/WhatsApp_Image_2026-12-09_at_9.49.13_AM_76844b8a.jpeg"
            alt="Precision watchmaking ink and crimson gear illustration"
            className="w-full h-auto block object-contain"
          />
        </div>

        {/* Sign-In Passkey Card directly below the Hero Image */}
        <section className="mt-6 w-full max-w-md rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-5 sm:p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="home-passkey-input"
                className="flex items-center gap-2 text-sm font-bold text-[#151719] dark:text-[#F7F2EA]"
              >
                <KeyRound className="h-4 w-4 text-[#B60212]" />
                <span>Sign In with Passkey</span>
              </label>
              <span className="text-[11px] font-medium text-[#4A4E54] dark:text-[#B8B4AC]">
                4-digit access code
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <input
                  id="home-passkey-input"
                  type={showPasskey ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  autoFocus
                  value={passkey}
                  onChange={(e) => {
                    setPasskey(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Enter passkey"
                  className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] pl-4 pr-10 py-2.5 text-base font-mono-tabular tracking-[0.28em] text-[#151719] dark:text-[#F7F2EA] focus:border-[#B60212] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasskey((v) => !v)}
                  aria-label={showPasskey ? 'Hide passkey' : 'Show passkey'}
                  className="absolute right-3 top-2.5 text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212]"
                >
                  {showPasskey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <button
                type="submit"
                className="inline-flex h-11 sm:h-auto items-center justify-center gap-1.5 rounded-lg bg-[#B60212] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#96020F] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Sign In</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-[#B60212] dark:text-[#E7CCB1]" role="alert">
                {errorMsg}
              </p>
            )}
          </form>
        </section>
      </main>

      <SiteFooter
        isDark={isDark}
        onLogoClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      />
    </div>
  );
};
