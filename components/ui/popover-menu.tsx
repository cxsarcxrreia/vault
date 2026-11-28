"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type PopoverMenuProps = {
  /** Content of the clickable trigger (rendered inside a <summary>). */
  trigger: ReactNode;
  children: ReactNode;
  /** Accessible label for icon-only triggers. */
  label?: string;
  align?: "start" | "end";
  className?: string;
  triggerClassName?: string;
  panelClassName?: string;
};

/**
 * A small dropdown built on <details> that also closes on outside click, Escape,
 * and after any form inside it is submitted.
 */
export function PopoverMenu({ trigger, children, label, align = "end", className, triggerClassName, panelClassName }: PopoverMenuProps) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const details = ref.current;

    if (!details) {
      return;
    }

    const close = () => {
      details.open = false;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (details.open && !details.contains(event.target as Node)) {
        close();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && details.open) {
        close();
        details.querySelector("summary")?.focus();
      }
    };

    // Close after a menu action is chosen; dialogs opened from inside handle their own focus.
    const onSubmit = () => window.setTimeout(close, 0);

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    details.addEventListener("submit", onSubmit);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      details.removeEventListener("submit", onSubmit);
    };
  }, []);

  return (
    <details ref={ref} className={cn("group relative", className)}>
      <summary
        aria-label={label}
        className={cn("flex cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden", triggerClassName)}
      >
        {trigger}
      </summary>
      <div
        className={cn(
          "absolute top-full z-40 mt-2 min-w-48 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg",
          align === "end" ? "right-0" : "left-0",
          panelClassName
        )}
      >
        {children}
      </div>
    </details>
  );
}

/** A full-width menu row; pass `type="submit"` and name/value to use inside an ActionForm. */
export function MenuItem({
  className,
  tone = "default",
  onClick,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "default" | "danger" }) {
  return (
    <button
      type="button"
      onClick={(event) => {
        onClick?.(event);

        // Plain menu items close the menu right away; submit items close once the form submits.
        if (event.currentTarget.type !== "submit") {
          event.currentTarget.closest("details")?.removeAttribute("open");
        }
      }}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] transition-colors disabled:pointer-events-none disabled:opacity-50",
        tone === "danger" ? "text-red-700 hover:bg-red-50" : "text-neutral-800 hover:bg-neutral-100",
        className
      )}
      {...props}
    />
  );
}
