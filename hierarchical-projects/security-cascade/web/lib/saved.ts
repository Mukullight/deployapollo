"use client";

import { useCallback } from "react";
import { useStored } from "./store";
import type { Policy, SavedPolicy } from "./types";

const SAVED_KEY = "security-cascade:saved-policies";

/** Named policies kept in this browser, for the comparison page. */
export function useSavedPolicies() {
  const [stored, setStored] = useStored<SavedPolicy[]>(SAVED_KEY);
  const saved = stored ?? [];
  const save = useCallback((name: string, policy: Policy) => {
    const entry: SavedPolicy = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: name.trim() || "Untitled", policy, saved: Date.now() / 1000 };
    setStored([...(stored ?? []), entry]);
    return entry;
  }, [stored, setStored]);
  const remove = useCallback((id: string) => setStored((stored ?? []).filter((p) => p.id !== id)), [stored, setStored]);
  const rename = useCallback((id: string, name: string) =>
    setStored((stored ?? []).map((p) => (p.id === id ? { ...p, name: name.trim() || p.name } : p))), [stored, setStored]);
  return { saved, save, remove, rename };
}
