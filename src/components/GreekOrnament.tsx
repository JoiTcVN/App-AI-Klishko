export function DoricColumnEmblem({className = 'w-6 h-6'}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Capital & Abacus */}
      <path
        d="M5 6.5H23M6.5 9H21.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Ionic/Doric Volute accents */}
      <circle cx="7" cy="7.75" r="1.25" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="21" cy="7.75" r="1.25" stroke="currentColor" strokeWidth="1.2" />
      {/* Fluted Column Shaft */}
      <path
        d="M8.5 9.5V22M12 9.5V22M16 9.5V22M19.5 9.5V22"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      {/* Stylobate Base */}
      <path
        d="M5.5 22.5H22.5M4 25H24"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function GreekMeanderDivider({className = ''}: {className?: string}) {
  return (
    <div
      className={`greek-meander-line w-full opacity-80 ${className}`}
      aria-hidden="true"
    />
  );
}
