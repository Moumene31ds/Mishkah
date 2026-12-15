'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

const LiveSecondContext = createContext<number>(Date.now());

/**
 * Isolated 1-second clock provider.
 * Only lightweight leaf components (countdown ring, Dynamic Island, StandBy)
 * subscribe via `useLiveSecond()`, preventing the 5,940-line root workspace
 * and heavy modals from re-rendering every second.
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

    const update = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setTickMs(Date.now());
    };

    update();
    const id = window.setInterval(update, 1000);
    const onVisibility = () => {
      if (!document.hidden) setTickMs(Date.now());
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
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
