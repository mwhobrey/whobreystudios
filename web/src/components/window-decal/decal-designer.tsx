"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from "react";
import { Copy, Download, Lock, LockOpen, RotateCcw, Upload } from "lucide-react";
import { AlertBanner } from "@/components/ui/alert-banner";
import { AppButton } from "@/components/ui/app-button";
import { DECAL_ACCENT } from "@/lib/window-decal/accent";
import { inchesToCm, initialDecalRect, fitExistingDecal, resizeAboutCenter, type DecalRect } from "@/lib/window-decal/geometry";
import { loadArtworkFromFile, type ColorLayer, type LoadedArtwork } from "@/lib/window-decal/load-artwork";
import { ROUTING_ASSUMPTION, routeProduction } from "@/lib/window-decal/production-routing";
import { buildProductionSpec, formatProductionSpecJson, formatProductionSpecText } from "@/lib/window-decal/spec";
import {
  VEHICLES,
  WINDOW_MEASUREMENT_NOTE,
  getVehicle,
  getVehicleWindow,
  type VehicleWindow,
} from "@/lib/window-decal/vehicles";
import { cx } from "@/lib/ui";
import { WindowStage } from "./window-stage";

const rootStyle = { "--decal-accent": DECAL_ACCENT } as CSSProperties;

function formatIn(value: number): string {
  return value.toFixed(2);
}

function WindowThumb({
  glass,
  selected,
}: {
  glass: VehicleWindow;
  selected: boolean;
}) {
  const maxW = 108;
  const maxH = 52;
  const scale = Math.min(maxW / glass.widthIn, maxH / glass.heightIn);
  const points = glass.outline.map((point) => `${point.x * 100},${point.y * 100}`).join(" ");
  return (
    <svg
      width={glass.widthIn * scale}
      height={glass.heightIn * scale}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="mx-auto"
    >
      <polygon
        points={points}
        fill={selected ? "rgba(54, 188, 175, 0.28)" : "rgba(255,255,255,0.04)"}
        stroke={DECAL_ACCENT}
        strokeWidth={selected ? 4 : 2}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DecalDesigner() {
  const initialVehicle = VEHICLES[0]!;
  const initialWindow = initialVehicle.windows[0]!;
  const [vehicleId, setVehicleId] = useState(initialVehicle.id);
  const [windowId, setWindowId] = useState(initialWindow.id);
  const [lockAspect, setLockAspect] = useState(true);
  const [artwork, setArtwork] = useState<LoadedArtwork | null>(null);
  const [decal, setDecal] = useState<DecalRect | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [copied, setCopied] = useState<"text" | "json" | null>(null);
  const [widthDraft, setWidthDraft] = useState<string | null>(null);
  const [heightDraft, setHeightDraft] = useState<string | null>(null);
  const live = useRef(true);
  const reading = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const vehicle = getVehicle(vehicleId) ?? initialVehicle;
  const selectedWindow = getVehicleWindow(vehicle, windowId) ?? vehicle.windows[0]!;
  const glass = { widthIn: selectedWindow.widthIn, heightIn: selectedWindow.heightIn };
  const route = artwork ? routeProduction(artwork.classification.kind) : null;

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  // Revoke blob URLs when the artwork is replaced and when the designer unmounts.
  useEffect(() => {
    return () => {
      artwork?.revoke();
    };
  }, [artwork]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function placeOn(next: VehicleWindow, current = decal) {
    if (!artwork) return;
    const box = { widthIn: next.widthIn, heightIn: next.heightIn };
    setDecal(current ? fitExistingDecal(box, current, lockAspect) : initialDecalRect(box, artwork.aspect));
    setWidthDraft(null);
    setHeightDraft(null);
  }

  function selectVehicle(nextId: string) {
    const next = getVehicle(nextId);
    if (!next) return;
    const nextWindow = getVehicleWindow(next, windowId) ?? next.windows[0]!;
    setVehicleId(next.id);
    setWindowId(nextWindow.id);
    placeOn(nextWindow);
  }

  function selectWindow(nextWindowId: string) {
    const nextWindow = getVehicleWindow(vehicle, nextWindowId);
    if (!nextWindow) return;
    setWindowId(nextWindow.id);
    placeOn(nextWindow);
  }

  async function acceptFile(file: File | undefined) {
    if (!file || reading.current) return;
    reading.current = true;
    setBusy(true);
    setError(null);
    setCopied(null);
    const result = await loadArtworkFromFile(file);
    reading.current = false;
    if (!live.current) {
      if (result.ok) result.artwork.revoke();
      return;
    }
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setArtwork(result.artwork);
    setDecal(initialDecalRect(glass, result.artwork.aspect));
    setWidthDraft(null);
    setHeightDraft(null);
  }

  function clearArtwork() {
    setArtwork(null);
    setDecal(null);
    setWidthDraft(null);
    setHeightDraft(null);
    setCopied(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function resetPlacement() {
    if (!artwork) return;
    setDecal(initialDecalRect(glass, artwork.aspect));
    setWidthDraft(null);
    setHeightDraft(null);
  }

  function commitSize(edited: "width" | "height", raw: string) {
    if (!decal) return;
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) return;
    setDecal(
      resizeAboutCenter({
        glass,
        decal,
        lockAspect,
        ...(edited === "width" ? { widthIn: value } : { heightIn: value }),
      }),
    );
  }

  function makeSpec() {
    if (!artwork || !decal) return null;
    return buildProductionSpec({
      generatedAt: new Date().toISOString(),
      sourceFileName: artwork.filename,
      vehicleId: vehicle.id,
      vehicleLabel: vehicle.label,
      vehicleClass: vehicle.classHint,
      windowId: selectedWindow.id,
      windowLabel: selectedWindow.label,
      glass,
      decal,
      colorKind: artwork.classification.kind,
      dominantColors: artwork.classification.dominantColors,
    });
  }

  async function copySpec(kind: "text" | "json") {
    const spec = makeSpec();
    if (!spec) return;
    const body = kind === "json" ? formatProductionSpecJson(spec) : formatProductionSpecText(spec);
    try {
      await navigator.clipboard.writeText(body);
      setCopied(kind);
      setError(null);
    } catch {
      setError("Couldn't copy automatically. Download the spec instead.");
    }
  }

  function downloadSpec(kind: "text" | "json") {
    const spec = makeSpec();
    if (!spec) return;
    const body = kind === "json" ? formatProductionSpecJson(spec) : formatProductionSpecText(spec);
    const blob = new Blob([body], { type: kind === "json" ? "application/json" : "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = kind === "json" ? "window-decal-spec.json" : "window-decal-spec.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  function downloadLayer(layer: ColorLayer, index: number) {
    const link = document.createElement("a");
    link.href = layer.objectUrl;
    link.download = `window-decal-layer-${index + 1}-${layer.hex.replace("#", "")}.png`;
    link.click();
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragOver(false);
    void acceptFile(event.dataTransfer.files[0]);
  }

  return (
    <div className="space-y-6" style={rootStyle}>
      <label
        className={cx(
          "ws-glass flex cursor-pointer flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-8 text-center transition",
          dragOver ? "border-[color:var(--decal-accent)]" : "border-[color:var(--border-strong)]",
        )}
        onDragEnter={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <span
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[color:var(--border-default)]"
          style={{ color: DECAL_ACCENT }}
        >
          <Upload className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="text-sm font-medium text-text-primary">
          {busy ? "Reading artwork…" : "Upload artwork"}
        </span>
        <span className="max-w-md text-sm text-text-muted">
          PNG, JPG, SVG, or WebP. Up to 10 MB and {6000}×{6000} pixels. The file stays in this
          browser — nothing is uploaded.
        </span>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg"
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void acceptFile(file);
          }}
        />
      </label>

      {error ? <AlertBanner tone="error">{error}</AlertBanner> : null}

      <section className="ws-glass rounded-2xl p-4 sm:p-6" aria-labelledby="vehicle-heading">
        <h2 id="vehicle-heading" className="text-lg font-semibold text-text-primary">
          Vehicle
        </h2>
        <p className="mt-1 text-sm text-text-muted">{vehicle.classHint}</p>
        <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Vehicle type">
          {VEHICLES.map((entry) => {
            const selected = entry.id === vehicle.id;
            return (
              <button
                key={entry.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => selectVehicle(entry.id)}
                className={cx(
                  "ws-focus-ring rounded-xl border px-3 py-2 text-sm font-medium transition",
                  selected
                    ? "text-[color:var(--brand-on-primary)]"
                    : "border-[color:var(--border-default)] text-text-secondary hover:border-[color:var(--border-strong)] hover:text-text-primary",
                )}
                style={
                  selected
                    ? { backgroundColor: DECAL_ACCENT, borderColor: DECAL_ACCENT }
                    : undefined
                }
              >
                {entry.label}
              </button>
            );
          })}
        </div>

        <h3 className="mt-6 text-sm font-semibold text-text-primary">Window</h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Window">
          {vehicle.windows.map((entry) => {
            const selected = entry.id === selectedWindow.id;
            return (
              <button
                key={entry.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => selectWindow(entry.id)}
                className={cx(
                  "ws-focus-ring rounded-xl border px-3 py-3 text-left transition",
                  selected
                    ? "border-[color:var(--decal-accent)]"
                    : "border-[color:var(--border-default)] hover:border-[color:var(--border-strong)]",
                )}
              >
                <WindowThumb glass={entry} selected={selected} />
                <span className="mt-2 block text-sm font-medium text-text-primary">{entry.label}</span>
                <span className="ws-mono mt-1 block text-[11px] text-text-faint">
                  {formatIn(entry.widthIn)} × {formatIn(entry.heightIn)} in
                </span>
              </button>
            );
          })}
        </div>
        {selectedWindow.note ? (
          <p className="mt-3 text-sm text-text-muted">{selectedWindow.note}</p>
        ) : null}
        <p className="mt-3 text-xs leading-relaxed text-text-faint">{WINDOW_MEASUREMENT_NOTE}</p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
        <section className="ws-glass rounded-2xl p-4 sm:p-5" aria-labelledby="stage-heading">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id="stage-heading" className="text-lg font-semibold text-text-primary">
              {selectedWindow.label}
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-sm text-text-secondary">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[color:var(--decal-accent)]"
                  checked={lockAspect}
                  onChange={(event) => setLockAspect(event.target.checked)}
                />
                {lockAspect ? (
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Lock aspect ratio
              </label>
              <AppButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetPlacement}
                disabled={!artwork}
                iconLeft={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Reset
              </AppButton>
            </div>
          </div>

          <WindowStage
            key={`${vehicle.id}:${selectedWindow.id}`}
            label={`${vehicle.label} ${selectedWindow.label}`}
            widthIn={selectedWindow.widthIn}
            heightIn={selectedWindow.heightIn}
            outline={selectedWindow.outline}
            decal={artwork ? decal : null}
            imageUrl={artwork?.objectUrl ?? null}
            lockAspect={lockAspect}
            onDecalChange={(next) => {
              setDecal(next);
              setWidthDraft(null);
              setHeightDraft(null);
            }}
          />

          <p className="mt-3 text-center text-sm text-text-muted">
            {decal && artwork ? (
              <>
                <span className="ws-mono text-text-primary">
                  {formatIn(decal.widthIn)} × {formatIn(decal.heightIn)} in
                </span>
                <span className="ws-mono text-text-faint">
                  {" "}
                  ({formatIn(inchesToCm(decal.widthIn))} × {formatIn(inchesToCm(decal.heightIn))} cm)
                </span>
              </>
            ) : (
              "Upload artwork, then drag it to position. Drag a handle to resize."
            )}
          </p>
          <p className="mt-1 text-center text-xs text-text-faint">
            Window opening {formatIn(selectedWindow.widthIn)} × {formatIn(selectedWindow.heightIn)} in,
            approximate. Arrow keys nudge a selected decal.
          </p>
        </section>

        <section className="ws-glass rounded-2xl p-4 sm:p-5" aria-labelledby="spec-heading">
          <h2 id="spec-heading" className="text-lg font-semibold text-text-primary">
            Production spec
          </h2>
          {decal && artwork ? (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-text-faint">
                  Width (in)
                  <input
                    className="ws-input mt-1"
                    inputMode="decimal"
                    value={widthDraft ?? formatIn(decal.widthIn)}
                    onFocus={() => setWidthDraft(formatIn(decal.widthIn))}
                    onChange={(event) => {
                      setWidthDraft(event.target.value);
                      commitSize("width", event.target.value);
                    }}
                    onBlur={() => setWidthDraft(null)}
                  />
                </label>
                <label className="block text-xs text-text-faint">
                  Height (in)
                  <input
                    className="ws-input mt-1"
                    inputMode="decimal"
                    value={heightDraft ?? formatIn(decal.heightIn)}
                    onFocus={() => setHeightDraft(formatIn(decal.heightIn))}
                    onChange={(event) => {
                      setHeightDraft(event.target.value);
                      commitSize("height", event.target.value);
                    }}
                    onBlur={() => setHeightDraft(null)}
                  />
                </label>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                <SpecRow label="Left" inches={decal.xIn} />
                <SpecRow label="Right" inches={glass.widthIn - (decal.xIn + decal.widthIn)} />
                <SpecRow label="Top" inches={decal.yIn} />
                <SpecRow label="Bottom" inches={glass.heightIn - (decal.yIn + decal.heightIn)} />
                <SpecRow
                  label="From center X"
                  inches={decal.xIn + decal.widthIn / 2 - glass.widthIn / 2}
                  hint="right +"
                />
                <SpecRow
                  label="From center Y"
                  inches={decal.yIn + decal.heightIn / 2 - glass.heightIn / 2}
                  hint="down +"
                />
              </dl>
              <div className="flex flex-wrap gap-2">
                <AppButton
                  type="button"
                  size="sm"
                  onClick={() => void copySpec("text")}
                  iconLeft={<Copy className="h-3.5 w-3.5" />}
                >
                  {copied === "text" ? "Copied" : "Copy text"}
                </AppButton>
                <AppButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void copySpec("json")}
                  iconLeft={<Copy className="h-3.5 w-3.5" />}
                >
                  {copied === "json" ? "Copied" : "Copy JSON"}
                </AppButton>
                <AppButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => downloadSpec("text")}
                  iconLeft={<Download className="h-3.5 w-3.5" />}
                >
                  Text
                </AppButton>
                <AppButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => downloadSpec("json")}
                  iconLeft={<Download className="h-3.5 w-3.5" />}
                >
                  JSON
                </AppButton>
              </div>
              <Link
                href="/projects/new"
                className="ws-focus-ring inline-flex text-sm font-medium text-[color:var(--decal-accent)] hover:underline"
              >
                Start a project with this spec
              </Link>
            </div>
          ) : (
            <p className="mt-3 text-sm text-text-muted">
              Window opening {formatIn(selectedWindow.widthIn)} × {formatIn(selectedWindow.heightIn)} in
              ({formatIn(inchesToCm(selectedWindow.widthIn))} × {formatIn(inchesToCm(selectedWindow.heightIn))} cm).
              Upload artwork to measure the decal.
            </p>
          )}
        </section>
      </div>

      {artwork && route ? (
        <section className="ws-glass rounded-2xl p-4 sm:p-6" aria-labelledby="color-heading">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="color-heading" className="text-lg font-semibold text-text-primary">
              Color check
            </h2>
            <span
              className={cx(
                "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                route.needsReview &&
                  "border-[color:var(--status-attention-ring)] bg-[color:var(--status-attention-bg)] text-[color:var(--status-attention-fg)]",
              )}
              style={
                route.needsReview
                  ? undefined
                  : { borderColor: DECAL_ACCENT, color: DECAL_ACCENT }
              }
            >
              {route.label}
            </span>
          </div>
          <p className="mt-2 text-sm text-text-muted">
            {artwork.classification.kind === "single"
              ? "One dominant color. The default production path is cut vinyl."
              : artwork.classification.kind === "multi"
                ? "More than one color. This is flagged for studio review, with a preview for each dominant color."
                : "No opaque pixels were found. This is flagged for studio review."}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-text-faint">{ROUTING_ASSUMPTION}</p>
          {artwork.classification.dominantColors.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-3">
              {artwork.classification.dominantColors.map((color) => (
                <li key={color.hex} className="flex items-center gap-2 text-sm text-text-secondary">
                  <span
                    className="h-5 w-5 rounded-md border border-white/20"
                    style={{ backgroundColor: color.hex }}
                    aria-hidden="true"
                  />
                  <span className="ws-mono text-xs">
                    {color.hex} {(color.share * 100).toFixed(1)}%
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {artwork.layers.length > 0 ? (
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-text-primary">Color-separated previews</h3>
              <p className="mt-1 text-sm text-text-muted">
                Each PNG keeps pixels nearest that color and clears the rest. These are review
                previews, not approved cut files.
              </p>
              {artwork.classification.dominantColors.length > artwork.layers.length ? (
                <p className="mt-1 text-xs text-text-faint">
                  Showing the {artwork.layers.length} strongest colors.
                </p>
              ) : null}
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {artwork.layers.map((layer, index) => (
                  <li
                    key={layer.objectUrl}
                    className="rounded-xl border border-[color:var(--border-default)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm text-text-secondary">
                        <span
                          className="h-4 w-4 rounded border border-white/20"
                          style={{ backgroundColor: layer.hex }}
                          aria-hidden="true"
                        />
                        <span className="ws-mono text-xs">{layer.hex}</span>
                      </span>
                      <button
                        type="button"
                        className="ws-focus-ring inline-flex items-center gap-1 text-xs font-medium text-[color:var(--decal-accent)]"
                        onClick={() => downloadLayer(layer, index)}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        PNG
                      </button>
                    </div>
                    {/* Layer previews are local blob URLs created in the browser. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={layer.objectUrl}
                      alt={`Separated layer ${layer.hex}`}
                      className="mt-3 max-h-40 w-full rounded-lg bg-[color:var(--surface-sunken)] object-contain"
                    />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-5">
            <AppButton type="button" variant="ghost" size="sm" onClick={clearArtwork}>
              Remove artwork
            </AppButton>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SpecRow({ label, inches, hint }: { label: string; inches: number; hint?: string }) {
  return (
    <div>
      <dt className="text-xs text-text-faint">
        {label}
        {hint ? <span className="text-text-faint"> ({hint})</span> : null}
      </dt>
      <dd className="ws-mono text-text-primary">
        {formatIn(inches)} in
        <span className="text-text-faint"> · {formatIn(inchesToCm(inches))} cm</span>
      </dd>
    </div>
  );
}
