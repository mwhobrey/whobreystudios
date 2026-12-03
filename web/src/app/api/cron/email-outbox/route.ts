import { NextResponse } from "next/server";
import { cronRequestAuthorized } from "@/lib/auth/bearer-secret";
import { processEmailOutbox } from "@/lib/email/outbox";

export const runtime = "nodejs";

/**
 * Fail closed unless `Authorization: Bearer` matches `CRON_SECRET`.
 * Unset secret, missing header, and a wrong token all return 401.
 * Comparison hashes both sides, then uses `crypto.timingSafeEqual`.
 */
function verifyCronSecret(request: Request): boolean {
  return cronRequestAuthorized(request, process.env.CRON_SECRET);
}

function parseBatchSize(request: Request): number {
  const url = new URL(request.url);
  const raw = url.searchParams.get("batchSize");
  if (!raw) return 20;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return 20;
  return Math.min(n, 100);
}

async function handleCron(request: Request) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const batchSize = parseBatchSize(request);
  const result = await processEmailOutbox(batchSize);
  return NextResponse.json(result);
}

/** Manual / external triggers. Vercel Cron uses GET (see runbook §3.3). */
export async function POST(request: Request) {
  return handleCron(request);
}

export async function GET(request: Request) {
  return handleCron(request);
}
