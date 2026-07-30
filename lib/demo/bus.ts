"use client";
/* ============================================================================
   Demo revalidation bus (client-only). The presenter control panel mutates the
   server sim-state, then calls emitDemoChanged(); every screen subscribes via
   useRevalidate() and re-fetches from the BFF, so one control action is
   reflected across all screens near-instantly (Plan §18.4 "store subscription").
   In live mode the panel is absent, so this is never invoked.
   ============================================================================ */
import { useEffect, useState } from "react";

const EVENT = "lotmark:demo-changed";

/** Fire after a control action lands so subscribed screens re-fetch. */
export function emitDemoChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT));
}

/** Returns a counter that increments on every demo change. Add it to a screen's
 *  fetch-effect deps: `useEffect(() => { … }, [rev])`. */
export function useRevalidate(): number {
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const handler = () => setRev((n) => n + 1);
    window.addEventListener(EVENT, handler);
    return () => window.removeEventListener(EVENT, handler);
  }, []);
  return rev;
}
