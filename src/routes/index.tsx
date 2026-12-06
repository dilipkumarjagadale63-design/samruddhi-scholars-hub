import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, FlaskConical, Languages, ShieldCheck, Sigma, Trophy, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/Brand";
import { TopThree } from "@/components/Leaderboard";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { unwrap } from "@/lib/api";
import { leaderboardFn } from "@/lib/classes.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Samruddhi Classes, Barshi | 10th Maths, Science, English" },
      {
        name: "description",
        content:
          "Samruddhi Classes, Barshi - Prof. M.D. Waykule ani Prof. P.M. Waykule. 10th sathi Maths, Science, English. Student fee, attendance ani marks online paha.",
      },
      { property: "og:title", content: "Samruddhi Classes, Barshi" },
      {
        property: "og:description",
        content: "10th sathi Maths, Science, English classes. Fee, attendance ani marks online paha.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const teachers = [
  { name: "Prof. M.D. Waykule", degree: "M.Sc, B.Ed", subject: "Maths" },
  { name: "Prof. P.M. Waykule", degree: "M.Sc, B.Ed", subject: "Science" },
];

const subjects = [
  { name: "Maths", icon: Sigma },
  { name: "Science", icon: FlaskConical },
  { name: "English", icon: Languages },
];

/** Top 3 of the newest test; hidden until the first marks are entered. */
function TopThreeCard() {
  const q = useQuery({
    queryKey: ["leaderboard", "top3"],
    queryFn: () => unwrap(leaderboardFn({ data: { top: 3 } })),
    refetchInterval: 30000,
  });
  useLiveUpdates(() => void q.refetch());
  const test = q.data?.tests[0];
  if (!q.data || !test) return null;
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-card">
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
        <Trophy className="size-4 text-gold" /> Top 3 · {test.subject} - {test.testName}
      </h2>
      <div className="mt-3">
        <TopThree test={test} students={q.data.students} />
      </div>
      <Button asChild variant="soft" className="mt-3 w-full">
        <Link to="/ranking">Full Ranking paha</Link>
      </Button>
    </section>
  );
}

function Home() {
  return (
    <main className="min-h-screen bg-background">
      <section className="bg-brand px-4 pb-20 pt-10 text-primary-foreground">
        <div className="mx-auto max-w-md text-center">
          <BrandMark className="mx-auto h-32 w-32" />
          <h1 className="mt-4 text-4xl font-extrabold leading-tight">Samruddhi Classes</h1>
          <p className="font-display text-xl font-semibold text-primary-foreground/90">Barshi</p>
          <p className="mx-auto mt-3 inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-4 py-1 text-sm font-medium">
            <BookOpen className="size-4" /> Class 10th sathi khas margdarshan
          </p>
        </div>
      </section>

      <div className="mx-auto -mt-12 max-w-md space-y-4 px-4 pb-10">
        <TopThreeCard />
        <section className="rounded-2xl border bg-card p-4 shadow-card">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Aaple Shikshak</h2>
          <ul className="mt-2 divide-y">
            {teachers.map((t) => (
              <li key={t.name} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-display text-lg font-bold leading-tight">{t.name}</div>
                  <div className="text-sm text-muted-foreground">{t.degree}</div>
                </div>
                <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
                  {t.subject}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border bg-card p-4 shadow-card">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Subjects (Vishay)</h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {subjects.map((s) => (
              <div key={s.name} className="rounded-xl bg-secondary px-2 py-4 text-center text-secondary-foreground">
                <s.icon className="mx-auto size-6" />
                <div className="mt-1 font-display font-bold">{s.name}</div>
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-3 pt-1">
          <Button asChild size="xl" className="w-full">
            <Link to="/student-login">
              <UserRound /> Student Login
            </Link>
          </Button>
          <Button asChild size="xl" variant="outline" className="w-full border-primary text-primary">
            <Link to="/admin-login">
              <ShieldCheck /> Sir / Admin Login
            </Link>
          </Button>
        </div>

        <p className="pt-2 text-center text-xs text-muted-foreground">
          Fee, Attendance ani Marks - sagla ekach thikani.
        </p>
      </div>
    </main>
  );
}
