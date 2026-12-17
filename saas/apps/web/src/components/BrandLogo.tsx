export function BrandLogo({ className = "size-8" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Slanted geometric D */}
      <path
        d="M17.5 11H35.5C47.5 11 54.5 18.8 52.8 31.5C51.2 44.2 43.2 52 30.8 52H11.5L13.6 41.2H29.8C36.6 41.2 41.1 37.3 42.1 31.2C43 25.2 39.4 21.4 32.8 21.4H24.2L21.5 35.8L11.6 40.5L17.5 11Z"
        fill="#FFFFFF"
        stroke="#0D1110"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* 3 ascending Jade bars */}
      <rect x="20.5" y="33.5" width="6.2" height="10.5" rx="0.8" fill="#008A67" stroke="#0D1110" strokeWidth="2" />
      <rect x="28.3" y="27.5" width="6.2" height="14.5" rx="0.8" fill="#008A67" stroke="#0D1110" strokeWidth="2" />
      <rect x="36.1" y="21.5" width="6.2" height="18" rx="0.8" fill="#008A67" stroke="#0D1110" strokeWidth="2" />
      {/* Sweeping upward Jade arrow */}
      <path
        d="M7.5 46.8C22 45.6 36.2 39.5 47.4 27.6L43.5 24.4L56.8 19.6L54.2 33.4L50.8 30.5C38.8 43.4 23.6 48.2 7.5 46.8Z"
        fill="#009E75"
        stroke="#0D1110"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}
