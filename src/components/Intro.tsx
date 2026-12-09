import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import logoAsset from "@/assets/samruddhi-logo.png.asset.json";
import { cn } from "@/lib/utils";

const KEY = "samruddhi_intro_seen";

/** Entrance loading screen: shown once each time the app is opened. */
export function Intro() {
  const [phase, setPhase] = useState<"show" | "fade" | "gone">("show");

  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(KEY) === "1";
      window.sessionStorage.setItem(KEY, "1");
    } catch {
      /* storage blocked */
    }
    if (seen) return setPhase("gone");
    const a = window.setTimeout(() => setPhase("fade"), 1600);
    const b = window.setTimeout(() => setPhase("gone"), 2000);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, []);

  if (phase === "gone") return null;
  return (
    <div
      data-testid="intro"
      className={cn(
        "bg-brand fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 px-6 text-center text-primary-foreground transition-opacity duration-300",
        phase === "fade" && "pointer-events-none opacity-0",
      )}
    >
      <img src={logoAsset.url} alt="" width={160} height={160} className="h-40 w-40 rounded-[11%] object-cover shadow-card ring-2 ring-primary-foreground/40" />
      <div>
        <div className="font-display text-4xl font-extrabold leading-tight">Samruddhi Classes</div>
        <div className="font-display text-xl font-semibold text-primary-foreground/90">Barshi</div>
      </div>
      <div className="mt-2 flex items-center gap-2 text-sm font-semibold" role="status">
        <Loader2 className="size-6 animate-spin" /> Loading...
      </div>
    </div>
  );
}
