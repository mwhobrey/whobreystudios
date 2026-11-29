import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { MarketingHeader } from "@/components/marketing/marketing-header";
import { DecalDesigner } from "@/components/window-decal/decal-designer";
import { getAppUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Window decal designer",
  description:
    "Place artwork on a representative vehicle window and get production size, placement, and a cut-vinyl color check. The file stays in your browser.",
  alternates: { canonical: "/tools/window-decal" },
};

export default async function WindowDecalPage() {
  const user = await getAppUser();
  const signedInHref =
    user?.role === "admin" ? "/admin" : user?.role === "client" ? "/portal" : null;
  const signedInLabel =
    user?.role === "admin"
      ? "Open admin"
      : user?.role === "client"
        ? "Open your projects"
        : null;

  return (
    <div className="relative isolate min-h-screen overflow-x-hidden">
      <div aria-hidden="true" className="ws-mesh" />

      <MarketingHeader signedInHref={signedInHref} signedInLabel={signedInLabel} />

      <main className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-24">
        <Link
          href="/"
          className="ws-focus-ring inline-flex items-center gap-1.5 rounded text-sm text-text-muted hover:text-text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Home
        </Link>

        <div className="mt-8">
          <p className="ws-eyebrow text-text-faint">Tools</p>
          <h1 className="ws-display mt-2 text-3xl tracking-tight text-text-primary sm:text-4xl">
            Window decal designer
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-text-muted sm:text-base">
            Upload artwork, choose a vehicle window, and read the production size and placement.
            Single-color files are prepared as cut vinyl. The image never leaves this browser.
          </p>
        </div>

        <div className="mt-8">
          <DecalDesigner />
        </div>
      </main>

      <footer className="relative z-10 border-t border-[color:var(--border-subtle)]">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-8 text-xs text-text-faint sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Wordmark variant="monogram" size="sm" />
            <span className="ws-mono uppercase tracking-[0.22em]">© Whobrey Studios</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/services#vinyl-decals" className="ws-focus-ring ws-mono uppercase tracking-[0.22em] hover:text-text-muted">
              Vinyl decals
            </Link>
            <Link href="/projects/new" className="ws-focus-ring ws-mono uppercase tracking-[0.22em] hover:text-text-muted">
              New project
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
