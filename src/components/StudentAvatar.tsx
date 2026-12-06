import { cn } from "@/lib/utils";

const sizes = {
  sm: "h-11 w-11 text-base",
  md: "h-14 w-14 text-xl",
  lg: "h-24 w-24 text-4xl",
} as const;

export function StudentAvatar({
  photo,
  name,
  size = "md",
  className,
}: {
  photo: string | null;
  name: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const base = cn(
    "shrink-0 rounded-full border-2 border-background object-cover shadow-card ring-2 ring-primary/25",
    sizes[size],
    className,
  );
  if (photo) return <img src={photo} alt={`${name} photo`} className={base} />;
  return (
    <div
      aria-label={`${name} photo`}
      className={cn(
        base,
        "flex items-center justify-center bg-secondary font-display font-bold text-secondary-foreground",
      )}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
}
