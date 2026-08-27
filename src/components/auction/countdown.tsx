"use client";

import { useEffect, useState } from "react";
import { formatCountdown } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface CountdownProps {
  /** ISO 8601 timestamp. */
  target: string;
  className?: string;
  /** Rendered once the target has passed. Defaults to "Ended". */
  elapsedLabel?: string;
}

export function Countdown({ target, className, elapsedLabel = "Ended" }: CountdownProps) {
  // Rendered on the server too, where "now" differs from the client's clock.
  // Starting from null and filling in after mount keeps the first client
  // paint identical to the server's, avoiding a hydration mismatch.
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    const targetDate = new Date(target);
    if (Number.isNaN(targetDate.getTime())) {
      setLabel("—");
      return;
    }

    const tick = () => setLabel(formatCountdown(targetDate));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [target]);

  const display = label === "Ended" ? elapsedLabel : label;

  return (
    <span className={cn("font-mono tabular", className)}>
      {display ?? <span className="opacity-0">00:00:00</span>}
    </span>
  );
}
