import { useTheme } from "../../lib/theme-context";

const STATIC_STARS = [
  { top: "6%", left: "9%", size: 2, opacity: 0.72, twinkle: true },
  { top: "10%", left: "24%", size: 1.5, opacity: 0.5, twinkle: false },
  { top: "8%", left: "41%", size: 2.2, opacity: 0.75, twinkle: true },
  { top: "13%", left: "58%", size: 1.5, opacity: 0.55, twinkle: false },
  { top: "7%", left: "73%", size: 2, opacity: 0.8, twinkle: true },
  { top: "18%", left: "16%", size: 1.5, opacity: 0.45, twinkle: false },
  { top: "21%", left: "34%", size: 2, opacity: 0.65, twinkle: true },
  { top: "19%", left: "66%", size: 1.5, opacity: 0.58, twinkle: false },
  { top: "15%", left: "89%", size: 2.2, opacity: 0.8, twinkle: true },
  { top: "29%", left: "8%", size: 1.5, opacity: 0.42, twinkle: false },
  { top: "32%", left: "48%", size: 1.5, opacity: 0.45, twinkle: false },
  { top: "27%", left: "82%", size: 2, opacity: 0.65, twinkle: true },
  { top: "40%", left: "92%", size: 1.5, opacity: 0.48, twinkle: false },
  { top: "52%", left: "14%", size: 1.5, opacity: 0.35, twinkle: false },
  { top: "64%", left: "87%", size: 2, opacity: 0.45, twinkle: true },
  { top: "78%", left: "22%", size: 1.5, opacity: 0.38, twinkle: false },
];

const SUNRISE_MOTES = [
  { top: "10%", left: "22%", size: 3, opacity: 0.42 },
  { top: "14%", left: "47%", size: 2.5, opacity: 0.36 },
  { top: "9%", left: "68%", size: 3.5, opacity: 0.48 },
  { top: "20%", left: "84%", size: 2.5, opacity: 0.38 },
  { top: "25%", left: "31%", size: 2, opacity: 0.3 },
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
        {/* Warm ivory & horizon sunrise wash */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 90% 55% at 80% -10%, rgba(253, 186, 116, 0.34), transparent 62%), radial-gradient(ellipse 70% 50% at 12% 4%, rgba(221, 214, 254, 0.45), transparent 60%), radial-gradient(ellipse 65% 45% at 52% 0%, rgba(254, 205, 211, 0.32), transparent 60%), linear-gradient(180deg, #FDF8F1 0%, #FBF5EC 48%, #F8F0E5 100%)",
          }}
        />

        {/* Soft atmospheric sunrise diffusion */}
        <div
          className="sunrise-drift absolute -top-24 left-[15%] h-80 w-[44rem] rounded-full blur-3xl"
          style={{
            background:
              "linear-gradient(115deg, rgba(196, 181, 253, 0.24), rgba(253, 186, 116, 0.28), rgba(251, 207, 232, 0.22))",
          }}
        />

        {/* Warm sunrise sun-bloom + soft peach cloud wisps */}
        <div className="absolute right-[6%] top-6 h-40 w-40 sm:right-[9%] sm:top-8 sm:h-52 sm:w-52">
          <div
            className="h-full w-full rounded-full blur-2xl"
            style={{
              background:
                "radial-gradient(circle, rgba(251, 146, 60, 0.28) 0%, rgba(253, 186, 116, 0.16) 45%, transparent 72%)",
            }}
          />
          <div
            className="absolute right-8 top-8 h-14 w-14 rounded-full sm:h-16 sm:w-16"
            style={{
              background:
                "radial-gradient(circle at 38% 38%, #FFFDF8 0%, #FDE68A 48%, rgba(251, 146, 60, 0.65) 100%)",
              boxShadow: "0 0 42px 10px rgba(251, 146, 60, 0.22)",
              opacity: 0.72,
            }}
          />
          {/* Subtle sunrise clouds */}
          <div
            className="absolute -left-16 bottom-6 h-9 w-44 rounded-full blur-xl"
            style={{ background: "rgba(255, 251, 245, 0.75)" }}
          />
          <div
            className="absolute -right-4 bottom-2 h-8 w-32 rounded-full blur-lg"
            style={{ background: "rgba(254, 215, 170, 0.45)" }}
          />
        </div>

        {/* Gentle warm light motes */}
        {SUNRISE_MOTES.map((mote, index) => (
          <span
            key={index}
            className="absolute rounded-full bg-amber-300/70"
            style={{
              top: mote.top,
              left: mote.left,
              width: `${mote.size}px`,
              height: `${mote.size}px`,
              opacity: mote.opacity,
              boxShadow: "0 0 8px rgba(251, 191, 36, 0.45)",
            }}
          />
        ))}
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
            "radial-gradient(ellipse 80% 55% at 78% 10%, rgba(99, 102, 241, 0.16), transparent 60%), radial-gradient(ellipse 68% 48% at 16% 6%, rgba(45, 212, 191, 0.11), transparent 60%), radial-gradient(ellipse 65% 45% at 50% -4%, rgba(139, 92, 246, 0.16), transparent 62%), linear-gradient(180deg, #060914 0%, #091024 55%, #050812 100%)",
        }}
      />

      {/* Northern Lights aurora ribbon (violet, sky blue, subtle teal) */}
      <div
        className="aurora-drift absolute -top-28 left-[18%] h-72 w-[42rem] rounded-full blur-3xl"
        style={{
          background:
            "linear-gradient(110deg, rgba(45, 212, 191, 0.13), rgba(96, 165, 250, 0.15), rgba(139, 92, 246, 0.18))",
        }}
      />

      {/* Bright full moon + natural halo + delicate night clouds */}
      <div className="absolute right-[7%] top-6 h-36 w-36 sm:right-[9%] sm:top-7 sm:h-48 sm:w-48">
        <div
          className="h-full w-full rounded-full blur-2xl"
          style={{
            background:
              "radial-gradient(circle, rgba(226, 232, 240, 0.24) 0%, rgba(139, 92, 246, 0.14) 45%, transparent 72%)",
          }}
        />
        <div
          className="absolute right-8 top-6 h-12 w-12 rounded-full sm:h-14 sm:w-14"
          style={{
            background:
              "radial-gradient(circle at 35% 35%, #FFFFFF 0%, #E2E8F0 55%, #94A3B8 100%)",
            boxShadow:
              "0 0 36px 8px rgba(226, 232, 240, 0.26), 0 0 72px 18px rgba(139, 92, 246, 0.18)",
            opacity: 0.92,
          }}
        />
        {/* Subtle night clouds drifting beneath the moon */}
        <div
          className="absolute -left-14 bottom-6 h-7 w-40 rounded-full blur-xl"
          style={{ background: "rgba(148, 163, 184, 0.16)" }}
        />
        <div
          className="absolute -right-2 bottom-4 h-6 w-28 rounded-full blur-lg"
          style={{ background: "rgba(196, 181, 253, 0.14)" }}
        />
      </div>

      {/* Naturally distributed stars */}
      {STATIC_STARS.map((star, index) => (
        <span
          key={index}
          className={`absolute rounded-full bg-slate-100 ${star.twinkle ? "star-twinkle" : ""}`}
          style={{
            top: star.top,
            left: star.left,
            width: `${star.size}px`,
            height: `${star.size}px`,
            opacity: star.opacity,
            boxShadow: "0 0 6px rgba(248, 250, 252, 0.65)",
          }}
        />
      ))}

      {/* Subtle shooting stars */}
      <span
        className="shooting-star shooting-star-1 absolute right-[24%] top-[10%] h-[1.5px] w-24 rounded-full"
        style={{
          background:
            "linear-gradient(90deg, rgba(248,250,252,0) 0%, rgba(196,181,253,0.92) 60%, #ffffff 100%)",
        }}
      />
      <span
        className="shooting-star shooting-star-2 absolute right-[48%] top-[15%] h-[1.5px] w-20 rounded-full"
        style={{
          background:
            "linear-gradient(90deg, rgba(248,250,252,0) 0%, rgba(125,211,252,0.85) 60%, #ffffff 100%)",
        }}
      />
    </div>
  );
}

export { MoonlightBackdrop as SkyBackdrop };
