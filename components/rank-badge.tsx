import { RANK_TIERS, rankName, type Rank } from "@/lib/domain";
import { RANK_FAMILY_STYLE } from "@/lib/ui";
import { cn } from "@/lib/utils";

const ROMAN = ["I", "II", "III"];

/** Original hex-shield badge: family color, roman numeral for the tier, pips for division. */
export function RankBadge({
  rank,
  size = 40,
  className,
  title,
}: {
  rank: Rank | null;
  size?: number;
  className?: string;
  title?: string;
}) {
  const tier = rank?.tier ?? 0;
  const family = RANK_TIERS[tier].family;
  const style = RANK_FAMILY_STYLE[family];
  const gradientId = `rank-${family}`;
  const numeral = tier === 0 || tier === 22 ? null : ROMAN[(tier - 1) % 3];
  const division = rank && tier !== 0 && tier !== 22 ? (rank.division ?? 0) : 0;
  const label = title ?? (rank ? rankName(rank) : "Unranked");
  const glow = family === "champion" || family === "grand-champion" || family === "ssl";

  return (
    <svg
      viewBox="0 0 48 52"
      width={size}
      height={(size * 52) / 48}
      role="img"
      aria-label={label}
      className={cn("shrink-0", className)}
      style={glow ? { filter: `drop-shadow(0 0 6px ${style.to}66)` } : undefined}
    >
      <title>{label}</title>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={style.to} />
          <stop offset="1" stopColor={style.from} />
        </linearGradient>
        {family === "ssl" && (
          <linearGradient id="rank-ssl-edge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff7a1a" />
            <stop offset="0.35" stopColor="#ffd560" />
            <stop offset="0.65" stopColor="#5cc8ff" />
            <stop offset="1" stopColor="#c49bff" />
          </linearGradient>
        )}
      </defs>
      <path
        d="M24 2 L44 13 V34 L24 50 L4 34 V13 Z"
        fill={tier === 0 ? "#1a2030" : `url(#${gradientId})`}
        stroke={family === "ssl" ? "url(#rank-ssl-edge)" : tier === 0 ? "#3a4152" : "rgb(255 255 255 / 0.35)"}
        strokeWidth={family === "ssl" ? 2.5 : 1.2}
        strokeLinejoin="round"
      />
      <path d="M24 6 L40 15 V20 L24 11 L8 20 V15 Z" fill="rgb(255 255 255 / 0.18)" />
      {numeral ? (
        <text
          x="24"
          y={division ? 30 : 33}
          textAnchor="middle"
          fontSize="15"
          fontWeight="700"
          fill={style.ink}
          style={{ fontFamily: "var(--font-display-face), sans-serif" }}
        >
          {numeral}
        </text>
      ) : (
        <text
          x="24"
          y="32"
          textAnchor="middle"
          fontSize={tier === 22 ? 12 : 14}
          fontWeight="700"
          fill={style.ink}
          style={{ fontFamily: "var(--font-display-face), sans-serif" }}
        >
          {tier === 22 ? "SSL" : "–"}
        </text>
      )}
      {division > 0 &&
        Array.from({ length: 4 }, (_, i) => (
          <rect
            key={i}
            x={13 + i * 6}
            y={37}
            width={4}
            height={3}
            rx={1}
            fill={i < division ? style.ink : "rgb(0 0 0 / 0.28)"}
            opacity={i < division ? 0.95 : 1}
          />
        ))}
    </svg>
  );
}
