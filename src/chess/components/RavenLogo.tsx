interface RavenLogoProps {
  className?: string;
}

export function RavenLogo({className = 'h-10 w-10'}: RavenLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Stone & Muted Gold Octagonal Crest */}
      <polygon
        points="32,3 53,11 61,32 53,53 32,61 11,53 3,32 11,11"
        fill="#161513"
        stroke="#A58A56"
        strokeWidth="2"
      />
      <polygon
        points="32,7 50,14 57,32 50,50 32,57 14,50 7,32 14,14"
        fill="none"
        stroke="#A58A56"
        strokeOpacity="0.32"
        strokeWidth="1"
      />
      {/* Chessboard checker arc at base */}
      <path
        d="M17 45 H47 V50 H17 Z"
        fill="#202020"
        stroke="#666666"
        strokeWidth="1"
      />
      <rect x="19" y="46" width="5.5" height="3" fill="#E6E0D2" />
      <rect x="30" y="46" width="5.5" height="3" fill="#E6E0D2" />
      <rect x="41" y="46" width="4" height="3" fill="#E6E0D2" />
      {/* King Crown Crest behind Raven */}
      <path
        d="M21 25 L26 16 L32 22 L38 16 L43 25 Z"
        fill="#A58A56"
        fillOpacity="0.22"
        stroke="#A58A56"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <line x1="32" y1="11" x2="32" y2="17" stroke="#E6E0D2" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="29.5" y1="13.5" x2="34.5" y2="13.5" stroke="#E6E0D2" strokeWidth="1.4" strokeLinecap="round" />
      {/* Perched Raven Silhouette */}
      <path
        d="M18 43 C20 35, 23 28, 29 24 C30 20, 33 17, 37 18 L43 20 L38 22.5 C40 26, 41 31, 38 37 L44 44 L34 44 L31 39 L24 44 Z"
        fill="#101010"
        stroke="#B8B8B8"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Wing feather engraving */}
      <path
        d="M24 38 C28 33, 32 30, 35 28 M26 40 C30 36, 33 33, 36 31"
        stroke="#A58A56"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Piercing crimson eye */}
      <circle cx="36" cy="20.2" r="1.15" fill="#8F1D1D" />
    </svg>
  );
}
