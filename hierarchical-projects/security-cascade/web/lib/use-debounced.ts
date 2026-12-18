"use client";

import { useEffect, useState } from "react";

/** The value, once it has stopped changing for `delay` ms: sliders send one request when they settle, not hundreds. */
export function useDebounced<T>(value: T, delay = 160): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
