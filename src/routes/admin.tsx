import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { speakAttendance, speakMarks } from "../lib/voice-msg";
import { ArrowLeft,
  BellRing,
  KeySquare,
  Settings,
  Upload,
  Video as VideoIcon,
  CalendarCheck,
  Check,
  ClipboardList,
  FileText,
  IndianRupee,
  KeyRound,
  Loader2,
  LogOut,
  MessageCircle as MessageCircleIcon,
  Phone,
  RotateCcw,
  Save,
  Trash2,
  Trophy,
  UserPlus,
  UserX,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TopBar } from "@/components/Brand";
import { PhotoPicker } from "@/components/PhotoPicker";
import { StudentAvatar } from "@/components/StudentAvatar";
import { FeeSection, Section, StatBox, StudentReport } from "@/components/StudentReport";
import { ReceiptCard, ReceiptList } from "@/components/Receipts";
import { VideoList } from "@/components/Videos";
import { WhatsAppQueue, type QueueItem } from "@/components/WhatsAppQueue";
import { CallQueue, type CallItem } from "@/components/CallQueue";
import { receiptText } from "@/lib/receipt";
import { tr, useLang } from "@/lib/lang";
import { useIdleLogout } from "@/hooks/use-idle-logout";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { isUnauthorized, notice, session, unwrap } from "@/lib/api";
import {
  adminAddStudentFn,
  adminAddVideoFn,
  adminDeleteVideoFn,
  adminSaveContactFn,
  adminVideoUploadFn,
  listVideosFn,
  adminDeleteStudentFn,
  adminGetAttendanceFn,
  adminOverviewFn,
  adminRecordsFn,
  adminSetActiveFn,
  adminSetPasswordFn,
  adminSaveAttendanceFn,
  adminSaveMarksFn,
  adminSetFeeFn,
  adminStudentFn,
  adminUpdatePhotoFn,
  logoutFn,
} from "@/lib/classes.functions";
import {
  MAX_MARKS,
  MAX_OUT_OF,
  attendanceCallText,
  marksCallText,
  MIN_PASSWORD,
  PAYMENT_MODES,
  STUDENT_CLASS,
  SUBJECTS,
  attendanceMessage,
  attendancePercent,
  feeReminderMessage,
  feeSummary,
  monthNameIST,
  otpMessage,
  serialLabel,
  whatsappLink,
  type OtpRequest,
  formatDate,
  rupees,
  todayIST,
  type PaymentMode,
  type Receipt,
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

type Tab = "students" | "add" | "attendance" | "fee" | "marks" | "videos" | "more";

const tabs: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: "students", label: "Students", icon: Users },
  { id: "attendance", label: "Hajeri", icon: CalendarCheck },
  { id: "fee", label: "Fee", icon: IndianRupee },
  { id: "marks", label: "Marks", icon: ClipboardList },
  { id: "videos", label: "Videos", icon: VideoIcon },
  { id: "more", label: "Settings", icon: Settings },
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
        toast.error(e instanceof Error ? tr(e.message) : tr("Kahi tari chukla. Punha try kara."));
        if (isUnauthorized(e)) void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
        return undefined;
      }
    },
    [queryClient],
  );
}

function AdminDashboard() {
  useLang(); // re-renders every admin screen when the language changes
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

  useLiveUpdates(() => void queryClient.invalidateQueries({ queryKey: ["admin"] }));

  useIdleLogout("admin", () => {
    session.clear("admin");
    queryClient.removeQueries({ queryKey: ["admin"] });
    void logoutFn({ data: { token } }).catch(() => undefined);
    notice.set("Khup vel app vaparla nahi, mhanun Logout zala. Punha login kara.");
    void navigate({ to: "/admin-login", replace: true });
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
  const allStudents = data?.students ?? [];
  const students = allStudents.filter((s) => s.active);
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
              <p className="text-sm text-muted-foreground">{tr("Mahiti load zali nahi. Internet check kara.")}</p>
              <Button className="mt-3" onClick={() => overview.refetch()}>
                {tr("Punha try kara")}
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

            <OtpRequests otps={data.otps} />

            {tab === "students" &&
              (detailId ? (
                <StudentDetailView token={token} studentId={detailId} onBack={() => setDetailId(null)} />
              ) : (
                <StudentsList token={token} students={allStudents} onView={setDetailId} onAdd={() => go("add")} />
              ))}
            {tab === "add" && <AddStudent token={token} onSaved={() => go("students")} />}
            {tab === "attendance" && <AttendanceManager token={token} students={students} today={data.today} />}
            {tab === "fee" && (
              <FeeManager token={token} students={students} selectedId={selectedId} onSelect={setPickedId} />
            )}
            {tab === "marks" && (
              <MarksManager token={token} students={students} selectedId={selectedId} onSelect={setPickedId} />
            )}
            {tab === "videos" && <VideosManager token={token} />}
            {tab === "more" && (
              <>
                <SettingsManager token={token} contact={data.contact} />
                <RecordsManager token={token} today={data.today} />
              </>
            )}
          </>
        )}
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t bg-card shadow-card" aria-label="Admin sections">
        <div className="mx-auto grid max-w-2xl grid-cols-6">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => go(t.id)}
              aria-current={isCurrent(t.id, tab) ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-0.5 px-0.5 py-2.5 text-[10px] font-semibold transition-colors",
                isCurrent(t.id, tab) ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className={cn("rounded-full px-3 py-1", isCurrent(t.id, tab) && "bg-secondary")}>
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

/** "Add New" lives inside the Students section. */
const isCurrent = (id: Tab, tab: Tab) => id === tab || (id === "students" && tab === "add");

function EmptyStudents({ children }: { children?: ReactNode }) {
  return (
    <div className="rounded-2xl border bg-card p-6 text-center shadow-card">
      <p className="text-sm text-muted-foreground">Ajun ek hi student nahi. Adhi Students madhun "Add New Student" kara.</p>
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

// ---------- 1. All students + remove ----------
function StudentsList({
  token,
  students,
  onView,
  onAdd,
}: {
  token: string;
  students: StudentSummary[];
  onView: (id: string) => void;
  onAdd: () => void;
}) {
  const act = useAction();
  const [removing, setRemoving] = useState<StudentSummary | null>(null);
  const [busy, setBusy] = useState(false);

  async function setActive(s: StudentSummary, active: boolean) {
    setBusy(true);
    await act(
      adminSetActiveFn({ data: { token, studentId: s.id, active } }),
      active ? `${s.name} parat Add zala ✔` : `${s.name} che account Band kele`,
    );
    setBusy(false);
    setRemoving(null);
  }

  async function removeForever(s: StudentSummary) {
    setBusy(true);
    await act(adminDeleteStudentFn({ data: { token, studentId: s.id } }), `${s.name} kayamcha Delete zala`);
    setBusy(false);
    setRemoving(null);
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-lg font-bold">All Students</h2>
        <Button size="sm" onClick={onAdd}>
          <UserPlus /> Add New Student
        </Button>
      </div>
      {students.length === 0 ? (
        <p className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground shadow-card">
          {tr("Ajun ek hi student nahi. \"Add New Student\" daba.")}
        </p>
      ) : null}
      {students.map((s) => {
        const fee = feeSummary(s.paidTappe);
        return (
          <article
            key={s.id}
            className={cn("rounded-2xl border bg-card p-4 shadow-card", !s.active && "border-destructive/40")}
            data-testid="student-card"
          >
            <div className="flex items-center gap-3">
              <StudentAvatar photo={s.photo} name={s.name} className={s.active ? "" : "grayscale"} />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-lg font-bold leading-tight">{s.name}</h3>
                <p className="text-sm text-muted-foreground">
                  <span className="font-bold text-primary">{serialLabel(s.serialNo)}</span> · Class {s.class} · <Phone className="inline size-3" /> {s.mobile}
                </p>
                <p className="text-sm font-semibold">Total Score: {s.totalScore} / {s.maxScore}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {!s.active ? (
                    <span className="rounded-full bg-destructive-soft px-2 py-0.5 text-xs font-semibold text-destructive">
                      {tr("Account Band (Deactivated)")}
                    </span>
                  ) : null}
                  {!s.hasPassword ? (
                    <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">
                      {tr("Password set nahi")}
                    </span>
                  ) : null}
                </div>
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
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Button className="col-span-2" variant="soft" onClick={() => onView(s.id)}>
                View Details
              </Button>
              <Button variant="outline" className="border-destructive/50 text-destructive" onClick={() => setRemoving(s)}>
                <UserX /> Remove
              </Button>
            </div>
          </article>
        );
      })}

      <Dialog open={removing !== null} onOpenChange={(open) => (!open && !busy ? setRemoving(null) : undefined)}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>{tr("Hya Vidyarthyala Kadhu Ka?")}</DialogTitle>
            <DialogDescription>{removing?.name} · {removing?.mobile}</DialogDescription>
          </DialogHeader>
          {removing ? (
            <div className="space-y-2">
              {removing.active ? (
                <Button className="h-auto w-full flex-col items-start whitespace-normal py-3 text-left" variant="soft" disabled={busy} onClick={() => setActive(removing, false)}>
                  <span className="flex items-center gap-2 font-bold">
                    <UserX /> Deactivate Temporarily
                  </span>
                  <span className="text-xs font-normal">{tr("Login band, Data safe, parat Add karta yeil.")}</span>
                </Button>
              ) : (
                <Button className="h-auto w-full flex-col items-start whitespace-normal py-3 text-left" variant="soft" disabled={busy} onClick={() => setActive(removing, true)}>
                  <span className="flex items-center gap-2 font-bold">
                    <RotateCcw /> {tr("Parat Add Kara (Activate)")}
                  </span>
                  <span className="text-xs font-normal">{tr("Student punha login karu shakel.")}</span>
                </Button>
              )}
              <Button className="h-auto w-full flex-col items-start whitespace-normal py-3 text-left" variant="destructive" disabled={busy} onClick={() => removeForever(removing)}>
                <span className="flex items-center gap-2 font-bold">
                  <Trash2 /> Delete Permanently
                </span>
                <span className="text-xs font-normal">{tr("Sagla Data delete hoil. Parat milnar nahi.")}</span>
              </Button>
              <Button className="w-full" variant="ghost" disabled={busy} onClick={() => setRemoving(null)}>
                {tr("Cancel (Nako)")}
              </Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

// ---------- 3. View details + change photo / password ----------
function StudentDetailView({ token, studentId, onBack }: { token: string; studentId: string; onBack: () => void }) {
  const act = useAction();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["admin", "student", studentId],
    queryFn: () => unwrap(adminStudentFn({ data: { token, studentId } })),
  });

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) return void toast.error(`Password kamit kami ${MIN_PASSWORD} akshari pahije.`);
    setBusy(true);
    const ok = await act(adminSetPasswordFn({ data: { token, studentId, password } }), tr("Navin Password save zala ✔"));
    setBusy(false);
    if (ok) setPassword("");
  }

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
                <p className="text-sm font-semibold text-primary">{serialLabel(q.data.serialNo)} · Class {q.data.class}</p>
                <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground">
                  <Phone className="size-3.5" /> {q.data.mobile}
                </p>
                <p className="text-sm text-muted-foreground">Parent: {q.data.parentMobile ?? "—"}</p>
              </div>
            </div>
            <div className="mt-4">
              <p className="mb-1.5 text-sm font-semibold">Change Photo</p>
              <PhotoPicker
                onPick={async (photo) => {
                  await act(adminUpdatePhotoFn({ data: { token, studentId, photo } }), tr("Photo badalla ✔"));
                }}
              />
            </div>
            <form onSubmit={savePassword} className="mt-4 space-y-1.5" noValidate>
              <Label htmlFor="reset-password">
                {q.data.hasPassword ? "Password badla (Reset)" : "Login Password set kara"}
              </Label>
              <div className="flex gap-2">
                <Input
                  id="reset-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={`Kamit kami ${MIN_PASSWORD} akshare`}
                  autoComplete="off"
                  maxLength={72}
                  className="h-12 text-base"
                />
                <Button type="submit" className="h-12 shrink-0" disabled={busy}>
                  {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} Save
                </Button>
              </div>
            </form>
          </div>
          <StudentReport detail={q.data} phone={q.data.parentMobile ?? q.data.mobile} />
        </>
      ) : q.isError ? (
        <p className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground shadow-card">
          {tr("Student chi mahiti load zali nahi.")}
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
  const [parentMobile, setParentMobile] = useState("");
  const [password, setPassword] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return void toast.error(tr("Student che Naav bhara."));
    if (!/^[6-9]\d{9}$/.test(mobile)) return void toast.error(tr("10 ankancha barobar Mobile Number bhara."));
    if (!/^[6-9]\d{9}$/.test(parentMobile)) {
      return void toast.error(tr("Parent cha 10 ankancha barobar Mobile Number bhara."));
    }
    if (password.length < MIN_PASSWORD) return void toast.error(`Password kamit kami ${MIN_PASSWORD} akshari pahije.`);
    setBusy(true);
    const saved = await act(
      adminAddStudentFn({ data: { token, name, mobile, parentMobile, studentClass: STUDENT_CLASS, password, photo } }),
      `${name.trim()} add zala ✔`,
    );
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
          <Label htmlFor="new-class">Class</Label>
          <select id="new-class" className={selectClass} defaultValue={STUDENT_CLASS}>
            <option value={STUDENT_CLASS}>{STUDENT_CLASS}</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-mobile">Mobile Number (Login sathi)</Label>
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
          <Label htmlFor="new-parent">Parent Mobile Number (WhatsApp)</Label>
          <Input
            id="new-parent"
            value={parentMobile}
            onChange={(e) => setParentMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
            inputMode="numeric"
            placeholder="10 digit number"
            className="h-12 text-base"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-password">Login Password</Label>
          <Input
            id="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={`Kamit kami ${MIN_PASSWORD} akshare`}
            autoComplete="off"
            maxLength={72}
            className="h-12 text-base"
          />
          <p className="text-xs text-muted-foreground">{tr("Ha Password student / parent la sanga. To surakshit (hashed) save hoto.")}</p>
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
  const [queue, setQueue] = useState<QueueItem[] | null>(null);

  const q = useQuery({
    queryKey: ["admin", "attendance", date],
    queryFn: () => unwrap(adminGetAttendanceFn({ data: { token, date } })),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
  });

  if (students.length === 0) return <EmptyStudents />;

  const saved = q.data ?? {};
  // Everyone is Present until Sir ticks Absent.
  const valueOf = (id: string) => changes[id] ?? saved[id] ?? true;
  const records = students.map((s) => ({ studentId: s.id, present: valueOf(s.id) }));
  const absent = records.filter((r) => !r.present).length;
  const alreadySaved = students.some((s) => typeof saved[s.id] === "boolean");

  /** Absent students first, then Present, one message per parent. */
  function buildQueue(): QueueItem[] {
    return [...students]
      .sort((a, b) => Number(valueOf(a.id)) - Number(valueOf(b.id)))
      .map((s) => {
        const present = valueOf(s.id);
        return {
          id: s.id,
          name: s.name,
          mobile: s.parentMobile ?? s.mobile,
          text: attendanceMessage(s.name, present),
          tag: present ? "Present" : "Absent",
          tone: present ? ("ok" as const) : ("bad" as const),
        };
      });
  }

  async function save() {
    setBusy(true);
    const ok = await act(
      adminSaveAttendanceFn({ data: { token, date, records } }),
      tr("{date} chi attendance save zali ✔", { date: formatDate(date) }),
    );
    setBusy(false);
    if (ok) {
      setQueue(buildQueue());
      setChanges({});
    }speakAttendance(`${date} chi attendance save zali`);
  }

  return (
    <Section icon={<CalendarCheck />} title={tr("Attendance (Hajeri)")}>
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
            setQueue(null);
          }}
          className="h-12 text-base"
        />
      </div>
      <p className="mt-3 rounded-xl bg-secondary px-3 py-2 text-sm font-medium text-secondary-foreground">
        {tr("Sagle Present ahet. Fakt je aale nahit tyanna Absent tick kara.")}
      </p>

      {q.isLoading ? (
        <div className="flex justify-center py-8 text-primary">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : (
        <ul className="mt-2 divide-y">
          {students.map((s) => {
            const present = valueOf(s.id);
            return (
              <li key={s.id} className="py-1" data-testid="attendance-row">
                <label className="flex cursor-pointer items-center gap-3 py-2">
                  <StudentAvatar photo={s.photo} name={s.name} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{s.name}</span>
                    <span className={cn("text-xs font-semibold", present ? "text-success" : "text-destructive")}>
                      {present ? "Present" : "Absent"}
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-destructive">Absent</span>
                  <input
                    type="checkbox"
                    aria-label={`${s.name} Absent`}
                    checked={!present}
                    onChange={(e) => {
                      setQueue(null);
                      setChanges((c) => ({ ...c, [s.id]: !e.target.checked }));
                    }}
                    className="size-7 shrink-0 accent-[var(--color-destructive)]"
                  />
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <Button size="xl" className="mt-3 w-full" disabled={busy || q.isLoading} onClick={save}>
        {busy ? <Loader2 className="animate-spin" /> : <Save />} Save Attendance
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {students.length - absent} Present · {absent} Absent
        {alreadySaved && !queue ? ` · ${tr("ya tarkhechi attendance adhich save ahe")}` : ""}
      </p>

      {queue ? (
        <div className="mt-3 space-y-3">
          <CallQueue
            key={`call-${date}-${queue.map((i) => i.tag).join("")}`}
            items={queue.map((i) => ({ ...i, text: attendanceCallText(i.name, date, i.tone === "ok") }))}
          />
          <WhatsAppQueue key={`${date}-${queue.map((i) => i.tag).join("")}`} items={queue} label={tr("WhatsApp var Pathva")} />
        </div>
      ) : alreadySaved ? (
        <Button variant="soft" className="mt-3 w-full" onClick={() => setQueue(buildQueue())}>
          <MessageCircleIcon /> {tr("WhatsApp var Pathva")}
        </Button>
      ) : null}
    </Section>
  );
}

// ---------- 5. Fee + receipts ----------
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
  const [mode, setMode] = useState<PaymentMode>("Cash");
  const [fresh, setFresh] = useState<Receipt | null>(null);
  const student = students.find((s) => s.id === selectedId);

  const detail = useQuery({
    queryKey: ["admin", "student", selectedId],
    queryFn: () => unwrap(adminStudentFn({ data: { token, studentId: selectedId ?? "" } })),
    enabled: !!student,
  });

  if (!student) return <EmptyStudents />;
  const phone = student.parentMobile ?? student.mobile;

  async function setPaid(tappa: number, paid: boolean) {
    if (!student) return;
    setBusyTappa(tappa);
    // Opened during the tap itself so the phone does not block it; the receipt is loaded into it below.
    const win = paid ? window.open("", "_blank") : null;
    const receipt = await act(
      adminSetFeeFn({ data: { token, studentId: student.id, tappa, paid, mode } }),
      paid ? `Fees Bharli ✔ ${student.name} - Tappa ${tappa} (${mode})` : `${student.name} - Tappa ${tappa} punha Pending kela`,
    );
    if (win) {
      if (receipt) win.location.href = whatsappLink(phone, receiptText(receipt));
      else win.close();
    }
    setFresh(paid && receipt ? receipt : null);
    setBusyTappa(null);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-4 shadow-card">
        <h2 className="mb-3 text-lg font-bold">Fee Management</h2>
        <StudentSelect
          students={students}
          value={student.id}
          onChange={(id) => {
            setFresh(null);
            onSelect(id);
          }}
        />
        <div className="mt-3 flex items-center gap-3">
          <StudentAvatar photo={student.photo} name={student.name} size="sm" />
          <span className="font-semibold">{student.name}</span>
        </div>
        <p className="mb-1.5 mt-4 text-sm font-semibold">Payment Mode</p>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment Mode">
          {PAYMENT_MODES.map((m) => (
            <Button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              variant={mode === m ? "default" : "outline"}
              onClick={() => setMode(m)}
            >
              {mode === m ? <Check /> : null} {m}
            </Button>
          ))}
        </div>
      </div>

      {fresh && fresh.studentId === student.id ? (
        <div className="rounded-2xl border bg-card p-4 shadow-card">
          <h2 className="text-lg font-bold text-success">{tr("Fees Bharli ✔ Receipt tayar ahe")}</h2>
          <p className="mb-2 text-sm text-muted-foreground">{tr("Receipt Palakachya WhatsApp madhe ughadli ahe - tithe fakt Send daba. Ughadli nasel tar khalil WhatsApp button daba.")}</p>
          <ReceiptCard receipt={fresh} phone={phone} highlight />
        </div>
      ) : null}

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

      <FeeReminders students={students} />

      <Section icon={<FileText />} title="Receipt History">
        {detail.data ? (
          <ReceiptList receipts={detail.data.receipts} phone={phone} />
        ) : (
          <p className="py-2 text-sm text-muted-foreground">{detail.isError ? "Receipts load zalya nahit." : "Load hot ahe..."}</p>
        )}
      </Section>
    </div>
  );
}

// ---------- 7. Date-wise records ----------
function RecordsManager({ token, today }: { token: string; today: string }) {
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to;

  const q = useQuery({
    queryKey: ["admin", "records", from, to],
    queryFn: () => unwrap(adminRecordsFn({ data: { token, from, to } })),
    enabled: valid,
  });

  const byDate = new Map<string, { name: string; present: boolean; studentId: string }[]>();
  for (const a of q.data?.attendance ?? []) {
    const rows = byDate.get(a.date) ?? [];
    rows.push(a);
    byDate.set(a.date, rows);
  }
  const receipts = q.data?.receipts ?? [];
  const collected = receipts.filter((r) => !r.cancelled).reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border bg-card p-4 shadow-card">
        <h2 className="mb-3 text-lg font-bold">Date Wise Records</h2>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="rec-from">{tr("Date pasun")}</Label>
            <Input id="rec-from" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className="h-12" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rec-to">{tr("Date paryant")}</Label>
            <Input id="rec-to" type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} className="h-12" />
          </div>
        </div>
        {!valid ? <p className="mt-2 text-sm font-semibold text-destructive">{tr("Date barobar nivda.")}</p> : null}
      </section>

      {q.isLoading ? (
        <div className="flex justify-center py-8 text-primary">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : q.isError ? (
        <p className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground shadow-card">
          {tr("Records load zale nahit. Punha try kara.")}
        </p>
      ) : q.data ? (
        <>
          <Section
            icon={<IndianRupee />}
            title="Fees (Receipts)"
            aside={<span className="text-sm font-bold text-success" data-testid="records-collected">Jama {rupees(collected)}</span>}
          >
            <ReceiptList receipts={receipts} showName emptyText={tr("Ya tarkhanmadhe fee bharli nahi.")} />
          </Section>
          <Section icon={<CalendarCheck />} title="Attendance (Hajeri)">
            {byDate.size === 0 ? (
              <p className="py-3 text-sm text-muted-foreground">{tr("Ya tarkhanmadhe attendance bharli nahi.")}</p>
            ) : (
              <div className="space-y-3">
                {[...byDate].map(([date, rows]) => (
                  <div key={date} className="rounded-xl bg-muted p-3" data-testid="records-day">
                    <div className="flex items-center justify-between text-sm font-bold">
                      <span>{formatDate(date)}</span>
                      <span className="text-success">
                        {rows.filter((r) => r.present).length}/{rows.length} Present
                      </span>
                    </div>
                    <ul className="mt-1 divide-y text-sm">
                      {rows.map((r) => (
                        <li key={r.studentId} className="flex items-center justify-between py-1.5">
                          <span className="truncate">{r.name}</span>
                          <span className={cn("shrink-0 font-semibold", r.present ? "text-success" : "text-destructive")}>
                            {r.present ? "Present" : "Absent"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </>
      ) : null}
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
  const [outOf, setOutOf] = useState(String(MAX_MARKS));
  const [calls, setCalls] = useState<CallItem[]>([]);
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
    if (!testName.trim()) return void toast.error(tr("Test che Naav bhara."));
    const max = Number(outOf);
    if (outOf.trim() === "" || !Number.isInteger(max) || max < 1 || max > MAX_OUT_OF) {
      return void toast.error(`Kiti Paiki 1 te ${MAX_OUT_OF} madhe bhara.`);
    }
    if (marks.trim() === "" || !Number.isInteger(value) || value < 0 || value > max) {
      return void toast.error(`Marks 0 te ${max} madhe bhara.`);
    }
    setBusy(true);
    const ok = await act(
      adminSaveMarksFn({ data: { token, studentId: student.id, subject, testName, marks: value, outOf: max } }),
      `${student.name} - ${subject} ${value}/${max} save zale ✔`,
    );
    setBusy(false);
    if (ok) {
      setMarks("");
      const id = `${student.id}|${subject}|${testName.trim()}|${value}|${max}`;
      const item: CallItem = {
        id,
        name: student.name,
        mobile: student.parentMobile ?? student.mobile,
        text: marksCallText(student.name, subject, value, max),
        tag: `${subject} ${value}/${max}`,
      };
      setCalls((c) => [...c.filter((x) => !x.id.startsWith(`${student.id}|${subject}|${testName.trim()}|`)), item]);
    }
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
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2 space-y-1.5">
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
          <div className="space-y-1.5">
            <Label htmlFor="marks-value">{tr("Midalele Marks")}</Label>
            <Input
              id="marks-value"
              value={marks}
              onChange={(e) => setMarks(e.target.value.replace(/\D/g, "").slice(0, 3))}
              inputMode="numeric"
              placeholder="18"
              className="h-12 text-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="marks-outof">{tr("Kiti Paiki")}</Label>
            <Input
              id="marks-outof"
              value={outOf}
              onChange={(e) => setOutOf(e.target.value.replace(/\D/g, "").slice(0, 3))}
              inputMode="numeric"
              placeholder="20"
              className="h-12 text-base"
            />
          </div>
        </div>
        <Button type="submit" size="xl" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Save />} Save Marks
        </Button>
      </form>

      {calls.length > 0 ? (
        <div className="mt-3">
          <CallQueue items={calls} />
        </div>
      ) : null}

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
                {m.marks} / {m.outOf}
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
        {tr("Tip: tech Subject + Test Name punha save kela tar june marks badaltil.")}
      </p>
      <Button asChild variant="soft" className="mt-3 w-full">
        <Link to="/ranking">
          <Trophy /> {tr("Leaderboard (Ranking) paha")}
        </Link>
      </Button>
    </Section>
  );
}

// ---------- Fee reminders ----------
function FeeReminders({ students }: { students: StudentSummary[] }) {
  const month = monthNameIST();
  const items: QueueItem[] = students
    .map((s) => ({ s, remaining: feeSummary(s.paidTappe).remaining }))
    .filter((x) => x.remaining > 0)
    .map(({ s, remaining }) => ({
      id: s.id,
      name: s.name,
      mobile: s.parentMobile ?? s.mobile,
      text: feeReminderMessage(s.name, month, remaining),
      tag: rupees(remaining),
      tone: "bad" as const,
    }));
  return (
    <Section icon={<BellRing />} title={tr("Fees Reminder")}>
      {items.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">{tr("Saglyanchi fee bharli ahe. Reminder chi garaj nahi.")}</p>
      ) : (
        <WhatsAppQueue items={items} label={tr("Fees Reminder Pathva")} />
      )}
    </Section>
  );
}

// ---------- Forgot-password OTPs waiting for Sir ----------
function OtpRequests({ otps }: { otps: OtpRequest[] }) {
  if (otps.length === 0) return null;
  const items: QueueItem[] = otps.map((o) => ({
    id: o.id,
    name: o.studentName,
    mobile: o.toMobile,
    text: otpMessage(o.studentName, o.code),
    tag: `OTP ${o.code}`,
  }));
  return (
    <Section icon={<KeySquare />} title={tr("Password OTP magitla ahe")}>
      <WhatsAppQueue items={items} label={tr("OTP WhatsApp var Pathva")} />
    </Section>
  );
}

// ---------- Videos ----------
const MAX_VIDEO_MB = 50;

function VideosManager({ token }: { token: string }) {
  const act = useAction();
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["admin", "videos"],
    queryFn: () => unwrap(listVideosFn({ data: { token, role: "admin" } })),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return void toast.error(tr("Video che Naav bhara."));
    if (!file && !link.trim()) return void toast.error(tr("Video nivda kinva Link taka."));
    if (file && file.size > MAX_VIDEO_MB * 1024 * 1024) {
      return void toast.error(tr("Video {n} MB peksha motha ahe. Lahan video nivda kinva YouTube Link taka.", { n: MAX_VIDEO_MB }));
    }
    setBusy(true);
    try {
      let path: string | null = null;
      if (file) {
        const slot = await unwrap(adminVideoUploadFn({ data: { token, fileName: file.name } }));
        const { supabase } = await import("@/integrations/supabase/client");
        const up = await supabase.storage.from("videos").uploadToSignedUrl(slot.path, slot.uploadToken, file, {
          contentType: file.type || "video/mp4",
        });
        if (up.error) throw new Error(tr("Video upload zala nahi. Punha try kara."));
        path = slot.path;
      }
      const ok = await act(
        adminAddVideoFn({ data: { token, title, path, url: path ? null : link.trim() } }),
        tr("Video add zala ✔"),
      );
      if (ok) {
        setTitle("");
        setLink("");
        setFile(null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tr("Kahi tari chukla. Punha try kara."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Section icon={<Upload />} title={tr("Navin Video taka")}>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="video-title">{tr("Video che Naav")}</Label>
            <Input id="video-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="e.g. Maths - Algebra Lecture 1" className="h-12 text-base" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="video-file">{tr("Mobile madhun Video nivda ({n} MB paryant)", { n: MAX_VIDEO_MB })}</Label>
            <Input
              key={file ? "picked" : "empty"}
              id="video-file"
              type="file"
              accept="video/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="h-12 pt-2.5"
            />
            {file ? <p className="text-xs text-muted-foreground">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="video-link">{tr("Kinva YouTube / Video Link taka")}</Label>
            <Input id="video-link" value={link} onChange={(e) => setLink(e.target.value)} disabled={!!file} placeholder="https://youtu.be/..." inputMode="url" className="h-12 text-base" />
          </div>
          <Button type="submit" size="xl" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Upload />} {busy ? tr("Upload hot ahe...") : tr("Video Save kara")}
          </Button>
        </form>
      </Section>
      <Section icon={<VideoIcon />} title={tr("Sagle Videos (navin adhi)")}>
        <VideoList
          videos={q.data}
          loading={q.isLoading}
          action={(v) => (
            <Button
              size="sm"
              variant="outline"
              className="shrink-0 border-destructive/50 text-destructive"
              onClick={() => {
                if (window.confirm(tr("Ha Video delete karaycha ka?"))) {
                  void act(adminDeleteVideoFn({ data: { token, videoId: v.id } }), tr("Video delete zala"));
                }
              }}
            >
              <Trash2 /> Delete
            </Button>
          )}
        />
      </Section>
    </div>
  );
}

// ---------- Settings ----------
function SettingsManager({ token, contact }: { token: string; contact: string }) {
  const act = useAction();
  const queryClient = useQueryClient();
  const [number, setNumber] = useState(contact);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[6-9]\d{9}$/.test(number)) return void toast.error(tr("10 ankancha barobar Mobile Number bhara."));
    setBusy(true);
    await act(adminSaveContactFn({ data: { token, number } }), tr("Number save zala ✔"));
    await queryClient.invalidateQueries({ queryKey: ["site-info"] });
    setBusy(false);
  }

  return (
    <Section icon={<Settings />} title="Settings">
      <form onSubmit={submit} className="space-y-1.5" noValidate>
        <Label htmlFor="sender-number">{tr("Sender WhatsApp Number (Sir cha Business Number)")}</Label>
        <div className="flex gap-2">
          <Input
            id="sender-number"
            value={number}
            onChange={(e) => setNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
            inputMode="numeric"
            placeholder="10 digit number"
            className="h-12 text-base"
          />
          <Button type="submit" className="h-12 shrink-0" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Save />} Save
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {tr("Ha number Home page var Contact & Support mhanun disto. Sagle message hya mobile varchya WhatsApp madhun jatat - mhanun hyach number cha WhatsApp ya mobile var chalu theva.")}
        </p>
      </form>
    </Section>
  );
}
