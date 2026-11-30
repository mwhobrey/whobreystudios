import type { DominantColor } from "./colors";
import {
  decalOverhangs,
  measurePlacement,
  roundProduction,
  type DecalRect,
  type WindowInches,
} from "./geometry";
import { DECAL_LIMITS } from "./limits";
import {
  ROUTING_ASSUMPTION,
  routeProduction,
  type ColorKind,
  type ProductionRoute,
} from "./production-routing";
import { WINDOW_MEASUREMENT_NOTE } from "./vehicles";

export type ProductionSpec = {
  generatedAt: string;
  sourceFileName: string;
  vehicleId: string;
  vehicleLabel: string;
  vehicleClass: string;
  windowId: string;
  windowLabel: string;
  windowWidthIn: number;
  windowHeightIn: number;
  windowWidthCm: number;
  windowHeightCm: number;
  dimensionsAreApproximate: true;
  measurementNote: string;
  dimensionSource: string;
  overhangsOpening: boolean;
  cut: {
    acrossIn: number;
    alongIn: number;
    maxCutAcrossIn: number;
    maxRollLengthIn: number;
    withinLimits: boolean;
    note: string;
  };
  decal: {
    widthIn: number;
    heightIn: number;
    widthCm: number;
    heightCm: number;
  };
  placement: {
    fromLeftIn: number;
    fromRightIn: number;
    fromTopIn: number;
    fromBottomIn: number;
    fromCenterXIn: number;
    fromCenterYIn: number;
    fromLeftCm: number;
    fromRightCm: number;
    fromTopCm: number;
    fromBottomCm: number;
    fromCenterXCm: number;
    fromCenterYCm: number;
    centerAxisNote: string;
  };
  color: {
    classification: ColorKind;
    productionPath: ProductionRoute["path"];
    productionLabel: string;
    needsReview: boolean;
    dominantColors: { hex: string; share: number }[];
    routingAssumption: string;
  };
};

function r2(value: number): number {
  return roundProduction(value, 2);
}

function inches(value: number): string {
  return `${r2(value).toFixed(2)} in`;
}

function centimeters(value: number): string {
  return `${r2(value).toFixed(2)} cm`;
}

export function buildProductionSpec(input: {
  generatedAt: string;
  sourceFileName: string;
  vehicleId: string;
  vehicleLabel: string;
  vehicleClass: string;
  windowId: string;
  windowLabel: string;
  glass: WindowInches;
  decal: DecalRect;
  dimensionSource: string;
  colorKind: ColorKind;
  dominantColors: readonly DominantColor[];
}): ProductionSpec {
  const measured = measurePlacement(input.glass, input.decal);
  const route = routeProduction(input.colorKind);
  const acrossIn = Math.min(measured.widthIn, measured.heightIn);
  const alongIn = Math.max(measured.widthIn, measured.heightIn);
  const withinLimits =
    acrossIn <= DECAL_LIMITS.maxCutAcrossIn + 1e-6 && alongIn <= DECAL_LIMITS.maxRollLengthIn + 1e-6;
  const overhangsOpening = decalOverhangs(input.glass, input.decal);
  return {
    generatedAt: input.generatedAt,
    sourceFileName: input.sourceFileName,
    vehicleId: input.vehicleId,
    vehicleLabel: input.vehicleLabel,
    vehicleClass: input.vehicleClass,
    windowId: input.windowId,
    windowLabel: input.windowLabel,
    windowWidthIn: r2(input.glass.widthIn),
    windowHeightIn: r2(input.glass.heightIn),
    windowWidthCm: r2(input.glass.widthIn * 2.54),
    windowHeightCm: r2(input.glass.heightIn * 2.54),
    dimensionsAreApproximate: true,
    measurementNote: WINDOW_MEASUREMENT_NOTE,
    dimensionSource: input.dimensionSource,
    overhangsOpening,
    cut: {
      acrossIn: r2(acrossIn),
      alongIn: r2(alongIn),
      maxCutAcrossIn: DECAL_LIMITS.maxCutAcrossIn,
      maxRollLengthIn: DECAL_LIMITS.maxRollLengthIn,
      withinLimits,
      note: `Shorter side runs across the ${DECAL_LIMITS.cutter} (max cut ${DECAL_LIMITS.officialMaxCutWidthIn} in, designer limit ${DECAL_LIMITS.maxCutAcrossIn} in). Longer side runs along a ${DECAL_LIMITS.rollLengthFeet} ft vinyl roll.`,
    },
    decal: {
      widthIn: r2(measured.widthIn),
      heightIn: r2(measured.heightIn),
      widthCm: r2(measured.widthCm),
      heightCm: r2(measured.heightCm),
    },
    placement: {
      fromLeftIn: r2(measured.fromLeftIn),
      fromRightIn: r2(measured.fromRightIn),
      fromTopIn: r2(measured.fromTopIn),
      fromBottomIn: r2(measured.fromBottomIn),
      fromCenterXIn: r2(measured.fromCenterXIn),
      fromCenterYIn: r2(measured.fromCenterYIn),
      fromLeftCm: r2(measured.fromLeftCm),
      fromRightCm: r2(measured.fromRightCm),
      fromTopCm: r2(measured.fromTopCm),
      fromBottomCm: r2(measured.fromBottomCm),
      fromCenterXCm: r2(measured.fromCenterXCm),
      fromCenterYCm: r2(measured.fromCenterYCm),
      centerAxisNote: "Positive X is toward the right edge. Positive Y is toward the bottom edge.",
    },
    color: {
      classification: input.colorKind,
      productionPath: route.path,
      productionLabel: route.label,
      needsReview: route.needsReview,
      dominantColors: input.dominantColors.map((color) => ({
        hex: color.hex,
        share: r2(color.share * 100) / 100,
      })),
      routingAssumption: ROUTING_ASSUMPTION,
    },
  };
}

export function formatProductionSpecText(spec: ProductionSpec): string {
  const colors =
    spec.color.dominantColors.length === 0
      ? "  (none)"
      : spec.color.dominantColors
          .map((color) => `  ${color.hex}  ${(color.share * 100).toFixed(1)}%`)
          .join("\n");

  return [
    "Whobrey Studios — window decal production spec",
    spec.measurementNote,
    "",
    `Generated: ${spec.generatedAt}`,
    `Source file: ${spec.sourceFileName}`,
    `Vehicle: ${spec.vehicleLabel} — ${spec.vehicleClass}`,
    `Window: ${spec.windowLabel}`,
    `Window opening: ${inches(spec.windowWidthIn)} × ${inches(spec.windowHeightIn)} (${centimeters(spec.windowWidthCm)} × ${centimeters(spec.windowHeightCm)}) approximate`,
    "",
    `Decal size: ${inches(spec.decal.widthIn)} × ${inches(spec.decal.heightIn)} (${centimeters(spec.decal.widthCm)} × ${centimeters(spec.decal.heightCm)})`,
    `Size source: ${spec.dimensionSource}`,
    spec.overhangsOpening ? "This decal overhangs the window opening." : "This decal sits inside the window opening.",
    `Cut across (shorter side): ${inches(spec.cut.acrossIn)}`,
    `Cut along (longer side): ${inches(spec.cut.alongIn)}`,
    spec.cut.note,
    `Within cutter limits: ${spec.cut.withinLimits ? "yes" : "no"}`,
    "Placement (decal edge to window edge):",
    `  Left: ${inches(spec.placement.fromLeftIn)} (${centimeters(spec.placement.fromLeftCm)})`,
    `  Right: ${inches(spec.placement.fromRightIn)} (${centimeters(spec.placement.fromRightCm)})`,
    `  Top: ${inches(spec.placement.fromTopIn)} (${centimeters(spec.placement.fromTopCm)})`,
    `  Bottom: ${inches(spec.placement.fromBottomIn)} (${centimeters(spec.placement.fromBottomCm)})`,
    "Offset from window center:",
    `  X: ${inches(spec.placement.fromCenterXIn)} (${centimeters(spec.placement.fromCenterXCm)})  ${spec.placement.centerAxisNote}`,
    `  Y: ${inches(spec.placement.fromCenterYIn)} (${centimeters(spec.placement.fromCenterYCm)})`,
    "",
    `Color: ${spec.color.classification}`,
    `Production path: ${spec.color.productionLabel}`,
    `Needs review: ${spec.color.needsReview ? "yes" : "no"}`,
    "Dominant colors:",
    colors,
    spec.color.routingAssumption,
    "",
  ].join("\n");
}

export function formatProductionSpecJson(spec: ProductionSpec): string {
  return `${JSON.stringify(spec, null, 2)}\n`;
}
