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
export const BATCHES = ["8th", "9th", "10th"] as const;
export type Batch = (typeof BATCHES)[number];
export type BatchFilter = Batch | "All";
export const isBatch = (s: string): s is Batch => (BATCHES as readonly string[]).includes(s);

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

/** Date as written inside WhatsApp messages, e.g. "07 Dec 2026". */
export function messageDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

/** Month name in India time, e.g. "December". */
export function monthNameIST(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" }).format(
    new Date(`${todayIST(now)}T00:00:00Z`),
  );
}

/** WhatsApp text sent to the parent when Sir marks Present / Absent. */
export function attendanceMessage(name: string, date: string, present: boolean) {
  return `Namaskar, ${name} aaj ${date} la Class la ${present ? "aala ahe" : "aala nahi"}. - Samruddhi Classes`;
}

/** WhatsApp fee reminder sent on the 1st of every month. */
export function feeReminderMessage(name: string, month: string, amount: number | string) {
  return `Namaskar, ${name} chi ${month} mahinyachi Fees Rs. ${amount} rahili ahe. - Samruddhi Classes`;
}

/** Fee reminder: day of month and India-time hour it goes out. */
export const FEE_REMINDER = { day: 1, hourIST: 9 } as const;

export const PAYMENT_MODES = ["Cash", "UPI"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

/** Login lock: this many wrong passwords locks the account for LOCK_MINUTES. */
export const MAX_LOGIN_FAILS = 5;
export const LOCK_MINUTES = 15;
/** A logged-in screen left untouched this long logs itself out. */
export const IDLE_MINUTES = 15;
export const MIN_PASSWORD = 6;

export const DEACTIVATED_MESSAGE = "Tumche Account Band Ahe, Sir na Sampark Kara";
export const RECEIPT_TITLE = "Samruddhi Scholars Hub, Barshi";

/** Sorts high to low; equal marks share a rank and the next rank is skipped (1, 2, 2, 4). */
export function rankEntries<T extends { marks: number }>(rows: readonly T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.marks - a.marks);
  let rank = 0;
  return sorted.map((row, i) => {
    const prev = sorted[i - 1];
    if (!prev || prev.marks !== row.marks) rank = i + 1;
    return { ...row, rank };
  });
}

/** Balance left after paying one more Tappa on top of the already paid ones. */
export function balanceAfterPaying(paidTappe: readonly number[], tappa: number) {
  return feeSummary([...paidTappe.filter((t) => t !== tappa), tappa]).remaining;
}

export type StudentSummary = {
  id: string;
  name: string;
  mobile: string;
  parentMobile: string | null;
  class: string;
  photo: string | null;
  active: boolean;
  deletedAt: string | null;
  hasPassword: boolean;
  paidTappe: number[];
  presentDays: number;
  absentDays: number;
};

export type MarkRow = { id: string; subject: Subject; testName: string; marks: number };

export type Receipt = {
  id: string;
  receiptNo: number;
  studentId: string;
  studentName: string;
  studentClass: string;
  tappa: number;
  amount: number;
  mode: PaymentMode;
  balanceAfter: number;
  paidOn: string;
  cancelled: boolean;
};

export type AttendanceDay = { date: string; present: boolean };

export type StudentDetail = StudentSummary & {
  attendance: AttendanceDay[];
  marks: MarkRow[];
  receipts: Receipt[];
};

export type AdminOverview = {
  students: StudentSummary[];
  /** Recycle Bin */
  deleted: StudentSummary[];
  today: string;
  todayPresent: number;
  todayMarked: number;
};

export type AdminRecords = {
  attendance: { date: string; studentId: string; name: string; studentClass: string; present: boolean }[];
  receipts: Receipt[];
};

export type LeaderboardTest = {
  key: string;
  batch: string;
  subject: Subject;
  testName: string;
  entries: { studentId: string; marks: number; rank: number }[];
};

export type Leaderboard = {
  tests: LeaderboardTest[];
  students: Record<string, { name: string; photo: string | null }>;
};

export type Notice = { id: string; body: string; createdAt: string };

export type AdminMark = { studentId: string; subject: Subject; testName: string; marks: number };

export type WhatsappSettings = { attendance: boolean; feeReminder: boolean };
export type WhatsappMessage = {
  id: string;
  studentName: string;
  toMobile: string;
  kind: string;
  body: string;
  status: string;
  error: string | null;
  createdAt: string;
};
export type WhatsappStatus = {
  connected: boolean;
  number: string | null;
  error: string | null;
  templates: { name: string; status: string }[];
  settings: WhatsappSettings;
  messages: WhatsappMessage[];
};
/** What happened to the parent messages after saving attendance. */
export type SendResult = { whatsapp: "off" | "paused" | "sent"; sent: number; failed: number; error: string | null };

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; unauthorized: boolean };
