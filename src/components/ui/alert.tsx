import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "info" | "warning" | "danger" | "success";

const toneStyles: Record<Tone, string> = {
  info: "border-border bg-surface-sunken text-muted",
  warning: "border-warning/30 bg-warning-soft text-warning",
  danger: "border-danger/30 bg-danger-soft text-danger",
  success: "border-success/30 bg-success-soft text-success",
};

const toneIcon: Record<Tone, typeof AlertCircle> = {
  info: Info,
  warning: AlertCircle,
  danger: AlertCircle,
  success: CheckCircle2,
};

interface AlertProps {
  tone?: Tone;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}

/**
 * The error/notice box that had been hand-rolled at five call sites, with a
 * live region so a failure announced after a click reaches screen readers
 * instead of only appearing visually.
 */
export function Alert({ tone = "info", title, children, className }: AlertProps) {
  const Icon = toneIcon[tone];
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border p-3.5 text-sm",
        toneStyles[tone],
        className
      )}
    >
      <Icon size={16} className="mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-medium">{title}</p>}
        {children && (
          <div className={cn("text-[13px] leading-relaxed", title && "mt-0.5 opacity-90")}>
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
