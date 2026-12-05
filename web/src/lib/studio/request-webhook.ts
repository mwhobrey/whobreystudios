import { after } from "next/server";
import { adminProjectUrl } from "@/lib/email/app-base-url";

/** Posted as `event` after a project request row is saved. */
export const STUDIO_REQUEST_WEBHOOK_EVENT = "project.created" as const;

/** Description/notes are trimmed, then cut to this many characters. */
export const STUDIO_REQUEST_DESCRIPTION_MAX = 2000;

const WEBHOOK_TIMEOUT_MS = 5000;

export type StudioRequestWebhookSource = {
  id: string;
  createdAt: Date | string;
  fullName?: string | null;
  contactEmail?: string | null;
  phone?: string | null;
  preferredContactMethod?: string | null;
  projectType?: string | null;
  deadline?: Date | string | null;
  notes?: string | null;
};

export type StudioRequestWebhookPayload = {
  event: typeof STUDIO_REQUEST_WEBHOOK_EVENT;
  id: string;
  adminUrl: string;
  createdAt: string | null;
  customerName: string | null;
  email: string | null;
  phone: string | null;
  preferredContact: string | null;
  service: string | null;
  budget: null;
  deadline: string | null;
  description: string | null;
};

export type StudioRequestWebhookSchedule = (task: () => Promise<void>) => void;

let rejectedUrlLogged = false;

/** Test hook. The invalid-URL warning is once per process. */
export function resetStudioRequestWebhookForTests(): void {
  rejectedUrlLogged = false;
}

/**
 * Schedule the studio ping for after the response is finished.
 * `schedule` defaults to `after()` so the serverless function stays alive
 * until the POST settles. Failures are logged and never thrown.
 */
export function scheduleStudioRequestWebhook(
  source: StudioRequestWebhookSource,
  schedule: StudioRequestWebhookSchedule = scheduleWithAfter,
): void {
  try {
    schedule(() => deliverStudioRequestWebhook(source));
  } catch (error) {
    logFailure(source.id, errorName(error));
  }
}

function scheduleWithAfter(task: () => Promise<void>): void {
  after(task);
}

/** POST the webhook. Resolves even when the env is unset, the URL is rejected, or the POST fails. */
export async function deliverStudioRequestWebhook(
  source: StudioRequestWebhookSource,
): Promise<void> {
  const requestId = source.id;
  try {
    const url = readEnv("STUDIO_REQUEST_WEBHOOK_URL");
    const secret = readEnv("STUDIO_REQUEST_WEBHOOK_SECRET");
    if (!url || !secret) return;

    const urlProblem = webhookUrlProblem(url);
    if (urlProblem) {
      logRejectedUrlOnce(urlProblem);
      return;
    }

    const payload = buildStudioRequestWebhookPayload(source);
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      redirect: "manual",
      cache: "no-store",
    });

    if (!response.ok) {
      logFailure(requestId, String(response.status));
    }
    await response.body?.cancel().catch(() => undefined);
  } catch (error) {
    logFailure(requestId, errorName(error));
  }
}

export function buildStudioRequestWebhookPayload(
  source: StudioRequestWebhookSource,
): StudioRequestWebhookPayload {
  return {
    event: STUDIO_REQUEST_WEBHOOK_EVENT,
    id: source.id,
    adminUrl: adminProjectUrl(source.id),
    createdAt: isoOrNull(source.createdAt),
    customerName: stringOrNull(source.fullName),
    email: stringOrNull(source.contactEmail),
    phone: stringOrNull(source.phone),
    preferredContact: stringOrNull(source.preferredContactMethod),
    service: stringOrNull(source.projectType),
    // Project has no budget column. The key stays so the shape is stable.
    budget: null,
    deadline: isoOrNull(source.deadline),
    description: descriptionFromNotes(source.notes),
  };
}

function readEnv(name: string): string | null {
  const value = process.env[name];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function webhookUrlProblem(raw: string): "url must be https" | "url is invalid" | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "url is invalid";
  }
  if (url.protocol === "https:") return null;
  const localhost =
    url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "::1";
  if (url.protocol === "http:" && process.env.NODE_ENV === "development" && localhost) {
    return null;
  }
  return "url must be https";
}

function logRejectedUrlOnce(reason: "url must be https" | "url is invalid"): void {
  if (rejectedUrlLogged) return;
  rejectedUrlLogged = true;
  console.error(`[studio-request-webhook] skipped: ${reason}`);
}

function logFailure(requestId: string, reason: string): void {
  console.error("[studio-request-webhook] failed", { requestId, reason });
}

function errorName(error: unknown): string {
  if (error instanceof Error && error.name.trim() !== "") return error.name;
  return "Error";
}

function stringOrNull(value: string | null | undefined): string | null {
  return typeof value === "string" ? value : null;
}

function descriptionFromNotes(notes: string | null | undefined): string | null {
  if (typeof notes !== "string") return null;
  const trimmed = notes.trim();
  if (trimmed === "") return null;
  if (trimmed.length <= STUDIO_REQUEST_DESCRIPTION_MAX) return trimmed;
  return trimmed.slice(0, STUDIO_REQUEST_DESCRIPTION_MAX);
}

function isoOrNull(value: Date | string | null | undefined): string | null {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}
