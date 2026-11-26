import { cn } from "@/lib/utils";

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="9" className="fill-primary" />
        <circle
          cx="16"
          cy="16"
          r="9"
          fill="none"
          className="stroke-primary-foreground/40"
          strokeWidth="1.5"
        />
        <circle
          cx="16"
          cy="16"
          r="4.5"
          fill="none"
          className="stroke-primary-foreground/70"
          strokeWidth="1.5"
        />
        <path
          d="M16 16 L24 9"
          className="stroke-primary-foreground"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="21.5" cy="19.5" r="1.8" className="fill-primary-foreground" />
      </svg>
      {!compact && <span>Mentor Radar</span>}
    </span>
  );
}
