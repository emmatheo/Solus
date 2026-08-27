import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide",
  {
    variants: {
      variant: {
        active: "border-success/25 bg-success-soft text-success",
        upcoming: "border-accent/25 bg-accent-soft text-accent",
        closed: "border-warning/25 bg-warning-soft text-warning",
        settled: "border-border-strong bg-surface-sunken text-muted",
        won: "border-success/25 bg-success-soft text-success",
        danger: "border-danger/25 bg-danger-soft text-danger",
        neutral: "border-border bg-surface text-muted",
      },
    },
    defaultVariants: { variant: "neutral" },
  }
);

const dotColor: Record<string, string> = {
  active: "bg-success",
  won: "bg-success",
  upcoming: "bg-accent",
  closed: "bg-warning",
  danger: "bg-danger",
  settled: "bg-muted-2",
  neutral: "bg-muted-2",
};

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dotted?: boolean;
}

export function Badge({ className, variant, dotted, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dotted && (
        <span
          aria-hidden
          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotColor[variant ?? "neutral"])}
        />
      )}
      {children}
    </span>
  );
}
