'use client';

import React, { useId, useState } from 'react';
import { m } from 'framer-motion';
import type { ActivityTimelineBucket } from '@/lib/adminEngine';
import { useAnimatedNumber, useIsLightMode, usePointerSpotlight } from '@/lib/motionSystem';

/* -------------------------------------------------------------------------- */
/*  Smooth Catmull-Rom -> Cubic Bezier Path Builder                           */
/* -------------------------------------------------------------------------- */
function buildSmoothSpline(pts: { x: number; y: number }[], tension = 0.22): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/* -------------------------------------------------------------------------- */
/*  1. Concentric Radar Security Posture Shield Ring                          */
/* -------------------------------------------------------------------------- */
export function SecurityPostureRing({
  score,
  label,
}: {
  score: number;
  label: string;
}) {
  const gradId = useId();
  const glowId = useId();
  const isLight = useIsLightMode();
  const safeScore = Number.isFinite(score) ? score : 0;
  const clamped = Math.max(0, Math.min(100, safeScore));
  const animatedScore = Math.round(useAnimatedNumber(clamped, 850));

  const r = 42;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const endColor =
    clamped >= 90 ? (isLight ? '#059669' : '#34d399') : clamped >= 70 ? '#f59e0b' : '#f43f5e';
  const startColor = isLight ? '#0ea5e9' : '#fbbf24';

  return (
    <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
      {/* Subtle outer pulsing aura */}
      <div
        aria-hidden="true"
        className="absolute inset-1 rounded-full mishkah-breathe-halo pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${endColor}2a 0%, transparent 70%)`,
        }}
      />

      <svg viewBox="0 0 112 112" className="w-full h-full">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={startColor} />
            <stop offset="100%" stopColor={endColor} />
          </linearGradient>
          <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Slowly rotating outer precision tick orbit */}
        <g className="origin-center mishkah-orbit-spin" style={{ transformOrigin: '56px 56px' }}>
          <circle
            cx="56"
            cy="56"
            r="51"
            fill="none"
            stroke={isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.12)'}
            strokeWidth="1"
            strokeDasharray="2 6"
          />
        </g>

        {/* Subtle inner counter-rotating ring */}
        <g className="origin-center mishkah-orbit-spin-reverse" style={{ transformOrigin: '56px 56px' }}>
          <circle
            cx="56"
            cy="56"
            r="34"
            fill="none"
            stroke={isLight ? 'rgba(5,150,105,0.16)' : 'rgba(52,211,153,0.16)'}
            strokeWidth="1"
            strokeDasharray="10 14"
          />
        </g>

        {/* Progress Track & Animated Arc */}
        <g transform="rotate(-90 56 56)">
          <circle
            cx="56"
            cy="56"
            r={r}
            fill="none"
            stroke={isLight ? 'rgba(15,23,42,0.09)' : 'rgba(255,255,255,0.08)'}
            strokeWidth="7.5"
          />
          <circle
            cx="56"
            cy="56"
            r={r}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth="7.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            filter={isLight ? undefined : `url(#${glowId})`}
            style={{ transition: 'stroke-dashoffset 850ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </g>
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={`text-xl font-black leading-none tabular-nums ${
            isLight ? 'text-slate-900' : 'text-white'
          }`}
        >
          {animatedScore}%
        </span>
        <span
          className={`text-[9px] font-black tracking-wider uppercase mt-1 ${
            isLight ? 'text-emerald-700' : 'text-emerald-300/80'
          }`}
        >
          {label}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  2. Smooth Bezier Spline Telemetry Pulse Chart                             */
/* -------------------------------------------------------------------------- */
export function ActivityPulseChart({
  buckets,
  syncLabel,
  auditLabel,
}: {
  buckets: ActivityTimelineBucket[];
  syncLabel: string;
  auditLabel: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const isLight = useIsLightMode();
  const syncGradId = useId();
  const auditGradId = useId();

  const w = 480;
  const h = 148;
  const padX = 12;
  const padTop = 16;
  const padBottom = 22;
  const plotH = h - padTop - padBottom;
  const safeNum = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);
  const maxVal = Math.max(
    ...buckets.map((b) => Math.max(safeNum(b.userSyncs), safeNum(b.auditEvents))),
    1
  );

  const toCoords = (getter: (b: ActivityTimelineBucket) => number) =>
    buckets.map((b, i) => {
      const x =
        buckets.length <= 1
          ? w / 2
          : padX + (i / (buckets.length - 1)) * (w - padX * 2);
      const y = padTop + plotH - (safeNum(getter(b)) / maxVal) * plotH;
      return { x, y };
    });

  const syncCoords = toCoords((b) => b.userSyncs);
  const auditCoords = toCoords((b) => b.auditEvents);

  const syncLine = buildSmoothSpline(syncCoords);
  const auditLine = buildSmoothSpline(auditCoords);

  const toArea = (pts: { x: number; y: number }[], line: string) => {
    if (pts.length === 0 || !line) return '';
    const base = padTop + plotH;
    return `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${base} L ${pts[0].x.toFixed(1)} ${base} Z`;
  };

  const activeBucket = hoveredIdx !== null ? buckets[hoveredIdx] : null;
  const syncStroke = isLight ? '#059669' : '#34d399';
  const auditStroke = isLight ? '#d97706' : '#fbbf24';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-3.5">
          <span
            className={`inline-flex items-center gap-1.5 font-bold ${
              isLight ? 'text-emerald-800' : 'text-emerald-200'
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{
                backgroundColor: syncStroke,
                boxShadow: `0 0 10px ${syncStroke}88`,
              }}
            />
            {syncLabel}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 font-bold ${
              isLight ? 'text-amber-800' : 'text-amber-200'
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{
                backgroundColor: auditStroke,
                boxShadow: `0 0 10px ${auditStroke}88`,
              }}
            />
            {auditLabel}
          </span>
        </div>

        {activeBucket ? (
          <div
            className={`px-2.5 py-1 rounded-xl border font-mono text-[10px] font-bold shadow-sm ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900'
                : 'bg-slate-900/90 border-white/15 text-white'
            }`}
          >
            {activeBucket.label}:{' '}
            <span style={{ color: syncStroke }}>{activeBucket.userSyncs}</span>
            {' · '}
            <span style={{ color: auditStroke }}>{activeBucket.auditEvents}</span>
          </div>
        ) : buckets.length > 0 ? (
          <span
            className={`text-[10px] font-mono ${
              isLight ? 'text-slate-500' : 'text-white/45'
            }`}
          >
            {buckets[0]?.label} → {buckets[buckets.length - 1]?.label}
          </span>
        ) : null}
      </div>

      <div
        className={`relative w-full h-40 rounded-2xl border p-2.5 overflow-hidden ${
          isLight
            ? 'bg-gradient-to-b from-slate-50/90 to-white/95 border-slate-200/80'
            : 'bg-gradient-to-b from-slate-950/75 to-slate-950/45 border-white/10'
        }`}
      >
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={syncGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={syncStroke} stopOpacity={isLight ? 0.24 : 0.36} />
              <stop offset="100%" stopColor={syncStroke} stopOpacity={0} />
            </linearGradient>
            <linearGradient id={auditGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={auditStroke} stopOpacity={isLight ? 0.2 : 0.28} />
              <stop offset="100%" stopColor={auditStroke} stopOpacity={0} />
            </linearGradient>
          </defs>

          {/* Horizontal baseline grid */}
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + plotH * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={padX}
                x2={w - padX}
                y1={y}
                y2={y}
                stroke={isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.06)'}
                strokeDasharray="3 4"
              />
            );
          })}

          <path d={toArea(syncCoords, syncLine)} fill={`url(#${syncGradId})`} />
          <path d={toArea(auditCoords, auditLine)} fill={`url(#${auditGradId})`} />

          <m.path
            d={syncLine}
            fill="none"
            stroke={syncStroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
          <m.path
            d={auditLine}
            fill="none"
            stroke={auditStroke}
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.05, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Interactive Hover Columns & Active Point Rings */}
          {buckets.map((b, i) => {
            const cx = syncCoords[i].x;
            const hitW = buckets.length > 1 ? (w - padX * 2) / buckets.length : 30;
            const isHovered = hoveredIdx === i;
            return (
              <g key={b.dateKey}>
                {isHovered && (
                  <>
                    <line
                      x1={cx}
                      x2={cx}
                      y1={padTop}
                      y2={padTop + plotH}
                      stroke={isLight ? 'rgba(15,23,42,0.2)' : 'rgba(255,255,255,0.22)'}
                      strokeWidth="1"
                      strokeDasharray="2 3"
                    />
                    <circle
                      cx={cx}
                      cy={syncCoords[i].y}
                      r="7"
                      fill={`${syncStroke}30`}
                    />
                    <circle
                      cx={cx}
                      cy={syncCoords[i].y}
                      r="4"
                      fill={syncStroke}
                      stroke={isLight ? '#ffffff' : '#020617'}
                      strokeWidth="1.8"
                    />
                    <circle
                      cx={cx}
                      cy={auditCoords[i].y}
                      r="6"
                      fill={`${auditStroke}30`}
                    />
                    <circle
                      cx={cx}
                      cy={auditCoords[i].y}
                      r="3.5"
                      fill={auditStroke}
                      stroke={isLight ? '#ffffff' : '#020617'}
                      strokeWidth="1.8"
                    />
                  </>
                )}
                <rect
                  x={cx - hitW / 2}
                  y={0}
                  width={hitW}
                  height={h}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => setHoveredIdx((prev) => (prev === i ? null : i))}
                />
              </g>
            );
          })}

          {/* Sparse bottom x-axis labels */}
          {buckets.length >= 2 && (
            <>
              <text
                x={padX}
                y={h - 4}
                fontSize="9"
                fill={isLight ? '#64748b' : 'rgba(255,255,255,0.42)'}
                className="font-mono"
              >
                {buckets[0]?.label}
              </text>
              <text
                x={w / 2}
                y={h - 4}
                textAnchor="middle"
                fontSize="9"
                fill={isLight ? '#64748b' : 'rgba(255,255,255,0.42)'}
                className="font-mono"
              >
                {buckets[Math.floor(buckets.length / 2)]?.label}
              </text>
              <text
                x={w - padX}
                y={h - 4}
                textAnchor="end"
                fontSize="9"
                fill={isLight ? '#64748b' : 'rgba(255,255,255,0.42)'}
                className="font-mono"
              >
                {buckets[buckets.length - 1]?.label}
              </text>
            </>
          )}
        </svg>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  3. Interactive Expanding Platform Donut Chart                             */
/* -------------------------------------------------------------------------- */
export function PlatformDonutChart({
  android,
  web,
  ios,
}: {
  android: number;
  web: number;
  ios: number;
}) {
  const isLight = useIsLightMode();
  const [hovered, setHovered] = useState<string | null>(null);

  const safeAndroid = Number.isFinite(android) && android > 0 ? android : 0;
  const safeWeb = Number.isFinite(web) && web > 0 ? web : 0;
  const safeIos = Number.isFinite(ios) && ios > 0 ? ios : 0;
  const total = safeAndroid + safeWeb + safeIos;
  const r = 32;
  const c = 2 * Math.PI * r;
  const segments = [
    { label: 'Android', val: safeAndroid, color: isLight ? '#059669' : '#34d399' },
    { label: 'Web', val: safeWeb, color: isLight ? '#0284c7' : '#38bdf8' },
    { label: 'iOS', val: safeIos, color: isLight ? '#7c3aed' : '#a78bfa' },
  ];

  const activeSeg = segments.find((s) => s.label === hovered);
  let offset = 0;

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-24 h-24 shrink-0">
        <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke={isLight ? 'rgba(15,23,42,0.09)' : 'rgba(255,255,255,0.08)'}
            strokeWidth="9.5"
          />
          {total > 0 &&
            segments.map((seg) => {
              const frac = seg.val / total;
              const len = frac * c;
              const isActive = hovered === seg.label;
              const el = (
                <circle
                  key={seg.label}
                  cx="44"
                  cy="44"
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isActive ? '12' : '9.5'}
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                  className="cursor-pointer transition-all duration-300"
                  style={{ opacity: hovered && !isActive ? 0.45 : 1 }}
                  onMouseEnter={() => setHovered(seg.label)}
                  onMouseLeave={() => setHovered(null)}
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span
            className={`text-base font-black tabular-nums leading-none ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            {activeSeg ? activeSeg.val : total}
          </span>
          <span
            className={`text-[8px] font-bold uppercase mt-0.5 ${
              isLight ? 'text-slate-500' : 'text-white/50'
            }`}
          >
            {activeSeg ? activeSeg.label : 'TOTAL'}
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-2 text-xs">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.val / total) * 100) : 0;
          const isActive = hovered === seg.label;
          return (
            <div
              key={seg.label}
              onMouseEnter={() => setHovered(seg.label)}
              onMouseLeave={() => setHovered(null)}
              className={`space-y-1 cursor-pointer transition-opacity ${
                hovered && !isActive ? 'opacity-50' : 'opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 font-bold ${
                    isLight ? 'text-slate-800' : 'text-white/85'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  {seg.label}
                </span>
                <span
                  className={`font-mono text-[11px] font-bold ${
                    isLight ? 'text-slate-700' : 'text-white/80'
                  }`}
                >
                  {seg.val}{' '}
                  <span className={isLight ? 'text-slate-400' : 'text-white/40'}>
                    ({pct}%)
                  </span>
                </span>
              </div>
              <div
                className={`h-1 w-full rounded-full overflow-hidden ${
                  isLight ? 'bg-slate-200' : 'bg-white/8'
                }`}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pct}%`, backgroundColor: seg.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  4. Futuristic Bento KPI Card with Pointer Spotlight & Animated Counter    */
/* -------------------------------------------------------------------------- */
export function CommandKpiCard({
  label,
  value,
  suffix = '',
  subtitle,
  icon: Icon,
  accent = 'emerald',
  sparkline,
}: {
  label: string;
  value: number | string;
  suffix?: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: 'sky' | 'amber' | 'emerald' | 'violet' | 'rose';
  sparkline?: number[];
}) {
  const isLight = useIsLightMode();
  const { ref, onPointerMove, onPointerLeave } = usePointerSpotlight<HTMLDivElement>();
  const numeric = typeof value === 'number' ? value : null;
  const animatedVal = useAnimatedNumber(numeric ?? 0, 760);

  const palette = {
    sky: {
      hex: isLight ? '#0284c7' : '#38bdf8',
      iconBg: isLight ? 'bg-sky-500/12 border-sky-500/25 text-sky-700' : 'bg-sky-500/15 border-sky-400/30 text-sky-300',
      valueCls: isLight ? 'text-slate-900' : 'text-white',
    },
    amber: {
      hex: isLight ? '#d97706' : '#fbbf24',
      iconBg: isLight ? 'bg-amber-500/12 border-amber-500/25 text-amber-700' : 'bg-amber-500/15 border-amber-400/30 text-amber-300',
      valueCls: isLight ? 'text-amber-800' : 'text-amber-200',
    },
    emerald: {
      hex: isLight ? '#059669' : '#34d399',
      iconBg: isLight ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-700' : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300',
      valueCls: isLight ? 'text-emerald-800' : 'text-emerald-200',
    },
    violet: {
      hex: isLight ? '#7c3aed' : '#a78bfa',
      iconBg: isLight ? 'bg-violet-500/12 border-violet-500/25 text-violet-700' : 'bg-violet-500/15 border-violet-400/30 text-violet-300',
      valueCls: isLight ? 'text-violet-800' : 'text-violet-200',
    },
    rose: {
      hex: isLight ? '#e11d48' : '#fb7185',
      iconBg: isLight ? 'bg-rose-500/12 border-rose-500/25 text-rose-700' : 'bg-rose-500/15 border-rose-400/30 text-rose-300',
      valueCls: isLight ? 'text-rose-800' : 'text-rose-200',
    },
  }[accent];

  const sparkPath = (() => {
    if (!sparkline || sparkline.length < 2) return null;
    const max = Math.max(...sparkline, 1);
    const pts = sparkline.map((v, i) => ({
      x: (i / (sparkline.length - 1)) * 68,
      y: 22 - (Math.max(0, v) / max) * 18,
    }));
    return buildSmoothSpline(pts, 0.25);
  })();

  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="mishkah-admin-card mishkah-spotlight mishkah-card-lift rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2.5"
    >
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className={`text-[11px] font-bold truncate ${
            isLight ? 'text-slate-600' : 'text-white/60'
          }`}
        >
          {label}
        </span>
        <span
          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${palette.iconBg}`}
        >
          <Icon className="w-4 h-4" />
        </span>
      </div>

      <div className="relative z-10 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className={`text-2xl font-black leading-none tabular-nums ${palette.valueCls}`}>
            {numeric !== null ? Math.round(animatedVal).toLocaleString() : value}
            {suffix && <span className="text-sm font-bold opacity-75 ms-0.5">{suffix}</span>}
          </div>
          <p
            className={`text-[10px] font-semibold mt-1.5 truncate ${
              isLight ? 'text-slate-500' : 'text-white/55'
            }`}
          >
            {subtitle}
          </p>
        </div>

        {sparkPath && (
          <svg viewBox="0 0 70 24" className="w-16 h-6 shrink-0 opacity-90">
            <m.path
              d={sparkPath}
              fill="none"
              stroke={palette.hex}
              strokeWidth="2"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
        )}
      </div>
    </div>
  );
}
