import { useEffect, useRef } from "react";
import { IDLE_MS, session } from "@/lib/api";

const EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

/** Logs the user out after IDLE_MINUTES without any tap, key press or scroll. */
export function useIdleLogout(role: "student" | "admin", onIdle: () => void) {
  const onIdleRef = useRef(onIdle);
  onIdleRef.current = onIdle;

  useEffect(() => {
    let lastWrite = 0;
    const touch = () => {
      const now = Date.now();
      if (now - lastWrite < 5000) return;
      lastWrite = now;
      session.touch(role);
    };
    const check = () => {
      if (Date.now() - session.lastActive(role) > IDLE_MS) onIdleRef.current();
    };
    for (const e of EVENTS) window.addEventListener(e, touch, { passive: true });
    document.addEventListener("visibilitychange", check);
    const timer = window.setInterval(check, 10000);
    return () => {
      for (const e of EVENTS) window.removeEventListener(e, touch);
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(timer);
    };
  }, [role]);
}
