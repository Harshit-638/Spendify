const STATIC_STARS = [
  { top: "8%", left: "14%", size: 2, opacity: 0.75, twinkle: false },
  { top: "14%", left: "34%", size: 1.5, opacity: 0.5, twinkle: true },
  { top: "11%", left: "62%", size: 2, opacity: 0.8, twinkle: false },
  { top: "6%", left: "78%", size: 1.5, opacity: 0.65, twinkle: true },
  { top: "22%", left: "21%", size: 1.5, opacity: 0.45, twinkle: false },
  { top: "26%", left: "48%", size: 2, opacity: 0.7, twinkle: true },
  { top: "19%", left: "89%", size: 2.5, opacity: 0.85, twinkle: false },
  { top: "35%", left: "9%", size: 1.5, opacity: 0.55, twinkle: false },
  { top: "38%", left: "71%", size: 1.5, opacity: 0.45, twinkle: true },
  { top: "48%", left: "28%", size: 1.5, opacity: 0.4, twinkle: false },
  { top: "54%", left: "84%", size: 2, opacity: 0.5, twinkle: false },
  { top: "68%", left: "16%", size: 1.5, opacity: 0.35, twinkle: true },
  { top: "74%", left: "63%", size: 1.5, opacity: 0.35, twinkle: false },
  { top: "82%", left: "41%", size: 2, opacity: 0.45, twinkle: false },
] as const;

export function MoonlightBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#060914]"
    >
      {/* Midnight sky gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(1200px 680px at 85% -6%, rgba(139, 92, 246, 0.16), transparent 62%), radial-gradient(900px 540px at 12% 105%, rgba(59, 130, 246, 0.10), transparent 60%), linear-gradient(180deg, #070b18 0%, #0a1022 52%, #060914 100%)",
        }}
      />

      {/* Luminous moonlight halo + subtle crescent orb */}
      <div
        className="absolute -top-24 right-8 h-80 w-80 rounded-full opacity-70 blur-3xl sm:right-20 sm:h-96 sm:w-96"
        style={{
          background:
            "radial-gradient(circle, rgba(226, 232, 240, 0.22) 0%, rgba(167, 139, 250, 0.12) 45%, transparent 72%)",
        }}
      />
      <div
        className="absolute right-8 top-6 hidden h-20 w-20 rounded-full sm:block md:right-20 md:top-10"
        style={{
          background:
            "radial-gradient(circle at 35% 35%, rgba(248, 250, 252, 0.92), rgba(226, 232, 240, 0.55) 55%, rgba(167, 139, 250, 0.18) 100%)",
          boxShadow: "0 0 44px rgba(226, 232, 240, 0.24)",
          opacity: 0.22,
        }}
      />

      {/* Crisp white stars */}
      {STATIC_STARS.map((star, index) => (
        <span
          key={index}
          className={`absolute rounded-full bg-white ${star.twinkle ? "star-twinkle" : ""}`}
          style={{
            top: star.top,
            left: star.left,
            width: `${star.size}px`,
            height: `${star.size}px`,
            opacity: star.opacity,
            boxShadow: "0 0 6px rgba(255, 255, 255, 0.55)",
          }}
        />
      ))}

      {/* Subtle shooting stars (active only when prefers-reduced-motion: no-preference) */}
      <span
        className="shooting-star shooting-star-1 absolute right-[18%] top-[14%] h-[1.5px] w-24 rounded-full"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.95) 0%, rgba(196,181,253,0.45) 45%, transparent 100%)",
        }}
      />
      <span
        className="shooting-star shooting-star-2 absolute right-[42%] top-[9%] h-[1px] w-20 rounded-full"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.85) 0%, rgba(147,197,253,0.4) 45%, transparent 100%)",
        }}
      />
    </div>
  );
}
