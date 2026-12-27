export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        width="36"
        height="36"
        rx="10"
        fill="url(#spendify-brand-bg)"
        stroke="rgba(139,92,246,0.4)"
      />
      <path
        d="M22.8 11.2a7.5 7.5 0 1 0 2 11.7 6.2 6.2 0 0 1-2-11.7Z"
        fill="#F8FAFC"
      />
      <circle cx="24.5" cy="11.5" r="1.45" fill="#34D399" />
      <circle cx="12.2" cy="12.2" r="0.95" fill="#C4B5FD" />
      <defs>
        <linearGradient
          id="spendify-brand-bg"
          x1="0"
          y1="0"
          x2="36"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#4338CA" />
          <stop offset="1" stopColor="#1E1B4B" />
        </linearGradient>
      </defs>
    </svg>
  );
}
