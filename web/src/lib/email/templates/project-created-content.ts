import { emailLayout, escapeHtml } from "@/lib/email/html";

const NOTES_MAX = 20_000;
const FILES_MAX = 100;

const PREFERRED_CONTACT_LABELS: Record<string, string> = {
  email: "Email",
  phone: "Phone call",
  sms: "Text / SMS",
  other: "Other",
};

export type ProjectIntakeEmailDetails = {
  fullName: string;
  businessName: string | null;
  contactEmail: string;
  phone: string;
  preferredContactMethod: string;
  projectType: string;
  serviceTypeName: string | null;
  deadline: string | null;
  notes: string | null;
  files: { filename: string }[];
};

export function parseIntakeDetails(raw: unknown): ProjectIntakeEmailDetails | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.fullName !== "string") return null;
  if (typeof record.contactEmail !== "string") return null;
  if (typeof record.phone !== "string") return null;
  if (typeof record.preferredContactMethod !== "string") return null;
  if (typeof record.projectType !== "string") return null;

  const files = Array.isArray(record.files)
    ? record.files.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const filename = (item as { filename?: unknown }).filename;
        return typeof filename === "string" ? [{ filename }] : [];
      })
    : [];

  return {
    fullName: record.fullName,
    businessName: typeof record.businessName === "string" ? record.businessName : null,
    contactEmail: record.contactEmail,
    phone: record.phone,
    preferredContactMethod: record.preferredContactMethod,
    projectType: record.projectType,
    serviceTypeName: typeof record.serviceTypeName === "string" ? record.serviceTypeName : null,
    deadline: typeof record.deadline === "string" ? record.deadline : null,
    notes: typeof record.notes === "string" ? record.notes : null,
    files,
  };
}

function oneLine(value: string): string {
  return value.replace(/[\r\n\u0000-\u001F\u007F]+/g, " ").trim();
}

function display(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : "(not provided)";
}

function preferredContactLabel(value: string): string {
  return PREFERRED_CONTACT_LABELS[value] ?? value;
}

function boundedNotes(notes: string | null): { text: string; truncated: boolean } {
  const raw = notes?.trim() ?? "";
  if (!raw) return { text: "(not provided)", truncated: false };
  if (raw.length <= NOTES_MAX) return { text: raw, truncated: false };
  return { text: raw.slice(0, NOTES_MAX), truncated: true };
}

function htmlBlock(value: string): string {
  return escapeHtml(value).replaceAll("\n", "<br>");
}

/**
 * Owner notification for a new project request.
 * Every intake value is HTML-escaped. `text` is the plain-text alternative.
 */
export function renderProjectCreatedEmail(
  intake: ProjectIntakeEmailDetails,
  adminUrl: string,
): { subject: string; html: string; text: string } {
  const name = display(intake.fullName);
  const business = display(intake.businessName);
  const email = display(intake.contactEmail);
  const phone = display(intake.phone);
  const preferred = display(preferredContactLabel(intake.preferredContactMethod));
  const service = display(intake.serviceTypeName ?? intake.projectType);
  const type = display(intake.projectType);
  const deadline = display(intake.deadline);
  const notes = boundedNotes(intake.notes);
  const filenames = intake.files
    .map((file) => file.filename.trim())
    .filter((filename) => filename.length > 0);
  const shownFiles = filenames.slice(0, FILES_MAX);
  const hiddenFileCount = filenames.length - shownFiles.length;

  const subject = `New request — ${oneLine(name)} — ${oneLine(type)}`;

  const fileText =
    shownFiles.length === 0
      ? "Files: none"
      : [
          `Files (${filenames.length}):`,
          ...shownFiles.map((filename) => `- ${filename}`),
          hiddenFileCount > 0 ? `- (${hiddenFileCount} more)` : null,
        ]
          .filter((line): line is string => line != null)
          .join("\n");

  const fileHtml =
    shownFiles.length === 0
      ? `<p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:#d1d5db;">Files: none</p>`
      : `<p style="margin:0 0 4px;font-size:14px;line-height:1.5;color:#d1d5db;">Files (${filenames.length}):</p>
<ul style="margin:0 0 8px;padding-left:18px;font-size:14px;line-height:1.5;color:#d1d5db;">
${shownFiles.map((filename) => `<li>${escapeHtml(filename)}</li>`).join("\n")}
${hiddenFileCount > 0 ? `<li>(${hiddenFileCount} more)</li>` : ""}
</ul>`;

  const rows: Array<[string, string]> = [
    ["Name", name],
    ["Business", business],
    ["Email", email],
    ["Phone", phone],
    ["Preferred contact", preferred],
    ["Service", service],
    ["Type", type],
    ["Deadline", deadline],
  ];

  const htmlRows = rows
    .map(
      ([label, value]) =>
        `<p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:#d1d5db;"><strong style="color:#f4f4f5;">${escapeHtml(label)}:</strong> ${htmlBlock(value)}</p>`,
    )
    .join("\n");

  const notesHtml = `<p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:#d1d5db;"><strong style="color:#f4f4f5;">Notes:</strong><br>${htmlBlock(notes.text)}${notes.truncated ? "<br>(truncated)" : ""}</p>`;

  const htmlInner = `<h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#f4f4f5;">New project request</h1>
${htmlRows}
${notesHtml}
${fileHtml}
<p style="margin:20px 0 0;">
  <a href="${escapeHtml(adminUrl)}" style="display:inline-block;background:#2EC4B6;color:#000000;font-weight:600;text-decoration:none;padding:12px 20px;border-radius:10px;">View in admin</a>
</p>`;

  const text = [
    "New project request",
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    `Notes:\n${notes.text}${notes.truncated ? "\n(truncated)" : ""}`,
    "",
    fileText,
    "",
    `Open in admin: ${adminUrl}`,
  ].join("\n");

  return {
    subject,
    html: emailLayout(htmlInner),
    text,
  };
}
