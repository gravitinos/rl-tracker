const THIRDS = [
  { key: "defensive", label: "Defensive third", color: "#338ced" },
  { key: "neutral", label: "Neutral third", color: "#677086" },
  { key: "offensive", label: "Offensive third", color: "#f26b1d" },
] as const;

/** Time split across the field's thirds as one stacked bar with 2px gaps. */
export function ThirdsBar({ defensive, neutral, offensive }: { defensive: number; neutral: number; offensive: number }) {
  const values = { defensive, neutral, offensive };
  const total = defensive + neutral + offensive || 1;
  return (
    <div>
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label={THIRDS.map((t) => `${t.label} ${Math.round(values[t.key])}%`).join(", ")}>
        {THIRDS.map((t) => (
          <div key={t.key} style={{ width: `${(values[t.key] / total) * 100}%`, background: t.color }} title={`${t.label}: ${Math.round(values[t.key])}%`} />
        ))}
      </div>
      <dl className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
        {THIRDS.map((t) => (
          <div key={t.key} className="min-w-0">
            <dt className="flex items-center gap-1.5 truncate text-muted-foreground">
              <span className="size-2 shrink-0 rounded-full" style={{ background: t.color }} />
              {t.label.replace(" third", "")}
            </dt>
            <dd className="mt-0.5 font-display text-base font-semibold text-foreground tabular-nums">{Math.round(values[t.key])}%</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
