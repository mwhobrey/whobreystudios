"use server";

import { isRedirectError } from "next/dist/client/components/redirect-error";
import { insertProject, parseCreateProjectFormData } from "@/lib/data/projects";
import { RETIRED_INTAKE_PROJECT_TYPE_MESSAGE } from "@/lib/project-intake/categories";

export type GuestRequestFormState = {
  error?: string;
  submitted?: boolean;
  contactEmail?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export async function guestRequestFormAction(
  _prev: GuestRequestFormState | undefined,
  formData: FormData,
): Promise<GuestRequestFormState> {
  const parsed = parseCreateProjectFormData(formData);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const retired = fieldErrors.projectType?.includes(RETIRED_INTAKE_PROJECT_TYPE_MESSAGE);
    return {
      error: retired
        ? RETIRED_INTAKE_PROJECT_TYPE_MESSAGE
        : "Fix the fields below and submit again.",
      fieldErrors,
    };
  }

  try {
    await insertProject(null, parsed.data);
    return {
      submitted: true,
      contactEmail: parsed.data.contactEmail,
    };
  } catch (e) {
    if (isRedirectError(e)) throw e;
    if (
      e instanceof Error &&
      (e.message === "INVALID_SERVICE_TYPE" || e.message === "RETIRED_INTAKE_CATEGORY")
    ) {
      return {
        error: "That project type is no longer available. Refresh the page and choose again.",
      };
    }
    console.error(e);
    return { error: "Could not save your request. Try again." };
  }
}
