import type { ReactNode } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { formatDateTime, type Video } from "@/lib/classes";
import { useT } from "@/lib/lang";

/** Sir's videos, newest first, each with the date and time it was added. */
export function VideoList({
  videos,
  loading,
  action,
}: {
  videos: Video[] | undefined;
  loading: boolean;
  action?: (v: Video) => ReactNode;
}) {
  const t = useT();
  if (!videos) {
    return loading ? (
      <div className="flex justify-center py-6 text-primary">
        <Loader2 className="size-6 animate-spin" />
      </div>
    ) : (
      <p className="py-3 text-sm text-muted-foreground">{t("Videos load zale nahit. Punha try kara.")}</p>
    );
  }
  if (videos.length === 0) return <p className="py-3 text-sm text-muted-foreground">{t("Ajun ek hi Video nahi.")}</p>;
  return (
    <ul className="space-y-4">
      {videos.map((v) => (
        <li key={v.id} data-testid="video-item">
          {v.kind === "file" ? (
            <video src={v.src} controls preload="metadata" playsInline className="aspect-video w-full rounded-xl bg-foreground/90" />
          ) : v.kind === "youtube" ? (
            <iframe
              src={v.src}
              title={v.title}
              loading="lazy"
              allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="aspect-video w-full rounded-xl border-0 bg-foreground/90"
            />
          ) : (
            <a
              href={v.src}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-secondary px-3 py-6 font-semibold text-primary"
            >
              <ExternalLink className="size-5" /> {t("Video ughda")}
            </a>
          )}
          <div className="mt-1.5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold leading-tight">{v.title}</div>
              <div className="text-xs text-muted-foreground">{formatDateTime(v.createdAt)}</div>
            </div>
            {action?.(v)}
          </div>
        </li>
      ))}
    </ul>
  );
}
