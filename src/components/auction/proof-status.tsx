import { CheckCircle2, CircleDashed, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A check is not simply pass/fail: several of these are conditions that
 * cannot be evaluated yet (nothing has settled), which is different from a
 * condition that was evaluated and failed. Collapsing the two — as a plain
 * boolean did — made an auction that is merely still open look broken.
 */
export type CheckState = "pass" | "fail" | "pending";

export interface RealVerificationStep {
  id: string;
  label: string;
  state: CheckState;
  /** What the check actually reads, so the claim is auditable. */
  detail?: string;
}

const styles: Record<CheckState, { wrap: string; icon: typeof CheckCircle2; tint: string }> = {
  pass: { wrap: "border-border", icon: CheckCircle2, tint: "text-success" },
  fail: { wrap: "border-danger/30 bg-danger-soft", icon: XCircle, tint: "text-danger" },
  pending: { wrap: "border-border border-dashed", icon: CircleDashed, tint: "text-muted-2" },
};

const srLabel: Record<CheckState, string> = {
  pass: "Passed",
  fail: "Failed",
  pending: "Not yet applicable",
};

export function VerificationPanel({ steps }: { steps: RealVerificationStep[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {steps.map((step) => {
        const { wrap, icon: Icon, tint } = styles[step.state];
        return (
          <li key={step.id} className={cn("flex items-start gap-3 rounded-lg border p-3.5", wrap)}>
            <Icon size={16} className={cn("mt-0.5 shrink-0", tint)} aria-hidden />
            <div className="min-w-0">
              <p className="text-sm">
                <span className="sr-only">{srLabel[step.state]}: </span>
                {step.label}
              </p>
              {step.detail && (
                <p className="mt-0.5 font-mono text-xs text-muted">{step.detail}</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
