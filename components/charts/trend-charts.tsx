"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FormPoint, ScoreBucket } from "@/lib/analytics";
import { formatDateTime } from "@/lib/ui";
import {
  AXIS_STROKE,
  AXIS_TICK,
  ChartEmpty,
  CURSOR,
  GRID_STROKE,
  LegendChips,
  TooltipCard,
  TooltipRow,
  useChartAnimation,
} from "./kit";

const ORANGE = "#f26b1d";
const BLUE = "#338ced";

/** Rolling 10-game win rate as an area, with a dashed 50% reference. */
export function FormChart({ points, height = 220 }: { points: FormPoint[]; height?: number }) {
  const animate = useChartAnimation();
  if (points.length < 2) return <ChartEmpty height={height}>Needs a few more games to draw a trend.</ChartEmpty>;
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="form-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={ORANGE} stopOpacity={0.28} />
              <stop offset="1" stopColor={ORANGE} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="index"
            tick={AXIS_TICK}
            stroke={AXIS_STROKE}
            tickLine={false}
            minTickGap={32}
            tickFormatter={(i: number) => `#${i}`}
          />
          <YAxis
            domain={[0, 1]}
            ticks={[0, 0.25, 0.5, 0.75, 1]}
            tickFormatter={(v: number) => `${Math.round(v * 100)}%`}
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            width={40}
          />
          <ReferenceLine
            y={0.5}
            stroke="#8b93a7"
            strokeDasharray="6 4"
            strokeWidth={1.5}
            label={{ value: "50%", position: "insideTopRight", fill: "#8b93a7", fontSize: 10 }}
          />
          <Tooltip
            cursor={CURSOR}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as FormPoint;
              return (
                <TooltipCard title={`Game ${p.index} · ${formatDateTime(p.playedAt)}`}>
                  <TooltipRow label="Result" value={p.result === "win" ? "Win" : "Loss"} />
                  <TooltipRow color={ORANGE} label="Last 10 win rate" value={`${Math.round(p.winRate * 100)}%`} />
                  <TooltipRow label="Score" value={p.score} />
                </TooltipCard>
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="winRate"
            stroke={ORANGE}
            strokeWidth={2}
            fill="url(#form-fill)"
            isAnimationActive={animate}
            animationDuration={900}
            activeDot={{ r: 4, stroke: "#070a12", strokeWidth: 2, fill: ORANGE }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Rolling goals and saves per game (detailed games only). */
export function PerGameChart({ points, height = 220 }: { points: FormPoint[]; height?: number }) {
  const animate = useChartAnimation();
  const usable = points.filter((p) => p.goalsPerGame !== null || p.savesPerGame !== null);
  if (usable.length < 2) return <ChartEmpty height={height}>Goals and saves need games with full stats.</ChartEmpty>;
  return (
    <div className="flex flex-col gap-3">
      <LegendChips
        items={[
          { id: "goals", label: "Goals / game", color: ORANGE },
          { id: "saves", label: "Saves / game", color: BLUE },
        ]}
      />
      <div style={{ height }} className="-ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={usable} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID_STROKE} vertical={false} />
            <XAxis
              dataKey="index"
              tick={AXIS_TICK}
              stroke={AXIS_STROKE}
              tickLine={false}
              minTickGap={32}
              tickFormatter={(i: number) => `#${i}`}
            />
            <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={40} allowDecimals />
            <Tooltip
              cursor={CURSOR}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as FormPoint;
                return (
                  <TooltipCard title={`Game ${p.index} · ${formatDateTime(p.playedAt)}`}>
                    <TooltipRow color={ORANGE} label="Goals / game" value={p.goalsPerGame?.toFixed(2) ?? "–"} />
                    <TooltipRow color={BLUE} label="Saves / game" value={p.savesPerGame?.toFixed(2) ?? "–"} />
                  </TooltipCard>
                );
              }}
            />
            {(
              [
                ["goalsPerGame", ORANGE],
                ["savesPerGame", BLUE],
              ] as const
            ).map(([key, color]) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                stroke={color}
                strokeWidth={2}
                dot={false}
                connectNulls
                isAnimationActive={animate}
                animationDuration={900}
                activeDot={{ r: 4, stroke: "#070a12", strokeWidth: 2, fill: color }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Histogram of in-game score per match. */
export function ScoreHistogram({ buckets, height = 220 }: { buckets: ScoreBucket[]; height?: number }) {
  const animate = useChartAnimation();
  if (buckets.length === 0) return <ChartEmpty height={height}>No games synced yet.</ChartEmpty>;
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={buckets} margin={{ top: 16, right: 8, bottom: 0, left: 0 }} barCategoryGap={2}>
          <CartesianGrid stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="from"
            tick={AXIS_TICK}
            stroke={AXIS_STROKE}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={16}
          />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={32} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: "rgb(255 255 255 / 0.04)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const b = payload[0].payload as ScoreBucket;
              return (
                <TooltipCard title={`Score ${b.label}`}>
                  <TooltipRow color={ORANGE} label="Games" value={b.count} />
                </TooltipCard>
              );
            }}
          />
          <Bar
            dataKey="count"
            fill={ORANGE}
            maxBarSize={24}
            radius={[4, 4, 0, 0]}
            isAnimationActive={animate}
            animationDuration={700}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type WinRateBar = { id: string; label: string; winRate: number; games: number; color: string };

/** Horizontal win-rate bars (by playlist, or by player), value at the tip. */
export function WinRateBars({ bars, height }: { bars: WinRateBar[]; height?: number }) {
  const animate = useChartAnimation();
  if (bars.length === 0) return <ChartEmpty height={height ?? 160}>No games synced yet.</ChartEmpty>;
  const h = height ?? Math.max(120, bars.length * 40 + 24);
  return (
    <div style={{ height: h }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bars} layout="vertical" margin={{ top: 0, right: 44, bottom: 0, left: 0 }} barCategoryGap={10}>
          <CartesianGrid stroke={GRID_STROKE} horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 1]}
            ticks={[0, 0.5, 1]}
            tickFormatter={(v: number) => `${Math.round(v * 100)}%`}
            tick={AXIS_TICK}
            stroke={AXIS_STROKE}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            tick={{ ...AXIS_TICK, fill: "#c3c9d6" }}
            axisLine={false}
            tickLine={false}
            width={92}
          />
          <ReferenceLine x={0.5} stroke="#8b93a7" strokeDasharray="6 4" strokeWidth={1.5} />
          <Tooltip
            cursor={{ fill: "rgb(255 255 255 / 0.04)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const b = payload[0].payload as WinRateBar;
              return (
                <TooltipCard title={b.label}>
                  <TooltipRow color={b.color} label="Win rate" value={`${Math.round(b.winRate * 100)}%`} />
                  <TooltipRow label="Games" value={b.games} />
                </TooltipCard>
              );
            }}
          />
          <Bar
            dataKey="winRate"
            maxBarSize={20}
            radius={[0, 4, 4, 0]}
            isAnimationActive={animate}
            animationDuration={700}
            shape={(props: unknown) => {
              const { x, y, width, height: barH, payload } = props as {
                x: number;
                y: number;
                width: number;
                height: number;
                payload: WinRateBar;
              };
              const r = Math.min(4, width);
              return (
                <path
                  d={`M${x},${y} h${width - r} a${r},${r} 0 0 1 ${r},${r} v${barH - 2 * r} a${r},${r} 0 0 1 -${r},${r} h-${width - r} Z`}
                  fill={payload.color}
                />
              );
            }}
          >
            <LabelList
              dataKey="winRate"
              position="right"
              formatter={(v: unknown) => `${Math.round(Number(v) * 100)}%`}
              style={{ fill: "#eef1f7", fontSize: 12, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
