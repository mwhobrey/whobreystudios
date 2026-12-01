import { DECAL_LIMITS } from "./limits";

/** Inches → centimetres. Used for every production measurement. */
export const CM_PER_INCH = 2.54;

/** Smallest decal edge the designer will produce, in inches. */
export const MIN_DECAL_INCHES = 0.5;

/** Initial decal covers this fraction of each glass edge before aspect fit. */
export const DEFAULT_DECAL_COVERAGE = 0.45;

export type WindowInches = {
  widthIn: number;
  heightIn: number;
};

export type DecalRect = {
  /** Left edge of the decal, inches from the left edge of the glass box. */
  xIn: number;
  /** Top edge of the decal, inches from the top edge of the glass box. */
  yIn: number;
  widthIn: number;
  heightIn: number;
};

export type ResizeHandle = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";

export type PlacementMeasurements = {
  widthIn: number;
  heightIn: number;
  widthCm: number;
  heightCm: number;
  /** Decal left edge → glass left edge. */
  fromLeftIn: number;
  /** Decal right edge → glass right edge. */
  fromRightIn: number;
  /** Decal top edge → glass top edge. */
  fromTopIn: number;
  /** Decal bottom edge → glass bottom edge. */
  fromBottomIn: number;
  /** Decal center minus glass center. Positive is toward the right. */
  fromCenterXIn: number;
  /** Decal center minus glass center. Positive is toward the bottom. */
  fromCenterYIn: number;
  fromLeftCm: number;
  fromRightCm: number;
  fromTopCm: number;
  fromBottomCm: number;
  fromCenterXCm: number;
  fromCenterYCm: number;
};

type AxisAnchor = "start" | "end" | "center";

const HANDLE_ANCHOR: Record<ResizeHandle, { horizontal: AxisAnchor; vertical: AxisAnchor }> = {
  n: { horizontal: "center", vertical: "start" },
  s: { horizontal: "center", vertical: "end" },
  e: { horizontal: "end", vertical: "center" },
  w: { horizontal: "start", vertical: "center" },
  ne: { horizontal: "end", vertical: "start" },
  nw: { horizontal: "start", vertical: "start" },
  se: { horizontal: "end", vertical: "end" },
  sw: { horizontal: "start", vertical: "end" },
};

/** Round half away from zero so negative offsets don't drift toward zero. */
export function roundProduction(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const scaled = value * factor;
  const rounded = scaled < 0 ? -Math.round(-scaled) : Math.round(scaled);
  return rounded / factor;
}

export function inchesToCm(inches: number): number {
  return inches * CM_PER_INCH;
}

export function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Shrink a decal until the shorter side fits the cutter and the longer side
 * fits a vinyl roll. With `lockAspect`, both sides scale together.
 */
function finiteInches(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

export function clampSizeToProduction(
  widthIn: number,
  heightIn: number,
  lockAspect: boolean,
): { widthIn: number; heightIn: number } {
  let width = finiteInches(widthIn);
  let height = finiteInches(heightIn);
  if (lockAspect) {
    const aspect = height > 0 ? width / height : 1;
    if (!Number.isFinite(aspect) || aspect <= 0) {
      width = MIN_DECAL_INCHES;
      height = MIN_DECAL_INCHES;
    } else {
      const short = Math.min(width, height);
      const long = Math.max(width, height);
      let scale = 1;
      if (short > DECAL_LIMITS.maxCutAcrossIn) scale = Math.min(scale, DECAL_LIMITS.maxCutAcrossIn / short);
      if (long > DECAL_LIMITS.maxRollLengthIn) scale = Math.min(scale, DECAL_LIMITS.maxRollLengthIn / long);
      width *= scale;
      height *= scale;
      if (width < MIN_DECAL_INCHES || height < MIN_DECAL_INCHES) {
        if (width <= 0 || height <= 0) {
          width = MIN_DECAL_INCHES;
          height = MIN_DECAL_INCHES;
        } else {
          const grow = Math.max(MIN_DECAL_INCHES / width, MIN_DECAL_INCHES / height);
          width *= grow;
          height *= grow;
        }
      }
    }
  } else {
    width = Math.max(width, MIN_DECAL_INCHES);
    height = Math.max(height, MIN_DECAL_INCHES);
    for (let pass = 0; pass < 2; pass += 1) {
      if (Math.max(width, height) > DECAL_LIMITS.maxRollLengthIn) {
        if (width >= height) width = DECAL_LIMITS.maxRollLengthIn;
        else height = DECAL_LIMITS.maxRollLengthIn;
      }
      if (Math.min(width, height) > DECAL_LIMITS.maxCutAcrossIn) {
        if (width <= height) width = DECAL_LIMITS.maxCutAcrossIn;
        else height = DECAL_LIMITS.maxCutAcrossIn;
      }
    }
  }
  return { widthIn: width, heightIn: height };
}

/** Keep at least a sliver of the decal on the opening. Size is unchanged, so the rest may overhang. */
export function clampDecalPosition(glass: WindowInches, decal: DecalRect): DecalRect {
  const overlapX = Math.min(MIN_DECAL_INCHES, decal.widthIn, glass.widthIn);
  const overlapY = Math.min(MIN_DECAL_INCHES, decal.heightIn, glass.heightIn);
  const minX = overlapX - decal.widthIn;
  const maxX = glass.widthIn - overlapX;
  const minY = overlapY - decal.heightIn;
  const maxY = glass.heightIn - overlapY;
  return {
    ...decal,
    xIn: clamp(decal.xIn, Math.min(minX, maxX), Math.max(minX, maxX)),
    yIn: clamp(decal.yIn, Math.min(minY, maxY), Math.max(minY, maxY)),
  };
}

export type DecalAlign = "both" | "horizontal" | "vertical";

/**
 * Center the decal's box in the opening rectangle. Size and aspect stay put.
 * An axis that fits is clamped inside the opening. An axis larger than the
 * opening is centered so the overflow is equal on both sides.
 */
function centerAxis(size: number, opening: number): number {
  const centered = (opening - size) / 2;
  if (size <= opening) return clamp(centered, 0, Math.max(0, opening - size));
  return clamp(centered, opening - size, 0);
}

export function centerDecal(glass: WindowInches, decal: DecalRect, align: DecalAlign): DecalRect {
  return {
    ...decal,
    xIn: align === "vertical" ? decal.xIn : centerAxis(decal.widthIn, glass.widthIn),
    yIn: align === "horizontal" ? decal.yIn : centerAxis(decal.heightIn, glass.heightIn),
  };
}

export function decalOverhangs(glass: WindowInches, decal: DecalRect, epsilon = 1e-6): boolean {
  return (
    decal.xIn < -epsilon ||
    decal.yIn < -epsilon ||
    decal.xIn + decal.widthIn > glass.widthIn + epsilon ||
    decal.yIn + decal.heightIn > glass.heightIn + epsilon
  );
}

export function clampDecalToWindow(glass: WindowInches, decal: DecalRect): DecalRect {
  const sized = clampSizeToProduction(decal.widthIn, decal.heightIn, false);
  return clampDecalPosition(glass, { ...decal, widthIn: sized.widthIn, heightIn: sized.heightIn });
}

/** Largest rectangle of `aspect` (width / height) that fits in the box. */
export function fitSizeToBox(
  maxWidthIn: number,
  maxHeightIn: number,
  aspect: number,
): { widthIn: number; heightIn: number } {
  const safeAspect = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  let widthIn = Math.max(0, maxWidthIn);
  let heightIn = widthIn / safeAspect;
  if (heightIn > maxHeightIn) {
    heightIn = Math.max(0, maxHeightIn);
    widthIn = heightIn * safeAspect;
  }
  return { widthIn, heightIn };
}

export function initialDecalRect(
  glass: WindowInches,
  imageAspect: number,
  coverage = DEFAULT_DECAL_COVERAGE,
): DecalRect {
  const aspect = imageAspect > 0 && Number.isFinite(imageAspect) ? imageAspect : 1;
  const fitted = fitSizeToBox(glass.widthIn * coverage, glass.heightIn * coverage, aspect);
  let { widthIn, heightIn } = fitted;
  if (widthIn < MIN_DECAL_INCHES || heightIn < MIN_DECAL_INCHES) {
    const scaleUp = Math.max(MIN_DECAL_INCHES / Math.max(widthIn, 0.0001), MIN_DECAL_INCHES / Math.max(heightIn, 0.0001));
    const grownW = widthIn * scaleUp;
    const grownH = heightIn * scaleUp;
    if (grownW <= glass.widthIn && grownH <= glass.heightIn) {
      widthIn = grownW;
      heightIn = grownH;
    } else {
      const minFit = fitSizeToBox(glass.widthIn, glass.heightIn, aspect);
      widthIn = minFit.widthIn;
      heightIn = minFit.heightIn;
    }
  }
  return clampDecalToWindow(glass, {
    xIn: (glass.widthIn - widthIn) / 2,
    yIn: (glass.heightIn - heightIn) / 2,
    widthIn,
    heightIn,
  });
}

/**
 * Keep an existing decal when the glass changes. Size stays unless it exceeds
 * the cutter or the roll. Position is pulled back only far enough to keep a
 * sliver on the new opening, so a decal may overhang.
 */
export function fitExistingDecal(
  glass: WindowInches,
  decal: DecalRect,
  lockAspect: boolean,
): DecalRect {
  const sized = clampSizeToProduction(decal.widthIn, decal.heightIn, lockAspect);
  return clampDecalPosition(glass, {
    xIn: decal.xIn,
    yIn: decal.yIn,
    widthIn: sized.widthIn,
    heightIn: sized.heightIn,
  });
}

/** Cover the opening. Aspect lock may overhang one axis, then the cutter limit applies. */
export function fillWindowDecal(glass: WindowInches, decal: DecalRect, lockAspect: boolean): DecalRect {
  let width = glass.widthIn;
  let height = glass.heightIn;
  if (lockAspect) {
    const aspect = decal.heightIn > 0 ? decal.widthIn / decal.heightIn : 1;
    height = width / aspect;
    if (height < glass.heightIn) {
      height = glass.heightIn;
      width = height * aspect;
    }
  }
  const sized = clampSizeToProduction(width, height, lockAspect);
  return clampDecalPosition(glass, {
    xIn: (glass.widthIn - sized.widthIn) / 2,
    yIn: (glass.heightIn - sized.heightIn) / 2,
    widthIn: sized.widthIn,
    heightIn: sized.heightIn,
  });
}

export function moveDecal(
  glass: WindowInches,
  origin: DecalRect,
  dxIn: number,
  dyIn: number,
): DecalRect {
  return clampDecalToWindow(glass, {
    xIn: origin.xIn + dxIn,
    yIn: origin.yIn + dyIn,
    widthIn: origin.widthIn,
    heightIn: origin.heightIn,
  });
}

function anchorPoint(origin: DecalRect, handle: ResizeHandle): { x: number; y: number } {
  const mode = HANDLE_ANCHOR[handle];
  const x =
    mode.horizontal === "end"
      ? origin.xIn
      : mode.horizontal === "start"
        ? origin.xIn + origin.widthIn
        : origin.xIn + origin.widthIn / 2;
  const y =
    mode.vertical === "end"
      ? origin.yIn
      : mode.vertical === "start"
        ? origin.yIn + origin.heightIn
        : origin.yIn + origin.heightIn / 2;
  return { x, y };
}

function placeFromAnchor(
  anchor: { x: number; y: number },
  handle: ResizeHandle,
  width: number,
  height: number,
): DecalRect {
  const mode = HANDLE_ANCHOR[handle];
  const xIn =
    mode.horizontal === "end"
      ? anchor.x
      : mode.horizontal === "start"
        ? anchor.x - width
        : anchor.x - width / 2;
  const yIn =
    mode.vertical === "end"
      ? anchor.y
      : mode.vertical === "start"
        ? anchor.y - height
        : anchor.y - height / 2;
  return { xIn, yIn, widthIn: width, heightIn: height };
}

/**
 * Resize from a handle. `dxIn` / `dyIn` are the pointer delta in inches since
 * pointer-down, and `origin` is the decal at pointer-down. The opposite
 * edge or corner stays fixed. With `lockAspect`, width and height keep
 * `origin`'s ratio. The result may overhang the opening. The shorter side
 * stays within the cutter width and the longer side within a vinyl roll.
 */
export function resizeDecal(args: {
  glass: WindowInches;
  origin: DecalRect;
  handle: ResizeHandle;
  dxIn: number;
  dyIn: number;
  lockAspect: boolean;
  minSizeIn?: number;
}): DecalRect {
  const minSize = args.minSizeIn ?? MIN_DECAL_INCHES;
  const { origin, handle, glass, lockAspect } = args;
  const mode = HANDLE_ANCHOR[handle];
  const aspect = origin.heightIn > 0 ? origin.widthIn / origin.heightIn : 1;
  const changesW = mode.horizontal !== "center";
  const changesH = mode.vertical !== "center";

  let width = origin.widthIn;
  let height = origin.heightIn;

  if (changesW) {
    const signed = mode.horizontal === "end" ? args.dxIn : -args.dxIn;
    width = origin.widthIn + signed;
  }
  if (changesH) {
    const signed = mode.vertical === "end" ? args.dyIn : -args.dyIn;
    height = origin.heightIn + signed;
  }

  if (lockAspect) {
    if (changesW && changesH) {
      const widthDelta = Math.abs(width - origin.widthIn) / Math.max(origin.widthIn, 0.0001);
      const heightDelta = Math.abs(height - origin.heightIn) / Math.max(origin.heightIn, 0.0001);
      if (widthDelta >= heightDelta) height = width / aspect;
      else width = height * aspect;
    } else if (changesW) {
      height = width / aspect;
    } else {
      width = height * aspect;
    }
    if (width < minSize) {
      width = minSize;
      height = width / aspect;
    }
    if (height < minSize) {
      height = minSize;
      width = height * aspect;
    }
  } else {
    if (changesW) width = Math.max(minSize, width);
    if (changesH) height = Math.max(minSize, height);
  }

  const sized = clampSizeToProduction(width, height, lockAspect);
  const anchor = anchorPoint(origin, handle);
  return clampDecalPosition(glass, placeFromAnchor(anchor, handle, sized.widthIn, sized.heightIn));
}

/** Resize around the decal's center. Used by the inch inputs. */
export function resizeAboutCenter(args: {
  glass: WindowInches;
  decal: DecalRect;
  widthIn?: number;
  heightIn?: number;
  lockAspect: boolean;
}): DecalRect {
  const aspect = args.decal.heightIn > 0 ? args.decal.widthIn / args.decal.heightIn : 1;
  let width = args.widthIn ?? args.decal.widthIn;
  let height = args.heightIn ?? args.decal.heightIn;
  if (args.lockAspect) {
    if (args.widthIn != null && args.heightIn == null) height = width / aspect;
    else if (args.heightIn != null && args.widthIn == null) width = height * aspect;
    else if (args.widthIn != null) height = width / aspect;
  }
  const sized = clampSizeToProduction(width, height, args.lockAspect);
  const centerX = args.decal.xIn + args.decal.widthIn / 2;
  const centerY = args.decal.yIn + args.decal.heightIn / 2;
  return clampDecalPosition(args.glass, {
    xIn: centerX - sized.widthIn / 2,
    yIn: centerY - sized.heightIn / 2,
    widthIn: sized.widthIn,
    heightIn: sized.heightIn,
  });
}

export function measurePlacement(glass: WindowInches, decal: DecalRect): PlacementMeasurements {
  const fromLeftIn = decal.xIn;
  const fromTopIn = decal.yIn;
  const fromRightIn = glass.widthIn - (decal.xIn + decal.widthIn);
  const fromBottomIn = glass.heightIn - (decal.yIn + decal.heightIn);
  const fromCenterXIn = decal.xIn + decal.widthIn / 2 - glass.widthIn / 2;
  const fromCenterYIn = decal.yIn + decal.heightIn / 2 - glass.heightIn / 2;
  return {
    widthIn: decal.widthIn,
    heightIn: decal.heightIn,
    widthCm: inchesToCm(decal.widthIn),
    heightCm: inchesToCm(decal.heightIn),
    fromLeftIn,
    fromRightIn,
    fromTopIn,
    fromBottomIn,
    fromCenterXIn,
    fromCenterYIn,
    fromLeftCm: inchesToCm(fromLeftIn),
    fromRightCm: inchesToCm(fromRightIn),
    fromTopCm: inchesToCm(fromTopIn),
    fromBottomCm: inchesToCm(fromBottomIn),
    fromCenterXCm: inchesToCm(fromCenterXIn),
    fromCenterYCm: inchesToCm(fromCenterYIn),
  };
}

export function rectInsideWindow(glass: WindowInches, decal: DecalRect, epsilon = 1e-6): boolean {
  return (
    decal.widthIn > 0 &&
    decal.heightIn > 0 &&
    decal.xIn >= -epsilon &&
    decal.yIn >= -epsilon &&
    decal.xIn + decal.widthIn <= glass.widthIn + epsilon &&
    decal.yIn + decal.heightIn <= glass.heightIn + epsilon
  );
}
