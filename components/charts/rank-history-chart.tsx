"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDateLong, tierShort } from "@/lib/ui";
import { AXIS_STROKE, AXIS_TICK, ChartEmpty, CURSOR, GRID_STROKE, LegendChips, TooltipCard, TooltipRow, useChartAnimation } from "./kit";

export type RankChartSeries = {
  id: string;
  label: string;
  color: string;
  points: { t: number; score: number; label: string }[];
};

const dayTick = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" });

/** Rank over time, one stepped line per playlist. The y axis is tier + division, not MMR. */
export function RankHistoryChart({ series, height = 280 }: { series: RankChartSeries[]; height?: number }) {
  const animate = useChartAnimation();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const visible = series.filter((s) => !hidden.has(s.id) && s.points.length > 0);
  const all = visible.flatMap((s) => s.points);

  if (series.every((s) => s.points.length === 0)) {
    return <ChartEmpty height={height}>No ranked games synced yet.</ChartEmpty>;
  }

  const scores = all.map((p) => p.score);
  const minTier = Math.max(1, Math.floor(Math.min(...(scores.length ? scores : [4])) / 4));
  const maxTier = Math.min(22, Math.floor(Math.max(...(scores.length ? scores : [8])) / 4) + 1);
  const span = maxTier - minTier;
  const step = span > 9 ? 3 : span > 5 ? 2 : 1;
  const ticks: number[] = [];
  for (let tier = minTier; tier <= maxTier; tier += step) ticks.push(tier * 4);

  const toggle = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-3">
      {series.length > 1 && (
        <LegendChips
          items={series.map((s) => ({ id: s.id, label: s.label, color: s.color }))}
          hidden={hidden}
          onToggle={toggle}
        />
      )}
      <div style={{ height }} className="-ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID_STROKE} vertical={false} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(t: number) => dayTick.format(t)}
              tick={AXIS_TICK}
              stroke={AXIS_STROKE}
              tickLine={false}
              minTickGap={40}
              allowDuplicatedCategory={false}
            />
            <YAxis
              dataKey="score"
              type="number"
              domain={[minTier * 4 - 1, maxTier * 4 + 1]}
              ticks={ticks}
              tickFormatter={(v: number) => tierShort(Math.floor(v / 4))}
              tick={AXIS_TICK}
              axisLine={false}
              tickLine={false}
              width={78}
              allowDecimals={false}
            />
            <Tooltip
              cursor={CURSOR}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as RankChartSeries["points"][number];
                return (
                  <TooltipCard title={formatDateLong(new Date(p.t).toISOString())}>
                    {payload.map((entry) => {
                      const point = entry.payload as RankChartSeries["points"][number];
                      return (
                        <TooltipRow key={String(entry.name)} color={entry.color} label={entry.name} value={point.label} />
                      );
                    })}
                  </TooltipCard>
                );
              }}
            />
            {visible.map((s) => (
              <Line
                key={s.id}
                data={s.points}
                dataKey="score"
                name={s.label}
                type="stepAfter"
                stroke={s.color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, stroke: "#070a12", strokeWidth: 2, fill: s.color }}
                isAnimationActive={animate}
                animationDuration={900}
                style={{ filter: `drop-shadow(0 0 6px ${s.color}55)` }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
