import { useState } from "react";
import { Check, Phone, PhoneMissed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { callLink } from "@/lib/classes";
import { useT } from "@/lib/lang";
import { cn } from "@/lib/utils";

export type CallItem = { id: string; name: string; mobile: string; text: string; tag?: string; tone?: "ok" | "bad" };
type Status = "missed" | "done" | "failed";

/**
 * Calls parents one by one from Sir's own SIM. Each tap opens the phone dialer for the
 * next parent and shows the words to say. Parents who did not pick up come back once,
 * at the end, as the Last Call. Nothing moves until Sir taps, so an incoming call
 * simply pauses the list.
 */
export function CallQueue({ items }: { items: CallItem[] }) {
  const t = useT();
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [dialing, setDialing] = useState<string | null>(null);

  const fresh = items.find((i) => !status[i.id]);
  const retry = items.find((i) => status[i.id] === "missed");
  const next = items.find((i) => i.id === dialing) ?? fresh ?? retry;
  const lastCall = !!next && status[next.id] === "missed";
  const finished = items.filter((i) => status[i.id] === "done" || status[i.id] === "failed").length;

  function answer(item: CallItem, picked: boolean) {
    setStatus((s) => ({ ...s, [item.id]: picked ? "done" : s[item.id] === "missed" ? "failed" : "missed" }));
    setDialing(null);
  }

  if (items.length === 0) return null;
  return (
    <div className="rounded-xl border border-primary/30 bg-secondary p-3" data-testid="call-queue">
      {next ? (
        <>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {lastCall ? t("Last Call") : t("Call")} · {next.name} · {next.mobile}
          </p>
          <p className="mt-1 rounded-lg bg-card p-3 text-base font-semibold leading-snug" data-testid="call-text">
            {next.text}
          </p>
          {dialing === next.id ? (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button size="lg" variant="success" onClick={() => answer(next, true)}>
                <Check /> {t("Uchalla")}
              </Button>
              <Button size="lg" variant="outline" onClick={() => answer(next, false)}>
                <PhoneMissed /> {t("Uchalla nahi")}
              </Button>
            </div>
          ) : (
            <Button asChild size="xl" className="mt-2 w-full">
              <a href={callLink(next.mobile)} onClick={() => setDialing(next.id)} data-testid="call-next">
                <Phone /> {lastCall ? t("Last Call Kara") : t("Call Kara")} ({finished + 1}/{items.length})
              </a>
            </Button>
          )}
          <p className="mt-2 text-center text-xs text-muted-foreground">
            {t("Call tumchya SIM varun jail. Var lihilele shabd bola. Madhe dusra call aala tar yadi ithech thambte - parat yeun pudhe chalu kara.")}
          </p>
        </>
      ) : (
        <p className="py-2 text-center text-sm font-semibold text-success">{t("Sagle Call zale ✔")}</p>
      )}
      <ul className="mt-2 divide-y divide-primary/15">
        {items.map((i) => {
          const st = status[i.id];
          return (
            <li key={i.id} className="flex items-center gap-2 py-2 text-sm" data-testid="call-row">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{i.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {i.mobile}
                  {i.tag ? (
                    <span className={cn("ml-1.5 font-semibold", i.tone === "bad" ? "text-destructive" : "text-success")}>· {i.tag}</span>
                  ) : null}
                </span>
              </span>
              <span
                className={cn(
                  "text-xs font-semibold",
                  st === "done" ? "text-success" : st ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {st === "done" ? t("Uchalla") : st === "missed" ? t("Shevti punha") : st === "failed" ? t("Uchalla nahi") : ""}
              </span>
              <Button asChild size="sm" variant="outline">
                <a href={callLink(i.mobile)} aria-label={`Call ${i.name}`}>
                  <Phone />
                </a>
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
