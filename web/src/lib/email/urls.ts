import "server-only";

/**
 * Public origin for links in transactional email, including the admin project link.
 * `AUTH_URL` wins; `NEXTAUTH_URL` is the fallback. There is no `NEXT_PUBLIC_APP_URL`.
 * Production sets `AUTH_URL` to the live origin. The localhost value is only for local dev.
 */
export function getAppBaseUrl(): string {
  const url = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  return url.replace(/\/$/, "");
}

export function projectPortalUrl(projectId: string): string {
  return `${getAppBaseUrl()}/portal/projects/${projectId}`;
}

export function adminProjectUrl(projectId: string): string {
  return `${getAppBaseUrl()}/admin/projects/${projectId}`;
}

export function adminProjectsUrl(): string {
  return `${getAppBaseUrl()}/admin/projects`;
}

export function clientLoginUrl(): string {
  return `${getAppBaseUrl()}/login`;
}
