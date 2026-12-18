"use client";

import { useRouter } from "next/navigation";
import type { Target } from "@/lib/api";
import { useStored } from "@/lib/store";

/**
 * Opening the alert queue (or another page) on the same answers a chart was drawn from: it makes those answers the
 * replay target first, so the numbers there match.
 */
export function useOpenOn(target?: Target) {
  const router = useRouter();
  const [, setTarget] = useStored<Target>("security-cascade:target");
  return {
    enabled: Boolean(target),
    prepare: () => target && setTarget(target),
    go: (href: string) => { if (target) setTarget(target); router.push(href); },
  };
}
