import type { SVGProps } from "react";

export interface NavIconProps extends SVGProps<SVGSVGElement> {
  active?: boolean;
}

/** Dashboard / Pilote — Bento terminal grid (Linear / Apple style) */
export function DashboardNavIcon({ active, className = "size-[18px]", ...props }: NavIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" {...props}>
      <rect
        x="3.25"
        y="3.25"
        width="7.5"
        height="9.5"
        rx="2.2"
        fill="currentColor"
        fillOpacity={active ? 0.24 : 0.1}
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <rect
        x="13.25"
        y="3.25"
        width="7.5"
        height="5.5"
        rx="2"
        fill="currentColor"
        fillOpacity={active ? 0.16 : 0.06}
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <rect
        x="13.25"
        y="11.25"
        width="7.5"
        height="9.5"
        rx="2.2"
        fill="currentColor"
        fillOpacity={active ? 0.24 : 0.1}
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <rect
        x="3.25"
        y="15.25"
        width="7.5"
        height="5.5"
        rx="2"
        fill="currentColor"
        fillOpacity={active ? 0.16 : 0.06}
        stroke="currentColor"
        strokeWidth="1.65"
      />
    </svg>
  );
}

/** Pipeline — Precision Candlestick Structure (Institutional Trading) */
export function PipelineNavIcon({ active, className = "size-[18px]", ...props }: NavIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" {...props}>
      {/* Left candle */}
      <path d="M6.5 5v3.5M6.5 15.5V19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect
        x="4.5"
        y="8.5"
        width="4"
        height="7"
        rx="1.2"
        fill="currentColor"
        fillOpacity={active ? 0.22 : 0.08}
        stroke="currentColor"
        strokeWidth="1.6"
      />
      {/* Middle candle */}
      <path d="M12 3.5v3M12 14.5v5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect
        x="10"
        y="6.5"
        width="4"
        height="8"
        rx="1.2"
        fill="currentColor"
        fillOpacity={active ? 0.35 : 0.14}
        stroke="currentColor"
        strokeWidth="1.6"
      />
      {/* Right candle */}
      <path d="M17.5 6.5v3M17.5 16.5V20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect
        x="15.5"
        y="9.5"
        width="4"
        height="7"
        rx="1.2"
        fill="currentColor"
        fillOpacity={active ? 0.22 : 0.08}
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

/** Graphiques — Full-screen live chart icon */
export function ChartsNavIcon({ active, className = "size-[18px]", ...props }: NavIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" {...props}>
      <rect
        x="3.25"
        y="4.25"
        width="17.5"
        height="15.5"
        rx="2.8"
        fill="currentColor"
        fillOpacity={active ? 0.2 : 0.08}
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <path
        d="M6.75 15.25L10.25 11.5L13 13.75L17.25 8.75"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.75 8.75H17.25V11.25"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Journal & Stats — Structured Trading Ledger */
export function JournalNavIcon({ active, className = "size-[18px]", ...props }: NavIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" {...props}>
      <rect
        x="4"
        y="3.25"
        width="16"
        height="17.5"
        rx="2.8"
        fill="currentColor"
        fillOpacity={active ? 0.2 : 0.08}
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <path d="M8.5 3.5v17" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.65" />
      <path
        d="M11.75 8.75h4.75M11.75 12.25h4.75M11.75 15.75h3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Paco — Clean Institutional Chat Bubble (Zero cliché sparkles) */
export function PacoNavIcon({ active, className = "size-[18px]", ...props }: NavIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" {...props}>
      <path
        d="M4.25 11.25C4.25 7.1 7.6 3.75 12 3.75C16.4 3.75 19.75 7.1 19.75 11.25C19.75 15.4 16.4 18.75 12 18.75C10.75 18.75 9.55 18.48 8.5 18L4.75 19.5L5.7 16C4.78 14.68 4.25 13.03 4.25 11.25Z"
        fill="currentColor"
        fillOpacity={active ? 0.24 : 0.1}
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M8.75 10.25H15.25M8.75 13.25H12.75"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Paramètres — Precision Control Sliders (Apple / Stripe style) */
export function SettingsNavIcon({ active, className = "size-[18px]", ...props }: NavIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" {...props}>
      <path
        d="M4 7h4.5M14.5 7H20M4 12h9.5M19.5 12H20M4 17h3M13 17h7"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <circle
        cx="11.5"
        cy="7"
        r="2.4"
        fill="currentColor"
        fillOpacity={active ? 0.3 : 0.12}
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <circle
        cx="16.5"
        cy="12"
        r="2.4"
        fill="currentColor"
        fillOpacity={active ? 0.3 : 0.12}
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <circle
        cx="10"
        cy="17"
        r="2.4"
        fill="currentColor"
        fillOpacity={active ? 0.3 : 0.12}
        stroke="currentColor"
        strokeWidth="1.65"
      />
    </svg>
  );
}
