import React from 'react';
import { Globe, Instagram, Linkedin, Mail, Twitter } from 'lucide-react';
import { PalawanCollectiveLogo } from './BrandMark';

interface SiteFooterProps {
  isDark: boolean;
  onLogoClick?: () => void;
  workspaceActions?: {
    onReturnToHome: () => void;
    onEditProfile: () => void;
    onLogout: () => void;
    onOpenAdmin: () => void;
  };
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  isDark,
  onLogoClick,
  workspaceActions,
}) => {
  const handleLogoClick =
    onLogoClick ||
    workspaceActions?.onReturnToHome ||
    (() => window.scrollTo({ top: 0, behavior: 'smooth' }));

  return (
    <footer className="border-t border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9]/95 dark:bg-[#1B1F24]/95">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Main Footer Row: Enlarged Palawan Collective Logo + Website & Email */}
        <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            <button
              type="button"
              onClick={handleLogoClick}
              aria-label="Return to home page"
              title="Return to home page"
              className="cursor-pointer rounded-lg p-1 focus-visible:outline-2 focus-visible:outline-[#B60212] hover:opacity-85 transition-opacity shrink-0"
            >
              <PalawanCollectiveLogo
                isDark={isDark}
                className="h-20 sm:h-24 w-auto object-contain shrink-0"
              />
            </button>
            <div className="space-y-1.5 max-w-sm">
              <p className="font-display-condensed text-lg text-[#151719] dark:text-[#F7F2EA]">
                MerQato Digital · Palawan Collective
              </p>
              <p className="text-xs leading-relaxed text-[#4A4E54] dark:text-[#B8B4AC]">
                We make businesses work better—combining people, technology, and intelligent automation.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2.5 text-xs md:items-end">
            <a
              href="https://merqato.digital/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 font-semibold text-[#B60212] dark:text-[#E7CCB1] hover:underline underline-offset-4"
            >
              <Globe className="h-4 w-4 shrink-0" />
              <span>https://merqato.digital/</span>
            </a>
            <a
              href="mailto:david@merqato.digital"
              className="inline-flex items-center gap-2 font-medium text-[#151719] dark:text-[#F7F2EA] hover:text-[#B60212] dark:hover:text-[#E7CCB1] transition-colors"
            >
              <Mail className="h-4 w-4 shrink-0 text-[#CD7C32]" />
              <span>david@merqato.digital</span>
            </a>

            {workspaceActions && (
              <div className="flex flex-wrap items-center justify-center md:justify-end gap-3 pt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                <button
                  type="button"
                  onClick={workspaceActions.onReturnToHome}
                  className="hover:text-[#B60212] underline underline-offset-4"
                >
                  Home
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={workspaceActions.onEditProfile}
                  className="hover:text-[#B60212] underline underline-offset-4"
                >
                  Edit Profile
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={workspaceActions.onLogout}
                  className="hover:text-[#B60212] underline underline-offset-4"
                >
                  Switch / Log Out
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={workspaceActions.onOpenAdmin}
                  className="hover:text-[#B60212] underline underline-offset-4"
                >
                  Admin
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Very Bottom Strip: Attribution + Modern Transparent Social Lucide Links */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-[#E2D9CB]/80 dark:border-[#3B424B]/80 pt-5 sm:flex-row">
          <span className="text-[11px] text-[#4A4E54] dark:text-[#B8B4AC] text-center sm:text-left">
            Built in Palawan · End-to-End Encrypted Local Workspace
          </span>

          <nav aria-label="Social links" className="flex flex-wrap items-center justify-center gap-2.5">
            <a
              href="https://www.linkedin.com/in/davidlesmith/"
              target="_blank"
              rel="noreferrer"
              aria-label="David Smith on LinkedIn"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#151719]/15 dark:border-[#F7F2EA]/15 bg-transparent px-3.5 py-1.5 text-xs font-medium text-[#151719]/80 dark:text-[#F7F2EA]/80 backdrop-blur-sm hover:border-[#B60212] hover:bg-[#B60212]/10 hover:text-[#B60212] dark:hover:text-[#E7CCB1] transition-all"
            >
              <Linkedin className="h-3.5 w-3.5" />
              <span>LinkedIn</span>
            </a>
            <a
              href="https://x.com/merqatodigital"
              target="_blank"
              rel="noreferrer"
              aria-label="MerQato Digital on X"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#151719]/15 dark:border-[#F7F2EA]/15 bg-transparent px-3.5 py-1.5 text-xs font-medium text-[#151719]/80 dark:text-[#F7F2EA]/80 backdrop-blur-sm hover:border-[#B60212] hover:bg-[#B60212]/10 hover:text-[#B60212] dark:hover:text-[#E7CCB1] transition-all"
            >
              <Twitter className="h-3.5 w-3.5" />
              <span>X</span>
            </a>
            <a
              href="https://www.instagram.com/palawancollective"
              target="_blank"
              rel="noreferrer"
              aria-label="Palawan Collective on Instagram"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#151719]/15 dark:border-[#F7F2EA]/15 bg-transparent px-3.5 py-1.5 text-xs font-medium text-[#151719]/80 dark:text-[#F7F2EA]/80 backdrop-blur-sm hover:border-[#B60212] hover:bg-[#B60212]/10 hover:text-[#B60212] dark:hover:text-[#E7CCB1] transition-all"
            >
              <Instagram className="h-3.5 w-3.5" />
              <span>Instagram</span>
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
};
