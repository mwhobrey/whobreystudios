import { connection } from "next/server";
import { holidayBanner, isHolidayBannerVisible } from "@/lib/site-config";

export async function HolidayBanner() {
  if (!holidayBanner.enabled || !isHolidayBannerVisible()) {
    return null;
  }

  // Date must be read per request so a build from before the end date
  // still hides the banner on 2026-12-19 without another deploy.
  await connection();

  if (!isHolidayBannerVisible()) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Holiday delivery"
      className="relative z-30 border-b border-[color:var(--status-attention-ring)]/70 bg-[color:var(--obsidian-900)] text-[color:var(--status-attention-fg)]"
    >
      <p className="mx-auto max-w-[88rem] px-4 py-2 text-center text-sm font-medium leading-5 text-balance sm:px-6">
        {holidayBanner.message}
      </p>
    </div>
  );
}
