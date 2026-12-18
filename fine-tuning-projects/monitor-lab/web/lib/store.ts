"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

// A value kept in the browser between pages and visits (the data choices the training page starts from).
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useStored<T>(key: string): [T | null, (value: T | null) => void] {
  const raw = useSyncExternalStore(subscribe, () => window.localStorage.getItem(key), () => null);
  const value = useMemo(() => {
    try {
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }, [raw]);
  const set = useCallback((next: T | null) => {
    if (next === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(next));
    listeners.forEach((listener) => listener());
  }, [key]);
  return [value, set];
}

export const DATA_KEY = "monitor-lab:data";
