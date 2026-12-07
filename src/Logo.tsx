// Fletz logo: a bold "F" in a rounded gradient square, with a dot for the destination
export default function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label="Fletz">
      <defs>
        <linearGradient id="fletz-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#fletz-logo-bg)" />
      <path
        d="M14 30V11H28M14 20H24"
        fill="none"
        stroke="#fff"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="29.5" cy="29" r="2.4" fill="#fff" fillOpacity="0.9" />
    </svg>
  );
}
