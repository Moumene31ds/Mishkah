'use client';

import React, { useMemo } from 'react';
import type {
  RamadanEffectsIntensity,
  RamadanThemePreset,
} from '@/lib/ramadanEngine';

interface RamadanEffectsOverlayProps {
  themePreset: RamadanThemePreset;
  intensity: RamadanEffectsIntensity;
  liteMode?: boolean;
  isOddLastTen?: boolean;
}

const THEME_VISUALS: Record<
  RamadanThemePreset,
  { aura: string; primary: string; glow: string; star: string }
> = {
  'royal-gold': {
    aura: 'radial-gradient(ellipse 75% 42% at 50% 0%, rgba(251, 191, 36, 0.20) 0%, rgba(217, 119, 6, 0.08) 42%, transparent 74%)',
    primary: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.45)',
    star: '#fef3c7',
  },
  'emerald-lantern': {
    aura: 'radial-gradient(ellipse 75% 42% at 50% 0%, rgba(52, 211, 153, 0.18) 0%, rgba(251, 191, 36, 0.08) 46%, transparent 76%)',
    primary: '#34d399',
    glow: 'rgba(52, 211, 153, 0.42)',
    star: '#d1fae5',
  },
  'laylatul-qadr': {
    aura: 'radial-gradient(ellipse 78% 45% at 50% 0%, rgba(167, 139, 250, 0.22) 0%, rgba(252, 211, 77, 0.09) 48%, transparent 78%)',
    primary: '#fcd34d',
    glow: 'rgba(167, 139, 250, 0.46)',
    star: '#ede9fe',
  },
  'makkah-marble': {
    aura: 'radial-gradient(ellipse 78% 44% at 50% 0%, rgba(253, 230, 138, 0.18) 0%, rgba(212, 175, 55, 0.08) 46%, transparent 76%)',
    primary: '#fde68a',
    glow: 'rgba(212, 175, 55, 0.42)',
    star: '#fffbeb',
  },
  'andalus-sapphire': {
    aura: 'radial-gradient(ellipse 78% 44% at 50% 0%, rgba(56, 189, 248, 0.20) 0%, rgba(251, 191, 36, 0.07) 48%, transparent 78%)',
    primary: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.42)',
    star: '#e0f2fe',
  },
  'madinah-noor': {
    aura: 'radial-gradient(ellipse 76% 44% at 50% 0%, rgba(45, 212, 191, 0.20) 0%, rgba(254, 240, 138, 0.08) 46%, transparent 76%)',
    primary: '#2dd4bf',
    glow: 'rgba(45, 212, 191, 0.42)',
    star: '#ccfbf1',
  },
  'aqsa-amber': {
    aura: 'radial-gradient(ellipse 78% 44% at 50% 0%, rgba(245, 158, 11, 0.22) 0%, rgba(34, 211, 238, 0.08) 46%, transparent 76%)',
    primary: '#f59e0b',
    glow: 'rgba(245, 158, 11, 0.46)',
    star: '#fef3c7',
  },
  'fajr-velvet': {
    aura: 'radial-gradient(ellipse 78% 45% at 50% 0%, rgba(244, 114, 182, 0.20) 0%, rgba(252, 211, 77, 0.09) 48%, transparent 78%)',
    primary: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.44)',
    star: '#fce7f3',
  },
};

const GOLDEN_MOTES = [
  { x: '11%', y: '72%', size: 4, delay: '0s' },
  { x: '24%', y: '66%', size: 3, delay: '1.4s' },
  { x: '37%', y: '78%', size: 5, delay: '2.7s' },
  { x: '51%', y: '70%', size: 3, delay: '0.8s' },
  { x: '66%', y: '76%', size: 4, delay: '3.2s' },
  { x: '79%', y: '68%', size: 3, delay: '1.9s' },
  { x: '90%', y: '74%', size: 5, delay: '4.1s' },
];

const STAR_COORDS = [
  { x: '7%', y: '10%', size: 10, delay: '0s', fourPoint: true },
  { x: '16%', y: '22%', size: 5, delay: '0.8s', fourPoint: false },
  { x: '27%', y: '8%', size: 8, delay: '1.5s', fourPoint: true },
  { x: '39%', y: '15%', size: 4, delay: '0.3s', fourPoint: false },
  { x: '52%', y: '6%', size: 9, delay: '2.1s', fourPoint: true },
  { x: '64%', y: '14%', size: 5, delay: '1.2s', fourPoint: false },
  { x: '76%', y: '9%', size: 10, delay: '0.6s', fourPoint: true },
  { x: '87%', y: '19%', size: 5, delay: '1.9s', fourPoint: false },
  { x: '93%', y: '11%', size: 8, delay: '2.6s', fourPoint: true },
  { x: '12%', y: '44%', size: 4, delay: '1.1s', fourPoint: false },
  { x: '89%', y: '41%', size: 4, delay: '2.3s', fourPoint: false },
  { x: '22%', y: '62%', size: 6, delay: '0.4s', fourPoint: true },
  { x: '81%', y: '65%', size: 6, delay: '1.7s', fourPoint: true },
  { x: '48%', y: '34%', size: 4, delay: '2.8s', fourPoint: false },
];

function HangingLantern({
  chainHeight,
  scale,
  primaryColor,
  glowColor,
  alt = false,
  delay = '0s',
}: {
  chainHeight: number;
  scale: number;
  primaryColor: string;
  glowColor: string;
  alt?: boolean;
  delay?: string;
}) {
  return (
    <div
      className={alt ? 'ramadan-lantern-sway-alt' : 'ramadan-lantern-sway'}
      style={{
        animationDelay: delay,
        filter: `drop-shadow(0 8px 18px ${glowColor})`,
      }}
    >
      <svg
        width={Math.round(54 * scale)}
        height={Math.round((chainHeight + 82) * scale)}
        viewBox={`0 0 54 ${chainHeight + 82}`}
        fill="none"
        aria-hidden="true"
      >
        {/* Golden Chain */}
        <line
          x1="27"
          y1="0"
          x2="27"
          y2={chainHeight}
          stroke={primaryColor}
          strokeWidth="1.6"
          strokeDasharray="3 2.5"
          strokeOpacity="0.85"
        />
        {/* Ring */}
        <circle
          cx="27"
          cy={chainHeight + 5}
          r="4.5"
          stroke={primaryColor}
          strokeWidth="1.6"
        />
        {/* Dome Cap */}
        <path
          d={`M14 ${chainHeight + 22} Q27 ${chainHeight + 4} 40 ${chainHeight + 22} Z`}
          fill={primaryColor}
          fillOpacity="0.92"
        />
        {/* Top Trim */}
        <rect
          x="11"
          y={chainHeight + 22}
          width="32"
          height="4.5"
          rx="2"
          fill={primaryColor}
        />
        {/* Lantern Body */}
        <path
          d={`M14 ${chainHeight + 26.5} L40 ${chainHeight + 26.5} L36 ${chainHeight + 60} L18 ${chainHeight + 60} Z`}
          fill="#0f172a"
          fillOpacity="0.62"
          stroke={primaryColor}
          strokeWidth="1.6"
        />
        {/* Glowing Core */}
        <ellipse
          cx="27"
          cy={chainHeight + 43}
          rx="8"
          ry="11"
          fill={primaryColor}
          fillOpacity="0.34"
          className="ramadan-flame-pulse"
        />
        {/* Inner Flame */}
        <path
          d={`M27 ${chainHeight + 35} Q32 ${chainHeight + 44} 27 ${chainHeight + 50} Q22 ${chainHeight + 44} 27 ${chainHeight + 35} Z`}
          fill="#fef3c7"
          className="ramadan-flame-pulse"
        />
        {/* Lattice Struts */}
        <line
          x1="22"
          y1={chainHeight + 27}
          x2="23"
          y2={chainHeight + 60}
          stroke={primaryColor}
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        <line
          x1="32"
          y1={chainHeight + 27}
          x2="31"
          y2={chainHeight + 60}
          stroke={primaryColor}
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        {/* Base Rim */}
        <rect
          x="15"
          y={chainHeight + 60}
          width="24"
          height="4"
          rx="2"
          fill={primaryColor}
        />
        {/* Bottom Tassel */}
        <path
          d={`M22 ${chainHeight + 64} L32 ${chainHeight + 64} L27 ${chainHeight + 76} Z`}
          fill={primaryColor}
          fillOpacity="0.88"
        />
      </svg>
    </div>
  );
}

export const RamadanEffectsOverlay = React.memo(function RamadanEffectsOverlay({
  themePreset,
  intensity,
  liteMode = false,
  isOddLastTen = false,
}: RamadanEffectsOverlayProps) {
  const visual = THEME_VISUALS[themePreset] ?? THEME_VISUALS['royal-gold'];

  const visibleStars = useMemo(() => {
    if (liteMode || intensity === 'minimal') return [];
    return intensity === 'calm' ? STAR_COORDS.slice(0, 6) : STAR_COORDS;
  }, [intensity, liteMode]);

  const showLanterns = intensity !== 'minimal';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none"
      style={{ contain: 'layout paint style', transform: 'translate3d(0, 0, 0)' }}
    >
      {/* Top Celestial Ambient Aura */}
      <div
        className="absolute inset-x-0 top-0 h-[44vh]"
        style={{ background: visual.aura }}
      />

      {/* Hairline Shimmering Golden Arabesque Top Bar */}
      <div className="ramadan-shimmer-bar absolute inset-x-0 top-0 h-[2px] opacity-85" />

      {/* Extra Celestial Shimmer on Odd Last-10 Nights */}
      {isOddLastTen && !liteMode && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[55vh] opacity-60 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 60% 35% at 50% 6%, rgba(253, 224, 71, 0.16) 0%, rgba(167, 139, 250, 0.12) 48%, transparent 75%)',
          }}
        />
      )}

      {/* Top-Center Delicate Hanging Crescent Medallion */}
      {showLanterns && !liteMode && (
        <div
          className="hidden sm:flex absolute top-0 left-1/2 -translate-x-1/2 flex-col items-center opacity-75 ramadan-crescent-float"
          style={{ filter: `drop-shadow(0 6px 14px ${visual.glow})` }}
        >
          <div className="w-[1px] h-5" style={{ backgroundColor: visual.primary }} />
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M15.5 3.5a8.5 8.5 0 1 0 5 12.2A7 7 0 1 1 15.5 3.5Z"
              fill={visual.primary}
              fillOpacity="0.88"
            />
          </svg>
        </div>
      )}

      {/* Hanging Ornate Ramadan Lanterns */}
      {showLanterns && (
        <>
          <div className="absolute top-0 left-3 sm:left-8 flex items-start gap-4 sm:gap-7">
            <HangingLantern
              chainHeight={liteMode ? 24 : 34}
              scale={0.86}
              primaryColor={visual.primary}
              glowColor={visual.glow}
              delay="0s"
            />
            <div className="hidden md:block">
              <HangingLantern
                chainHeight={62}
                scale={0.68}
                primaryColor={visual.primary}
                glowColor={visual.glow}
                alt
                delay="1.1s"
              />
            </div>
          </div>

          <div className="absolute top-0 right-3 sm:right-8 flex items-start gap-4 sm:gap-7">
            <div className="hidden md:block">
              <HangingLantern
                chainHeight={56}
                scale={0.7}
                primaryColor={visual.primary}
                glowColor={visual.glow}
                delay="0.6s"
              />
            </div>
            <HangingLantern
              chainHeight={liteMode ? 22 : 30}
              scale={0.84}
              primaryColor={visual.primary}
              glowColor={visual.glow}
              alt
              delay="1.8s"
            />
          </div>
        </>
      )}

      {/* Twinkling Golden Stardust & 4-Point Islamic Stars */}
      {visibleStars.map((st, idx) => (
        <span
          key={idx}
          className="ramadan-star-twinkle absolute"
          style={{
            left: st.x,
            top: st.y,
            animationDelay: st.delay,
          }}
        >
          {st.fourPoint ? (
            <svg
              width={st.size}
              height={st.size}
              viewBox="0 0 24 24"
              fill={visual.star}
            >
              <path d="M12 0 L14.8 9.2 L24 12 L14.8 14.8 L12 24 L9.2 14.8 L0 12 L9.2 9.2 Z" />
            </svg>
          ) : (
            <span
              className="block rounded-full"
              style={{
                width: `${st.size}px`,
                height: `${st.size}px`,
                backgroundColor: visual.star,
                boxShadow: `0 0 8px ${visual.primary}`,
              }}
            />
          )}
        </span>
      ))}

      {/* Subtle Rising Golden Dust Motes (full intensity only) */}
      {!liteMode &&
        intensity === 'full' &&
        GOLDEN_MOTES.map((m, idx) => (
          <span
            key={`mote-${idx}`}
            className="ramadan-mote absolute rounded-full"
            style={{
              left: m.x,
              top: m.y,
              width: `${m.size}px`,
              height: `${m.size}px`,
              backgroundColor: visual.primary,
              boxShadow: `0 0 10px ${visual.primary}`,
              animationDelay: m.delay,
            }}
          />
        ))}
    </div>
  );
});
