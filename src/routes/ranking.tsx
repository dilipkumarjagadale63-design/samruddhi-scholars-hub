import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { TopBar } from "@/components/Brand";
import { RankList, TopThree } from "@/components/Leaderboard";
import { Section } from "@/components/StudentReport";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { unwrap } from "@/lib/api";
import { leaderboardFn } from "@/lib/classes.functions";

export const Route = createFileRoute("/ranking")({
  head: () => ({
    meta: [
      { title: "Leaderboard (Ranking) | Samruddhi Classes, Barshi" },
      { name: "description", content: "Pratyek test cha ranking - sagle students jast te kami marks pramane." },
      { property: "og:title", content: "Leaderboard (Ranking) | Samruddhi Classes, Barshi" },
      { property: "og:description", content: "Pratyek test cha ranking - Top 3 ani purna yadi." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Ranking,
});

function Ranking() {
  const [picked, setPicked] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["leaderboard", "full"],
    queryFn: () => unwrap(leaderboardFn({ data: {} })),
    refetchInterval: 30000,
  });
  useLiveUpdates(() => void q.refetch());

  const tests = q.data?.tests ?? [];
  const test = tests.find((t) => t.key === picked) ?? tests[0];

  return (
    <div className="min-h-screen bg-background">
      <TopBar
        subtitle="Leaderboard (Ranking)"
        action={
          <Button asChild variant="outlineOnBrand" size="sm">
            <Link to="/">
              <ArrowLeft /> Home
            </Link>
          </Button>
        }
      />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-4">
        {!q.data ? (
          q.isError ? (
            <div className="rounded-2xl border bg-card p-6 text-center shadow-card">
              <p className="text-sm text-muted-foreground">Ranking load zali nahi. Internet check kara.</p>
              <Button className="mt-3" onClick={() => q.refetch()}>
                Punha try kara
              </Button>
            </div>
          ) : (
            <div className="flex justify-center py-20 text-primary">
              <Loader2 className="size-8 animate-spin" />
            </div>
          )
        ) : !test ? (
          <p className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground shadow-card">
            Ajun ek hi test che marks bharle nahit.
          </p>
        ) : (
          <>
            <section className="rounded-2xl border bg-card p-4 shadow-card">
              <Label htmlFor="rank-test">Test nivda</Label>
              <select
                id="rank-test"
                className="mt-1.5 h-12 w-full rounded-xl border border-input bg-card px-3 text-base text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                value={test.key}
                onChange={(e) => setPicked(e.target.value)}
              >
                {tests.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.subject} - {t.testName}
                  </option>
                ))}
              </select>
            </section>
            <Section icon={<Trophy />} title={`Top 3 · ${test.subject} - ${test.testName}`}>
              <TopThree test={test} students={q.data.students} />
            </Section>
            <Section icon={<Trophy />} title="Full Ranking">
              <RankList test={test} students={q.data.students} />
            </Section>
          </>
        )}
      </main>
    </div>
  );
}
