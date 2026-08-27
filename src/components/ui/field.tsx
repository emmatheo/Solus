"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

interface FieldProps {
  label: string;
  /** Unit or asset code shown inside the input's trailing edge. */
  suffix?: string;
  hint?: string;
  error?: string | null;
  className?: string;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
}

/**
 * A labelled text input.
 *
 * Every form field in this app previously rendered a bare <label> with no
 * `htmlFor` and an <input> with no `id`, so nothing associated the two:
 * clicking a label did not focus its input, and a screen reader announced
 * the inputs as unlabelled. `useId` wires them up, and the error text is
 * linked through `aria-describedby` so it is announced with the field.
 */
export function Field({ label, suffix, hint, error, className, inputProps }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ");

  return (
    <div className={cn("flex flex-col", className)}>
      <label htmlFor={id} className="mb-1.5 text-sm font-medium">
        {label}
      </label>
      <div
        className={cn(
          "flex items-center rounded-lg border bg-transparent transition-colors focus-within:border-accent",
          error ? "border-danger" : "border-border-strong"
        )}
      >
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className="w-full bg-transparent px-3.5 py-3 font-mono text-sm outline-none placeholder:text-muted-2"
          {...inputProps}
        />
        {suffix && (
          <span className="shrink-0 pr-3.5 font-mono text-xs text-muted-2" aria-hidden>
            {suffix}
          </span>
        )}
      </div>
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
