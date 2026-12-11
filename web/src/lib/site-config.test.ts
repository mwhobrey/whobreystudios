import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { holidayBanner, isHolidayBannerVisible, studioCalendarDate } from "./site-config";

describe("holiday banner", () => {
  it("uses Canton local time and hides on the end date", () => {
    assert.equal(studioCalendarDate(new Date("2026-12-19T05:59:00Z")), "2026-12-18");
    assert.equal(studioCalendarDate(new Date("2026-12-19T06:00:00Z")), "2026-12-19");

    const config = { enabled: true, hideOn: holidayBanner.hideOn };
    assert.equal(isHolidayBannerVisible(new Date("2026-12-18T23:59:00-06:00"), config), true);
    assert.equal(isHolidayBannerVisible(new Date("2026-12-19T00:00:00-06:00"), config), false);
    assert.equal(isHolidayBannerVisible(new Date("2026-12-11T12:00:00-06:00"), config), true);
  });

  it("stays hidden when the flag is off, including before the end date", () => {
    assert.equal(
      isHolidayBannerVisible(new Date("2026-12-11T12:00:00-06:00"), {
        enabled: false,
        hideOn: "2026-12-19",
      }),
      false,
    );
  });
});
