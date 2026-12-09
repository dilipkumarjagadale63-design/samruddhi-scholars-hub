import { useState } from "react";
import { Check, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { whatsappLink } from "@/lib/classes";
import { useT } from "@/lib/lang";
import { cn } from "@/lib/utils";

export type QueueItem = { id: string; name: string; mobile: string; text: string; tag?: string; tone?: "ok" | "bad" };

/** Opens one parent's WhatsApp chat with the message already typed. */
export function openWhatsApp(mobile: string | null | undefined, text: string) {
  window.open(whatsappLink(mobile, text), "_blank", "noopener,noreferrer");
}

/**
 * One big button that sends the next message each time it is tapped,
 * with the full list underneath so any single parent can be re-sent.
 */
export function WhatsAppQueue({ items, label }: { items: QueueItem[]; label: string }) {
  const t = useT();
  const [sent, setSent] = useState<Set<string>>(new Set());
  const next = items.find((i) => !sent.has(i.id));
  const done = items.length - items.filter((i) => !sent.has(i.id)).length;

  function send(item: QueueItem) {
    openWhatsApp(item.mobile, item.text);
    setSent((s) => new Set(s).add(item.id));
  }

  if (items.length === 0) return null;
  return (
    <div className="rounded-xl border border-success/40 bg-success-soft p-3" data-testid="wa-queue">
      <Button size="xl" variant="success" className="w-full" disabled={!next} onClick={() => next && send(next)}>
        <MessageCircle />
        {next ? `${label} (${done + 1}/${items.length})` : t("Sagle Message pathavle ✔")}
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {next
          ? t("Button dabla ki {name} chya Palakacha WhatsApp ughdel - tithe fakt Send daba, parat ya ani punha button daba.", { name: next.name })
          : t("Punha pathvayche asel tar khalil navapudhil button daba.")}
      </p>
      <ul className="mt-2 divide-y divide-success/20">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-2 py-2 text-sm" data-testid="wa-row">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{i.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {i.mobile}
                {i.tag ? (
                  <span className={cn("ml-1.5 font-semibold", i.tone === "bad" ? "text-destructive" : "text-success")}>· {i.tag}</span>
                ) : null}
              </span>
            </span>
            <Button size="sm" variant={sent.has(i.id) ? "outline" : "success"} onClick={() => send(i)}>
              {sent.has(i.id) ? <Check /> : <MessageCircle />} {sent.has(i.id) ? t("Pathavla") : t("Pathva")}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
