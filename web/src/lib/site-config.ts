/**
 * Public site flags. Set `enabled` to false to remove the holiday banner.
 * It also hides itself on and after `hideOn` (America/Chicago calendar date).
 */
export const holidayBanner = {
  enabled: true,
  message: "Order by Dec 18 for holiday delivery",
  hideOn: "2026-12-19",
} as const;

export const HOLIDAY_BANNER_TIME_ZONE = "America/Chicago";

type HolidayBannerSettings = {
  enabled: boolean;
  hideOn: string;
};

export function studioCalendarDate(now: Date, timeZone = HOLIDAY_BANNER_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

export function isHolidayBannerVisible(
  now: Date = new Date(),
  config: HolidayBannerSettings = holidayBanner,
): boolean {
  if (!config.enabled) return false;
  return studioCalendarDate(now) < config.hideOn;
}
