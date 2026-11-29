/**
 * =============================================================================
 * DEFAULT PRODUCTION ROUTING — assumption pending owner confirmation.
 * =============================================================================
 * Whobrey Studios has not signed off on automatic production routing.
 * Until that decision is confirmed, this file is the only place that maps a
 * color classification to a production path:
 *
 *   single-color artwork → Cut vinyl
 *   multi-color artwork  → Needs review (not auto-routed to print)
 *   no opaque pixels     → Needs review
 *
 * Change `PRODUCTION_ROUTING` to retarget those paths. UI, specs, and tests
 * must call `routeProduction()` and must not hard-code a second map.
 * =============================================================================
 */

export const ROUTING_ASSUMPTION =
  "Default assumption pending owner confirmation: single-color artwork is routed to cut vinyl. Multi-color artwork is flagged Needs review and is not auto-routed to a print process.";

export type ColorKind = "single" | "multi" | "empty";

export type ProductionPath = "cut-vinyl" | "needs-review";

export type ProductionRoute = {
  path: ProductionPath;
  label: string;
  needsReview: boolean;
};

export const PRODUCTION_ROUTING: Record<ColorKind, ProductionRoute> = {
  single: {
    path: "cut-vinyl",
    label: "Cut vinyl",
    needsReview: false,
  },
  multi: {
    path: "needs-review",
    label: "Needs review",
    needsReview: true,
  },
  empty: {
    path: "needs-review",
    label: "Needs review",
    needsReview: true,
  },
};

export function routeProduction(kind: ColorKind): ProductionRoute {
  return PRODUCTION_ROUTING[kind];
}
