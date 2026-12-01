/**
 * Production size limits for the window decal designer.
 *
 * Cut width: USCutter MH series specifications list the MH721 (the 24 inch
 * model, including the MH 721-MK2) at a maximum cutting width of 24.8 inches
 * (630 mm). The USCutter storefront rounds that to a 24 inch max cut width
 * and a 28 inch max feed width.
 * https://www.pueblolibrary.org/sites/default/files/pdf/mh_manual.pdf
 * (USCutter MH Series manual, specifications table)
 * https://uscutter.com/mh-721-vinyl-cutter-value-kit-w-sure-cuts-a-lot-pro-design-cut-software/
 * https://support.uscutter.com/support/solutions/articles/153000143307-mh-series-setup-and-instructional-video
 *
 * Roll length: ORACAL 651 production rolls are sold at 150 feet (50 yards).
 * https://www.orafol.com/en/americas/products/oracal-651-intermediate-cal
 *
 * The shorter side of a decal has to run across the vinyl, so it must fit
 * under the cut width. The longer side runs along the roll.
 */
export const DECAL_LIMITS = {
  cutter: "USCutter MH 721-MK2",
  /** Manual maximum cutting width for the MH721, in inches. */
  officialMaxCutWidthIn: 24.8,
  /** Kept under the manual maximum so the cut is not on the last fraction of an inch. */
  cutMarginIn: 0.8,
  /** Shorter side of the decal. 24.8 − 0.8. */
  maxCutAcrossIn: 24,
  /** ORACAL 651 standard production roll, 150 feet, in inches. */
  maxRollLengthIn: 150 * 12,
  rollLengthFeet: 150,
  rollLengthYards: 50,
} as const;

/** Message when a requested size had to be reduced to the cutter or the roll. */
export function productionLimitMessage(
  requestedWidthIn: number,
  requestedHeightIn: number,
  result: { widthIn: number; heightIn: number },
): string | null {
  if (!Number.isFinite(requestedWidthIn) || !Number.isFinite(requestedHeightIn)) return null;
  if (requestedWidthIn <= 0 || requestedHeightIn <= 0) return null;
  const reduced =
    result.widthIn + 1e-6 < requestedWidthIn || result.heightIn + 1e-6 < requestedHeightIn;
  if (!reduced) return null;
  const shorter = Math.min(requestedWidthIn, requestedHeightIn);
  const longer = Math.max(requestedWidthIn, requestedHeightIn);
  if (shorter > DECAL_LIMITS.maxCutAcrossIn) {
    return `That decal is too large for the cutter. The shorter side can be at most ${DECAL_LIMITS.maxCutAcrossIn.toFixed(2)} inches, so the size was reduced.`;
  }
  if (longer > DECAL_LIMITS.maxRollLengthIn) {
    return `That decal is longer than a ${DECAL_LIMITS.rollLengthFeet} foot vinyl roll, so the size was reduced.`;
  }
  return "That size is larger than this cutter can produce, so it was reduced.";
}
