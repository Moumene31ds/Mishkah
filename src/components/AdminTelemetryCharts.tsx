'use client';

import React, { useId, useState } from 'react';
import type { ActivityTimelineBucket } from '@/lib/adminEngine';

export function SecurityPostureRing({
  score,
  label,
}: {
  score: number;
  label: string;
}) {
  const gradId = useId();
  const safeScore = Number.isFinite(score) ? score : 0;
  const clamped = Math.max(0, Math.min(100, safeScore));
  const r = 38;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference - (clamped / 100) * circumference;
  const strokeColor =
    clamped >= 90 ? '#34d399' : clamped >= 70 ? '#fbbf24' : '#fb7185';

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor={strokeColor} />
          </linearGradient>
        </defs>
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="8"
        />
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-black text-white leading-none">{clamped}%</span>
        <span className="text-[9px] font-bold text-white/55 uppercase mt-0.5">{label}</span>
      </div>
    </div>
  );
}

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
  const syncGradId = useId();
  const auditGradId = useId();
  const w = 440;
  const h = 128;
  const padX = 10;
  const padTop = 14;
  const padBottom = 18;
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

  const toPolyline = (pts: { x: number; y: number }[]) =>
    pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const toArea = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    const base = padTop + plotH;
    const head = `M ${pts[0].x.toFixed(1)} ${base}`;
    const line = pts.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const tail = `L ${pts[pts.length - 1].x.toFixed(1)} ${base} Z`;
    return `${head} ${line} ${tail}`;
  };

  const activeBucket = hoveredIdx !== null ? buckets[hoveredIdx] : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-emerald-200 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            {syncLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-200 font-semibold">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            {auditLabel}
          </span>
        </div>
        {activeBucket ? (
          <div className="px-2 py-0.5 rounded-lg bg-white/10 border border-white/15 font-mono text-[10px] text-white">
            {activeBucket.label}: <span className="text-emerald-300">{activeBucket.userSyncs}</span> /{' '}
            <span className="text-amber-300">{activeBucket.auditEvents}</span>
          </div>
        ) : buckets.length > 0 ? (
          <span className="text-[10px] text-white/45 font-mono">
            {buckets[0]?.label} → {buckets[buckets.length - 1]?.label}
          </span>
        ) : null}
      </div>

      <div className="relative w-full h-32 rounded-xl bg-slate-950/70 border border-white/10 p-2">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={syncGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(52,211,153,0.35)" />
              <stop offset="100%" stopColor="rgba(52,211,153,0.0)" />
            </linearGradient>
            <linearGradient id={auditGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(251,191,36,0.28)" />
              <stop offset="100%" stopColor="rgba(251,191,36,0.0)" />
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
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="3 3"
              />
            );
          })}

          <path d={toArea(syncCoords)} fill={`url(#${syncGradId})`} />
          <path d={toArea(auditCoords)} fill={`url(#${auditGradId})`} />

          <polyline
            fill="none"
            stroke="#34d399"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={toPolyline(syncCoords)}
          />
          <polyline
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={toPolyline(auditCoords)}
          />

          {/* Interactive hover columns */}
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
                      stroke="rgba(255,255,255,0.25)"
                      strokeWidth="1"
                    />
                    <circle cx={cx} cy={syncCoords[i].y} r="4" fill="#34d399" stroke="#020617" strokeWidth="1.5" />
                    <circle cx={cx} cy={auditCoords[i].y} r="3.5" fill="#fbbf24" stroke="#020617" strokeWidth="1.5" />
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
        </svg>
      </div>
    </div>
  );
}

export function PlatformDonutChart({
  android,
  web,
  ios,
}: {
  android: number;
  web: number;
  ios: number;
}) {
  const safeAndroid = Number.isFinite(android) && android > 0 ? android : 0;
  const safeWeb = Number.isFinite(web) && web > 0 ? web : 0;
  const safeIos = Number.isFinite(ios) && ios > 0 ? ios : 0;
  const total = safeAndroid + safeWeb + safeIos;
  const r = 30;
  const c = 2 * Math.PI * r;
  const segments = [
    { label: 'Android', val: safeAndroid, color: '#34d399' },
    { label: 'Web', val: safeWeb, color: '#38bdf8' },
    { label: 'iOS', val: safeIos, color: '#a78bfa' },
  ];

  let offset = 0;

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-20 h-20 shrink-0">
        <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
          <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
          {total > 0 &&
            segments.map((seg) => {
              const frac = seg.val / total;
              const len = frac * c;
              const el = (
                <circle
                  key={seg.label}
                  cx="40"
                  cy="40"
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="9"
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-sm font-black text-white">{total}</span>
          <span className="text-[8px] text-white/50 uppercase">TOTAL</span>
        </div>
      </div>

      <div className="flex-1 space-y-1.5 text-xs">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.val / total) * 100) : 0;
          return (
            <div key={seg.label} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-white/80 font-semibold">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: seg.color }} />
                {seg.label}
              </span>
              <span className="font-mono text-[11px] text-white/75">
                {seg.val} <span className="text-white/40">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
