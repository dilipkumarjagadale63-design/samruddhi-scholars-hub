import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoginShell } from "@/components/Brand";
import { ApiError, notice, remembered, session, unwrap } from "@/lib/api";
import { useT } from "@/lib/lang";
import { adminLoginFn } from "@/lib/classes.functions";

export const Route = createFileRoute("/admin-login")({
  head: () => ({
    meta: [
      { title: "Sir / Admin Login | Samruddhi Classes, Barshi" },
      { name: "description", content: "Sir / Admin Login - students, fee, attendance ani marks manage kara." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Sir / Admin Login | Samruddhi Classes, Barshi" },
      { property: "og:description", content: "Fakt Sir sathi - ID ani Password ne login kara." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminLogin,
});

function AdminLogin() {
  const navigate = useNavigate();
  const t = useT();
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session.get("admin")) void navigate({ to: "/admin", replace: true });
    else {
      setError(notice.take());
      setId(remembered.get("admin"));
    }
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!id.trim() || !password) return setError("Chukicha ID kinva Password");
    setBusy(true);
    try {
      const { token } = await unwrap(adminLoginFn({ data: { id, password } }));
      session.set("admin", token);
      remembered.set("admin", id.trim());
      await navigate({ to: "/admin", replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Kahi tari chukla. Punha try kara.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <LoginShell title="Sir / Admin Login" hint={t("Fakt Sir sathi. Admin ID ani Password taka.")}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="admin-id">Admin ID</Label>
          <Input
            id="admin-id"
            value={id}
            onChange={(e) => setId(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="username"
            className="h-12 text-base"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin-password">Password</Label>
          <div className="relative">
            <Input
              id="admin-password"
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="h-12 pr-12 text-base"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? t("Password lapva") : t("Password dakhva")}
              className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent"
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
          {busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Login
        </Button>
      </form>
    </LoginShell>
  );
}
