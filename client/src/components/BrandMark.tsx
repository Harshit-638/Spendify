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
        fill="url(#spendify-aurora-bg)"
        stroke="rgba(34, 229, 155, 0.42)"
      />
      {/* Glowing emerald sprout / leaves matching Spendify visual identity */}
      <path
        d="M18 27V15"
        stroke="#22E59B"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M18 19C13.8 19 10.6 15.8 10.6 11.4C14.8 11.4 18 14.2 18 19Z"
        fill="url(#spendify-leaf-left)"
      />
      <path
        d="M18 16.5C22.4 16.5 25.8 13.1 25.8 8.6C21.3 8.6 18 11.8 18 16.5Z"
        fill="url(#spendify-leaf-right)"
      />
      <defs>
        <linearGradient
          id="spendify-aurora-bg"
          x1="0"
          y1="0"
          x2="36"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#082433" />
          <stop offset="1" stopColor="#04111E" />
        </linearGradient>
        <linearGradient
          id="spendify-leaf-left"
          x1="10.6"
          y1="11.4"
          x2="18"
          y2="19"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#34D399" />
          <stop offset="1" stopColor="#10B981" />
        </linearGradient>
        <linearGradient
          id="spendify-leaf-right"
          x1="18"
          y1="16.5"
          x2="25.8"
          y2="8.6"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#22E59B" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
    </svg>
  );
}
