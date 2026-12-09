import { setLang, useLang } from "@/lib/lang";
import { cn } from "@/lib/utils";

/** Marathi / English switch; the whole app follows it. */
export function LangToggle({ className }: { className?: string }) {
  const lang = useLang();
  return (
    <div
      role="group"
      aria-label="Language / Bhasha"
      className={cn("inline-flex shrink-0 rounded-full bg-primary-foreground/15 p-0.5 text-xs font-bold", className)}
    >
      {(["mr", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          className={cn(
            "rounded-full px-2.5 py-1 transition-colors",
            lang === l ? "bg-primary-foreground text-primary" : "text-primary-foreground/90",
          )}
        >
          {l === "mr" ? "मराठी" : "English"}
        </button>
      ))}
    </div>
  );
}
