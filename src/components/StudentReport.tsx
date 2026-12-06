import { useState, type ReactNode } from "react";
import { BarChart3, CalendarCheck, Check, IndianRupee, ReceiptText, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReceiptList } from "@/components/Receipts";
import {
  MAX_MARKS,
  TAPPE,
  attendancePercent,
  feeSummary,
  formatDate,
  rupees,
  type StudentDetail,
  type Subject,
} from "@/lib/classes";
import { cn } from "@/lib/utils";

export function Section({
  icon,
  title,
  children,
  aside,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-primary [&_svg]:size-4">
            {icon}
          </span>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function StatusBadge({ ok, okText, noText }: { ok: boolean; okText: string; noText: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        ok ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
      )}
    >
      {ok ? <Check className="size-3" /> : null}
      {ok ? okText : noText}
    </span>
  );
}

export function StatBox({
  label,
  value,
  tone = "primary",
}: {
  label: string;
  value: ReactNode;
  tone?: "primary" | "success" | "danger";
}) {
  return (
    <div className="rounded-xl bg-muted px-2 py-3 text-center">
      <div
        className={cn(
          "font-display text-2xl font-bold leading-tight",
          tone === "success" && "text-success",
          tone === "danger" && "text-destructive",
          tone === "primary" && "text-primary",
        )}
      >
        {value}
      </div>
      <div className="mt-0.5 text-xs font-medium text-muted-foreground">{label}</div>
    </div>
  );
}

const subjectBar: Record<Subject, string> = {
  Maths: "bg-chart-1",
  Science: "bg-chart-2",
  English: "bg-chart-3",
};

export function FeeSection({ paidTappe, action }: { paidTappe: number[]; action?: (tappaNo: number, paid: boolean) => ReactNode }) {
  const fee = feeSummary(paidTappe);
  return (
    <Section
      icon={<IndianRupee />}
      title="Fee"
      aside={<span className="text-sm font-semibold text-muted-foreground">Total {rupees(fee.total)}</span>}
    >
      <div
        className="h-3 w-full overflow-hidden rounded-full bg-warning-soft"
        role="progressbar"
        aria-valuenow={fee.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Fee bharli"
      >
        <div className="h-full rounded-full bg-success transition-all" style={{ width: `${fee.percent}%` }} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-success-soft px-3 py-2">
          <div className="text-xs font-medium text-success">Bharli Fee (Paid)</div>
          <div className="font-display text-xl font-bold text-success" data-testid="fee-paid">
            {rupees(fee.paid)}
          </div>
        </div>
        <div className="rounded-xl bg-warning-soft px-3 py-2">
          <div className="text-xs font-medium text-warning">Rahili Fee (Remaining)</div>
          <div className="font-display text-xl font-bold text-warning" data-testid="fee-remaining">
            {rupees(fee.remaining)}
          </div>
        </div>
      </div>
      <ul className="mt-3 divide-y">
        {TAPPE.map((t) => {
          const paid = paidTappe.includes(t.no);
          return (
            <li key={t.no} className="flex items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <div className="text-sm font-semibold">Tappa {t.no}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {t.label} · {rupees(t.amount)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <StatusBadge ok={paid} okText="Paid" noText="Pending" />
                {action?.(t.no, paid)}
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function StudentReport({ detail, phone }: { detail: StudentDetail; phone?: string | null }) {
  const pct = attendancePercent(detail.presentDays, detail.absentDays);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const filtered = from || to;
  const days = filtered
    ? detail.attendance.filter((d) => (!from || d.date >= from) && (!to || d.date <= to))
    : detail.attendance.slice(0, 15);
  return (
    <div className="space-y-4">
      <FeeSection paidTappe={detail.paidTappe} />

      <Section icon={<ReceiptText />} title="Fee Receipts (History)">
        <ReceiptList receipts={detail.receipts} phone={phone ?? null} emptyText="Ajun fee bharli nahi, mhanun receipt nahi." />
      </Section>

      <Section icon={<CalendarCheck />} title="Attendance (Hajeri)">
        <div className="grid grid-cols-3 gap-2">
          <StatBox label="Present Days" value={detail.presentDays} tone="success" />
          <StatBox label="Absent Days" value={detail.absentDays} tone="danger" />
          <StatBox label="Attendance %" value={<span data-testid="attendance-percent">{pct}%</span>} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="att-from">Date pasun</Label>
            <Input id="att-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-11" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="att-to">Date paryant</Label>
            <Input id="att-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-11" />
          </div>
        </div>
        <h3 className="mb-1 mt-3 text-sm font-semibold text-muted-foreground">
          {filtered ? `Nivadlelya tarkha (${days.length} divas)` : "Last 15 Days"}
        </h3>
        {days.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">
            {filtered ? "Ya tarkhanmadhe attendance nahi." : "Ajun attendance bharli nahi."}
          </p>
        ) : (
          <ul className="divide-y">
            {days.map((d) => (
              <li key={d.date} className="flex items-center justify-between py-2 text-sm">
                <span>{formatDate(d.date)}</span>
                {d.present ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-success">
                    <Check className="size-4" /> Present
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-destructive">
                    <X className="size-4" /> Absent
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section icon={<BarChart3 />} title="Marks">
        {detail.marks.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">Ajun marks bharle nahit.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-2 font-semibold">Subject</th>
                    <th className="py-2 pr-2 font-semibold">Test</th>
                    <th className="py-2 text-right font-semibold">Marks / {MAX_MARKS}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {detail.marks.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 pr-2 font-medium">{m.subject}</td>
                      <td className="py-2 pr-2 text-muted-foreground">{m.testName}</td>
                      <td className="py-2 text-right font-display text-base font-bold text-primary">
                        {m.marks} / {MAX_MARKS}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 overflow-x-auto rounded-xl bg-muted p-3">
              <div className="flex h-44 min-w-full items-stretch gap-3" role="img" aria-label="Marks bar chart">
                {detail.marks.map((m) => (
                  <div key={m.id} className="flex w-14 flex-1 flex-col items-center">
                    <div className="flex w-full flex-1 flex-col items-center justify-end">
                      <span className="text-xs font-bold text-foreground">{m.marks}</span>
                      <div
                        className={cn("w-full max-w-12 rounded-t-md", subjectBar[m.subject])}
                        style={{ height: `${Math.max((m.marks / MAX_MARKS) * 100, 2)}%` }}
                      />
                    </div>
                    <div className="mt-1 w-full truncate text-center text-xs font-semibold">{m.subject}</div>
                    <div className="w-full truncate text-center text-[10px] text-muted-foreground">
                      {m.testName}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </Section>
    </div>
  );
}
