import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import {
  DEACTIVATED_MESSAGE,
  LOCK_MINUTES,
  MAX_LOGIN_FAILS,
  MAX_MARKS,
  MIN_PASSWORD,
  PAYMENT_MODES,
  STUDENT_CLASS,
  SUBJECTS,
  TAPPE,
  balanceAfterPaying,
  rankEntries,
  todayIST,
  type AdminOverview,
  type AdminRecords,
  type Leaderboard,
  type LeaderboardTest,
  type MarkRow,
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

function clientIp() {
  const ip =
    getRequestHeader("cf-connecting-ip") ??
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim();
  return ip || "unknown";
}

/** Blocks the login when this account (or this network) has too many recent wrong tries. */
async function assertNotLocked(kind: Kind, account: string) {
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

async function recordFail(kind: Kind, account: string) {
  must(await db.from("login_attempts").insert({ ip: clientIp(), kind, account }));
}

async function clearFails(kind: Kind, account: string) {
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
    .select("id, name, mobile, parent_mobile, class, photo, active, deleted_at, password_hash")
    .order("created_at");
  let fq = db.from("fee_receipts").select("student_id, tappa").is("cancelled_at", null);
  let aq = db.from("attendance_stats").select("student_id, present_days, absent_days");
  if (onlyId) {
    sq = sq.eq("id", onlyId);
    fq = fq.eq("student_id", onlyId);
    aq = aq.eq("student_id", onlyId);
  }
  const [s, f, a] = await Promise.all([sq, fq, aq]);
  const students = list(s);
  const fees = list(f);
  const stats = list(a);
  return students.map((st) => {
    const stat = stats.find((x) => x.student_id === st.id);
    return {
      id: st.id,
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
      .select("id, subject, test_name, marks")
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
        .select("student_id, subject, test_name, marks, created_at")
        .order("created_at", { ascending: false })
        .limit(5000),
    ]);
    const students = new Map(list(st).map((s) => [s.id, { name: s.name, photo: s.photo, batch: s.class }]));
    const groups = new Map<string, { batch: string; subject: Subject; testName: string; rows: { studentId: string; marks: number }[] }>();
    for (const m of list(mk)) {
      const owner = students.get(m.student_id);
      if (!owner) continue;
      const key = `${owner.batch}|${m.subject}|${m.test_name}`;
      let g = groups.get(key); // first seen = newest, so Map order is newest test first
      if (!g) {
        g = { batch: owner.batch, subject: m.subject as Subject, testName: m.test_name, rows: [] };
        groups.set(key, g);
      }
      g.rows.push({ studentId: m.student_id, marks: m.marks });
    }
    let tests: LeaderboardTest[] = [...groups].map(([key, g]) => ({
      key,
      batch: g.batch,
      subject: g.subject,
      testName: g.testName,
      entries: rankEntries(g.rows),
    }));
    if (input.top) {
      tests = tests.slice(0, 1).map((t) => ({ ...t, entries: t.entries.slice(0, input.top) }));
    }
    const used = new Set(tests.flatMap((t) => t.entries.map((e) => e.studentId)));
    const out: Leaderboard["students"] = {};
    for (const id of used) {
      const s = students.get(id);
      if (s) out[id] = { name: s.name, photo: s.photo };
    }
    return { tests, students: out };
  });
}

export function adminOverview(input: { token: string }) {
  return run(async (): Promise<AdminOverview> => {
    await requireSession(input.token, "admin");
    const today = todayIST();
    const [all, att] = await Promise.all([
      loadSummaries(),
      db.from("attendance").select("student_id, present").eq("date", today),
    ]);
    const students = all.filter((s) => !s.deletedAt);
    const ids = new Set(students.map((s) => s.id));
    const rows = list(att).filter((r) => ids.has(r.student_id));
    return {
      students,
      deleted: all.filter((s) => s.deletedAt),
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
    if (parentMobile && !isMobile(parentMobile)) {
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
          parent_mobile: parentMobile || null,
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
}) {
  return run(async () => {
    await requireSession(input.token, "admin");
    const testName = cleanName(input.testName);
    if (!(SUBJECTS as readonly string[]).includes(input.subject)) {
      throw new UserError("Subject nivda.");
    }
    if (testName.length < 1 || testName.length > 40) throw new UserError("Test che Naav bhara.");
    if (!Number.isInteger(input.marks) || input.marks < 0 || input.marks > MAX_MARKS) {
      throw new UserError(`Marks 0 te ${MAX_MARKS} madhe bhara.`);
    }
    await assertStudentExists(input.studentId);
    must(
      await db.from("marks").upsert(
        {
          student_id: input.studentId,
          subject: input.subject,
          test_name: testName,
          marks: input.marks,
        },
        { onConflict: "student_id,subject,test_name" },
      ),
    );
    return true;
  });
}
