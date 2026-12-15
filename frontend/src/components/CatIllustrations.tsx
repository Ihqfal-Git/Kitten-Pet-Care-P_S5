export function PeekingCatLineArt({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="74"
      height="54"
      viewBox="0 0 88 64"
      fill="none"
      aria-hidden="true"
    >
      {/* Telinga & kepala kucing mengintip tipis (tanpa fill mencolok) */}
      <path
        d="M16 56C16 40 24 30 30 26L26 10L41 21C45 20 50 20 54 21L69 10L65 26C71 30 76 40 76 56"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="38" cy="39" r="1.8" fill="currentColor" />
      <circle cx="56" cy="39" r="1.8" fill="currentColor" />
      <path d="M45 45L47 47L49 45" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M8 41L23 43M7 48L23 47M71 43L84 41M71 47L85 48"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SittingCatLineArt({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="68"
      height="74"
      viewBox="0 0 76 84"
      fill="none"
      aria-hidden="true"
    >
      {/* Garis siluet kucing duduk tipis di tepi footer */}
      <path
        d="M54 78C67 78 71 67 65 58C62 53 62 47 67 44"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M22 80C21 63 26 48 38 48C50 48 55 63 54 80"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M26 32L23 15L35 23C37 22 40 22 42 23L54 15L51 32C53 35 54 39 52 43C50 48 44 50 38 50C32 50 26 48 24 43C22 39 23 35 26 32Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="33" cy="36" r="1.6" fill="currentColor" />
      <circle cx="43" cy="36" r="1.6" fill="currentColor" />
      <path d="M16 38L25 39M16 42L25 42M51 39L60 38M51 42L60 42" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
