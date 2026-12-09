import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { KeyRound, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoginShell } from "@/components/Brand";
import { ApiError, remembered, unwrap } from "@/lib/api";
import { MIN_PASSWORD, OTP_MINUTES } from "@/lib/classes";
import { requestOtpFn, resetPasswordFn } from "@/lib/classes.functions";
import { useT } from "@/lib/lang";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Password Visarla (Forgot Password) | Samruddhi Classes, Barshi" },
      { name: "description", content: "OTP ne navin Password banva - Samruddhi Classes student login." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Password Visarla | Samruddhi Classes, Barshi" },
      { property: "og:description", content: "OTP ne navin Password banva." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const navigate = useNavigate();
  const t = useT();
  const [step, setStep] = useState<"mobile" | "otp">("mobile");
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function askOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^\d{10}$/.test(mobile)) return setError("10 ankancha Mobile Number taka.");
    setBusy(true);
    try {
      await unwrap(requestOtpFn({ data: { mobile } }));
      setStep("otp");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Kahi tari chukla. Punha try kara.");
    } finally {
      setBusy(false);
    }
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^\d{6}$/.test(code)) return setError("6 ankancha OTP taka.");
    if (password.length < MIN_PASSWORD) return setError(`Password kamit kami ${MIN_PASSWORD} akshari pahije.`);
    setBusy(true);
    try {
      await unwrap(resetPasswordFn({ data: { mobile, code, password } }));
      remembered.set("student", mobile);
      toast.success(t("Navin Password save zala ✔ Ata login kara."));
      await navigate({ to: "/student-login", replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Kahi tari chukla. Punha try kara.");
    } finally {
      setBusy(false);
    }
  }

  const alert = error ? (
    <p role="alert" className="rounded-lg bg-destructive-soft px-3 py-2 text-sm font-semibold text-destructive">
      {t(error)}
    </p>
  ) : null;

  return (
    <LoginShell
      title={t("Password Visarla?")}
      hint={
        step === "mobile"
          ? t("Tumcha login Mobile Number taka. Sir tumchya Palakachya WhatsApp var OTP pathavtil.")
          : t("Sir kadun WhatsApp var aalela 6 ankancha OTP ani navin Password taka. OTP {n} minute chalto.", { n: OTP_MINUTES })
      }
    >
      {step === "mobile" ? (
        <form onSubmit={askOtp} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="fp-mobile">Mobile Number</Label>
            <Input
              id="fp-mobile"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="10 digit number"
              inputMode="numeric"
              autoComplete="username"
              className="h-12 text-base"
            />
          </div>
          {alert}
          <Button type="submit" size="xl" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Send />} {t("OTP Magva")}
          </Button>
        </form>
      ) : (
        <form onSubmit={reset} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="fp-otp">OTP</Label>
            <Input
              id="fp-otp"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6 digit OTP"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="h-12 text-center font-display text-2xl tracking-[0.3em]"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fp-password">{t("Navin Password")}</Label>
            <Input
              id="fp-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("Kamit kami {n} akshare", { n: MIN_PASSWORD })}
              autoComplete="new-password"
              maxLength={72}
              className="h-12 text-base"
            />
          </div>
          {alert}
          <Button type="submit" size="xl" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} {t("Navin Password Save kara")}
          </Button>
          <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => { setStep("mobile"); setCode(""); setError(""); }}>
            {t("Punha OTP Magva")}
          </Button>
        </form>
      )}
      <Button asChild variant="ghost" className="mt-2 w-full text-primary">
        <Link to="/student-login">{t("Login var parat ja")}</Link>
      </Button>
    </LoginShell>
  );
}
