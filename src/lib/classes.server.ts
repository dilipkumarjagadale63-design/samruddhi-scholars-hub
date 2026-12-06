import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import {
  MAX_MARKS,
  SUBJECTS,
  todayIST,
  type AdminOverview,
  type MarkRow,
  type Result,
  type StudentDetail,
  type StudentSummary,
  type Subject,
} from "@/lib/classes";

const GENERIC_ERROR = "Kahi tari chukla. Punha try kara.";
const MAX_FAILS = 8;
const FAIL_WINDOW_MS = 15 * 60 * 1000;

class AuthError extends Error {}
class UserError extends Error {}

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof AuthError) {
      return { ok: false, error: "Session sampla. Punha login kara.", unauthorized: true };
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
function clientIp() {
  const ip =
    getRequestHeader("cf-connecting-ip") ??
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim();
  return ip || "unknown";
}

async function assertNotLocked(kind: "admin" | "student") {
  const since = new Date(Date.now() - FAIL_WINDOW_MS).toISOString();
  const { count, error } = await db
    .from("login_attempts")
    .select("id", { count: "exact", head: true })
    .eq("ip", clientIp())
    .eq("kind", kind)
    .gte("created_at", since);
  if (error) throw error;
  if ((count ?? 0) >= MAX_FAILS) {
    throw new UserError("Khup vela chukicha login zala. 15 minute nantar punha try kara.");
  }
}

async function recordFail(kind: "admin" | "student") {
  must(await db.from("login_attempts").insert({ ip: clientIp(), kind }));
}

async function createSession(role: "admin" | "student", studentId: string | null) {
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

async function requireSession(token: string, role: "admin" | "student") {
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
async function loadSummaries(onlyId?: string): Promise<StudentSummary[]> {
  let sq = db.from("students").select("id, name, mobile, class, photo").order("created_at");
  let fq = db.from("fee_payments").select("student_id, tappa");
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
      ...st,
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
  const [summaries, att, mk] = await Promise.all([
    loadSummaries(id),
    db
      .from("attendance")
      .select("date, present")
      .eq("student_id", id)
      .order("date", { ascending: false })
      .limit(15),
    db
      .from("marks")
      .select("id, subject, test_name, marks")
      .eq("student_id", id)
      .order("created_at")
      .limit(300),
  ]);
  const summary = summaries[0];
  if (!summary) throw new AuthError();
  return {
    ...summary,
    last15: list(att),
    marks: list(mk).map(
      (m): MarkRow => ({
        id: m.id,
        subject: m.subject as Subject,
        testName: m.test_name,
        marks: m.marks,
      }),
    ),
  };
}

// ---------- validation ----------
const cleanName = (s: string) => s.trim().replace(/\s+/g, " ");
const cleanMobile = (s: string) => s.replace(/\D/g, "");
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

function checkPhoto(photo: string) {
  if (
    photo.length > 200_000 ||
    !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)
  ) {
    throw new UserError("Photo chalat nahi. Dusra photo nivda.");
  }
}

async function assertStudentExists(id: string) {
  const row = must(await db.from("students").select("id").eq("id", id).maybeSingle());
  if (!row) throw new UserError("Student sapadla nahi.");
}

// ---------- public operations ----------
export function studentLogin(input: { name: string; mobile: string }) {
  return run(async () => {
    await assertNotLocked("student");
    const name = cleanName(input.name).toLowerCase();
    const mobile = cleanMobile(input.mobile);
    const row = must(
      await db.from("students").select("id, name").eq("mobile", mobile).maybeSingle(),
    );
    if (!row || cleanName(row.name).toLowerCase() !== name) {
      await recordFail("student");
      throw new UserError("Chukicha Naav kinva Mobile Number");
    }
    return { token: await createSession("student", row.id) };
  });
}

export function adminLogin(input: { id: string; password: string }) {
  return run(async () => {
    await assertNotLocked("admin");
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
      cred?.iterations ?? 100000,
    );
    if (!cred || !safeEqual(hash, cred.password_hash)) {
      await recordFail("admin");
      throw new UserError("Chukicha ID kinva Password");
    }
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
    return loadDetail(s.student_id);
  });
}

export function adminOverview(input: { token: string }) {
  return run(async (): Promise<AdminOverview> => {
    await requireSession(input.token, "admin");
    const today = todayIST();
    const [students, att] = await Promise.all([
      loadSummaries(),
      db.from("attendance").select("present").eq("date", today),
    ]);
    const rows = list(att);
    return {
      students,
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

export function adminAddStudent(input: {
  token: string;
  name: string;
  mobile: string;
  photo: string | null;
}) {
  return run(async () => {
    await requireSession(input.token, "admin");
    const name = cleanName(input.name);
    const mobile = cleanMobile(input.mobile);
    if (name.length < 2 || name.length > 60) throw new UserError("Student che Naav barobar bhara.");
    if (!/^[6-9]\d{9}$/.test(mobile)) throw new UserError("10 ankancha barobar Mobile Number bhara.");
    if (input.photo) checkPhoto(input.photo);
    const dup = must(await db.from("students").select("id").eq("mobile", mobile).maybeSingle());
    if (dup) throw new UserError("Ha Mobile Number adhich dusrya student cha ahe.");
    const row = must(
      await db.from("students").insert({ name, mobile, photo: input.photo }).select("id").single(),
    );
    if (!row) throw new Error("insert returned no row");
    return { id: row.id };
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

export function adminSetFee(input: {
  token: string;
  studentId: string;
  tappa: number;
  paid: boolean;
}) {
  return run(async () => {
    await requireSession(input.token, "admin");
    if (!Number.isInteger(input.tappa) || input.tappa < 1 || input.tappa > 5) {
      throw new UserError("Tappa barobar nahi.");
    }
    await assertStudentExists(input.studentId);
    if (input.paid) {
      must(
        await db
          .from("fee_payments")
          .upsert(
            { student_id: input.studentId, tappa: input.tappa },
            { onConflict: "student_id,tappa", ignoreDuplicates: true },
          ),
      );
    } else {
      must(
        await db
          .from("fee_payments")
          .delete()
          .eq("student_id", input.studentId)
          .eq("tappa", input.tappa),
      );
    }
    return true;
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
