import { useSyncExternalStore } from "react"

// Below this width the sidebar is a drawer opened from the top bar, so tablets get the whole screen.
// The same width is the lg: breakpoint in components/ui/sidebar.tsx.
const MOBILE_BREAKPOINT = 1024
const QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}

export function useIsMobile() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)
}
