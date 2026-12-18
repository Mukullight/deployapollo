"use client";

import { useCallback, useSyncExternalStore } from "react";

/** The time in seconds, ticking once a second while `running`, so live durations count up. */
export function useClock(running: boolean) {
  const subscribe = useCallback((tick: () => void) => {
    if (!running) return () => {};
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [running]);
  return useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 1000), () => 0);
}
