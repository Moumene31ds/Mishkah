'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

const LiveSecondContext = createContext<number>(0);

/**
 * Isolated 1-second clock provider.
 * Only lightweight leaf components (countdown ring, Dynamic Island, StandBy)
 * subscribe via `useLiveSecond()`, preventing the 5,940-line root workspace
 * and heavy modals from re-rendering every second.
 * Truly stops setInterval when document.hidden === true to save mobile battery.
 */
export function LiveClockProvider({
  active = true,
  children,
}: {
  active?: boolean;
  children: React.ReactNode;
}) {
  const [tickMs, setTickMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!active) return;

    let id: number | null = null;

    const start = () => {
      if (id !== null || (typeof document !== 'undefined' && document.hidden)) return;
      setTickMs(Date.now());
      id = window.setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        setTickMs(Date.now());
      }, 1000);
    };

    const stop = () => {
      if (id !== null) {
        window.clearInterval(id);
        id = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active]);

  return (
    <LiveSecondContext.Provider value={tickMs}>
      {children}
    </LiveSecondContext.Provider>
  );
}

export function useLiveSecond(): number {
  return useContext(LiveSecondContext);
}
