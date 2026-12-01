"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type DragEvent } from "react";
import { AlignCenterHorizontal, AlignCenterVertical, Copy, Crosshair, Download, Lock, LockOpen, RotateCcw, Upload } from "lucide-react";
import { AlertBanner } from "@/components/ui/alert-banner";
import { AppButton } from "@/components/ui/app-button";
import { DECAL_ACCENT } from "@/lib/window-decal/accent";
import { inchesToCm, initialDecalRect, fillWindowDecal, resizeAboutCenter, centerDecal, decalOverhangs, type DecalAlign, type DecalRect } from "@/lib/window-decal/geometry";
import { DECAL_LIMITS, productionLimitMessage } from "@/lib/window-decal/limits";
import {
  CLASS_DEFAULT_NOTE,
  EMPTY_OPENING,
  NO_VERIFIED_SIZE_NOTE,
  VERIFIED_GLASS,
  editOpening,
  fieldsFromVerified,
  glassWindowLabel,
  matchVerifiedGlass,
  openingAfterDecode,
  resolveOpeningSize,
  type GlassEntry,
  type OpeningFields,
} from "@/lib/window-decal/glass-data";
import { validateVin } from "@/lib/window-decal/vin";
import { decodeVinWithVpic } from "@/lib/window-decal/vpic";
import { DEFAULT_KEY_TOLERANCE, removeCornerBackground } from "@/lib/window-decal/background-key";
import { loadArtworkFromFile, type ColorLayer, type LoadedArtwork } from "@/lib/window-decal/load-artwork";
import { ORACAL_651_SWATCHES, swatchRgb } from "@/lib/window-decal/oracal-651";
import { assessDecalDetail, downsampleLongEdge } from "@/lib/window-decal/detail";
import { jpegDataUrl, artworkFromPixels, pixelsFromUrl } from "@/lib/window-decal/raster";
import { REFERENCE_MAX_CHARS, writeStashedReference } from "@/lib/window-decal/reference-stash";
import { recolorToVinyl } from "@/lib/window-decal/recolor";
import { ROUTING_ASSUMPTION, routeProduction } from "@/lib/window-decal/production-routing";
import { buildProductionSpec, formatProductionSpecJson, formatProductionSpecText } from "@/lib/window-decal/spec";
import {
  VEHICLES,
  getVehicle,
  getVehicleWindow,
  type VehicleWindow,
} from "@/lib/window-decal/vehicles";
import { cx } from "@/lib/ui";
import { DetailModal } from "./detail-modal";
import { WindowStage } from "./window-stage";

const rootStyle = { "--decal-accent": DECAL_ACCENT } as CSSProperties;

type VinLookup =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "invalid"; message: string }
  | { status: "error"; message: string }
  | {
      status: "ready";
      year: string;
      make: string;
      model: string;
      bodyClass: string;
      matches: GlassEntry[];
      warning: string | null;
    };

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
  const [baseArtwork, setBaseArtwork] = useState<LoadedArtwork | null>(null);
  const [keyTolerance, setKeyTolerance] = useState(DEFAULT_KEY_TOLERANCE);
  const [removingBackground, setRemovingBackground] = useState(false);
  const [vinylCode, setVinylCode] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [referenceReady, setReferenceReady] = useState(false);
  const closeDetail = useCallback(() => setDetailOpen(false), []);
  const [decal, setDecal] = useState<DecalRect | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [copied, setCopied] = useState<"text" | "json" | null>(null);
  const [widthDraft, setWidthDraft] = useState<string | null>(null);
  const [heightDraft, setHeightDraft] = useState<string | null>(null);
  const live = useRef(true);
  const reading = useRef(false);
  const detailRequest = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const artworkRef = useRef<LoadedArtwork | null>(null);
  const baseRef = useRef<LoadedArtwork | null>(null);
  const colorBaseRef = useRef<LoadedArtwork | null>(null);
  useEffect(() => {
    artworkRef.current = artwork;
    baseRef.current = baseArtwork;
  }, [artwork, baseArtwork]);
  const stageRef = useRef<HTMLElement>(null);
  const [vinInput, setVinInput] = useState("");
  const [vinLookup, setVinLookup] = useState<VinLookup>({ status: "idle" });
  const [opening, setOpening] = useState<OpeningFields>(EMPTY_OPENING);

  const vehicle = getVehicle(vehicleId) ?? initialVehicle;
  const selectedWindow = getVehicleWindow(vehicle, windowId) ?? vehicle.windows[0]!;
  const resolved = resolveOpeningSize(opening, selectedWindow);
  const glass = { widthIn: resolved.widthIn, heightIn: resolved.heightIn };
  const dimensionSource =
    resolved.kind === "verified"
      ? `Verified source · ${opening.source}${opening.partNumber ? ` · ${opening.partNumber}` : ""}`
      : resolved.kind === "typed"
        ? "Size you entered"
        : "Typical class size";
  const route = artwork ? routeProduction(artwork.classification.kind) : null;

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      const shown = artworkRef.current;
      const base = baseRef.current;
      shown?.revoke();
      const colorBase = colorBaseRef.current;
      if (colorBase && colorBase !== shown && colorBase !== base) colorBase.revoke();
      if (base && base !== shown) base.revoke();
    };
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function selectVehicle(nextId: string) {
    const next = getVehicle(nextId);
    if (!next) return;
    const nextWindow = getVehicleWindow(next, windowId) ?? next.windows[0]!;
    setVehicleId(next.id);
    setWindowId(nextWindow.id);
  }

  function selectWindow(nextWindowId: string) {
    const nextWindow = getVehicleWindow(vehicle, nextWindowId);
    if (!nextWindow) return;
    setWindowId(nextWindow.id);
  }

  function chooseVerified(entry: GlassEntry) {
    const next = fieldsFromVerified(entry);
    setOpening(next);
    setError(
      productionLimitMessage(entry.widthIn, entry.heightIn, {
        widthIn: Number(next.widthIn),
        heightIn: Number(next.heightIn),
      }),
    );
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
    const previous = artworkRef.current;
    const previousBase = baseRef.current;
    if (previous) previous.revoke();
    if (previousBase && previousBase !== previous) previousBase.revoke();
    setBaseArtwork(result.artwork);
    colorBaseRef.current = result.artwork;
    setArtwork(result.artwork);
    setVinylCode(null);
    setDetailOpen(false);
    setDecal(glass ? initialDecalRect(glass, result.artwork.aspect) : null);
    setWidthDraft(null);
    setHeightDraft(null);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => {
        stageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    const request = detailRequest.current + 1;
    detailRequest.current = request;
    void reviewDetail(result.artwork, request);
  }

  async function reviewDetail(artwork: LoadedArtwork, request: number) {
    try {
      const pixels = await pixelsFromUrl(artwork.objectUrl);
      if (!live.current || detailRequest.current !== request) return;
      const sampled = downsampleLongEdge(pixels.data, pixels.width, pixels.height);
      const assessment = assessDecalDetail(sampled.data, sampled.width, sampled.height);
      if (!assessment.tooDetailed) {
        setDetailOpen(false);
        return;
      }
      const dataUrl = jpegDataUrl(pixels.data, pixels.width, pixels.height, REFERENCE_MAX_CHARS);
      const stored = dataUrl
        ? writeStashedReference({ filename: "window-decal-reference.jpg", dataUrl })
        : false;
      if (!live.current || detailRequest.current !== request) return;
      setReferenceReady(stored);
      setDetailOpen(true);
    } catch {
      // A failed read leaves the designer usable. The customer can still edit.
    }
  }

  async function lookupVin() {
    const parsed = validateVin(vinInput);
    if (!parsed.ok) {
      setVinLookup({ status: "invalid", message: parsed.message });
      return;
    }
    setVinLookup({ status: "loading" });
    const decoded = await decodeVinWithVpic(parsed.vin);
    if (!live.current) return;
    if (!decoded.ok) {
      setVinLookup({ status: "error", message: decoded.message });
      return;
    }
    const { vehicle: decodedVehicle } = decoded;
    const matches = matchVerifiedGlass(VERIFIED_GLASS, {
      year: decodedVehicle.year,
      make: decodedVehicle.make,
      model: decodedVehicle.model,
      body: decodedVehicle.bodyClass,
    });
    const warning =
      decodedVehicle.errorText && !decodedVehicle.errorText.startsWith("0 ")
        ? decodedVehicle.errorText
        : null;
    setOpening((current) => openingAfterDecode(current, matches));
    setVinLookup({
      status: "ready",
      year: decodedVehicle.year,
      make: decodedVehicle.make,
      model: decodedVehicle.model,
      bodyClass: decodedVehicle.bodyClass,
      matches,
      warning,
    });
  }

  function clearArtwork() {
    const shown = artworkRef.current;
    const base = baseRef.current;
    const colorBase = colorBaseRef.current;
    shown?.revoke();
    if (colorBase && colorBase !== shown && colorBase !== base) colorBase.revoke();
    if (base && base !== shown) base.revoke();
    colorBaseRef.current = null;
    setArtwork(null);
    setBaseArtwork(null);
    setVinylCode(null);
    setDecal(null);
    setWidthDraft(null);
    setHeightDraft(null);
    setCopied(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function resetPlacement() {
    if (!artwork || !glass) return;
    setDecal(initialDecalRect(glass, artwork.aspect));
    setWidthDraft(null);
    setHeightDraft(null);
  }

  function alignDecal(align: DecalAlign) {
    if (!decal) return;
    setDecal(centerDecal(glass, decal, align));
  }

  async function paintFrom(source: LoadedArtwork, pixels: Uint8ClampedArray, width: number, height: number) {
    const next = await artworkFromPixels(source, pixels, width, height);
    const shown = artworkRef.current;
    if (shown && shown !== source && shown !== baseRef.current) shown.revoke();
    setArtwork(next);
    return next;
  }

  async function removeBackground() {
    const source = baseRef.current;
    if (!source || removingBackground) return;
    setRemovingBackground(true);
    setError(null);
    try {
      const raster = await pixelsFromUrl(source.objectUrl);
      const keyed = removeCornerBackground(raster.data, raster.width, raster.height, keyTolerance);
      const next = await paintFrom(source, keyed, raster.width, raster.height);
      const previousCutout = colorBaseRef.current;
      if (previousCutout && previousCutout !== source) previousCutout.revoke();
      colorBaseRef.current = next;
      setVinylCode(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't remove the background.");
    } finally {
      setRemovingBackground(false);
    }
  }

  function restoreOriginalArtwork() {
    const base = baseRef.current;
    if (!base) return;
    const shown = artworkRef.current;
    const colorBase = colorBaseRef.current;
    if (shown && shown !== base) shown.revoke();
    if (colorBase && colorBase !== base && colorBase !== shown) colorBase.revoke();
    colorBaseRef.current = base;
    setArtwork(base);
    setVinylCode(null);
  }

  function restoreOriginalColors() {
    const colorBase = colorBaseRef.current ?? baseRef.current;
    if (!colorBase) return;
    const shown = artworkRef.current;
    if (shown && shown !== colorBase && shown !== baseRef.current) shown.revoke();
    setArtwork(colorBase);
    setVinylCode(null);
  }

  async function applyVinyl(code: string) {
    const source = colorBaseRef.current ?? baseRef.current;
    if (!source || removingBackground) return;
    const swatch = ORACAL_651_SWATCHES.find((entry) => entry.code === code);
    if (!swatch) return;
    setRemovingBackground(true);
    setError(null);
    try {
      const raster = await pixelsFromUrl(source.objectUrl);
      const painted = recolorToVinyl(raster.data, swatchRgb(swatch));
      await paintFrom(source, painted, raster.width, raster.height);
      setVinylCode(code);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't recolor the artwork.");
    } finally {
      setRemovingBackground(false);
    }
  }

  function applySize(requestedWidth: number, requestedHeight: number, next: DecalRect) {
    setDecal(next);
    setError(productionLimitMessage(requestedWidth, requestedHeight, next));
  }

  function commitSize(edited: "width" | "height", raw: string) {
    if (!decal || !glass) return;
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) return;
    const requestedWidth = edited === "width" ? value : decal.widthIn;
    const requestedHeight = edited === "height" ? value : decal.heightIn;
    let intendedWidth = requestedWidth;
    let intendedHeight = requestedHeight;
    if (lockAspect && decal.heightIn > 0) {
      const aspect = decal.widthIn / decal.heightIn;
      if (edited === "width") intendedHeight = value / aspect;
      else intendedWidth = value * aspect;
    }
    applySize(
      intendedWidth,
      intendedHeight,
      resizeAboutCenter({
        glass,
        decal,
        lockAspect,
        ...(edited === "width" ? { widthIn: value } : { heightIn: value }),
      }),
    );
  }

  function makeSpec() {
    if (!artwork || !decal || !glass) return null;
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
      dimensionSource,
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

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    void acceptFile(event.dataTransfer.files[0]);
  }

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden" style={rootStyle}>
      <div
        className={cx(
          "ws-glass flex items-center gap-3 rounded-2xl border border-dashed px-3 py-2",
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
        <input
          ref={fileRef}
          id="decal-file"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg"
          aria-label="Upload decal artwork. PNG, JPG, SVG, or WebP, up to 10 megabytes."
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void acceptFile(file);
          }}
        />
        {artwork ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={artwork.objectUrl}
              alt=""
              className="h-12 w-12 shrink-0 rounded-lg bg-[color:var(--surface-sunken)] object-contain"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text-primary">{artwork.filename}</p>
              <p className="text-xs text-text-faint">Uploaded. The file stays in this browser.</p>
            </div>
            <button
              type="button"
              aria-label={`Replace ${artwork.filename}`}
              className="ws-focus-ring rounded-lg px-2 py-1 text-sm font-medium text-[color:var(--decal-accent)]"
              onClick={() => fileRef.current?.click()}
            >
              Replace
            </button>
            <button
              type="button"
              aria-label={`Remove ${artwork.filename}`}
              className="ws-focus-ring rounded-lg px-2 py-1 text-sm font-medium text-text-muted hover:text-text-primary"
              onClick={clearArtwork}
            >
              Remove
            </button>
          </>
        ) : (
          <button
            type="button"
            aria-label="Upload artwork. PNG, JPG, SVG, or WebP, up to 10 megabytes."
            className="ws-focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-xl py-1 text-left"
            onClick={() => fileRef.current?.click()}
          >
            <span
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[color:var(--border-default)]"
              style={{ color: DECAL_ACCENT }}
            >
              <Upload className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-text-primary">
                {busy ? "Reading artwork…" : "Upload artwork"}
              </span>
              <span className="block truncate text-xs text-text-muted">
                PNG, JPG, SVG, or WebP. Up to 10 MB. Nothing is uploaded to a server.
              </span>
            </span>
          </button>
        )}
      </div>

      {error ? <AlertBanner tone="error">{error}</AlertBanner> : null}

      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-2">
      <section className="ws-glass min-w-0 rounded-2xl p-4 sm:p-6 lg:col-start-1" aria-labelledby="vehicle-heading">
        <h2 id="vehicle-heading" className="text-lg font-semibold text-text-primary">
          Vehicle
        </h2>
        <p className="mt-1 text-sm text-text-muted">{vehicle.classHint}</p>
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            void lookupVin();
          }}
        >
          <label className="block min-w-0 flex-1 text-xs text-text-faint">
            VIN, optional
            <input
              value={vinInput}
              onChange={(event) => setVinInput(event.target.value.toUpperCase())}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={20}
              inputMode="text"
              placeholder="17 characters"
              aria-invalid={vinLookup.status === "invalid"}
              aria-describedby={
                vinLookup.status === "invalid" || vinLookup.status === "error"
                  ? "vin-note vin-error"
                  : "vin-note"
              }
              className="ws-input ws-focus-ring mt-1 w-full min-w-0 font-mono uppercase"
            />
          </label>
          <button
            type="submit"
            aria-label="Look up this VIN"
            className="ws-focus-ring shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-[color:var(--brand-on-primary)]"
            style={{ backgroundColor: DECAL_ACCENT }}
            disabled={vinLookup.status === "loading"}
          >
            {vinLookup.status === "loading" ? "Looking up…" : "Look up VIN"}
          </button>
        </form>
        <p id="vin-note" className="mt-2 text-xs leading-relaxed text-text-faint">
          Optional. A VIN looks up the year, make, and model. Window sizes still need a check on the vehicle.
        </p>
        {vinLookup.status === "invalid" || vinLookup.status === "error" ? (
          <p id="vin-error" role="alert" className="mt-2 text-sm font-medium text-[color:var(--status-danger-fg)]">
            {vinLookup.message}
          </p>
        ) : vinLookup.status === "ready" ? (
          <p className="mt-2 text-sm text-text-primary" role="status">
            {vinLookup.year} {vinLookup.make} {vinLookup.model}
            {vinLookup.bodyClass ? ` · ${vinLookup.bodyClass}` : ""}
            {vinLookup.warning ? ` ${vinLookup.warning}` : ""}
          </p>
        ) : null}
        {vinLookup.status === "ready" && vinLookup.matches.length === 0 ? (
          <p className="mt-2 text-sm text-text-primary" role="status">
            {NO_VERIFIED_SIZE_NOTE}
          </p>
        ) : null}
        {vinLookup.status === "ready" && vinLookup.matches.length > 0 ? (
          <div className="mt-3">
            <p className="text-sm font-medium text-text-primary">Verified windows</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {vinLookup.matches.map((entry) => (
                <button
                  key={`${entry.window}-${entry.partNumber ?? entry.source}`}
                  type="button"
                  className="ws-focus-ring rounded-lg border border-[color:var(--border-default)] px-3 py-2 text-left text-sm"
                  onClick={() => chooseVerified(entry)}
                >
                  {glassWindowLabel(entry.window)}
                  <span className="mt-1 block text-xs text-text-faint">
                    {entry.widthIn} × {entry.heightIn} in
                    {entry.partNumber ? ` · ${entry.partNumber}` : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="block min-w-0 text-xs text-text-faint">
            <span className="flex flex-wrap items-center gap-1.5">
              Opening width (in)
              <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-text-faint">
                Optional
              </span>
            </span>
            <input
              className="ws-input ws-focus-ring mt-1 w-full min-w-0"
              aria-label="Opening width in inches, optional"
              inputMode="decimal"
              placeholder={formatIn(selectedWindow.widthIn)}
              value={opening.widthIn}
              onChange={(event) => setOpening(editOpening(opening, "widthIn", event.target.value))}
            />
          </label>
          <label className="block min-w-0 text-xs text-text-faint">
            <span className="flex flex-wrap items-center gap-1.5">
              Opening height (in)
              <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-text-faint">
                Optional
              </span>
            </span>
            <input
              className="ws-input ws-focus-ring mt-1 w-full min-w-0"
              aria-label="Opening height in inches, optional"
              inputMode="decimal"
              placeholder={formatIn(selectedWindow.heightIn)}
              value={opening.heightIn}
              onChange={(event) => setOpening(editOpening(opening, "heightIn", event.target.value))}
            />
          </label>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-text-muted">
          {resolved.kind === "verified"
            ? `Verified source: ${opening.source}${opening.partNumber ? `. Part ${opening.partNumber}.` : "."} You can change these if you want.`
            : resolved.kind === "typed"
              ? "Using the size you entered."
              : CLASS_DEFAULT_NOTE}
        </p>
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
              </button>
            );
          })}
        </div>
        {selectedWindow.note ? (
          <p className="mt-3 text-sm text-text-muted">{selectedWindow.note}</p>
        ) : null}
        <p className="mt-3 text-xs leading-relaxed text-text-faint">
          The outline is a typical shape for this class. Type a size, or pick a verified window, if you want a different opening.
        </p>
      </section>

        <section
          ref={stageRef}
          id="decal-stage"
          className="ws-glass scroll-mt-6 rounded-2xl p-4 sm:p-5 lg:col-start-2 lg:row-start-1 lg:row-span-2"
          aria-labelledby="stage-heading"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id="stage-heading" className="text-lg font-semibold text-text-primary">
              {selectedWindow.label}
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-sm text-text-secondary">
                <input
                  type="checkbox"
                  className="ws-focus-ring h-4 w-4 accent-[color:var(--decal-accent)]"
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
                aria-label="Fill the window opening with the decal"
                onClick={() => {
                  if (!decal || !glass) return;
                  const aspect = decal.heightIn > 0 ? decal.widthIn / decal.heightIn : 1;
                  let requestedWidth = glass.widthIn;
                  let requestedHeight = glass.heightIn;
                  if (lockAspect) {
                    requestedHeight = requestedWidth / aspect;
                    if (requestedHeight < glass.heightIn) {
                      requestedHeight = glass.heightIn;
                      requestedWidth = requestedHeight * aspect;
                    }
                  }
                  const next = fillWindowDecal(glass, decal, lockAspect);
                  applySize(requestedWidth, requestedHeight, next);
                  setWidthDraft(null);
                  setHeightDraft(null);
                }}
                disabled={!artwork || !decal}
              >
                Fill opening
              </AppButton>
              <AppButton
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Center the decal in the opening"
                onClick={() => alignDecal("both")}
                disabled={!decal}
                iconLeft={<Crosshair className="h-3.5 w-3.5" />}
              >
                Center
              </AppButton>
              <AppButton
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Center the decal horizontally in the opening"
                onClick={() => alignDecal("horizontal")}
                disabled={!decal}
                iconLeft={<AlignCenterHorizontal className="h-3.5 w-3.5" />}
              >
                Center horizontally
              </AppButton>
              <AppButton
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Center the decal vertically in the opening"
                onClick={() => alignDecal("vertical")}
                disabled={!decal}
                iconLeft={<AlignCenterVertical className="h-3.5 w-3.5" />}
              >
                Center vertically
              </AppButton>
              <AppButton
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Reset decal placement"
                onClick={resetPlacement}
                disabled={!artwork}
                iconLeft={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Reset
              </AppButton>
            </div>
          </div>

          {artwork ? (
            <div className="mb-4 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="ws-focus-ring rounded-lg px-3 py-2 text-sm font-medium text-[color:var(--brand-on-primary)] disabled:opacity-60"
                  style={{ backgroundColor: DECAL_ACCENT }}
                  aria-label="Remove background"
                  aria-describedby="remove-background-note"
                  disabled={removingBackground}
                  onClick={() => void removeBackground()}
                >
                  {removingBackground ? "Working…" : "Remove background"}
                </button>
                <button
                  type="button"
                  className="ws-focus-ring rounded-lg px-3 py-2 text-sm font-medium text-text-secondary disabled:opacity-60"
                  aria-label="Restore the original artwork"
                  disabled={removingBackground || artwork === baseArtwork}
                  onClick={restoreOriginalArtwork}
                >
                  Restore original
                </button>
                <label className="flex min-w-0 items-center gap-2 text-xs text-text-faint">
                  Tolerance
                  <input
                    type="range"
                    min={0}
                    max={90}
                    value={keyTolerance}
                    aria-label="Background color tolerance"
                    className="ws-focus-ring w-28"
                    onChange={(event) => setKeyTolerance(Number(event.target.value))}
                  />
                </label>
              </div>
              <p id="remove-background-note" className="text-xs text-text-faint">
                This works best on a plain logo or graphic with a solid background, not a photo. Photos
                usually are not a good fit for a cut vinyl decal.
              </p>
              <p className="text-xs text-text-faint" role="status">
                {removingBackground
                  ? "Working in this browser. The file is not uploaded."
                  : "Background removal runs in this browser from the corner color. Nothing is uploaded."}
              </p>
              <div>
                <p id="vinyl-swatches-label" className="text-sm font-medium text-text-primary">
                  Oracal 651 color
                </p>
                <p className="text-xs text-text-faint">Swatch colors are approximate sRGB published by ORAFOL, not measured vinyl.</p>
                <div
                  className="mt-2 grid max-h-40 grid-cols-2 gap-1 overflow-y-auto overscroll-contain pr-1 sm:grid-cols-3"
                  role="listbox"
                  aria-labelledby="vinyl-swatches-label"
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={vinylCode === null}
                    className="ws-focus-ring rounded-lg border border-[color:var(--border-default)] px-2 py-1 text-xs"
                    onClick={() => restoreOriginalColors()}
                  >
                    Original colors
                  </button>
                  {ORACAL_651_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.code}
                      type="button"
                      role="option"
                      aria-selected={vinylCode === swatch.code}
                      aria-label={`${swatch.code} ${swatch.name}`}
                      className="ws-focus-ring inline-flex min-w-0 items-center gap-1.5 rounded-lg border px-1.5 py-1 text-left text-[11px]"
                      style={{
                        borderColor: vinylCode === swatch.code ? DECAL_ACCENT : "var(--border-default)",
                      }}
                      disabled={removingBackground}
                      onClick={() => void applyVinyl(swatch.code)}
                    >
                      <span
                        className="h-4 w-4 rounded border border-white/30"
                        style={{ backgroundColor: swatch.hex }}
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {swatch.code} {swatch.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          <WindowStage
            key={`${vehicle.id}:${selectedWindow.id}:${glass.widthIn}:${glass.heightIn}`}
            label={`${vehicle.label} ${selectedWindow.label}`}
            widthIn={glass.widthIn}
            heightIn={glass.heightIn}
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
            {`Window opening ${formatIn(glass.widthIn)} × ${formatIn(glass.heightIn)} in. ${dimensionSource}.`}{" "}
            Arrow keys nudge a selected decal. Shorter side max {DECAL_LIMITS.maxCutAcrossIn} in across the
            cutter. Longer side max {DECAL_LIMITS.rollLengthFeet} ft.
            {decal && decalOverhangs(glass, decal) ? " This decal overhangs the opening." : ""}
          </p>
        </section>

        <section className="ws-glass rounded-2xl p-4 sm:p-5 lg:col-start-1" aria-labelledby="spec-heading">
          <h2 id="spec-heading" className="text-lg font-semibold text-text-primary">
            Production spec
          </h2>
          {decal && artwork && glass ? (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-text-faint">
                  Width (in)
                  <input
                    className="ws-input ws-focus-ring mt-1 w-full min-w-0"
                    aria-label="Decal width in inches"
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
                    className="ws-input ws-focus-ring mt-1 w-full min-w-0"
                    aria-label="Decal height in inches"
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
              Upload artwork to measure the decal.
            </p>
          )}
        </section>
      </div>

      <DetailModal open={detailOpen} referenceReady={referenceReady} onClose={closeDetail} />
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
