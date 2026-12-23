import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, History, Sparkles, X } from 'lucide-react';
import { APP_CHANGELOG, APP_VERSION_LABEL, APP_WATERMARK } from '../config/appVersion';

export type WatermarkVariant = 'footer-dark' | 'footer-admin' | 'sidebar' | 'auth' | 'print';

interface AppWatermarkProps {
  variant: WatermarkVariant;
  className?: string;
}

export function AppWatermark({ variant, className = '' }: AppWatermarkProps) {
  const [changelogOpen, setChangelogOpen] = useState(false);

  useEffect(() => {
    if (!changelogOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChangelogOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [changelogOpen]);

  const modal = changelogOpen
    ? createPortal(
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4 no-print"
          onClick={() => setChangelogOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="bcm-changelog-title"
            className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl bg-white bcm-soft-border shadow-2xl overflow-hidden text-[#29213A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#FCE4EF] bg-[#FFF5FA]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FCE4EF] text-[#E60073]">
                  <History className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <h3 id="bcm-changelog-title" className="text-sm sm:text-base font-bold text-[#29213A] truncate">
                    Riwayat Pembaruan Aplikasi
                  </h3>
                  <p className="text-[11px] text-[#594A6B] truncate">
                    {APP_VERSION_LABEL} · {APP_WATERMARK}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChangelogOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-[#E60073] hover:bg-[#FCE4EF]/50 cursor-pointer shrink-0"
                aria-label="Tutup riwayat pembaruan"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-4 space-y-4">
              {APP_CHANGELOG.map((entry, idx) => (
                <div
                  key={entry.version}
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    idx === 0
                      ? 'border-[#E60073]/30 bg-[#FFF5FA]'
                      : 'border-[#FCE4EF] bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold font-mono-num ${
                          idx === 0
                            ? 'bg-[#E60073] text-white'
                            : 'bg-[#FCE4EF] text-[#C2005B]'
                        }`}
                      >
                        {idx === 0 && <Sparkles className="h-3 w-3" />}
                        {entry.version}
                      </span>
                      <span className="text-xs font-bold text-[#29213A]">{entry.title}</span>
                    </div>
                    <span className="text-[10px] font-medium text-[#594A6B]">{entry.date}</span>
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-[#594A6B]">
                    {entry.highlights.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#7B2CBF] shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-[#FCE4EF] bg-[#FFF8FB] text-[11px]">
              <span className="text-[#594A6B] font-medium">{APP_WATERMARK}</span>
              <button
                type="button"
                onClick={() => setChangelogOpen(false)}
                className="rounded-full bg-[#E60073] px-4 py-1.5 font-semibold text-white hover:bg-[#C20060] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  if (variant === 'print') {
    return (
      <div
        className={`pt-4 mt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[9.5px] text-slate-500 ${className}`}
      >
        <span className="tracking-wide">{APP_WATERMARK}</span>
        <span className="font-mono-num">{APP_VERSION_LABEL}</span>
      </div>
    );
  }

  if (variant === 'footer-dark') {
    return (
      <>
        <div className={`flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] ${className}`}>
          <span className="text-pink-100/55 tracking-wide">{APP_WATERMARK}</span>
          <span className="text-white/25" aria-hidden="true">•</span>
          <button
            type="button"
            onClick={() => setChangelogOpen(true)}
            title="Lihat riwayat pembaruan aplikasi"
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-mono-num text-pink-200/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <History className="h-3 w-3 opacity-80" />
            <span>{APP_VERSION_LABEL}</span>
          </button>
        </div>
        {modal}
      </>
    );
  }

  if (variant === 'sidebar') {
    return (
      <>
        <div className={`pt-3 mt-3 border-t border-[#FCE4EF] px-2 space-y-1 text-center ${className}`}>
          <p className="text-[10.5px] tracking-wide text-[#594A6B]/75 truncate">
            {APP_WATERMARK}
          </p>
          <button
            type="button"
            onClick={() => setChangelogOpen(true)}
            title="Lihat riwayat pembaruan aplikasi"
            className="inline-flex max-w-full items-center justify-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-mono-num font-medium text-[#7B2CBF]/85 hover:text-[#E60073] hover:bg-[#FCE4EF]/60 transition-colors cursor-pointer"
          >
            <History className="h-3 w-3 shrink-0 opacity-80" />
            <span className="truncate">{APP_VERSION_LABEL}</span>
          </button>
        </div>
        {modal}
      </>
    );
  }

  if (variant === 'auth') {
    return (
      <>
        <div className={`mt-5 pt-4 border-t border-[#FCE4EF] flex flex-col items-center gap-1 text-center ${className}`}>
          <span className="text-[11px] tracking-wide text-[#594A6B]/75">
            {APP_WATERMARK}
          </span>
          <button
            type="button"
            onClick={() => setChangelogOpen(true)}
            title="Lihat riwayat pembaruan aplikasi"
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-mono-num font-medium text-[#7B2CBF]/85 hover:text-[#E60073] hover:bg-[#FCE4EF]/60 transition-colors cursor-pointer"
          >
            <History className="h-3 w-3 opacity-80" />
            <span>{APP_VERSION_LABEL}</span>
          </button>
        </div>
        {modal}
      </>
    );
  }

  // variant === 'footer-admin'
  return (
    <>
      <footer
        className={`mt-8 pt-4 border-t border-[#FCE4EF] flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] no-print bcm-admin-footer ${className}`}
      >
        <span className="text-[#594A6B]/75 tracking-wide">
          {APP_WATERMARK}
        </span>
        <button
          type="button"
          onClick={() => setChangelogOpen(true)}
          title="Lihat riwayat pembaruan aplikasi"
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-mono-num font-medium text-[#7B2CBF]/90 hover:text-[#E60073] hover:bg-[#FCE4EF]/60 transition-colors cursor-pointer"
        >
          <History className="h-3 w-3 opacity-80" />
          <span>{APP_VERSION_LABEL}</span>
        </button>
      </footer>
      {modal}
    </>
  );
}
