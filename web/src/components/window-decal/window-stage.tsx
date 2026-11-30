"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { DECAL_ACCENT } from "@/lib/window-decal/accent";
import {
  moveDecal,
  resizeDecal,
  type DecalRect,
  type ResizeHandle,
} from "@/lib/window-decal/geometry";
import type { WindowPoint } from "@/lib/window-decal/vehicles";

type Props = {
  label: string;
  widthIn: number;
  heightIn: number;
  outline: readonly WindowPoint[];
  decal: DecalRect | null;
  imageUrl: string | null;
  lockAspect: boolean;
  onDecalChange: (next: DecalRect) => void;
};

const HANDLES: readonly ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

const HANDLE_FRACTION: Record<ResizeHandle, { x: number; y: number }> = {
  nw: { x: 0, y: 0 },
  n: { x: 0.5, y: 0 },
  ne: { x: 1, y: 0 },
  e: { x: 1, y: 0.5 },
  se: { x: 1, y: 1 },
  s: { x: 0.5, y: 1 },
  sw: { x: 0, y: 1 },
  w: { x: 0, y: 0.5 },
};

const HANDLE_CURSOR: Record<ResizeHandle, string> = {
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  nw: "nwse-resize",
  se: "nwse-resize",
};

type DragSession = {
  pointerId: number;
  handle: ResizeHandle | "move";
  origin: DecalRect;
  startX: number;
  startY: number;
};

function clientToInches(
  clientX: number,
  clientY: number,
  host: HTMLElement,
  widthIn: number,
  heightIn: number,
): { xIn: number; yIn: number } | null {
  const box = host.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return null;
  return {
    xIn: ((clientX - box.left) / box.width) * widthIn,
    yIn: ((clientY - box.top) / box.height) * heightIn,
  };
}

export function WindowStage({
  label,
  widthIn,
  heightIn,
  outline,
  decal,
  imageUrl,
  lockAspect,
  onDecalChange,
}: Props) {
  const sheenId = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const glassRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragSession | null>(null);
  const [box, setBox] = useState({ width: 320, height: 360 });

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const update = () => {
      const rect = element.getBoundingClientRect();
      setBox({ width: Math.max(1, rect.width), height: Math.max(1, rect.height) });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const pad = 16;
  const viewMinX = Math.min(0, decal?.xIn ?? 0);
  const viewMinY = Math.min(0, decal?.yIn ?? 0);
  const viewMaxX = Math.max(widthIn, decal ? decal.xIn + decal.widthIn : widthIn);
  const viewMaxY = Math.max(heightIn, decal ? decal.yIn + decal.heightIn : heightIn);
  const viewWidth = Math.max(0.01, viewMaxX - viewMinX);
  const viewHeight = Math.max(0.01, viewMaxY - viewMinY);
  const scale = Math.min((box.width - pad * 2) / viewWidth, (box.height - pad * 2) / viewHeight);
  const glassWidth = Math.max(1, widthIn * scale);
  const glassHeight = Math.max(1, heightIn * scale);
  const viewOriginX = (box.width - viewWidth * scale) / 2;
  const viewOriginY = (box.height - viewHeight * scale) / 2;
  const glassLeft = viewOriginX + (0 - viewMinX) * scale;
  const glassTop = viewOriginY + (0 - viewMinY) * scale;
  const overhangs = Boolean(
    decal &&
      (decal.xIn < -1e-6 ||
        decal.yIn < -1e-6 ||
        decal.xIn + decal.widthIn > widthIn + 1e-6 ||
        decal.yIn + decal.heightIn > heightIn + 1e-6),
  );
  const glassClip =
    decal && decal.widthIn > 0 && decal.heightIn > 0
      ? outline
          .map((point) => {
            const x = ((point.x * widthIn - decal.xIn) / decal.widthIn) * 100;
            const y = ((point.y * heightIn - decal.yIn) / decal.heightIn) * 100;
            return `${x}% ${y}%`;
          })
          .join(", ")
      : "";
  const points = outline
    .map((point) => `${point.x * widthIn},${point.y * heightIn}`)
    .join(" ");

  function endDrag(event: PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    const host = glassRef.current;
    if (!drag || !host || drag.pointerId !== event.pointerId) return;
    const point = clientToInches(event.clientX, event.clientY, host, widthIn, heightIn);
    if (!point) return;
    const glass = { widthIn, heightIn };
    const dx = point.xIn - drag.startX;
    const dy = point.yIn - drag.startY;
    const next =
      drag.handle === "move"
        ? moveDecal(glass, drag.origin, dx, dy)
        : resizeDecal({
            glass,
            origin: drag.origin,
            handle: drag.handle,
            dxIn: dx,
            dyIn: dy,
            lockAspect,
          });
    onDecalChange(next);
  }

  function startDrag(event: PointerEvent<HTMLElement>, handle: ResizeHandle | "move") {
    if (!decal) return;
    event.stopPropagation();
    event.currentTarget.focus();
    event.preventDefault();
    const host = glassRef.current;
    if (!host) return;
    const point = clientToInches(event.clientX, event.clientY, host, widthIn, heightIn);
    if (!point) return;
    dragRef.current = {
      pointerId: event.pointerId,
      handle,
      origin: decal,
      startX: point.xIn,
      startY: point.yIn,
    };
    host.setPointerCapture(event.pointerId);
  }

  function onNudge(event: KeyboardEvent<HTMLButtonElement>) {
    if (!decal) return;
    const step = event.shiftKey ? 0.5 : 0.1;
    const delta =
      event.key === "ArrowLeft"
        ? ([-step, 0] as const)
        : event.key === "ArrowRight"
          ? ([step, 0] as const)
          : event.key === "ArrowUp"
            ? ([0, -step] as const)
            : event.key === "ArrowDown"
              ? ([0, step] as const)
              : null;
    if (!delta) return;
    event.preventDefault();
    onDecalChange(moveDecal({ widthIn, heightIn }, decal, delta[0], delta[1]));
  }

  const leftPct = decal ? (decal.xIn / widthIn) * 100 : 0;
  const topPct = decal ? (decal.yIn / heightIn) * 100 : 0;
  const widthPct = decal ? (decal.widthIn / widthIn) * 100 : 0;
  const heightPct = decal ? (decal.heightIn / heightIn) * 100 : 0;

  return (
    <div
      ref={containerRef}
      className="relative h-[22rem] w-full overflow-hidden rounded-xl border border-[color:var(--border-default)] bg-[color:var(--surface-sunken)] sm:h-[30rem]"
      role="group"
      aria-label={`${label}, ${widthIn} by ${heightIn} inches${overhangs ? ", decal overhangs the opening" : ""}`}
    >
      <div
        ref={glassRef}
        className="absolute touch-none select-none"
        style={{
          width: glassWidth,
          height: glassHeight,
          left: glassLeft,
          top: glassTop,
        }}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox={`0 0 ${widthIn} ${heightIn}`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={sheenId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={DECAL_ACCENT} stopOpacity="0.22" />
              <stop offset="100%" stopColor={DECAL_ACCENT} stopOpacity="0.05" />
            </linearGradient>
          </defs>
          <polygon points={points} fill={`url(#${sheenId})`} />
        </svg>

        {decal && imageUrl ? (
          <>
            <div
              className="pointer-events-none absolute overflow-hidden"
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
                backgroundImage:
                  "linear-gradient(45deg, rgba(255,255,255,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.14) 75%)",
                backgroundSize: "16px 16px",
                backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
              }}
            >
              {/* Dim copy shows the part that overhangs the opening. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt=""
                draggable={false}
                className="h-full w-full"
                style={{ opacity: overhangs ? 0.35 : 1 }}
              />
              {overhangs ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={imageUrl}
                  alt=""
                  draggable={false}
                  className="absolute inset-0 h-full w-full"
                  style={{ clipPath: `polygon(${glassClip})` }}
                />
              ) : null}
            </div>
            <button
              type="button"
              aria-label="Drag to reposition the decal. Arrow keys nudge it. Shift nudges by half an inch."
              className="absolute z-10 cursor-move border border-dashed bg-transparent"
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
                borderColor: DECAL_ACCENT,
                touchAction: "none",
              }}
              onPointerDown={(event) => startDrag(event, "move")}
              onKeyDown={onNudge}
            />
            {HANDLES.map((handle) => {
              const fraction = HANDLE_FRACTION[handle];
              return (
                <button
                  key={handle}
                  type="button"
                  aria-label={`Resize from the ${handle} handle`}
                  className="absolute z-20 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-black"
                  style={{
                    left: `${leftPct + fraction.x * widthPct}%`,
                    top: `${topPct + fraction.y * heightPct}%`,
                    backgroundColor: DECAL_ACCENT,
                    cursor: HANDLE_CURSOR[handle],
                    touchAction: "none",
                  }}
                  onPointerDown={(event) => startDrag(event, handle)}
                />
              );
            })}
          </>
        ) : null}

        <svg
          className="pointer-events-none absolute inset-0 z-[15] h-full w-full"
          viewBox={`0 0 ${widthIn} ${heightIn}`}
          aria-hidden="true"
        >
          <polygon
            points={points}
            fill="none"
            stroke={DECAL_ACCENT}
            strokeWidth={Math.max(widthIn, heightIn) / 180}
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {overhangs ? (
        <p className="pointer-events-none absolute bottom-2 left-2 right-2 text-center text-[11px] font-medium text-[color:var(--decal-accent,#36BCAF)]">
          Overhangs the opening. The dimmed area is outside the glass.
        </p>
      ) : null}
    </div>
  );
}
