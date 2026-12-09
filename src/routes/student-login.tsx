import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoginShell } from "@/components/Brand";
import { ApiError, notice, remembered, session, unwrap } from "@/lib/api";
import { useT } from "@/lib/lang";
import { studentLoginFn } from "@/lib/classes.functions";

export const Route = createFileRoute("/student-login")({
  head: () => ({
    meta: [
      { title: "Student Login | Samruddhi Classes, Barshi" },
      { name: "description", content: "Student Login - Mobile Number ani Password taka ani fee, attendance, marks paha." },
      { property: "og:title", content: "Student Login | Samruddhi Classes, Barshi" },
      { property: "og:description", content: "Mobile Number ani Password ne login kara." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StudentLogin,
});

function StudentLogin() {
  const navigate = useNavigate();
  const t = useT();
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session.get("student")) void navigate({ to: "/student", replace: true });
    else {
      setError(notice.take());
      setMobile(remembered.get("student"));
    }
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^\d{10}$/.test(mobile)) return setError("10 ankancha Mobile Number taka.");
    if (!password) return setError("Password taka.");
    setBusy(true);
    try {
      const { token } = await unwrap(studentLoginFn({ data: { mobile, password } }));
      session.set("student", token);
      remembered.set("student", mobile);
      await navigate({ to: "/student", replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Kahi tari chukla. Punha try kara.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <LoginShell title="Student / Parent Login" hint={t("Mobile Number ani Sir ni dilela Password taka.")}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="mobile">Mobile Number</Label>
          <Input
            id="mobile"
            value={mobile}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="10 digit number"
            inputMode="numeric"
            autoComplete="username"
            className="h-12 text-base"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              maxLength={72}
              className="h-12 pr-12 text-base"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? t("Password lapva") : t("Password dakhva")}
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted-foreground"
            >
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
        </div>
        {error ? (
          <p role="alert" className="rounded-lg bg-destructive-soft px-3 py-2 text-sm font-semibold text-destructive">
            {t(error)}
          </p>
        ) : null}
        <Button type="submit" size="xl" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <LogIn />} Login
        </Button>
        <p className="text-center text-xs text-muted-foreground">{t("Login mahiti ya mobile var save rahil - punha punha login karayla nako.")}</p>
        <Button asChild variant="ghost" className="w-full text-primary">
          <Link to="/forgot-password">{t("Password visarla? OTP ne navin Password banva")}</Link>
        </Button>
      </form>
    </LoginShell>
  );
}
