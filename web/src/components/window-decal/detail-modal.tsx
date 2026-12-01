"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { intakeDetailsHref } from "@/lib/project-intake/categories";

type Props = {
  open: boolean;
  referenceReady: boolean;
  onClose: () => void;
};

export function DetailModal({ open, referenceReady, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const nodes = dialogRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        className="absolute inset-0 bg-black/60"
        aria-label="Keep editing"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-dialog-title"
        aria-describedby="detail-dialog-body"
        tabIndex={-1}
        className="ws-panel relative w-full max-w-md rounded-2xl p-5 outline-none"
      >
        <h2 id="detail-dialog-title" className="text-lg font-semibold text-text-primary">
          This design needs a custom quote
        </h2>
        <div id="detail-dialog-body" className="mt-2 space-y-2 text-sm text-text-secondary">
          <p>This design is too detailed for a cut vinyl decal. Photos and complex artwork need a custom quote.</p>
          <p>
            {referenceReady
              ? "If you are signed in, a smaller copy of this image is added on the project form. If you do not see it, attach the image there."
              : "Attach the image on the project form."}
          </p>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href={intakeDetailsHref("vinyl")}
            className="ws-focus-ring inline-flex items-center justify-center rounded-lg bg-[color:var(--brand-primary)] px-4 py-2 text-sm font-medium text-[color:var(--brand-on-primary)]"
          >
            Start Project
          </Link>
          <button
            type="button"
            className="ws-focus-ring rounded-lg border border-[color:var(--border-default)] px-4 py-2 text-sm font-medium text-text-secondary"
            onClick={onClose}
          >
            Keep editing
          </button>
        </div>
      </div>
    </div>
  );
}
