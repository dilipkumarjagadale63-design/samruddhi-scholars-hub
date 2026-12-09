import { useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

// Listen from the first moment: the browser offers the install popup only once per page load.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installed = true;
    emit();
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => (installed ? "installed" : deferred ? "ready" : "waiting");

export function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

/** "ready" when the browser's install popup can be opened right now. */
export function useInstallState() {
  return useSyncExternalStore(subscribe, snapshot, () => "waiting" as const);
}

/** Opens the browser's install popup. False when the browser has not offered one. */
export async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  await e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === "accepted") {
    deferred = null;
    emit();
  }
  return true;
}
