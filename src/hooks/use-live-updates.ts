import { useEffect, useRef } from "react";

const TOPIC = "samruddhi-updates";

/**
 * Calls onChange (debounced) whenever Sir changes students, attendance, fee or marks.
 * The signal carries no data; the caller refetches through its own server function.
 */
export function useLiveUpdates(onChange: () => void) {
  const ref = useRef(onChange);
  ref.current = onChange;

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let cleanup: (() => void) | undefined;
    const ring = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ref.current(), 250);
    };
    void import("@/integrations/supabase/client").then(({ supabase }) => {
      if (cancelled) return;
      let joined = false;
      const channel = supabase
        .channel(TOPIC)
        .on("broadcast", { event: "changed" }, ring)
        .subscribe((status) => {
          if (status !== "SUBSCRIBED") return;
          if (joined) ring(); // reconnect: missed signals are not replayed
          joined = true;
        });
      cleanup = () => void supabase.removeChannel(channel);
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      cleanup?.();
    };
  }, []);
}
