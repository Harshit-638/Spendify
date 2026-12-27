import { useTheme } from "../../lib/theme-context";

const NIGHT_STARS = [
  { top: "5%", left: "6%", size: 2, opacity: 0.78, twinkle: true },
  { top: "8%", left: "16%", size: 1.5, opacity: 0.55, twinkle: false },
  { top: "6%", left: "28%", size: 2.2, opacity: 0.85, twinkle: true },
  { top: "11%", left: "41%", size: 1.5, opacity: 0.62, twinkle: false },
  { top: "5%", left: "54%", size: 2, opacity: 0.82, twinkle: true },
  { top: "13%", left: "67%", size: 1.8, opacity: 0.72, twinkle: true },
  { top: "16%", left: "11%", size: 1.5, opacity: 0.52, twinkle: false },
  { top: "19%", left: "24%", size: 2, opacity: 0.74, twinkle: true },
  { top: "15%", left: "49%", size: 1.5, opacity: 0.65, twinkle: false },
  { top: "22%", left: "74%", size: 2, opacity: 0.76, twinkle: true },
  { top: "9%", left: "92%", size: 2, opacity: 0.82, twinkle: true },
  { top: "26%", left: "95%", size: 1.8, opacity: 0.58, twinkle: true },
];

export function MoonlightBackdrop() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  if (!isDark) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {/* Warm cream base */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, #FBEAD8 0%, #FFF4DF 52%, #FCE2C4 100%)",
          }}
        />

        {/* Full-width coastal beach sunset photography matching reference */}
        <img
          src="/landscapes/beach-sunset.webp"
          alt=""
          width={1600}
          height={1067}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-[50%_52%]"
        />

        {/* Warm lavender, coral-pink & sunlit cream atmospheric balance */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(168, 185, 231, 0.24) 0%, rgba(255, 244, 223, 0.14) 36%, rgba(255, 244, 223, 0.22) 72%, rgba(255, 244, 223, 0.34) 100%)",
          }}
        />

        {/* Soft golden sunset horizon bloom */}
        <div
          className="sunrise-drift absolute left-1/2 top-[16%] h-64 w-[44rem] -translate-x-1/2 rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(255, 179, 71, 0.26) 0%, rgba(244, 123, 101, 0.16) 45%, transparent 74%)",
          }}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Full-width deep night sky + emerald lake water base */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #030A15 0%, #051626 44%, #031926 68%, #030C18 100%)",
        }}
      />

      {/* Full-width emerald Northern Lights photography across upper sky */}
      <div className="absolute inset-x-0 top-0 h-[56vh] min-h-[26rem] overflow-hidden opacity-85">
        <img
          src="/landscapes/aurora-emerald.webp"
          alt=""
          width={1600}
          height={1067}
          decoding="async"
          fetchPriority="high"
          className="h-full w-full object-cover object-[50%_58%]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(3, 10, 21, 0.32) 0%, rgba(4, 15, 28, 0.18) 52%, rgba(3, 14, 24, 0.85) 94%, #031421 100%)",
          }}
        />
      </div>

      {/* Mirrored emerald lake reflection across lower 48% */}
      <div className="absolute inset-x-0 bottom-0 h-[48vh] overflow-hidden opacity-65">
        <img
          src="/landscapes/aurora-emerald.webp"
          alt=""
          width={1600}
          height={1067}
          decoding="async"
          fetchPriority="low"
          className="h-full w-full -scale-y-100 object-cover object-[50%_62%] blur-[3px]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, #031421 0%, rgba(4, 28, 38, 0.35) 45%, rgba(3, 11, 22, 0.82) 100%)",
          }}
        />
      </div>

      {/* Glowing emerald-teal aurora ribbons */}
      <div
        className="aurora-drift absolute -top-20 left-[18%] h-80 w-[48rem] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(26, 240, 154, 0.24) 0%, rgba(20, 184, 166, 0.16) 45%, rgba(56, 189, 248, 0.1) 75%, transparent 100%)",
        }}
      />

      {/* Full bright textured moon in upper-right sky + windmill horizon silhouette */}
      <div className="absolute right-[8%] top-[6%] h-16 w-16 opacity-50 sm:right-[16%] sm:top-[8.5%] sm:h-24 sm:w-24 sm:opacity-100">
        <div
          className="absolute -inset-6 rounded-full blur-2xl"
          style={{
            background:
              "radial-gradient(circle, rgba(226, 232, 240, 0.34) 0%, rgba(56, 189, 248, 0.14) 55%, transparent 75%)",
          }}
        />
        <div
          className="relative h-full w-full rounded-full"
          style={{
            background:
              "radial-gradient(circle at 34% 34%, #FFFFFF 0%, #E2E8F0 52%, #94A3B8 100%)",
            boxShadow:
              "0 0 42px 8px rgba(226, 232, 240, 0.32), 0 0 90px 18px rgba(56, 189, 248, 0.18)",
          }}
        >
          {/* Subtle lunar craters matching reference moon */}
          <span className="absolute left-5 top-5 h-4 w-5 rounded-full bg-slate-400/20" />
          <span className="absolute bottom-6 right-5 h-6 w-6 rounded-full bg-slate-400/18" />
          <span className="absolute left-10 top-12 h-3 w-3 rounded-full bg-slate-400/15" />
        </div>
      </div>

      {/* Classic windmill + pine forest shoreline silhouette right on the lake horizon */}
      <svg
        viewBox="0 0 1440 160"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-[35%] h-28 w-full opacity-85"
      >
        {/* Distant tree line */}
        <path
          d="M0 130 L40 118 L70 126 L110 108 L145 124 L190 114 L235 126 L285 112 L330 125 L395 116 L450 128 L520 118 L585 127 L640 115 L710 126 L790 118 L855 128 L920 114 L995 124 L1060 112 L1140 120 L1190 110 L1250 122 L1315 114 L1380 124 L1440 118 L1440 160 L0 160 Z"
          fill="#03101B"
        />
        {/* Windmill silhouette on the right shoreline */}
        <g transform="translate(1075, 42)" fill="#030D17">
          <polygon points="18,32 32,32 38,88 12,88" />
          <line
            x1="25"
            y1="38"
            x2="2"
            y2="14"
            stroke="#030D17"
            strokeWidth="2.5"
          />
          <line
            x1="25"
            y1="38"
            x2="48"
            y2="14"
            stroke="#030D17"
            strokeWidth="2.5"
          />
          <line
            x1="25"
            y1="38"
            x2="4"
            y2="60"
            stroke="#030D17"
            strokeWidth="2.5"
          />
          <line
            x1="25"
            y1="38"
            x2="46"
            y2="60"
            stroke="#030D17"
            strokeWidth="2.5"
          />
        </g>
      </svg>

      {/* Naturally distributed stars */}
      {NIGHT_STARS.map((star, index) => (
        <span
          key={index}
          className={`absolute rounded-full bg-slate-100 ${star.twinkle ? "star-twinkle" : ""}`}
          style={{
            top: star.top,
            left: star.left,
            width: `${star.size}px`,
            height: `${star.size}px`,
            opacity: star.opacity,
            boxShadow: "0 0 6px rgba(248, 250, 252, 0.72)",
          }}
        />
      ))}

      {/* Visible falling stars / shooting-star trails across upper sky */}
      <span
        className="shooting-star shooting-star-1 right-[18%] top-[8%] w-28"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.95) 0%, rgba(56,189,248,0.75) 45%, rgba(248,250,252,0) 100%)",
        }}
      />
      <span
        className="shooting-star shooting-star-2 right-[45%] top-[10%] w-24"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.92) 0%, rgba(34,229,155,0.75) 45%, rgba(248,250,252,0) 100%)",
        }}
      />
      <span
        className="shooting-star shooting-star-3 right-[66%] top-[6%] w-28"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.9) 0%, rgba(167,139,250,0.68) 45%, rgba(248,250,252,0) 100%)",
        }}
      />
      <span
        className="shooting-star shooting-star-4 right-[28%] top-[17%] w-20"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.88) 0%, rgba(56,189,248,0.68) 45%, rgba(248,250,252,0) 100%)",
        }}
      />
      <span
        className="shooting-star shooting-star-5 right-[56%] top-[14%] w-24"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.92) 0%, rgba(45,212,191,0.72) 45%, rgba(248,250,252,0) 100%)",
        }}
      />
    </div>
  );
}

export { MoonlightBackdrop as SkyBackdrop };
