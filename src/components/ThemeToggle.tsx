import { Moon, Sun } from 'lucide-react';

export type AppTheme = 'light' | 'dark';

interface ThemeToggleProps {
  theme: AppTheme;
  onToggle: () => void;
  variant?: 'header' | 'surface' | 'pill';
  className?: string;
}

export function ThemeToggle({
  theme,
  onToggle,
  variant = 'surface',
  className = '',
}: ThemeToggleProps) {
  const isDark = theme === 'dark';
  const label = isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Malam';

  if (variant === 'header') {
    return (
      <button
        type="button"
        onClick={onToggle}
        title={label}
        aria-label={label}
        className={`flex h-10 w-10 items-center justify-center rounded-full border border-white/60 bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0 ${className}`}
      >
        {isDark ? <Sun className="h-4.5 w-4.5 text-amber-300" /> : <Moon className="h-4.5 w-4.5" />}
      </button>
    );
  }

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={onToggle}
        title={label}
        aria-label={label}
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-3 py-2 text-xs font-semibold text-[#29213A] hover:border-[#7B2CBF] hover:text-[#7B2CBF] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${className}`}
      >
        {isDark ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5 text-[#7B2CBF]" />}
        <span>{isDark ? 'Mode Terang' : 'Mode Malam'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      title={label}
      aria-label={label}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6C5D5] bg-white text-[#29213A] hover:border-[#7B2CBF] hover:text-[#7B2CBF] transition-colors cursor-pointer shrink-0 ${className}`}
    >
      {isDark ? <Sun className="h-4.5 w-4.5 text-amber-300" /> : <Moon className="h-4.5 w-4.5 text-[#7B2CBF]" />}
    </button>
  );
}
