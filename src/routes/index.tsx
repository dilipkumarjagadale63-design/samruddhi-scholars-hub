import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, FlaskConical, Languages, MessageCircle, Phone, ShieldCheck, Sigma, Trophy, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/Brand";
import { InstallButton } from "@/components/InstallButton";
import { LangToggle } from "@/components/LangToggle";
import { TopThree } from "@/components/Leaderboard";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { unwrap } from "@/lib/api";
import { whatsappLink } from "@/lib/classes";
import { leaderboardFn, siteInfoFn } from "@/lib/classes.functions";
import { useT } from "@/lib/lang";
import sirPhoto from "@/assets/teacher-sir.jpg.asset.json";
import madamPhoto from "@/assets/teacher-madam.jpg.asset.json";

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
      { property: "og:image", content: "https://samruddhi-scholars-hub.lovable.app/icon-512.png" },
      { name: "twitter:image", content: "https://samruddhi-scholars-hub.lovable.app/icon-512.png" },
    ],
  }),
  component: Home,
});

const teachers = [
  { name: "Prof. M.D. Waykule", degree: "M.Sc, B.Ed", subject: "Maths", photo: sirPhoto.url },
  { name: "Prof. P.M. Waykule", degree: "M.Sc, B.Ed", subject: "Science", photo: madamPhoto.url },
];

const subjects = [
  { name: "Maths", icon: Sigma },
  { name: "Science", icon: FlaskConical },
  { name: "English", icon: Languages },
];

/** Top 3 by Total Score; hidden until the first marks are entered. */
function TopThreeCard() {
  const t = useT();
  const q = useQuery({
    queryKey: ["leaderboard", "top3"],
    queryFn: () => unwrap(leaderboardFn({ data: { top: 3 } })),
    refetchInterval: 30000,
  });
  useLiveUpdates(() => void q.refetch());
  if (!q.data || q.data.overall.length === 0) return null;
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-card">
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
        <Trophy className="size-4 text-gold" /> Top 3 · Total Score
      </h2>
      <div className="mt-3">
        <TopThree
          test={{ key: "overall", batch: "", subject: "Maths", testName: "", entries: q.data.overall }}
          students={q.data.students}
        />
      </div>
      <Button asChild variant="soft" className="mt-3 w-full">
        <Link to="/ranking">{t("Full Ranking paha")}</Link>
      </Button>
    </section>
  );
}

function ContactCard() {
  const t = useT();
  const q = useQuery({ queryKey: ["site-info"], queryFn: () => unwrap(siteInfoFn()), staleTime: 60000 });
  const number = q.data?.contact;
  if (!number) return null;
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-card" data-testid="contact-card">
      <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{t("Contact No & Support")}</h2>
      <p className="mt-1 font-display text-2xl font-bold text-primary">{number}</p>
      <p className="text-sm text-muted-foreground">{t("Kahi madat havi asel tar Sir na call kinva WhatsApp kara.")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button asChild>
          <a href={`tel:+91${number}`}>
            <Phone /> {t("Call kara")}
          </a>
        </Button>
        <Button asChild variant="success">
          <a href={whatsappLink(number, "Namaskar Sir,")} target="_blank" rel="noopener noreferrer">
            <MessageCircle /> WhatsApp
          </a>
        </Button>
      </div>
    </section>
  );
}

function Home() {
  const t = useT();
  return (
    <main className="min-h-screen bg-background">
      <section className="bg-brand px-4 pb-20 pt-4 text-primary-foreground">
        <div className="mx-auto max-w-md text-center">
          <div className="flex justify-end">
            <LangToggle />
          </div>
          <BrandMark className="mx-auto mt-3 h-32 w-32" />
          <h1 className="mt-4 text-4xl font-extrabold leading-tight">Samruddhi Classes</h1>
          <p className="font-display text-xl font-semibold text-primary-foreground/90">Barshi</p>
          <p className="mx-auto mt-3 inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-4 py-1 text-sm font-medium">
            <BookOpen className="size-4" /> {t("Class 10th sathi khas margdarshan")}
          </p>
        </div>
      </section>

      <div className="mx-auto -mt-12 max-w-md space-y-4 px-4 pb-10">
        <section className="rounded-2xl border bg-card p-4 shadow-card">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{t("Aaple Shikshak")}</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {teachers.map((p) => (
              <div key={p.name} className="rounded-xl bg-secondary p-2.5 text-center" data-testid="teacher-card">
                <img
                  src={p.photo}
                  alt={p.name}
                  width={400}
                  height={400}
                  loading="lazy"
                  className="mx-auto aspect-square w-full max-w-36 rounded-xl object-cover shadow-card ring-2 ring-primary/20"
                />
                <div className="mt-2 font-display text-base font-bold leading-tight">{p.name}</div>
                <div className="text-xs text-muted-foreground">{p.degree}</div>
                <span className="mt-1.5 inline-block rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground">
                  {p.subject}
                </span>
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-3">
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
          <InstallButton />
        </div>

        <TopThreeCard />

        <section className="rounded-2xl border bg-card p-4 shadow-card">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{t("Subjects (Vishay)")}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {subjects.map((s) => (
              <div key={s.name} className="rounded-xl bg-secondary px-2 py-4 text-center text-secondary-foreground">
                <s.icon className="mx-auto size-6" />
                <div className="mt-1 font-display font-bold">{s.name}</div>
              </div>
            ))}
          </div>
        </section>

        <ContactCard />

        <p className="pt-2 text-center text-xs text-muted-foreground">
          {t("Fee, Attendance ani Marks - sagla ekach thikani.")}
        </p>
      </div>
    </main>
  );
}
