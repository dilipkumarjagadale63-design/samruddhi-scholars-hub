import { useEffect, useRef } from "react";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, LogOut, Phone, Trophy, Video as VideoIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TopBar } from "@/components/Brand";
import { StudentAvatar } from "@/components/StudentAvatar";
import { Section, StudentReport } from "@/components/StudentReport";
import { VideoList } from "@/components/Videos";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { ApiError, isUnauthorized, notice, session, unwrap } from "@/lib/api";
import { formatDate, rupees, serialLabel } from "@/lib/classes";
import { listVideosFn, logoutFn, studentDashboardFn } from "@/lib/classes.functions";
import { useT } from "@/lib/lang";

export const Route = createFileRoute("/student")({
  ssr: false,
  beforeLoad: () => {
    if (!session.get("student")) throw redirect({ to: "/student-login" });
  },
  head: () => ({
    meta: [
      { title: "Student Dashboard | Samruddhi Classes, Barshi" },
      { name: "description", content: "Tumchi fee, attendance ani marks." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Student Dashboard | Samruddhi Classes, Barshi" },
      { property: "og:description", content: "Tumchi fee, attendance ani marks." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StudentDashboard,
});

function StudentDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const t = useT();
  const token = session.get("student") ?? "";

  const q = useQuery({
    queryKey: ["student", "dashboard"],
    queryFn: () => unwrap(studentDashboardFn({ data: { token } })),
    refetchInterval: 15000, // safety net; live updates below refresh instantly
    refetchOnWindowFocus: true,
    retry: (count, err) => !isUnauthorized(err) && count < 2,
  });

  useEffect(() => {
    if (isUnauthorized(q.error)) {
      session.clear("student");
      queryClient.removeQueries({ queryKey: ["student"] });
      if (q.error instanceof ApiError) notice.set(q.error.message);
      void navigate({ to: "/student-login", replace: true });
    }
  }, [q.error, navigate, queryClient]);

  const videos = useQuery({
    queryKey: ["student", "videos"],
    queryFn: () => unwrap(listVideosFn({ data: { token, role: "student" } })),
    staleTime: 60 * 60 * 1000, // video addresses stay valid for hours; live updates refetch when Sir adds one
    enabled: !!q.data,
  });

  useLiveUpdates(() => {
    void q.refetch();
    void videos.refetch();
  });

  // "Fees Bharli" pops up the moment Sir marks a Tappa paid while this screen is open.
  const latest = q.data?.receipts.find((r) => !r.cancelled);
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (!q.data) return;
    const no = latest?.receiptNo ?? 0;
    if (seen.current !== null && no > seen.current && latest) {
      toast.success(`Fees Bharli ✔ Tappa ${latest.tappa} - ${rupees(latest.amount)}`);
    }
    seen.current = no;
  }, [q.data, latest]);

  async function logout() {
    session.clear("student");
    queryClient.removeQueries({ queryKey: ["student"] });
    void logoutFn({ data: { token } }).catch(() => undefined);
    await navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <TopBar
        subtitle="Student Dashboard"
        action={
          <Button variant="outlineOnBrand" size="sm" onClick={logout}>
            <LogOut /> Logout
          </Button>
        }
      />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-4">
        {q.data ? (
          <>
            <section className="flex items-center gap-4 rounded-2xl border bg-card p-4 shadow-card">
              <StudentAvatar photo={q.data.photo} name={q.data.name} size="lg" />
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-bold leading-tight">{q.data.name}</h1>
                <p className="font-display text-lg font-bold leading-tight text-primary" data-testid="name-total-score">
                  Total Score: {q.data.totalScore} / {q.data.maxScore}
                </p>
                <p className="text-sm font-semibold text-muted-foreground">
                  {serialLabel(q.data.serialNo)} · Class {q.data.class}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground">
                  <Phone className="size-3.5" /> {q.data.mobile}
                </p>
              </div>
            </section>
            {latest ? (
              <section
                data-testid="fees-bharli"
                className="flex items-start gap-3 rounded-2xl border border-success bg-success-soft p-4 shadow-card"
              >
                <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-success" />
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold leading-tight text-success">Fees Bharli ✔</div>
                  <p className="text-sm">
                    Tappa {latest.tappa} - {rupees(latest.amount)} ({latest.mode}) · {formatDate(latest.paidOn)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Receipt No. {latest.receiptNo} · {t("Rahili Fee")} {rupees(latest.balanceAfter)}
                  </p>
                </div>
              </section>
            ) : null}
            <StudentReport detail={q.data} />
            <Section icon={<VideoIcon />} title={t("Sir che Videos")}>
              <VideoList videos={videos.data} loading={videos.isLoading} />
            </Section>
            <Button asChild variant="soft" size="xl" className="w-full">
              <Link to="/ranking">
                <Trophy /> {t("Leaderboard (Ranking) paha")}
              </Link>
            </Button>
            <Button variant="outline" size="xl" className="w-full" onClick={logout}>
              <LogOut /> Logout
            </Button>
          </>
        ) : q.isError && !isUnauthorized(q.error) ? (
          <div className="rounded-2xl border bg-card p-6 text-center shadow-card">
            <p className="text-sm text-muted-foreground">{t("Mahiti load zali nahi. Internet check kara.")}</p>
            <Button className="mt-3" onClick={() => q.refetch()}>
              {t("Punha try kara")}
            </Button>
          </div>
        ) : (
          <div className="flex justify-center py-20 text-primary">
            <Loader2 className="size-8 animate-spin" />
          </div>
        )}
      </main>
    </div>
  );
}
