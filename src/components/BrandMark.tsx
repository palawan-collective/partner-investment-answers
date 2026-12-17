import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface PalawanCollectiveLogoProps {
  isDark: boolean;
  className?: string;
}

export const PalawanCollectiveLogo: React.FC<PalawanCollectiveLogoProps> = ({
  isDark,
  className = 'h-20 w-auto object-contain',
}) => {
  const [failed, setFailed] = useState(false);
  const src = isDark
    ? '/assets/palawan-collective-dark.png'
    : '/assets/palawan-collective-light.png';

  if (failed) {
    return (
      <span className="font-display-condensed text-sm tracking-wider text-[#151719] dark:text-[#F7F2EA]">
        PALAWAN COLLECTIVE
      </span>
    );
  }

  return (
    <img
      src={src}
      alt="Palawan Collective"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

interface TooltipHintProps {
  tip: string;
  label?: string;
}

export const TooltipHint: React.FC<TooltipHintProps> = ({ tip, label = 'Helpful tip' }) => {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={label}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#4A4E54] hover:text-[#B60212] dark:text-[#B8B4AC] dark:hover:text-[#E7CCB1] focus-visible:outline-2 focus-visible:outline-[#B60212] transition-colors"
      >
        <HelpCircle className="h-4 w-4" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-40 mb-2 w-64 -translate-x-1/2 rounded-lg border border-[#D8CFC0] bg-[#151719] px-3 py-2 text-xs leading-relaxed text-[#F7F2EA] shadow-lg dark:border-[#3B424B] dark:bg-[#1B1F24]"
        >
          {tip}
        </span>
      )}
    </span>
  );
};
