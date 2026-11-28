/**
 * Shared contract between server actions and the client forms that call them.
 *
 * Actions return a small result instead of redirecting, so the page updates in
 * place (via revalidatePath) and the client shows a toast.
 */
export type ActionResult = {
  ok: boolean;
  message: string;
} | null;

/** Thrown inside actions for expected, user-facing failures. The message is shown as-is. */
export class ActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActionError";
  }
}

type ErrorWithCode = { code?: string; message?: string };

/**
 * Turns any thrown value into a message that is safe and useful to show to a user.
 * Raw database errors are logged on the server and replaced with plain language.
 */
export function toFriendlyMessage(error: unknown): string {
  if (error instanceof ActionError) {
    return error.message;
  }

  if (error && typeof error === "object" && "issues" in error) {
    return "Please check the form and try again.";
  }

  const { code, message } = (error ?? {}) as ErrorWithCode;

  switch (code) {
    // Exceptions raised by our own SQL functions carry messages written for users.
    case "P0001":
      return message ?? "That action is not allowed right now.";
    case "23505":
      return "That already exists.";
    case "23503":
      return "This item is linked to other records and can't be changed.";
    case "23514":
    case "22P02":
      return "Some of the values aren't valid. Please check the form.";
    case "42501":
    case "PGRST301":
      return "You don't have permission to do that.";
    case "PGRST116":
      return "We couldn't find that item. It may have been deleted.";
    default:
      console.error("[action] unexpected error", error);
      return "Something went wrong. Please try again.";
  }
}
