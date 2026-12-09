import { Trophy } from "lucide-react";
import { StudentAvatar } from "@/components/StudentAvatar";
import { MAX_MARKS, type Leaderboard, type LeaderboardTest } from "@/lib/classes";
import { cn } from "@/lib/utils";

const medal: Record<number, { label: string; card: string; badge: string }> = {
  1: { label: "1st", card: "bg-gold-soft border-gold/40", badge: "bg-gold text-primary-foreground" },
  2: { label: "2nd", card: "bg-silver-soft border-silver/40", badge: "bg-silver text-primary-foreground" },
  3: { label: "3rd", card: "bg-bronze-soft border-bronze/40", badge: "bg-bronze text-primary-foreground" },
};

/** Gold / Silver / Bronze cards for the first three places of one test. */
export function TopThree({ test, students }: { test: LeaderboardTest; students: Leaderboard["students"] }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {test.entries.slice(0, 3).map((e, i) => {
        const m = medal[i + 1];
        const s = students[e.studentId];
        if (!m || !s) return null;
        return (
          <div key={e.studentId} data-testid="top-card" className={cn("flex flex-col items-center rounded-xl border px-1.5 py-3 text-center", m.card)}>
            <span className={cn("mb-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold", m.badge)}>
              <Trophy className="size-3" /> {m.label}
            </span>
            <StudentAvatar photo={s.photo} name={s.name} />
            <div className="mt-1.5 line-clamp-2 text-sm font-bold leading-tight">{s.name}</div>
            <div className="font-display text-lg font-bold text-primary">
              {e.marks}/{e.outOf ?? MAX_MARKS}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Every student of one test, high to low. */
export function RankList({ test, students }: { test: LeaderboardTest; students: Leaderboard["students"] }) {
  return (
    <ol className="divide-y">
      {test.entries.map((e) => {
        const s = students[e.studentId];
        if (!s) return null;
        const m = medal[e.rank];
        return (
          <li key={e.studentId} data-testid="rank-row" className="flex items-center gap-3 py-2.5">
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold",
                m ? m.badge : "bg-muted text-muted-foreground",
              )}
            >
              {e.rank}
            </span>
            <StudentAvatar photo={s.photo} name={s.name} size="sm" />
            <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
            <span className="shrink-0 font-display text-lg font-bold text-primary">
              {e.marks}/{e.outOf ?? MAX_MARKS}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
