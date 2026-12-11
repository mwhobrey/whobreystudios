# Changelog

All notable changes to the Whobrey Studios client portal (`web/`) are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning uses [SemVer](https://semver.org/) on `web/package.json`.

## [Unreleased]

### Added

- **Canton, MS local search.** The site title, title template, homepage title, meta description, Open Graph, and Twitter cards name Canton, MS. The root layout also publishes LocalBusiness JSON-LD with locality Canton, region MS, and country US. No street address, phone number, or opening hours are included.
- **Holiday delivery banner.** "Order by Dec 18 for holiday delivery" renders at the top of every page until 2026-12-19 (America/Chicago). Set `holidayBanner.enabled` to `false` in `web/src/lib/site-config.ts` to remove it in one line. While the flag is on, the banner checks the date per request so it hides on the end date without a new deploy.
- **Studio request webhook.** After a project request is saved, the server POSTs a `project.created` JSON body to `STUDIO_REQUEST_WEBHOOK_URL` with `Authorization: Bearer` `STUDIO_REQUEST_WEBHOOK_SECRET`. The ping is scheduled with `after()` and is skipped when either variable is empty. The URL must be https (http only for localhost in development). Timeouts, throws, and non-2xx responses are logged with the request id and a status or error name, and do not change the customer's submission. The body includes the admin project URL, contact fields, service, deadline, and notes trimmed to 2000 characters. `budget` is null because the model has no budget column. No file contents or secrets are sent.
- **Vectorization** on `/services`, grouped with the other digital services. Standard projects starting at $95 and Complex projects starting at $175.

### Changed

- **Home "coming soon" shop card.** When no shop URL is configured, that card is now "Get a 3D print quote" and opens `/projects/new/details?category=3d-printing`. A configured shop URL still links out to the shop.
- Homepage hero sample is a cut-vinyl lettering proof for a logo and branding project. The illustrative quote amounts on that card are unchanged.
- Vinyl intake copy describes cut vinyl decals, lettering, labels, and window graphics.
- The default seeded service list uses "Vinyl decal". The next seed renames a leftover "Vehicle wrap / decal" service type when that row is still present.

### Removed

- Vehicle wraps from the public site. The homepage title and hero, FAQ, metadata (description, keywords, Open Graph, Twitter, and JSON-LD), and the Open Graph image no longer offer vehicle wraps. Whobrey Studios does not offer vehicle wraps.
- Photography and Aerial Photography / Videography from the public project intake picker. Those categories cannot be selected or submitted. Existing projects keep the `projectType` text already stored on the row. No database migration.

## [0.2.1] - 2026-05-30

### Added

- **Vercel Web Analytics** and **Speed Insights** in root layout (`@vercel/analytics`, `@vercel/speed-insights`).
- Typed custom events for intake funnel: `landing_card_clicked`, `intake_category_viewed`, `intake_submitted`.
- Deployment runbook §11 — enable Analytics and Speed Insights in the Vercel dashboard.

## [0.2.0] - 2026-05-30

### Added

- **Landing page Option A cards** — My Project, New Project, and Shop as the primary home navigation (`LandingNavCards`).
- **`/faq`** — Expanded workflow FAQ (quotes, revisions, file delivery, shop, accounts) migrated from the former landing capability strip.
- **Two-step project intake** — Service picker at `/projects/new`, details form at `/projects/new/details?category=…`.
- **Marketing chrome** — `MarketingHeader` (hamburger menu) on the home page; `IntakeShell` on intake routes.
- **`lib/project-intake/categories.ts`** — Static intake categories aligned with the client wireframe (Digital, 3D Printing, Vinyl, Photo, Aerial, Something Else).

### Changed

- Home page hero retained; capability strip and bottom CTA replaced by nav cards and FAQ link.
- Guest and signed-in client intake unified through the new flow (clients retain attachment upload on step 2).
- Portal nav **Start project** and portal empty-state CTAs point to `/projects/new`.
- `/request` and `/portal/projects/new` redirect to `/projects/new` for bookmarks and old links.

### Removed

- Monolithic guest request form (`app/request/form.tsx`) and portal new-project form (`app/portal/projects/new/form.tsx`) — replaced by `IntakeDetailsForm`.

## [0.1.0] - 2026-05-22

Initial shipped MVP: auth, guest/client intake, quotes, Stripe payments, files, revisions, notifications, admin settings, marketing landing, and demo deployment runbook.

[0.2.1]: https://github.com/mwhobrey/whobreystudios/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/mwhobrey/whobreystudios/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/mwhobrey/whobreystudios/releases/tag/v0.1.0
