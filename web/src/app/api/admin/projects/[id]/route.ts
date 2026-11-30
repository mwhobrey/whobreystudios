import { NextResponse } from "next/server";
import { handleProjectsFeedById } from "@/lib/admin/projects-feed";
import { projectsFeedDeps } from "@/lib/data/projects-feed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** Read one project. Token auth only — no session, no writes. */
export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await handleProjectsFeedById(request, id, projectsFeedDeps);
  return NextResponse.json(result.body, {
    status: result.status,
    headers: result.headers,
  });
}
