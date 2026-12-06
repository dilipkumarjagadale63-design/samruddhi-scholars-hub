import { useEffect } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, LogOut, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TopBar } from "@/components/Brand";
import { StudentAvatar } from "@/components/StudentAvatar";
import { StudentReport } from "@/components/StudentReport";
import { isUnauthorized, session, unwrap } from "@/lib/api";
import { logoutFn, studentDashboardFn } from "@/lib/classes.functions";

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
  const token = session.get("student") ?? "";

  const q = useQuery({
    queryKey: ["student", "dashboard"],
    queryFn: () => unwrap(studentDashboardFn({ data: { token } })),
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
    retry: (count, err) => !isUnauthorized(err) && count < 2,
  });

  useEffect(() => {
    if (isUnauthorized(q.error)) {
      session.clear("student");
      void navigate({ to: "/student-login", replace: true });
    }
  }, [q.error, navigate]);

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
                <p className="text-sm font-semibold text-primary">Class {q.data.class}</p>
                <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground">
                  <Phone className="size-3.5" /> {q.data.mobile}
                </p>
              </div>
            </section>
            <StudentReport detail={q.data} />
            <Button variant="outline" size="xl" className="w-full" onClick={logout}>
              <LogOut /> Logout
            </Button>
          </>
        ) : q.isError && !isUnauthorized(q.error) ? (
          <div className="rounded-2xl border bg-card p-6 text-center shadow-card">
            <p className="text-sm text-muted-foreground">Mahiti load zali nahi. Internet check kara.</p>
            <Button className="mt-3" onClick={() => q.refetch()}>
              Punha try kara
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
