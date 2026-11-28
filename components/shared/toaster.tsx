"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast, Toaster } from "sonner";

const SUCCESS_MESSAGES: Record<string, string> = {
  "created=1": "Draft project created.",
  "deleted=1": "Draft project deleted.",
  "created=service-template": "Template saved.",
  "deleted=service-template": "Template deleted.",
  "templateCreated=1": "Template saved. Continue the draft below."
};

const HANDLED_KEYS = ["created", "deleted", "templateCreated", "updated", "error"];

function humanize(value: string) {
  const text = value.replaceAll("-", " ").replaceAll("_", " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Shows toasts for status messages that still arrive through the URL (after redirects),
 * then removes those parameters so a refresh doesn't repeat them.
 * Only runs inside the team panel and client portal; auth pages render their own messages.
 */
function SearchParamToasts() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname.startsWith("/admin") && !pathname.startsWith("/portal")) {
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    let handled = false;

    for (const key of HANDLED_KEYS) {
      const value = params.get(key);

      if (!value) {
        continue;
      }

      handled = true;
      params.delete(key);

      if (key === "error") {
        toast.error(value);
      } else {
        toast.success(SUCCESS_MESSAGES[`${key}=${value}`] ?? `${humanize(value)}.`);
      }
    }

    if (handled) {
      const query = params.toString();
      router.replace(`${pathname}${query ? `?${query}` : ""}${window.location.hash}`, { scroll: false });
    }
  }, [pathname, router, searchParams]);

  return null;
}

export function AppToaster() {
  return (
    <>
      <Toaster
        position="bottom-right"
        closeButton
        toastOptions={{
          classNames: {
            toast: "!rounded-xl !border !border-neutral-200 !bg-white !text-[13px] !text-neutral-900 !shadow-lg",
            description: "!text-neutral-500",
            success: "[&_[data-icon]]:!text-emerald-600",
            error: "[&_[data-icon]]:!text-red-600"
          }
        }}
      />
      <SearchParamToasts />
    </>
  );
}
