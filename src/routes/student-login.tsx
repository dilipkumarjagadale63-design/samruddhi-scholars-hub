import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoginShell } from "@/components/Brand";
import { ApiError, session, unwrap } from "@/lib/api";
import { studentLoginFn } from "@/lib/classes.functions";

export const Route = createFileRoute("/student-login")({
  head: () => ({
    meta: [
      { title: "Student Login | Samruddhi Classes, Barshi" },
      { name: "description", content: "Student Login - tumche Naav ani Mobile Number taka ani fee, attendance, marks paha." },
      { property: "og:title", content: "Student Login | Samruddhi Classes, Barshi" },
      { property: "og:description", content: "Naav ani Mobile Number ne login kara." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StudentLogin,
});

function StudentLogin() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session.get("student")) void navigate({ to: "/student", replace: true });
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) return setError("Tumche Naav taka.");
    if (!/^\d{10}$/.test(mobile)) return setError("10 ankancha Mobile Number taka.");
    setBusy(true);
    try {
      const { token } = await unwrap(studentLoginFn({ data: { name, mobile } }));
      session.set("student", token);
      await navigate({ to: "/student", replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Kahi tari chukla. Punha try kara.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <LoginShell title="Student Login" hint="Tumche Naav ani class madhe dilela Mobile Number taka.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="name">Student Name (Naav)</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tumche Naav"
            autoComplete="given-name"
            className="h-12 text-base"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mobile">Mobile Number</Label>
          <Input
            id="mobile"
            value={mobile}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="10 digit number"
            inputMode="numeric"
            autoComplete="tel-national"
            className="h-12 text-base"
          />
        </div>
        {error ? (
          <p role="alert" className="rounded-lg bg-destructive-soft px-3 py-2 text-sm font-semibold text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="xl" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <LogIn />} Login
        </Button>
      </form>
    </LoginShell>
  );
}
