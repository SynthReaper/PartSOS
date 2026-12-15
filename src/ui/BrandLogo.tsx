interface BrandLogoProps {
  size?: number;
}

export function BrandLogo({ size = 42 }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="brand-logo-svg"
    >
      <rect x="2" y="2" width="60" height="60" rx="5" fill="#24231F" stroke="#D9480F" strokeWidth="3" />
      <rect x="7" y="7" width="50" height="50" rx="2" stroke="#45433C" strokeWidth="1" />

      {/* Outer & Inner Bearing Races */}
      <circle cx="32" cy="32" r="19.5" stroke="#F4F1EA" strokeWidth="3" />
      <circle cx="32" cy="32" r="10.2" stroke="#F4F1EA" strokeWidth="2.5" />

      {/* 7 Steel Balls + 1 Top SOS Beacon */}
      <circle cx="32" cy="12.5" r="3.8" fill="#D9480F" stroke="#161614" strokeWidth="1.2" />
      <circle cx="45.8" cy="18.2" r="2.8" fill="#F4F1EA" />
      <circle cx="51.5" cy="32" r="2.8" fill="#F4F1EA" />
      <circle cx="45.8" cy="45.8" r="2.8" fill="#F4F1EA" />
      <circle cx="32" cy="51.5" r="2.8" fill="#F4F1EA" />
      <circle cx="18.2" cy="45.8" r="2.8" fill="#F4F1EA" />
      <circle cx="12.5" cy="32" r="2.8" fill="#F4F1EA" />
      <circle cx="18.2" cy="18.2" r="2.8" fill="#F4F1EA" />

      {/* Precision SOS Crosshair in Bore */}
      <line x1="32" y1="25.8" x2="32" y2="38.2" stroke="#D9480F" strokeWidth="2.8" strokeLinecap="square" />
      <line x1="25.8" y1="32" x2="38.2" y2="32" stroke="#D9480F" strokeWidth="2.8" strokeLinecap="square" />
    </svg>
  );
}
