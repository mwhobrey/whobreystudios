import "server-only";

import { emailLayout, escapeHtml } from "@/lib/email/html";
import {
  renderProjectCreatedEmail,
  type ProjectIntakeEmailDetails,
} from "@/lib/email/templates/project-created-content";
import {
  adminProjectUrl,
  adminProjectsUrl,
  clientLoginUrl,
  projectPortalUrl,
} from "@/lib/email/urls";

export type EmailTemplatePayload = {
  title: string;
  body?: string | null;
  projectId?: string | null;
  projectType?: string | null;
  actorName?: string | null;
  quoteVersion?: number | null;
  paymentType?: "deposit" | "final" | null;
  amountLabel?: string | null;
  forAdmin?: boolean;
  /** Present on `project_created` rows. Intake values are escaped at render time. */
  intake?: ProjectIntakeEmailDetails | null;
};

function cta(href: string, label: string): string {
  return `<p style="margin:20px 0 0;">
    <a href="${escapeHtml(href)}" style="display:inline-block;background:#2EC4B6;color:#000000;font-weight:600;text-decoration:none;padding:12px 20px;border-radius:10px;">${escapeHtml(label)}</a>
  </p>`;
}

function projectLink(projectId: string | null | undefined, forAdmin: boolean): string {
  if (!projectId) return clientLoginUrl();
  return forAdmin ? adminProjectUrl(projectId) : projectPortalUrl(projectId);
}

export function renderEmailTemplate(
  templateKey: string,
  payload: EmailTemplatePayload,
  options?: { forAdmin?: boolean },
): { subject: string; html: string; text: string } {
  const forAdmin = options?.forAdmin ?? payload.forAdmin ?? false;
  if (templateKey === "project_created" && payload.intake) {
    const href = payload.projectId ? adminProjectUrl(payload.projectId) : adminProjectsUrl();
    return renderProjectCreatedEmail(payload.intake, href);
  }

  const title = payload.title;
  const body = payload.body?.trim() ?? "";
  const projectLabel = payload.projectType?.trim() || "your project";
  const href = projectLink(payload.projectId, forAdmin);

  const subjectPrefix =
    templateKey === "project_created"
      ? "New request"
      : templateKey === "quote_sent"
        ? "Quote ready"
        : templateKey === "quote_approved"
          ? "Quote approved"
          : templateKey === "quote_declined"
            ? "Quote declined"
            : templateKey === "payment_received"
              ? "Payment received"
              : templateKey === "message_posted"
                ? "New message"
                : templateKey === "file_uploaded"
                  ? "File uploaded"
                  : templateKey === "project_status_changed"
                    ? "Project update"
                    : "Project update";

  const subject = `${subjectPrefix} — ${projectLabel.replace(/[\r\n]+/g, " ")}`;

  const lines: string[] = [title];
  if (body) lines.push(body);
  if (payload.quoteVersion != null) lines.push(`Quote version: ${payload.quoteVersion}`);
  if (payload.paymentType) lines.push(`Payment: ${payload.paymentType}`);
  if (payload.amountLabel) lines.push(payload.amountLabel);

  const text = `${lines.join("\n\n")}\n\nOpen: ${href}`;

  const htmlBody = `<h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#f4f4f5;">${escapeHtml(title)}</h1>
${body ? `<p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:#d1d5db;">${escapeHtml(body)}</p>` : ""}
${payload.quoteVersion != null ? `<p style="margin:0;font-size:14px;color:#9ca3af;">Quote v${payload.quoteVersion}</p>` : ""}
${cta(href, forAdmin ? "View in admin" : "View project")}`;

  return {
    subject,
    html: emailLayout(htmlBody),
    text,
  };
}
