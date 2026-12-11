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
/** Default "out of" for a test; Sir can type another one per test, up to MAX_OUT_OF. */
export const MAX_MARKS = 20;
export const MAX_OUT_OF = 100;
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

/** Month name in India time, e.g. "December". */
export function monthNameIST(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" }).format(
    new Date(`${todayIST(now)}T00:00:00Z`),
  );
}

/** WhatsApp text sent to the parent after Sir saves attendance. */
export function attendanceMessage(name: string, present: boolean) {
  return `Aaj ${name} Tuition la ${present ? "Present" : "Absent"} aahe.`;
}

/** WhatsApp fee reminder for a student with fee still pending. */
export function feeReminderMessage(name: string, month: string, amount: number | string) {
  return `Namaskar, ${name} chi ${month} mahinyachi Fees Rs. ${amount} rahili ahe. - Samruddhi Classes`;
}

/** Forgot-password OTP: how long a code works and how many wrong tries it survives. */
export const OTP_MINUTES = 10;
export const OTP_MAX_TRIES = 5;

/** WhatsApp text Sir sends with the password-reset OTP. */
export function otpMessage(name: string, code: string) {
  return `Samruddhi Classes: ${name} cha Password Reset OTP ${code} aahe. Ha OTP ${OTP_MINUTES} minute chalel. Konala sangu naka.`;
}

/** Serial number as shown everywhere, e.g. SAP-001. */
export function serialLabel(n: number) {
  return `SAP-${String(n).padStart(3, "0")}`;
}

/** Total Score = all test marks added up; `max` is what those tests were out of. */
export function totalScore(rows: readonly { marks: number; outOf: number }[]) {
  return { score: rows.reduce((s, m) => s + m.marks, 0), max: rows.reduce((s, m) => s + m.outOf, 0) };
}

/** Date as it is said on a call, e.g. "11 December 2026". */
export function spokenDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

/** Words Sir says on the attendance call to the parent. */
export function attendanceCallText(name: string, date: string, present: boolean) {
  return `Namaskar, Samruddhi Classes madhun bolat ahe, aaj ${spokenDate(date)} divshi ${name} ${present ? "alela ahe" : "alela nahi"}, Dhanyavad`;
}

/** Words Sir says on the marks call to the parent. */
export function marksCallText(name: string, subject: string, marks: number, outOf: number) {
  return `Namaskar, Samruddhi Classes madhun bolat ahe, ${name} la ${subject} madhe ${outOf} paiki ${marks} midale ahet, Dhanyavad`;
}

/** tel: link that opens the phone dialer (Sir's own SIM) for this Indian mobile number. */
export function callLink(mobile: string | null | undefined) {
  return mobile && /^[6-9]\d{9}$/.test(mobile) ? `tel:+91${mobile}` : "tel:";
}

/** wa.me link that opens a chat with this Indian mobile number and the text typed in. */
export function whatsappLink(mobile: string | null | undefined, text: string) {
  const to = mobile && /^[6-9]\d{9}$/.test(mobile) ? `91${mobile}` : "";
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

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
  serialNo: number;
  totalScore: number;
  maxScore: number;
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

export type MarkRow = { id: string; subject: Subject; testName: string; marks: number; outOf: number };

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
  /** Students waiting for a password-reset OTP from Sir. */
  otps: OtpRequest[];
  /** Sir's WhatsApp / contact number (10 digits) or "". */
  contact: string;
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
  entries: { studentId: string; marks: number; rank: number; outOf?: number }[];
};

export type Leaderboard = {
  tests: LeaderboardTest[];
  /** Everyone ranked by Total Score. */
  overall: LeaderboardTest["entries"];
  students: Record<string, { name: string; photo: string | null }>;
};

export type OtpRequest = { id: string; studentName: string; toMobile: string; code: string; createdAt: string };

export type Video = { id: string; title: string; src: string; kind: "file" | "youtube" | "link"; createdAt: string };

/** Turns a YouTube link into its embed address, or null when it is not YouTube. */
export function youtubeEmbed(url: string) {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

/** Date and time in India, e.g. "08 Dec 2026, 6:30 pm". */
export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; unauthorized: boolean };
