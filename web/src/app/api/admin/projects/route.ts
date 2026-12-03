import { NextResponse } from "next/server";
import { handleProjectsFeedList } from "@/lib/admin/projects-feed";
import { projectsFeedDeps } from "@/lib/data/projects-feed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Read-only feed of projects created after `since`. Token auth only — no session, no writes. */
export async function GET(request: Request) {
  const result = await handleProjectsFeedList(request, projectsFeedDeps);
  return NextResponse.json(result.body, {
    status: result.status,
    headers: result.headers,
  });
}
