"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { copyToClipboard } from "@/lib/download";
import { cn } from "@/lib/utils";

const RESET_MS = 1600;

/** A copy button that confirms in place: a tick and "Copied", back to normal after 1.6 seconds. */
export function CopyButton({
  text,
  onCopied,
  onFailed,
  icon = <Copy />,
  compact = false,
  children = "Copy",
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick" | "children"> & {
  text: () => string;
  onCopied?: () => void;
  onFailed?: () => void;
  icon?: ReactNode;
  /** Hide the words on small screens, leaving the icon. */
  compact?: boolean;
  children?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <Button
      {...props}
      onClick={async () => {
        if (!(await copyToClipboard(text()))) {
          onFailed?.();
          return;
        }
        setCopied(true);
        onCopied?.();
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), RESET_MS);
      }}
    >
      {copied ? <Check className="check-in text-ok" /> : icon}{" "}
      <span className={cn(compact && "max-sm:sr-only")}>{copied ? "Copied" : children}</span>
    </Button>
  );
}
