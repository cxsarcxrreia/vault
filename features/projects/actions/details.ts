"use server";

import { z } from "zod";
import { ActionError, type ActionResult } from "@/lib/actions/result";
import { check, getProjectContext, parseForm, revalidateProject, runAction, uuidSchema } from "./context";

const dateOrEmpty = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .or(z.literal(""))
  .transform((value) => value || null);

const planSchema = z.object({
  projectId: uuidSchema,
  budget: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : Number(value.replace(",", "."))))
    .refine((value) => value === null || (Number.isFinite(value) && value >= 0), "Budget must be 0 or more."),
  startsOn: dateOrEmpty,
  endsOn: dateOrEmpty
});

/** Budget and dates: the inputs the budget panel compares income against. */
export async function updateProjectPlan(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(
      planSchema,
      {
        projectId: formData.get("projectId"),
        budget: String(formData.get("budget") ?? ""),
        startsOn: String(formData.get("startsOn") ?? ""),
        endsOn: String(formData.get("endsOn") ?? "")
      },
      "Check the budget (a number of 0 or more) and the dates."
    );

    if (data.startsOn && data.endsOn && data.endsOn < data.startsOn) {
      throw new ActionError("The end date can't be before the start date.");
    }

    const { supabase } = await getProjectContext(data.projectId, { editable: true });
    const { error } = await supabase
      .from("projects")
      .update({ budget: data.budget, starts_on: data.startsOn, ends_on: data.endsOn })
      .eq("id", data.projectId);

    check(error);
    revalidateProject(data.projectId, { portalList: true });
    return "Budget and dates saved.";
  });
}
