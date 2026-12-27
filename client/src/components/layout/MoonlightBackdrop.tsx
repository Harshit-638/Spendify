import { useTheme } from "../../lib/theme-context";

const NIGHT_STARS = [
  { top: "5%", left: "7%", size: 2, opacity: 0.78, twinkle: true },
  { top: "9%", left: "19%", size: 1.5, opacity: 0.55, twinkle: false },
  { top: "7%", left: "34%", size: 2.4, opacity: 0.85, twinkle: true },
  { top: "12%", left: "48%", size: 1.5, opacity: 0.55, twinkle: false },
  { top: "6%", left: "63%", size: 2, opacity: 0.82, twinkle: true },
  { top: "14%", left: "76%", size: 1.8, opacity: 0.7, twinkle: true },
  { top: "18%", left: "12%", size: 1.5, opacity: 0.5, twinkle: false },
  { top: "20%", left: "29%", size: 2, opacity: 0.72, twinkle: true },
  { top: "17%", left: "56%", size: 1.5, opacity: 0.62, twinkle: false },
  { top: "24%", left: "89%", size: 2.2, opacity: 0.78, twinkle: true },
  { top: "28%", left: "5%", size: 1.5, opacity: 0.45, twinkle: false },
  { top: "31%", left: "93%", size: 1.8, opacity: 0.52, twinkle: true },
];

export function MoonlightBackdrop() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  if (!isDark) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        {/* Warm ivory & sunrise nature canvas */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 85% 45% at 78% -6%, rgba(251, 146, 60, 0.22), transparent 62%), radial-gradient(ellipse 70% 42% at 18% 0%, rgba(196, 181, 253, 0.28), transparent 60%), linear-gradient(180deg, #FDF9F3 0%, #FAF5EC 55%, #F7EFE3 100%)",
          }}
        />

        {/* Subtle top-band golden-hour horizon photograph fading into clean ivory */}
        <div className="absolute inset-x-0 top-0 h-80 overflow-hidden opacity-25">
          <img
            src="/landscapes/netherlands-windmill.webp"
            alt=""
            width={1440}
            height={900}
            decoding="async"
            fetchPriority="low"
            className="h-full w-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(253, 249, 243, 0.35) 0%, rgba(250, 246, 240, 0.85) 70%, #FAF6F0 100%)",
            }}
          />
        </div>

        {/* Gentle warm sunrise glow bloom */}
        <div
          className="sunrise-drift absolute -top-24 right-[10%] h-72 w-[38rem] rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(251, 146, 60, 0.2) 0%, rgba(253, 224, 71, 0.12) 45%, transparent 72%)",
          }}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Deep midnight navy galaxy base */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #050814 0%, #080E21 55%, #050812 100%)",
        }}
      />

      {/* Layer 1: Subtle Norwegian northern lights sky veil at top of viewport */}
      <div className="absolute inset-x-0 top-0 h-[26rem] overflow-hidden opacity-32">
        <img
          src="/landscapes/aurora-norway.webp"
          alt=""
          width={1440}
          height={960}
          decoding="async"
          fetchPriority="low"
          className="h-full w-full object-cover object-top"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(5, 8, 20, 0.28) 0%, rgba(6, 10, 24, 0.78) 68%, #060914 100%)",
          }}
        />
      </div>

      {/* Layer 4: Aurora ribbon (blue, violet & teal) */}
      <div
        className="aurora-drift absolute -top-24 left-[14%] h-72 w-[46rem] rounded-full blur-3xl"
        style={{
          background:
            "linear-gradient(112deg, rgba(45, 212, 191, 0.16), rgba(96, 165, 250, 0.18), rgba(139, 92, 246, 0.22))",
        }}
      />

      {/* Full bright moon + natural halo + delicate clouds in upper sky */}
      <div className="absolute right-[6%] top-14 h-36 w-36 sm:right-[9%] sm:top-16 sm:h-44 sm:w-44">
        <div
          className="h-full w-full rounded-full blur-2xl"
          style={{
            background:
              "radial-gradient(circle, rgba(226, 232, 240, 0.28) 0%, rgba(139, 92, 246, 0.14) 48%, transparent 72%)",
          }}
        />
        <div
          className="absolute right-8 top-4 h-12 w-12 rounded-full sm:h-14 sm:w-14"
          style={{
            background:
              "radial-gradient(circle at 35% 35%, #FFFFFF 0%, #E2E8F0 58%, #94A3B8 100%)",
            boxShadow:
              "0 0 38px 10px rgba(226, 232, 240, 0.28), 0 0 80px 20px rgba(96, 165, 250, 0.18)",
            opacity: 0.94,
          }}
        />
        <div
          className="absolute -left-14 bottom-5 h-7 w-40 rounded-full blur-xl"
          style={{ background: "rgba(148, 163, 184, 0.16)" }}
        />
      </div>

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

      {/* Visible falling stars / shooting-star trails in the upper sky */}
      <span
        className="shooting-star shooting-star-1 right-[16%] top-[6%] w-28"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.95) 0%, rgba(167,139,250,0.72) 45%, rgba(248,250,252,0) 100%)",
        }}
      />
      <span
        className="shooting-star shooting-star-2 right-[44%] top-[10%] w-24"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.92) 0%, rgba(96,165,250,0.72) 45%, rgba(248,250,252,0) 100%)",
        }}
      />
      <span
        className="shooting-star shooting-star-3 right-[68%] top-[8%] w-28"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.9) 0%, rgba(45,212,191,0.65) 45%, rgba(248,250,252,0) 100%)",
        }}
      />
      <span
        className="shooting-star shooting-star-4 right-[28%] top-[18%] w-20"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.88) 0%, rgba(196,181,253,0.65) 45%, rgba(248,250,252,0) 100%)",
        }}
      />
      <span
        className="shooting-star shooting-star-5 right-[56%] top-[15%] w-24"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.92) 0%, rgba(125,211,252,0.68) 45%, rgba(248,250,252,0) 100%)",
        }}
      />
    </div>
  );
}

export { MoonlightBackdrop as SkyBackdrop };
