import { useEffect, useState } from 'react';
import { safeImageUrl } from '../utils/format';

export type BrandLogoSize = 'sm' | 'md' | 'lg';
export type BrandLogoTone = 'light' | 'dark';

interface BrandLogoProps {
  compact?: boolean;
  logoUrl?: string;
  companyName?: string;
  size?: BrandLogoSize;
  tone?: BrandLogoTone;
  onClick?: () => void;
}

const DEFAULT_CREST_SIZE: Record<BrandLogoSize, string> = {
  sm: 'h-10 w-10',
  md: 'h-11 w-11',
  lg: 'h-14 w-14',
};

const DEFAULT_SVG_SIZE: Record<BrandLogoSize, string> = {
  sm: 'h-9 w-9',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
};

const UPLOADED_BOX_SIZE: Record<BrandLogoSize, string> = {
  sm: 'h-10 max-w-[130px] min-w-[40px] rounded-xl px-1 py-0.5',
  md: 'h-12 max-w-[170px] min-w-[48px] rounded-xl px-1.5 py-0.5',
  lg: 'h-14 max-w-[200px] min-w-[56px] rounded-2xl px-2 py-1',
};

const TEXT_SIZE: Record<BrandLogoSize, string> = {
  sm: 'text-[16px] sm:text-[19px] max-w-[140px] sm:max-w-[200px]',
  md: 'text-[19px] sm:text-[21px] max-w-[190px] sm:max-w-[240px]',
  lg: 'text-xl sm:text-2xl max-w-[240px]',
};

export function BrandLogo({
  compact = false,
  logoUrl,
  companyName = 'Beauty Care Me',
  size = 'md',
  tone = 'light',
  onClick,
}: BrandLogoProps) {
  const safeLogo = safeImageUrl(logoUrl);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [safeLogo]);

  const showUploadedLogo = Boolean(safeLogo && !imgError);
  const textColor = tone === 'dark' ? 'text-white' : 'text-[#C2005B]';
  const uploadedFrame =
    tone === 'dark'
      ? 'bcm-logo-frame bg-white shadow-sm ring-1 ring-white/30'
      : 'bcm-logo-frame bg-white shadow-xs ring-1 ring-[#E6C5D5]/80';

  const content = (
    <>
      {showUploadedLogo ? (
        <span
          className={`relative flex shrink-0 items-center justify-center overflow-hidden ${UPLOADED_BOX_SIZE[size]} ${uploadedFrame}`}
        >
          <img
            src={safeLogo}
            alt={companyName}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-auto max-w-full object-contain"
          />
        </span>
      ) : (
        <span
          className={`relative flex shrink-0 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-[#D4A64A]/60 overflow-hidden ${DEFAULT_CREST_SIZE[size]}`}
        >
          <svg viewBox="0 0 64 64" className={DEFAULT_SVG_SIZE[size]} aria-hidden="true">
            <circle cx="32" cy="32" r="29" fill="#FFFFFF" stroke="#8C1D2E" strokeWidth="1.8" />
            <circle cx="32" cy="32" r="25" fill="#741623" stroke="#D4A64A" strokeWidth="1.4" />
            <text
              x="32"
              y="36"
              textAnchor="middle"
              fill="#F3C978"
              style={{
                fontFamily: '"Playfair Display", Georgia, serif',
                fontStyle: 'italic',
                fontWeight: 700,
                fontSize: '26px',
              }}
            >
              me
            </text>
            <text
              x="32"
              y="50"
              textAnchor="middle"
              fill="#F9E5B9"
              style={{
                fontFamily: '"Plus Jakarta Sans", sans-serif',
                fontWeight: 600,
                fontSize: '5.5px',
                letterSpacing: '0.6px',
              }}
            >
              BEAUTY CARE
            </text>
          </svg>
        </span>
      )}
      {!compact && (
        <span
          className={`font-display font-bold tracking-tight truncate whitespace-nowrap ${TEXT_SIZE[size]} ${textColor}`}
        >
          {companyName}
        </span>
      )}
    </>
  );

  if (!onClick) {
    return (
      <div className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0">
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E60073] rounded-xl cursor-pointer"
    >
      {content}
    </button>
  );
}
