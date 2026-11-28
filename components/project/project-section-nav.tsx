"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils/cn";

export type ProjectSection = { id: string; label: string; count?: number; attention?: boolean };

/**
 * Sticky bar that jumps between the sections of a project page and highlights
 * the one currently in view.
 */
export function ProjectSectionNav({ sections }: { sections: ProjectSection[] }) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const elements = sections.map((section) => document.getElementById(section.id)).filter(Boolean) as HTMLElement[];

    if (!elements.length) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible[0]) {
          setActive(visible[0].target.id);
        }
      },
      { rootMargin: "-80px 0px -60% 0px" }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav
      aria-label="Project sections"
      className="sticky top-14 z-30 -mx-5 lg:top-0 border-b border-neutral-200 bg-white/90 px-5 backdrop-blur md:-mx-10 md:px-10"
    >
      <ul className="flex gap-1 overflow-x-auto py-2 [scrollbar-width:none]">
        {sections.map((section) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              onClick={() => setActive(section.id)}
              aria-current={active === section.id ? "location" : undefined}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-colors",
                active === section.id ? "bg-neutral-900 text-white" : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
              )}
            >
              {section.label}
              {typeof section.count === "number" ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-[11px] tabular-nums",
                    active === section.id ? "bg-white/20" : section.attention ? "bg-orange-100 text-orange-800" : "bg-neutral-100 text-neutral-500"
                  )}
                >
                  {section.count}
                </span>
              ) : null}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
