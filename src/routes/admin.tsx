import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  ClipboardList,
  IndianRupee,
  Loader2,
  LogOut,
  Phone,
  Save,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TopBar } from "@/components/Brand";
import { PhotoPicker } from "@/components/PhotoPicker";
import { StudentAvatar } from "@/components/StudentAvatar";
import { FeeSection, Section, StatBox, StudentReport } from "@/components/StudentReport";
import { isUnauthorized, session, unwrap } from "@/lib/api";
import {
  adminAddStudentFn,
  adminGetAttendanceFn,
  adminOverviewFn,
  adminSaveAttendanceFn,
  adminSaveMarksFn,
  adminSetFeeFn,
  adminStudentFn,
  adminUpdatePhotoFn,
  logoutFn,
} from "@/lib/classes.functions";
import {
  MAX_MARKS,
  STUDENT_CLASS,
  SUBJECTS,
  attendancePercent,
  feeSummary,
  formatDate,
  rupees,
  todayIST,
  type Result,
  type StudentSummary,
  type Subject,
} from "@/lib/classes";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: () => {
    if (!session.get("admin")) throw redirect({ to: "/admin-login" });
  },
  head: () => ({
    meta: [
      { title: "Admin Dashboard | Samruddhi Classes, Barshi" },
      { name: "description", content: "Students, fee, attendance ani marks manage kara." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Admin Dashboard | Samruddhi Classes, Barshi" },
      { property: "og:description", content: "Students, fee, attendance ani marks manage kara." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminDashboard,
});

type Tab = "students" | "add" | "attendance" | "fee" | "marks";

const tabs: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: "students", label: "Students", icon: Users },
  { id: "add", label: "Add New", icon: UserPlus },
  { id: "attendance", label: "Hajeri", icon: CalendarCheck },
  { id: "fee", label: "Fee", icon: IndianRupee },
  { id: "marks", label: "Marks", icon: ClipboardList },
];

const selectClass =
  "h-12 w-full rounded-xl border border-input bg-card px-3 text-base text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

/** Runs an admin change, refreshes every admin screen, and shows the result. */
function useAction() {
  const queryClient = useQueryClient();
  return useCallback(
    async <T,>(p: Promise<Result<T>>, okMessage: string): Promise<T | undefined> => {
      try {
        const data = await unwrap(p);
        await queryClient.invalidateQueries({ queryKey: ["admin"] });
        toast.success(okMessage);
        return data;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Kahi tari chukla. Punha try kara.");
        if (isUnauthorized(e)) void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
        return undefined;
      }
    },
    [queryClient],
  );
}

function AdminDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const token = session.get("admin") ?? "";
  const [tab, setTab] = useState<Tab>("students");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);

  const overview = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => unwrap(adminOverviewFn({ data: { token } })),
    refetchInterval: 20000,
    retry: (count, err) => !isUnauthorized(err) && count < 2,
  });

  useEffect(() => {
    if (isUnauthorized(overview.error)) {
      session.clear("admin");
      void navigate({ to: "/admin-login", replace: true });
    }
  }, [overview.error, navigate]);

  async function logout() {
    session.clear("admin");
    queryClient.removeQueries({ queryKey: ["admin"] });
    void logoutFn({ data: { token } }).catch(() => undefined);
    await navigate({ to: "/", replace: true });
  }

  function go(next: Tab) {
    setTab(next);
    setDetailId(null);
    window.scrollTo({ top: 0 });
  }

  const data = overview.data;
  const students = data?.students ?? [];
  const selectedId = students.some((s) => s.id === pickedId) ? pickedId : (students[0]?.id ?? null);
  const totalPending = students.reduce((sum, s) => sum + feeSummary(s.paidTappe).remaining, 0);

  return (
    <div className="min-h-screen bg-background pb-24">
      <TopBar
        subtitle="Admin Dashboard"
        action={
          <Button variant="outlineOnBrand" size="sm" onClick={logout}>
            <LogOut /> Logout
          </Button>
        }
      />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-4">
        {!data ? (
          overview.isError && !isUnauthorized(overview.error) ? (
            <div className="rounded-2xl border bg-card p-6 text-center shadow-card">
              <p className="text-sm text-muted-foreground">Mahiti load zali nahi. Internet check kara.</p>
              <Button className="mt-3" onClick={() => overview.refetch()}>
                Punha try kara
              </Button>
            </div>
          ) : (
            <div className="flex justify-center py-20 text-primary">
              <Loader2 className="size-8 animate-spin" />
            </div>
          )
        ) : (
          <>
            <section className="rounded-2xl border bg-card p-4 shadow-card">
              <h1 className="text-2xl font-bold">Welcome Sir 🙏</h1>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <StatBox label="Total Students" value={<span data-testid="total-students">{students.length}</span>} />
                <StatBox
                  label="Total Fee Pending"
                  value={<span className="text-lg" data-testid="total-pending">{rupees(totalPending)}</span>}
                  tone="danger"
                />
                <StatBox
                  label={data.todayMarked === 0 ? "Today: not marked" : "Today Present"}
                  value={data.todayMarked === 0 ? "—" : `${data.todayPresent}/${data.todayMarked}`}
                  tone="success"
                />
              </div>
            </section>

            {tab === "students" &&
              (detailId ? (
                <StudentDetailView token={token} studentId={detailId} onBack={() => setDetailId(null)} />
              ) : (
                <StudentsList students={students} onView={setDetailId} onAdd={() => go("add")} />
              ))}
            {tab === "add" && <AddStudent token={token} onSaved={() => go("students")} />}
            {tab === "attendance" && <AttendanceManager token={token} students={students} today={data.today} />}
            {tab === "fee" && (
              <FeeManager token={token} students={students} selectedId={selectedId} onSelect={setPickedId} />
            )}
            {tab === "marks" && (
              <MarksManager token={token} students={students} selectedId={selectedId} onSelect={setPickedId} />
            )}
          </>
        )}
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t bg-card shadow-card" aria-label="Admin sections">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => go(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-0.5 px-1 py-2.5 text-[11px] font-semibold transition-colors",
                tab === t.id ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className={cn("rounded-full px-4 py-1", tab === t.id && "bg-secondary")}>
                <t.icon className="size-5" />
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function EmptyStudents({ children }: { children?: ReactNode }) {
  return (
    <div className="rounded-2xl border bg-card p-6 text-center shadow-card">
      <p className="text-sm text-muted-foreground">Ajun ek hi student nahi. Adhi "Add New" madhun student add kara.</p>
      {children}
    </div>
  );
}

function StudentSelect({
  students,
  value,
  onChange,
}: {
  students: StudentSummary[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="student-select">Select Student</Label>
      <select
        id="student-select"
        className={selectClass}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
      >
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name} - {s.mobile}
          </option>
        ))}
      </select>
    </div>
  );
}

// ---------- 1. All students ----------
function StudentsList({
  students,
  onView,
  onAdd,
}: {
  students: StudentSummary[];
  onView: (id: string) => void;
  onAdd: () => void;
}) {
  if (students.length === 0) {
    return (
      <EmptyStudents>
        <Button className="mt-3" onClick={onAdd}>
          <UserPlus /> Add New Student
        </Button>
      </EmptyStudents>
    );
  }
  return (
    <section className="space-y-3">
      <h2 className="px-1 text-lg font-bold">All Students</h2>
      {students.map((s) => {
        const fee = feeSummary(s.paidTappe);
        return (
          <article key={s.id} className="rounded-2xl border bg-card p-4 shadow-card" data-testid="student-card">
            <div className="flex items-center gap-3">
              <StudentAvatar photo={s.photo} name={s.name} />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-lg font-bold leading-tight">{s.name}</h3>
                <p className="text-sm text-muted-foreground">
                  Class {s.class} · <Phone className="inline size-3" /> {s.mobile}
                </p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div className={cn("rounded-xl px-3 py-2", fee.remaining ? "bg-warning-soft text-warning" : "bg-success-soft text-success")}>
                <div className="text-xs font-medium">Fee Pending</div>
                <div className="font-display text-lg font-bold">{rupees(fee.remaining)}</div>
              </div>
              <div className="rounded-xl bg-secondary px-3 py-2 text-secondary-foreground">
                <div className="text-xs font-medium">Attendance</div>
                <div className="font-display text-lg font-bold">{attendancePercent(s.presentDays, s.absentDays)}%</div>
              </div>
            </div>
            <Button className="mt-3 w-full" variant="soft" onClick={() => onView(s.id)}>
              View Details
            </Button>
          </article>
        );
      })}
    </section>
  );
}

// ---------- 3. View details + change photo ----------
function StudentDetailView({ token, studentId, onBack }: { token: string; studentId: string; onBack: () => void }) {
  const act = useAction();
  const q = useQuery({
    queryKey: ["admin", "student", studentId],
    queryFn: () => unwrap(adminStudentFn({ data: { token, studentId } })),
  });

  return (
    <section className="space-y-4">
      <Button variant="ghost" onClick={onBack} className="-ml-2">
        <ArrowLeft /> All Students
      </Button>
      {q.data ? (
        <>
          <div className="rounded-2xl border bg-card p-4 shadow-card">
            <div className="flex items-center gap-4">
              <StudentAvatar photo={q.data.photo} name={q.data.name} size="lg" />
              <div className="min-w-0">
                <h2 className="truncate text-2xl font-bold leading-tight">{q.data.name}</h2>
                <p className="text-sm font-semibold text-primary">Class {q.data.class}</p>
                <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground">
                  <Phone className="size-3.5" /> {q.data.mobile}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <p className="mb-1.5 text-sm font-semibold">Change Photo</p>
              <PhotoPicker
                onPick={async (photo) => {
                  await act(adminUpdatePhotoFn({ data: { token, studentId, photo } }), "Photo badalla ✔");
                }}
              />
            </div>
          </div>
          <StudentReport detail={q.data} />
        </>
      ) : q.isError ? (
        <p className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground shadow-card">
          Student chi mahiti load zali nahi.
        </p>
      ) : (
        <div className="flex justify-center py-10 text-primary">
          <Loader2 className="size-7 animate-spin" />
        </div>
      )}
    </section>
  );
}

// ---------- 2. Add new student ----------
function AddStudent({ token, onSaved }: { token: string; onSaved: () => void }) {
  const act = useAction();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return void toast.error("Student che Naav bhara.");
    if (!/^[6-9]\d{9}$/.test(mobile)) return void toast.error("10 ankancha barobar Mobile Number bhara.");
    setBusy(true);
    const saved = await act(adminAddStudentFn({ data: { token, name, mobile, photo } }), `${name.trim()} add zala ✔`);
    setBusy(false);
    if (saved) onSaved();
  }

  return (
    <Section icon={<UserPlus />} title="Add New Student">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="flex items-center gap-4">
          <StudentAvatar photo={photo} name={name || "?"} size="lg" />
          <div className="flex-1 space-y-1.5">
            <p className="text-sm font-semibold">Student Photo</p>
            <PhotoPicker onPick={setPhoto} disabled={busy} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-name">Student Name</Label>
          <Input id="new-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="h-12 text-base" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-mobile">Mobile Number</Label>
          <Input
            id="new-mobile"
            value={mobile}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
            inputMode="numeric"
            placeholder="10 digit number"
            className="h-12 text-base"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-class">Class</Label>
          <select id="new-class" className={selectClass} defaultValue={STUDENT_CLASS}>
            <option value={STUDENT_CLASS}>{STUDENT_CLASS}</option>
          </select>
        </div>
        <Button type="submit" size="xl" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Save />} Save Student
        </Button>
      </form>
    </Section>
  );
}

// ---------- 4. Attendance ----------
function AttendanceManager({ token, students, today }: { token: string; students: StudentSummary[]; today: string }) {
  const act = useAction();
  const [date, setDate] = useState(today || todayIST());
  const [changes, setChanges] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const q = useQuery({
    queryKey: ["admin", "attendance", date],
    queryFn: () => unwrap(adminGetAttendanceFn({ data: { token, date } })),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
  });

  if (students.length === 0) return <EmptyStudents />;

  const saved = q.data ?? {};
  const valueOf = (id: string) => changes[id] ?? saved[id];
  const records = students
    .map((s) => ({ studentId: s.id, present: valueOf(s.id) }))
    .filter((r): r is { studentId: string; present: boolean } => typeof r.present === "boolean");
  const dirty = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    const ok = await act(
      adminSaveAttendanceFn({ data: { token, date, records } }),
      `${formatDate(date)} chi attendance save zali ✔`,
    );
    setBusy(false);
    if (ok) setChanges({});
  }

  return (
    <Section icon={<CalendarCheck />} title="Attendance (Hajeri)">
      <div className="space-y-1.5">
        <Label htmlFor="att-date">Select Date</Label>
        <Input
          id="att-date"
          type="date"
          value={date}
          max={today}
          onChange={(e) => {
            if (!e.target.value) return;
            setDate(e.target.value);
            setChanges({});
          }}
          className="h-12 text-base"
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          variant="soft"
          onClick={() => setChanges(Object.fromEntries(students.map((s) => [s.id, true])))}
        >
          <Check /> Sagle Present
        </Button>
        <Button
          variant="soft"
          onClick={() => setChanges(Object.fromEntries(students.map((s) => [s.id, false])))}
        >
          <X /> Sagle Absent
        </Button>
      </div>

      {q.isLoading ? (
        <div className="flex justify-center py-8 text-primary">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : (
        <ul className="mt-2 divide-y">
          {students.map((s) => {
            const v = valueOf(s.id);
            return (
              <li key={s.id} className="flex items-center gap-3 py-3" data-testid="attendance-row">
                <StudentAvatar photo={s.photo} name={s.name} size="sm" />
                <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
                <div className="flex shrink-0 gap-1.5">
                  <Button
                    size="sm"
                    variant={v === true ? "success" : "outline"}
                    aria-pressed={v === true}
                    onClick={() => setChanges((c) => ({ ...c, [s.id]: true }))}
                  >
                    Present
                  </Button>
                  <Button
                    size="sm"
                    variant={v === false ? "destructive" : "outline"}
                    aria-pressed={v === false}
                    onClick={() => setChanges((c) => ({ ...c, [s.id]: false }))}
                  >
                    Absent
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Button size="xl" className="mt-3 w-full" disabled={busy || records.length === 0 || q.isLoading} onClick={save}>
        {busy ? <Loader2 className="animate-spin" /> : <Save />} Save Attendance
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {dirty
          ? "Badal kele ahet - Save Attendance daba."
          : records.length === 0
            ? "Ya tarkhechi attendance ajun bharli nahi."
            : `${records.length} / ${students.length} students chi attendance save ahe.`}
      </p>
    </Section>
  );
}

// ---------- 5. Fee ----------
function FeeManager({
  token,
  students,
  selectedId,
  onSelect,
}: {
  token: string;
  students: StudentSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const act = useAction();
  const [busyTappa, setBusyTappa] = useState<number | null>(null);
  const student = students.find((s) => s.id === selectedId);
  if (!student) return <EmptyStudents />;

  async function setPaid(tappa: number, paid: boolean) {
    if (!student) return;
    setBusyTappa(tappa);
    await act(
      adminSetFeeFn({ data: { token, studentId: student.id, tappa, paid } }),
      paid ? `${student.name} - Tappa ${tappa} Paid ✔` : `${student.name} - Tappa ${tappa} punha Pending kela`,
    );
    setBusyTappa(null);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-4 shadow-card">
        <h2 className="mb-3 text-lg font-bold">Fee Management</h2>
        <StudentSelect students={students} value={student.id} onChange={onSelect} />
        <div className="mt-3 flex items-center gap-3">
          <StudentAvatar photo={student.photo} name={student.name} size="sm" />
          <span className="font-semibold">{student.name}</span>
        </div>
      </div>
      <FeeSection
        paidTappe={student.paidTappe}
        action={(tappa, paid) =>
          paid ? (
            <Button size="sm" variant="ghost" disabled={busyTappa !== null} onClick={() => setPaid(tappa, false)}>
              {busyTappa === tappa ? <Loader2 className="animate-spin" /> : null} Undo
            </Button>
          ) : (
            <Button size="sm" disabled={busyTappa !== null} onClick={() => setPaid(tappa, true)}>
              {busyTappa === tappa ? <Loader2 className="animate-spin" /> : null} Mark as Paid
            </Button>
          )
        }
      />
    </div>
  );
}

// ---------- 6. Marks ----------
function MarksManager({
  token,
  students,
  selectedId,
  onSelect,
}: {
  token: string;
  students: StudentSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const act = useAction();
  const [subject, setSubject] = useState<Subject>("Maths");
  const [testName, setTestName] = useState("");
  const [marks, setMarks] = useState("");
  const [busy, setBusy] = useState(false);
  const student = students.find((s) => s.id === selectedId);

  const detail = useQuery({
    queryKey: ["admin", "student", selectedId],
    queryFn: () => unwrap(adminStudentFn({ data: { token, studentId: selectedId ?? "" } })),
    enabled: !!student,
  });

  if (!student) return <EmptyStudents />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!student) return;
    const value = Number(marks);
    if (!testName.trim()) return void toast.error("Test che Naav bhara.");
    if (marks.trim() === "" || !Number.isInteger(value) || value < 0 || value > MAX_MARKS) {
      return void toast.error(`Marks 0 te ${MAX_MARKS} madhe bhara.`);
    }
    setBusy(true);
    const ok = await act(
      adminSaveMarksFn({ data: { token, studentId: student.id, subject, testName, marks: value } }),
      `${student.name} - ${subject} ${value}/${MAX_MARKS} save zale ✔`,
    );
    setBusy(false);
    if (ok) setMarks("");
  }

  return (
    <Section icon={<ClipboardList />} title="Marks Management">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <StudentSelect students={students} value={student.id} onChange={onSelect} />
        <div className="space-y-1.5">
          <Label htmlFor="marks-subject">Select Subject</Label>
          <select
            id="marks-subject"
            className={selectClass}
            value={subject}
            onChange={(e) => setSubject(e.target.value as Subject)}
          >
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-5 gap-2">
          <div className="col-span-3 space-y-1.5">
            <Label htmlFor="marks-test">Test Name</Label>
            <Input
              id="marks-test"
              value={testName}
              onChange={(e) => setTestName(e.target.value)}
              placeholder="e.g. Unit Test 2"
              maxLength={40}
              className="h-12 text-base"
            />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="marks-value">Marks / {MAX_MARKS}</Label>
            <Input
              id="marks-value"
              value={marks}
              onChange={(e) => setMarks(e.target.value.replace(/\D/g, "").slice(0, 2))}
              inputMode="numeric"
              placeholder="0-20"
              className="h-12 text-base"
            />
          </div>
        </div>
        <Button type="submit" size="xl" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Save />} Save Marks
        </Button>
      </form>

      <h3 className="mb-1 mt-5 text-sm font-semibold text-muted-foreground">{student.name} che marks</h3>
      {detail.data && detail.data.marks.length > 0 ? (
        <ul className="divide-y text-sm">
          {detail.data.marks.map((m) => (
            <li key={m.id} className="flex items-center justify-between py-2">
              <span>
                <span className="font-semibold">{m.subject}</span>{" "}
                <span className="text-muted-foreground">· {m.testName}</span>
              </span>
              <span className="font-display font-bold text-primary">
                {m.marks} / {MAX_MARKS}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-2 text-sm text-muted-foreground">
          {detail.isLoading ? "Load hot ahe..." : "Ajun marks bharle nahit."}
        </p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        Tip: tech Subject + Test Name punha save kela tar june marks badaltil.
      </p>
    </Section>
  );
}
