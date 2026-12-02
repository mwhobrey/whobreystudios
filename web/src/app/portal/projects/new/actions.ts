"use server";

import { isRedirectError } from "next/dist/client/components/redirect-error";
import { requireRole } from "@/lib/auth";
import { insertProject, parseCreateProjectFormData } from "@/lib/data/projects";
import { RETIRED_INTAKE_PROJECT_TYPE_MESSAGE } from "@/lib/project-intake/categories";

export type CreateProjectFormState = {
  error?: string;
  projectId?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export async function createProjectFormAction(
  _prev: CreateProjectFormState | undefined,
  formData: FormData,
): Promise<CreateProjectFormState> {
  const user = await requireRole(["client"]);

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
    const project = await insertProject(user.id, parsed.data);
    return { projectId: project.id };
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
