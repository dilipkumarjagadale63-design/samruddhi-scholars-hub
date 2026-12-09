import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { LangToggle } from "@/components/LangToggle";
import logoAsset from "@/assets/samruddhi-logo.png.asset.json";

export function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src={logoAsset.url}
      alt="Samruddhi Classes, Barshi logo"
      width={512}
      height={512}
      className={`shrink-0 rounded-[11%] object-cover shadow-card ring-1 ring-primary-foreground/30 ${className ?? "h-10 w-10"}`}
    />
  );
}

/** Blue top bar used on the dashboards. */
export function TopBar({ subtitle, action }: { subtitle: string; action?: ReactNode }) {
  return (
    <header className="bg-brand text-primary-foreground">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark />
          <div className="min-w-0">
            <div className="truncate font-display text-lg font-bold leading-tight">Samruddhi Classes</div>
            <div className="truncate text-xs text-primary-foreground/80">{subtitle}</div>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {action}
          <LangToggle />
        </div>
      </div>
    </header>
  );
}

/** Page frame for the two login screens. */
export function LoginShell({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-background">
      <div className="bg-brand px-4 pb-16 pt-4 text-primary-foreground">
        <div className="mx-auto max-w-md">
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-lg py-2 pr-3 text-sm font-medium text-primary-foreground/90 hover:text-primary-foreground"
            >
              <ArrowLeft className="size-4" /> Home
            </Link>
            <LangToggle />
          </div>
          <div className="mt-4 flex items-center gap-3">
            <BrandMark className="h-12 w-12" />
            <div>
              <h1 className="text-2xl font-bold leading-tight">{title}</h1>
              <p className="text-sm text-primary-foreground/80">Samruddhi Classes, Barshi</p>
            </div>
          </div>
        </div>
      </div>
      <div className="mx-auto -mt-10 max-w-md px-4 pb-10">
        <div className="rounded-2xl border bg-card p-5 shadow-card">
          <p className="mb-4 text-sm text-muted-foreground">{hint}</p>
          {children}
        </div>
      </div>
    </main>
  );
}
