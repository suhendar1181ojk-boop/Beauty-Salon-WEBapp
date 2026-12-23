import { safeImageUrl } from '../utils/format';

interface BrandLogoProps {
  compact?: boolean;
  logoUrl?: string;
  companyName?: string;
  onClick?: () => void;
}

export function BrandLogo({ compact = false, logoUrl, companyName = 'Beauty Care Me', onClick }: BrandLogoProps) {
  const safeLogo = safeImageUrl(logoUrl);
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E60073] rounded-full cursor-pointer"
    >
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-[#D4A64A]/60 overflow-hidden">
        {safeLogo ? (
          <img
            src={safeLogo}
            alt={companyName}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <svg viewBox="0 0 64 64" className="h-10 w-10" aria-hidden="true">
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
        )}
      </span>
      {!compact && (
        <span className="font-display text-[21px] font-bold tracking-tight text-[#C2005B] whitespace-nowrap">
          {companyName}
        </span>
      )}
    </button>
  );
}
