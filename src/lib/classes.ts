// Shared, browser-safe rules and types for Samruddhi Classes.

export const TAPPE = [
  { no: 1, label: "Pravesh Ghetana", amount: 4000 },
  { no: 2, label: "1 to 10 June", amount: 4000 },
  { no: 3, label: "1 to 10 August", amount: 4000 },
  { no: 4, label: "1 to 10 October", amount: 4000 },
  { no: 5, label: "1 to 10 December", amount: 4000 },
] as const;

export const TOTAL_FEE = TAPPE.reduce((sum, t) => sum + t.amount, 0);

export const SUBJECTS = ["Maths", "Science", "English"] as const;
export type Subject = (typeof SUBJECTS)[number];
export const MAX_MARKS = 20;
export const STUDENT_CLASS = "10th";

export function feeSummary(paidTappe: readonly number[]) {
  const paid = TAPPE.filter((t) => paidTappe.includes(t.no)).reduce((s, t) => s + t.amount, 0);
  const remaining = TOTAL_FEE - paid;
  return { total: TOTAL_FEE, paid, remaining, percent: Math.round((paid / TOTAL_FEE) * 100) };
}

export function attendancePercent(presentDays: number, absentDays: number) {
  const total = presentDays + absentDays;
  return total === 0 ? 0 : Math.round((presentDays / total) * 100);
}

/** Today's date (YYYY-MM-DD) in India time. */
export function todayIST(now: Date = new Date()) {
  return new Date(now.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function rupees(n: number) {
  return `₹${n.toLocaleString("en-IN")}`;
}

export type StudentSummary = {
  id: string;
  name: string;
  mobile: string;
  class: string;
  photo: string | null;
  paidTappe: number[];
  presentDays: number;
  absentDays: number;
};

export type MarkRow = { id: string; subject: Subject; testName: string; marks: number };

export type StudentDetail = StudentSummary & {
  last15: { date: string; present: boolean }[];
  marks: MarkRow[];
};

export type AdminOverview = {
  students: StudentSummary[];
  today: string;
  todayPresent: number;
  todayMarked: number;
};

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; unauthorized: boolean };
