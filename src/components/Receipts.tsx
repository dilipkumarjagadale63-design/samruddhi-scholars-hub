import { useState } from "react";
import { Download, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDate, rupees, type Receipt } from "@/lib/classes";
import { downloadReceiptPdf, shareReceiptOnWhatsApp } from "@/lib/receipt";
import { useT } from "@/lib/lang";
import { cn } from "@/lib/utils";

export function ReceiptCard({
  receipt: r,
  phone,
  showName,
  highlight,
}: {
  receipt: Receipt;
  phone?: string | null;
  showName?: boolean;
  highlight?: boolean;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      await downloadReceiptPdf(r);
    } catch {
      toast.error(t("PDF banla nahi. Punha try kara."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      data-testid="receipt-card"
      className={cn("rounded-xl border p-3", highlight ? "border-success bg-success-soft" : "bg-muted", r.cancelled && "opacity-70")}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display text-base font-bold leading-tight">
            Receipt No. {r.receiptNo}
            {r.cancelled ? (
              <span className="ml-2 rounded-full bg-destructive-soft px-2 py-0.5 text-xs font-semibold text-destructive">Cancelled</span>
            ) : null}
          </div>
          <div className="text-xs text-muted-foreground">{formatDate(r.paidOn)}</div>
          {showName ? <div className="truncate text-sm font-semibold">{r.studentName} · Class {r.studentClass}</div> : null}
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display text-lg font-bold text-success">{rupees(r.amount)}</div>
          <div className="text-xs font-semibold text-muted-foreground">{r.mode}</div>
        </div>
      </div>
      <div className="mt-1 flex justify-between text-sm">
        <span>Tappa {r.tappa}</span>
        <span className="text-muted-foreground">
          {t("Rahili Fee")}: <span className="font-semibold text-foreground">{rupees(r.balanceAfter)}</span>
        </span>
      </div>
      {r.cancelled ? null : (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button size="sm" variant="outline" onClick={download} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Download />} Download PDF
          </Button>
          <Button size="sm" variant="success" onClick={() => shareReceiptOnWhatsApp(r, phone)}>
            <MessageCircle /> WhatsApp
          </Button>
        </div>
      )}
    </div>
  );
}

export function ReceiptList({
  receipts,
  phone,
  showName,
  emptyText,
}: {
  receipts: Receipt[];
  phone?: string | null;
  showName?: boolean;
  emptyText?: string;
}) {
  const t = useT();
  if (receipts.length === 0) {
    return <p className="py-3 text-sm text-muted-foreground">{emptyText ?? t("Ajun ek hi receipt nahi.")}</p>;
  }
  return (
    <div className="space-y-2">
      {receipts.map((r) => (
        <ReceiptCard key={r.id} receipt={r} phone={phone ?? null} {...(showName ? { showName } : {})} />
      ))}
    </div>
  );
}
