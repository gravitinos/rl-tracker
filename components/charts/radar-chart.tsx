"use client";

import { useState } from "react";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts";
import { LegendChips, TooltipCard, TooltipRow, useChartAnimation } from "./kit";

export type RadarSeries = { id: string; name: string; color: string };
export type RadarRow = { axis: string; description: string } & Record<string, number | string | null>;

/** Squad-normalized style radar (100 = squad best on that axis). Series can be toggled. */
export function PlaystyleRadar({
  series,
  rows,
  height = 320,
  toggleable = true,
}: {
  series: RadarSeries[];
  rows: RadarRow[];
  height?: number;
  toggleable?: boolean;
}) {
  const animate = useChartAnimation();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const visible = series.filter((s) => !hidden.has(s.id));
  const data = rows.map((row) => {
    const out: Record<string, number | string | null> = { ...row };
    for (const s of series) out[`${s.id}__plot`] = (row[s.id] as number | null) ?? 0;
    return out;
  });

  const toggle = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < series.length - 1) next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-2">
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="72%" margin={{ top: 8, right: 24, bottom: 8, left: 24 }}>
            <PolarGrid stroke="rgb(255 255 255 / 0.08)" />
            <PolarAngleAxis dataKey="axis" tick={{ fill: "#c3c9d6", fontSize: 12, fontWeight: 500 }} />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} tickCount={5} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as RadarRow;
                return (
                  <TooltipCard title={<span title={row.description}>{row.axis}</span>}>
                    <div className="mb-1 max-w-52 text-[11px] leading-snug text-faint">{row.description}</div>
                    {visible.map((s) => {
                      const v = row[s.id] as number | null;
                      return <TooltipRow key={s.id} color={s.color} label={s.name} value={v === null ? "no data" : Math.round(v)} />;
                    })}
                  </TooltipCard>
                );
              }}
            />
            {visible.map((s) => (
              <Radar
                key={s.id}
                name={s.name}
                dataKey={`${s.id}__plot`}
                stroke={s.color}
                strokeWidth={2}
                fill={s.color}
                fillOpacity={visible.length > 2 ? 0.06 : 0.14}
                dot={false}
                activeDot={{ r: 4, stroke: "#070a12", strokeWidth: 2 }}
                isAnimationActive={animate}
                animationDuration={700}
              />
            ))}
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <LegendChips
        className="justify-center"
        items={series.map((s) => ({ id: s.id, label: s.name, color: s.color }))}
        hidden={toggleable ? hidden : undefined}
        onToggle={toggleable ? toggle : undefined}
      />
    </div>
  );
}
