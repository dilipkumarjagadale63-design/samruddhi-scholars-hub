import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import {
  DEACTIVATED_MESSAGE,
  LOCK_MINUTES,
  MAX_LOGIN_FAILS,
  MAX_OUT_OF,
  MIN_PASSWORD,
  OTP_MAX_TRIES,
  OTP_MINUTES,
  PAYMENT_MODES,
  STUDENT_CLASS,
  SUBJECTS,
  TAPPE,
  balanceAfterPaying,
  rankEntries,
  todayIST,
  totalScore,
  youtubeEmbed,
  type AdminOverview,
  type AdminRecords,
  type Leaderboard,
  type LeaderboardTest,
  type MarkRow,
  type OtpRequest,
  type Video,
  type PaymentMode,
  type Receipt,
  type Result,
  type StudentDetail,
  type StudentSummary,
  type Subject,
} from "@/lib/classes";

const GENERIC_ERROR = "Kahi tari chukla. Punha try kara.";
const IP_MAX_FAILS = 20;
const FAIL_WINDOW_MS = LOCK_MINUTES * 60 * 1000;
const PBKDF2_ITERATIONS = 100000;
const LOCKED_MESSAGE = `${MAX_LOGIN_FAILS} vela chukicha Password. Account ${LOCK_MINUTES} minute sathi Lock ahe. Nantar punha try kara.`;

class AuthError extends Error {}
class UserError extends Error {}

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof AuthError) {
      return { ok: false, error: e.message || "Session sampla. Punha login kara.", unauthorized: true };
    }
    if (e instanceof UserError) return { ok: false, error: e.message, unauthorized: false };
    console.error(e);
    return { ok: false, error: GENERIC_ERROR, unauthorized: false };
  }
}

function must<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw r.error;
  return r.data;
}

function list<T>(r: { data: T[] | null; error: unknown }): T[] {
  if (r.error) throw r.error;
  return r.data ?? [];
}

// ---------- crypto helpers (Web Crypto only) ----------
const enc = new TextEncoder();
const toHex = (b: ArrayBuffer) =>
  Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
const fromHex = (h: string) =>
  new Uint8Array((h.match(/.{2}/g) ?? []).map((x) => parseInt(x, 16)));

async function sha256Hex(s: string) {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}

async function pbkdf2Hex(password: string, saltHex: string, iterations: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations },
    key,
    256,
  );
  return toHex(bits);
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------- login throttling + sessions ----------
type Kind = "admin" | "student";
type Throttle = Kind | "otp";

function clientIp() {
  const ip =
    getRequestHeader("cf-connecting-ip") ??
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim();
  return ip || "unknown";
}

/** Blocks the login when this account (or this network) has too many recent wrong tries. */
async function assertNotLocked(kind: Throttle, account: string) {
  const since = new Date(Date.now() - FAIL_WINDOW_MS).toISOString();
  const ip = clientIp();
  const fails = () =>
    db.from("login_attempts").select("id", { count: "exact", head: true }).eq("kind", kind).gte("created_at", since);
  const [byAccount, byIp] = await Promise.all([fails().eq("account", account), fails().eq("ip", ip)]);
  if (byAccount.error) throw byAccount.error;
  if (byIp.error) throw byIp.error;
  if ((byAccount.count ?? 0) >= MAX_LOGIN_FAILS) throw new UserError(LOCKED_MESSAGE);
  if (ip !== "unknown" && (byIp.count ?? 0) >= IP_MAX_FAILS) {
    throw new UserError(`Khup vela chukicha login zala. ${LOCK_MINUTES} minute nantar punha try kara.`);
  }
}

async function recordFail(kind: Throttle, account: string) {
  must(await db.from("login_attempts").insert({ ip: clientIp(), kind, account }));
}

async function clearFails(kind: Throttle, account: string) {
  await db.from("login_attempts").delete().eq("kind", kind).eq("account", account);
}

async function hashPassword(password: string) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  return {
    password_salt: salt,
    password_hash: await pbkdf2Hex(password, salt, PBKDF2_ITERATIONS),
    password_iterations: PBKDF2_ITERATIONS,
  };
}

async function createSession(role: Kind, studentId: string | null) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)).buffer);
  const hours = role === "admin" ? 12 : 24 * 30;
  must(
    await db.from("app_sessions").insert({
      token_hash: await sha256Hex(token),
      role,
      student_id: studentId,
      expires_at: new Date(Date.now() + hours * 3600 * 1000).toISOString(),
    }),
  );
  // housekeeping; failures here must not block the login
  const now = new Date().toISOString();
  await db.from("app_sessions").delete().lt("expires_at", now);
  await db
    .from("login_attempts")
    .delete()
    .lt("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString());
  return token;
}

async function requireSession(token: string, role: Kind) {
  if (!token) throw new AuthError();
  const row = must(
    await db
      .from("app_sessions")
      .select("role, student_id, expires_at")
      .eq("token_hash", await sha256Hex(token))
      .maybeSingle(),
  );
  if (!row || row.role !== role || new Date(row.expires_at).getTime() < Date.now()) {
    throw new AuthError();
  }
  return row;
}

// ---------- data loading ----------
const RECEIPT_COLS =
  "id, receipt_no, student_id, student_name, student_class, tappa, amount, mode, balance_after, paid_on, cancelled_at";

type ReceiptRow = {
  id: string;
  receipt_no: number;
  student_id: string;
  student_name: string;
  student_class: string;
  tappa: number;
  amount: number;
  mode: string;
  balance_after: number;
  paid_on: string;
  cancelled_at: string | null;
};

const toReceipt = (r: ReceiptRow): Receipt => ({
  id: r.id,
  receiptNo: r.receipt_no,
  studentId: r.student_id,
  studentName: r.student_name,
  studentClass: r.student_class,
  tappa: r.tappa,
  amount: r.amount,
  mode: r.mode as PaymentMode,
  balanceAfter: r.balance_after,
  paidOn: r.paid_on,
  cancelled: r.cancelled_at !== null,
});

async function loadSummaries(onlyId?: string): Promise<StudentSummary[]> {
  let sq = db
    .from("students")
    .select("id, serial_no, name, mobile, parent_mobile, class, photo, active, deleted_at, password_hash")
    .order("serial_no");
  let fq = db.from("fee_receipts").select("student_id, tappa").is("cancelled_at", null);
  let aq = db.from("attendance_stats").select("student_id, present_days, absent_days");
  let mq = db.from("marks").select("student_id, marks, out_of").limit(10000);
  if (onlyId) {
    mq = mq.eq("student_id", onlyId);
    sq = sq.eq("id", onlyId);
    fq = fq.eq("student_id", onlyId);
    aq = aq.eq("student_id", onlyId);
  }
  const [s, f, a, m] = await Promise.all([sq, fq, aq, mq]);
  const marks = list(m);
  const students = list(s);
  const fees = list(f);
  const stats = list(a);
  return students.map((st) => {
    const stat = stats.find((x) => x.student_id === st.id);
    const total = totalScore(marks.filter((x) => x.student_id === st.id).map((x) => ({ marks: x.marks, outOf: x.out_of })));
    return {
      id: st.id,
      serialNo: st.serial_no,
      totalScore: total.score,
      maxScore: total.max,
      name: st.name,
      mobile: st.mobile,
      parentMobile: st.parent_mobile,
      class: st.class,
      photo: st.photo,
      active: st.active,
      deletedAt: st.deleted_at,
      hasPassword: !!st.password_hash,
      paidTappe: fees
        .filter((x) => x.student_id === st.id)
        .map((x) => x.tappa)
        .sort((x, y) => x - y),
      presentDays: stat?.present_days ?? 0,
      absentDays: stat?.absent_days ?? 0,
    };
  });
}

async function loadDetail(id: string): Promise<StudentDetail> {
  const [summaries, att, mk, rc] = await Promise.all([
    loadSummaries(id),
    db
      .from("attendance")
      .select("date, present")
      .eq("student_id", id)
      .order("date", { ascending: false })
      .limit(400),
    db
      .from("marks")
      .select("id, subject, test_name, marks, out_of")
      .eq("student_id", id)
      .order("created_at")
      .limit(300),
    db.from("fee_receipts").select(RECEIPT_COLS).eq("student_id", id).order("receipt_no", { ascending: false }),
  ]);
  const summary = summaries[0];
  if (!summary) throw new AuthError();
  return {
    ...summary,
    attendance: list(att),
    marks: list(mk).map(
      (m): MarkRow => ({
        id: m.id,
        subject: m.subject as Subject,
        testName: m.test_name,
        marks: m.marks,
        outOf: m.out_of,
      }),
    ),
    receipts: list(rc).map(toReceipt),
  };
}

// ---------- validation ----------
const cleanName = (s: string) => s.trim().replace(/\s+/g, " ");
const cleanMobile = (s: string) => s.replace(/\D/g, "");
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isMobile = (s: string) => /^[6-9]\d{9}$/.test(s);

function checkPhoto(photo: string) {
  if (
    photo.length > 200_000 ||
    !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)
  ) {
    throw new UserError("Photo chalat nahi. Dusra photo nivda.");
  }
}

function checkPassword(password: string) {
  if (password.length < MIN_PASSWORD || password.length > 72) {
    throw new UserError(`Password kamit kami ${MIN_PASSWORD} akshari pahije.`);
  }
}

async function assertStudentExists(id: string) {
  const row = must(await db.from("students").select("id").eq("id", id).maybeSingle());
  if (!row) throw new UserError("Student sapadla nahi.");
}

// ---------- public operations ----------
export function studentLogin(input: { mobile: string; password: string }) {
  return run(async () => {
    const mobile = cleanMobile(input.mobile).slice(0, 15);
    await assertNotLocked("student", mobile);
    const row = must(
      await db
        .from("students")
        .select("id, active, password_salt, password_hash, password_iterations")
        .eq("mobile", mobile)
        .maybeSingle(),
    );
    // Always run the hash so an unknown mobile takes as long as a wrong password.
    const hash = await pbkdf2Hex(
      input.password,
      row?.password_salt ?? "00000000000000000000000000000000",
      row?.password_iterations ?? PBKDF2_ITERATIONS,
    );
    if (!row?.password_hash || !safeEqual(hash, row.password_hash)) {
      await recordFail("student", mobile);
      throw new UserError("Chukicha Mobile Number kinva Password");
    }
    await clearFails("student", mobile);
    if (!row.active) throw new UserError(DEACTIVATED_MESSAGE);
    return { token: await createSession("student", row.id) };
  });
}

export function adminLogin(input: { id: string; password: string }) {
  return run(async () => {
    const account = input.id.trim().toLowerCase().slice(0, 100);
    await assertNotLocked("admin", account);
    const cred = must(
      await db
        .from("admin_credentials")
        .select("salt, password_hash, iterations")
        .eq("admin_id", input.id.trim())
        .maybeSingle(),
    );
    // Always run the hash so a wrong ID takes as long as a wrong password.
    const hash = await pbkdf2Hex(
      input.password,
      cred?.salt ?? "00000000000000000000000000000000",
      cred?.iterations ?? PBKDF2_ITERATIONS,
    );
    if (!cred || !safeEqual(hash, cred.password_hash)) {
      await recordFail("admin", account);
      throw new UserError("Chukicha ID kinva Password");
    }
    await clearFails("admin", account);
    return { token: await createSession("admin", null) };
  });
}

export function logout(input: { token: string }) {
  return run(async () => {
    if (input.token) {
      must(
        await db
          .from("app_sessions")
          .delete()
          .eq("token_hash", await sha256Hex(input.token)),
      );
    }
    return true;
  });
}

export function studentDashboard(input: { token: string }) {
  return run(async () => {
    const s = await requireSession(input.token, "student");
    if (!s.student_id) throw new AuthError();
    const detail = await loadDetail(s.student_id);
    if (!detail.active) {
      await db.from("app_sessions").delete().eq("student_id", s.student_id);
      throw new AuthError(DEACTIVATED_MESSAGE);
    }
    return detail;
  });
}

/** Public: ranking per test. With `top`, only the newest test and its first `top` places. */
export function leaderboard(input: { top?: number | undefined }) {
  return run(async (): Promise<Leaderboard> => {
    const [st, mk] = await Promise.all([
      db.from("students").select("id, name, photo, class").eq("active", true).is("deleted_at", null),
      db
        .from("marks")
        .select("student_id, subject, test_name, marks, out_of, created_at")
        .order("created_at", { ascending: false })
        .limit(5000),
    ]);
    const students = new Map(list(st).map((s) => [s.id, { name: s.name, photo: s.photo, batch: s.class }]));
    const groups = new Map<string, { batch: string; subject: Subject; testName: string; rows: { studentId: string; marks: number; outOf: number }[] }>();
    for (const m of list(mk)) {
      const owner = students.get(m.student_id);
      if (!owner) continue;
      const key = `${m.subject}|${m.test_name}`;
      let g = groups.get(key); // first seen = newest, so Map order is newest test first
      if (!g) {
        g = { batch: owner.batch, subject: m.subject as Subject, testName: m.test_name, rows: [] };
        groups.set(key, g);
      }
      g.rows.push({ studentId: m.student_id, marks: m.marks, outOf: m.out_of });
    }
    const totals = new Map<string, { marks: number; outOf: number }[]>();
    for (const m of list(mk)) {
      if (!students.has(m.student_id)) continue;
      totals.set(m.student_id, [...(totals.get(m.student_id) ?? []), { marks: m.marks, outOf: m.out_of }]);
    }
    let overall = rankEntries(
      [...totals].map(([studentId, all]) => {
        const t = totalScore(all);
        return { studentId, marks: t.score, outOf: t.max };
      }),
    );
    let tests: LeaderboardTest[] = [...groups].map(([key, g]) => ({
      key,
      batch: g.batch,
      subject: g.subject,
      testName: g.testName,
      entries: rankEntries(g.rows),
    }));
    if (input.top) {
      tests = tests.slice(0, 1).map((t) => ({ ...t, entries: t.entries.slice(0, input.top) }));
      overall = overall.slice(0, input.top);
    }
    const used = new Set([...tests.flatMap((t) => t.entries), ...overall].map((e) => e.studentId));
    const out: Leaderboard["students"] = {};
    for (const id of used) {
      const s = students.get(id);
      if (s) out[id] = { name: s.name, photo: s.photo };
    }
    return { tests, overall, students: out };
  });
}

export function adminOverview(input: { token: string }) {
  return run(async (): Promise<AdminOverview> => {
    await requireSession(input.token, "admin");
    const today = todayIST();
    const [all, att, otps, contact] = await Promise.all([
      loadSummaries(),
      db.from("attendance").select("student_id, present").eq("date", today),
      loadOtps(),
      loadContact(),
    ]);
    const students = all.filter((s) => !s.deletedAt);
    const ids = new Set(students.map((s) => s.id));
    const rows = list(att).filter((r) => ids.has(r.student_id));
    return {
      students,
      deleted: all.filter((s) => s.deletedAt),
      otps,
      contact,
      today,
      todayPresent: rows.filter((r) => r.present).length,
      todayMarked: rows.length,
    };
  });
}

export function adminStudent(input: { token: string; studentId: string }) {
  return run(async () => {
    await requireSession(input.token, "admin");
    await assertStudentExists(input.studentId);
    return loadDetail(input.studentId);
  });
}

export function adminRecords(input: { token: string; from: string; to: string }) {
  return run(async (): Promise<AdminRecords> => {
    await requireSession(input.token, "admin");
    if (!isDate(input.from) || !isDate(input.to) || input.from > input.to) {
      throw new UserError("Date barobar nivda.");
    }
    const [st, att, rc] = await Promise.all([
      db.from("students").select("id, name, class"),
      db
        .from("attendance")
        .select("date, student_id, present")
        .gte("date", input.from)
        .lte("date", input.to)
        .order("date", { ascending: false })
        .limit(5000),
      db
        .from("fee_receipts")
        .select(RECEIPT_COLS)
        .gte("paid_on", input.from)
        .lte("paid_on", input.to)
        .order("receipt_no", { ascending: false })
        .limit(2000),
    ]);
    const owners = new Map(list(st).map((s) => [s.id, s]));
    return {
      attendance: list(att)
        .map((a) => ({
          date: a.date,
          studentId: a.student_id,
          name: owners.get(a.student_id)?.name ?? "",
          studentClass: owners.get(a.student_id)?.class ?? "",
          present: a.present,
        }))
        .sort((a, b) => (a.date === b.date ? a.name.localeCompare(b.name) : 0)),
      receipts: list(rc).map(toReceipt),
    };
  });
}

export function adminAddStudent(input: {
  token: string;
  name: string;
  mobile: string;
  parentMobile: string;
  studentClass: string;
  password: string;
  photo: string | null;
}) {
  return run(async () => {
    await requireSession(input.token, "admin");
    const name = cleanName(input.name);
    const mobile = cleanMobile(input.mobile);
    const parentMobile = cleanMobile(input.parentMobile);
    if (name.length < 2 || name.length > 60) throw new UserError("Student che Naav barobar bhara.");
    if (!isMobile(mobile)) throw new UserError("10 ankancha barobar Mobile Number bhara.");
    if (!isMobile(parentMobile)) {
      throw new UserError("Parent cha 10 ankancha barobar Mobile Number bhara.");
    }
    if (input.studentClass !== STUDENT_CLASS) throw new UserError("Class barobar nivda.");
    checkPassword(input.password);
    if (input.photo) checkPhoto(input.photo);
    const dup = must(await db.from("students").select("id").eq("mobile", mobile).maybeSingle());
    if (dup) throw new UserError("Ha Mobile Number adhich dusrya student cha ahe.");
    const row = must(
      await db
        .from("students")
        .insert({
          name,
          mobile,
          parent_mobile: parentMobile,
          class: input.studentClass,
          photo: input.photo,
          ...(await hashPassword(input.password)),
        })
        .select("id")
        .single(),
    );
    if (!row) throw new Error("insert returned no row");
    return { id: row.id };
  });
}

export function adminSetPassword(input: { token: string; studentId: string; password: string }) {
  return run(async () => {
    await requireSession(input.token, "admin");
    checkPassword(input.password);
    await assertStudentExists(input.studentId);
    must(await db.from("students").update(await hashPassword(input.password)).eq("id", input.studentId));
    // old logins on other phones stop working with the old password
    must(await db.from("app_sessions").delete().eq("student_id", input.studentId));
    return true;
  });
}

export function adminSetActive(input: { token: string; studentId: string; active: boolean }) {
  return run(async () => {
    await requireSession(input.token, "admin");
    await assertStudentExists(input.studentId);
    must(await db.from("students").update({ active: input.active }).eq("id", input.studentId));
    if (!input.active) {
      must(await db.from("app_sessions").delete().eq("student_id", input.studentId));
    }
    return true;
  });
}

export function adminDeleteStudent(input: { token: string; studentId: string }) {
  return run(async () => {
    await requireSession(input.token, "admin");
    await assertStudentExists(input.studentId);
    // sessions, attendance, marks and receipts go with the student (ON DELETE CASCADE)
    must(await db.from("students").delete().eq("id", input.studentId));
    return true;
  });
}

export function adminUpdatePhoto(input: { token: string; studentId: string; photo: string }) {
  return run(async () => {
    await requireSession(input.token, "admin");
    checkPhoto(input.photo);
    await assertStudentExists(input.studentId);
    must(await db.from("students").update({ photo: input.photo }).eq("id", input.studentId));
    return true;
  });
}

export function adminGetAttendance(input: { token: string; date: string }) {
  return run(async () => {
    await requireSession(input.token, "admin");
    if (!isDate(input.date)) throw new UserError("Date barobar nivda.");
    const rows = list(
      await db.from("attendance").select("student_id, present").eq("date", input.date),
    );
    const map: Record<string, boolean> = {};
    for (const r of rows) map[r.student_id] = r.present;
    return map;
  });
}

export function adminSaveAttendance(input: {
  token: string;
  date: string;
  records: { studentId: string; present: boolean }[];
}) {
  return run(async () => {
    await requireSession(input.token, "admin");
    if (!isDate(input.date)) throw new UserError("Date barobar nivda.");
    if (input.date > todayIST()) throw new UserError("Pudhchya tarkhechi attendance bharta yet nahi.");
    if (input.records.length === 0) throw new UserError("Adhi Present / Absent nivda.");
    must(
      await db.from("attendance").upsert(
        input.records.map((r) => ({
          student_id: r.studentId,
          date: input.date,
          present: r.present,
        })),
        { onConflict: "student_id,date" },
      ),
    );
    return true;
  });
}

/** Marks a Tappa paid (creates a receipt) or undoes it (the receipt stays in history as cancelled). */
export function adminSetFee(input: {
  token: string;
  studentId: string;
  tappa: number;
  paid: boolean;
  mode: string;
}) {
  return run(async (): Promise<Receipt | null> => {
    await requireSession(input.token, "admin");
    const tappa = TAPPE.find((t) => t.no === input.tappa);
    if (!tappa) throw new UserError("Tappa barobar nahi.");
    if (!input.paid) {
      must(
        await db
          .from("fee_receipts")
          .update({ cancelled_at: new Date().toISOString() })
          .eq("student_id", input.studentId)
          .eq("tappa", tappa.no)
          .is("cancelled_at", null),
      );
      return null;
    }
    if (!(PAYMENT_MODES as readonly string[]).includes(input.mode)) {
      throw new UserError("Payment Mode nivda: Cash kinva UPI.");
    }
    const student = must(
      await db.from("students").select("id, name, class").eq("id", input.studentId).maybeSingle(),
    );
    if (!student) throw new UserError("Student sapadla nahi.");
    const paid = list(
      await db.from("fee_receipts").select("tappa").eq("student_id", student.id).is("cancelled_at", null),
    ).map((r) => r.tappa);
    if (paid.includes(tappa.no)) throw new UserError(`Tappa ${tappa.no} adhich Paid ahe.`);
    const row = must(
      await db
        .from("fee_receipts")
        .insert({
          student_id: student.id,
          student_name: student.name,
          student_class: student.class,
          tappa: tappa.no,
          amount: tappa.amount,
          mode: input.mode,
          balance_after: balanceAfterPaying(paid, tappa.no),
          paid_on: todayIST(),
        })
        .select(RECEIPT_COLS)
        .single(),
    );
    if (!row) throw new Error("insert returned no row");
    return toReceipt(row);
  });
}

export function adminSaveMarks(input: {
  token: string;
  studentId: string;
  subject: string;
  testName: string;
  marks: number;
  outOf: number;
}) {
  return run(async () => {
    await requireSession(input.token, "admin");
    const testName = cleanName(input.testName);
    if (!(SUBJECTS as readonly string[]).includes(input.subject)) {
      throw new UserError("Subject nivda.");
    }
    if (testName.length < 1 || testName.length > 40) throw new UserError("Test che Naav bhara.");
    if (!Number.isInteger(input.outOf) || input.outOf < 1 || input.outOf > MAX_OUT_OF) {
      throw new UserError(`Kiti Paiki 1 te ${MAX_OUT_OF} madhe bhara.`);
    }
    if (!Number.isInteger(input.marks) || input.marks < 0 || input.marks > input.outOf) {
      throw new UserError(`Marks 0 te ${input.outOf} madhe bhara.`);
    }
    await assertStudentExists(input.studentId);
    must(
      await db.from("marks").upsert(
        {
          student_id: input.studentId,
          subject: input.subject,
          test_name: testName,
          marks: input.marks,
          out_of: input.outOf,
        },
        { onConflict: "student_id,subject,test_name" },
      ),
    );
    return true;
  });
}

// ---------- settings ----------
async function loadContact(): Promise<string> {
  const row = must(await db.from("app_settings").select("value").eq("key", "contact").maybeSingle());
  const v = row?.value;
  return typeof v === "string" && isMobile(v) ? v : "";
}

/** Public: what the home page shows about how to reach Sir. */
export function siteInfo() {
  return run(async () => ({ contact: await loadContact() }));
}

export function adminSaveContact(input: { token: string; number: string }) {
  return run(async () => {
    await requireSession(input.token, "admin");
    const number = cleanMobile(input.number);
    if (!isMobile(number)) throw new UserError("10 ankancha barobar Mobile Number bhara.");
    must(
      await db
        .from("app_settings")
        .upsert({ key: "contact", value: number, updated_at: new Date().toISOString() }, { onConflict: "key" }),
    );
    return true;
  });
}

// ---------- forgot password (OTP) ----------
const OTP_REQUESTS_PER_WINDOW = 3;

async function loadOtps(): Promise<OtpRequest[]> {
  const rows = list(
    await db
      .from("password_otps")
      .select("id, student_id, code, created_at")
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(50),
  );
  if (rows.length === 0) return [];
  const owners = list(
    await db
      .from("students")
      .select("id, name, mobile, parent_mobile")
      .in("id", rows.map((r) => r.student_id)),
  );
  const seen = new Set<string>();
  const out: OtpRequest[] = [];
  for (const r of rows) {
    const s = owners.find((o) => o.id === r.student_id);
    if (!s || seen.has(s.id)) continue; // newest code per student only
    seen.add(s.id);
    out.push({ id: r.id, studentName: s.name, toMobile: s.parent_mobile ?? s.mobile, code: r.code, createdAt: r.created_at });
  }
  return out;
}

/** Public: asks for a reset code. Answers the same whether or not the mobile is a student's. */
export function requestOtp(input: { mobile: string }) {
  return run(async () => {
    const mobile = cleanMobile(input.mobile);
    if (!isMobile(mobile)) throw new UserError("10 ankancha Mobile Number taka.");
    await assertNotLocked("otp", mobile);
    await recordFail("otp", mobile);
    const student = must(await db.from("students").select("id, active").eq("mobile", mobile).is("deleted_at", null).maybeSingle());
    if (!student || !student.active) return true;
    const since = new Date(Date.now() - FAIL_WINDOW_MS).toISOString();
    const recent = await db
      .from("password_otps")
      .select("id", { count: "exact", head: true })
      .eq("student_id", student.id)
      .gte("created_at", since);
    if (recent.error) throw recent.error;
    if ((recent.count ?? 0) >= OTP_REQUESTS_PER_WINDOW) return true;
    const n = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
    must(
      await db.from("password_otps").insert({
        student_id: student.id,
        code: String(n % 1_000_000).padStart(6, "0"),
        expires_at: new Date(Date.now() + OTP_MINUTES * 60 * 1000).toISOString(),
      }),
    );
    await db.from("password_otps").delete().lt("expires_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString());
    return true;
  });
}

/** Public: sets a new password when the OTP matches. */
export function resetPassword(input: { mobile: string; code: string; password: string }) {
  return run(async () => {
    const mobile = cleanMobile(input.mobile);
    const code = input.code.replace(/\D/g, "");
    checkPassword(input.password);
    const wrong = new UserError("Chukicha OTP kinva OTP chi vel sampli. Punha OTP magva.");
    const student = must(await db.from("students").select("id, active").eq("mobile", mobile).is("deleted_at", null).maybeSingle());
    if (!student || !student.active) throw wrong;
    const otp = must(
      await db
        .from("password_otps")
        .select("id, code, attempts")
        .eq("student_id", student.id)
        .is("used_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    );
    if (!otp || otp.attempts >= OTP_MAX_TRIES) throw wrong;
    if (code.length !== 6 || !safeEqual(code, otp.code)) {
      must(await db.from("password_otps").update({ attempts: otp.attempts + 1 }).eq("id", otp.id));
      throw wrong;
    }
    must(await db.from("password_otps").update({ used_at: new Date().toISOString() }).eq("student_id", student.id).is("used_at", null));
    must(await db.from("students").update(await hashPassword(input.password)).eq("id", student.id));
    must(await db.from("app_sessions").delete().eq("student_id", student.id));
    await clearFails("student", mobile);
    return true;
  });
}

// ---------- videos ----------
const VIDEO_BUCKET = "videos";
const VIDEO_PATH = /^[0-9a-f-]{36}\.[a-z0-9]{1,5}$/;

/** Videos, newest first, for a logged-in student or Sir. */
export function listVideos(input: { token: string; role: Kind }) {
  return run(async (): Promise<Video[]> => {
    await requireSession(input.token, input.role);
    const rows = list(await db.from("videos").select("id, title, path, url, created_at").order("created_at", { ascending: false }).limit(200));
    const paths = rows.flatMap((r) => (r.path ? [r.path] : []));
    const signed = new Map<string, string>();
    if (paths.length > 0) {
      const r = await db.storage.from(VIDEO_BUCKET).createSignedUrls(paths, 6 * 3600);
      if (r.error) throw r.error;
      for (const x of r.data) if (x.path && x.signedUrl) signed.set(x.path, x.signedUrl);
    }
    return rows.flatMap((r): Video[] => {
      if (r.path) {
        const src = signed.get(r.path);
        return src ? [{ id: r.id, title: r.title, src, kind: "file", createdAt: r.created_at }] : [];
      }
      if (!r.url) return [];
      const embed = youtubeEmbed(r.url);
      return [{ id: r.id, title: r.title, src: embed ?? r.url, kind: embed ? "youtube" : "link", createdAt: r.created_at }];
    });
  });
}

/** Gives Sir a one-time address to upload a video file straight from his phone. */
export function adminVideoUpload(input: { token: string; fileName: string }) {
  return run(async () => {
    await requireSession(input.token, "admin");
    const ext = (input.fileName.toLowerCase().match(/\.([a-z0-9]{1,5})$/)?.[1]) ?? "mp4";
    const path = `${crypto.randomUUID()}.${ext}`;
    const r = await db.storage.from(VIDEO_BUCKET).createSignedUploadUrl(path);
    if (r.error) throw r.error;
    return { path, uploadToken: r.data.token };
  });
}

export function adminAddVideo(input: { token: string; title: string; path: string | null; url: string | null }) {
  return run(async () => {
    await requireSession(input.token, "admin");
    const title = cleanName(input.title);
    if (title.length < 1 || title.length > 80) throw new UserError("Video che Naav bhara.");
    if (input.path) {
      if (!VIDEO_PATH.test(input.path)) throw new UserError("Video upload zala nahi. Punha try kara.");
      must(await db.from("videos").insert({ title, path: input.path }));
      return true;
    }
    const url = (input.url ?? "").trim();
    if (url.length > 500 || !/^https:\/\/[^\s<>"']+$/.test(url)) throw new UserError("Video chi barobar Link taka (https://...).");
    must(await db.from("videos").insert({ title, url }));
    return true;
  });
}

export function adminDeleteVideo(input: { token: string; videoId: string }) {
  return run(async () => {
    await requireSession(input.token, "admin");
    const row = must(await db.from("videos").select("path").eq("id", input.videoId).maybeSingle());
    if (!row) return true;
    if (row.path) await db.storage.from(VIDEO_BUCKET).remove([row.path]);
    must(await db.from("videos").delete().eq("id", input.videoId));
    return true;
  });
}
