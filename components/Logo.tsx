export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label="DoseDrill logo"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="dd-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5EEAD4" />
          <stop offset="1" stopColor="#14B8A6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#dd-logo)" />
      <path
        d="M10.5 8.5v15h5a7.5 7.5 0 0 0 0-15h-5z"
        fill="none"
        stroke="#06191C"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M16.6 12.4c1.7 2.1 2.7 3.3 2.7 4.5a2.7 2.7 0 0 1-5.4 0c0-1.2 1-2.4 2.7-4.5z"
        fill="#06191C"
      />
    </svg>
  );
}