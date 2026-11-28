"use client";

import { createContext, useContext, useRef, useTransition, type FormEvent, type FormHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions/result";
import { cn } from "@/lib/utils/cn";

const FormPendingContext = createContext(false);

/** True while the closest ActionForm is waiting for its server action. */
export function useFormPending() {
  return useContext(FormPendingContext);
}

type ActionFormProps = Omit<FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit"> & {
  action: (formData: FormData) => Promise<ActionResult>;
  /** Called after a successful save, e.g. to close an editor or popover. */
  onSuccess?: (result: NonNullable<ActionResult>) => void;
  /** Clear the form's fields after a successful save (useful for "add" forms). */
  resetOnSuccess?: boolean;
  /** Skip the success toast for very frequent, self-evident changes. */
  silentSuccess?: boolean;
  /** Runs before submitting; return false to cancel (e.g. to navigate somewhere else instead). */
  onBeforeSubmit?: (form: HTMLFormElement) => boolean | void;
  children: ReactNode;
};

/**
 * A <form> that calls a server action without leaving the page.
 * The page refreshes in place (the action revalidates it) and a toast reports the outcome.
 * Field values are kept when the save fails, so nothing typed is lost.
 */
export function ActionForm({
  action,
  onSuccess,
  resetOnSuccess,
  silentSuccess,
  onBeforeSubmit,
  children,
  className,
  ...props
}: ActionFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending) {
      return;
    }

    const form = event.currentTarget;

    if (onBeforeSubmit?.(form) === false) {
      return;
    }

    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const formData = new FormData(form, submitter && "form" in submitter ? submitter : undefined);

    startTransition(async () => {
      const result = await action(formData);

      if (!result) {
        return;
      }

      if (result.ok) {
        if (!silentSuccess) {
          toast.success(result.message);
        }

        if (resetOnSuccess) {
          formRef.current?.reset();
        }

        onSuccess?.(result);
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <FormPendingContext.Provider value={pending}>
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        aria-busy={pending}
        className={cn(pending && "[&_input]:opacity-70", className)}
        {...props}
      >
        {children}
      </form>
    </FormPendingContext.Provider>
  );
}

type SubmitButtonProps = React.ComponentProps<typeof Button> & {
  pendingLabel?: string;
};

/** Submit button that shows a spinner and disables itself while its ActionForm is saving. */
export function SubmitButton({ children, pendingLabel, disabled, className, ...props }: SubmitButtonProps) {
  const pending = useFormPending();

  return (
    <Button type="submit" disabled={disabled || pending} className={cn("gap-2", className)} {...props}>
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}
