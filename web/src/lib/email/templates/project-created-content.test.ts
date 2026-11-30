import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderProjectCreatedEmail, type ProjectIntakeEmailDetails } from "./project-created-content";

const ADMIN_URL = "https://demo.whobreystudios.llc/admin/projects/clh3am4n00000qwer1234abcd?x=1&y=2";
const EVIL = `"><img src=x onerror=alert(1)> & '`;

function intake(overrides: Partial<ProjectIntakeEmailDetails> = {}): ProjectIntakeEmailDetails {
  return {
    fullName: "Ada Lovelace",
    businessName: "Analytical Engines",
    contactEmail: "ada@example.com",
    phone: "555-0100",
    preferredContactMethod: "sms",
    projectType: "Logo & Brand Systems",
    serviceTypeName: "Logo & Brand Systems",
    deadline: "2026-12-01T00:00:00.000Z",
    notes: "Please include the engine.",
    files: [{ filename: "mark.svg" }, { filename: "notes.pdf" }],
    ...overrides,
  };
}

describe("project created email", () => {
  it("includes the intake details, file names, and the admin link in html and text", () => {
    const rendered = renderProjectCreatedEmail(intake(), ADMIN_URL);

    assert.match(rendered.subject, /^New request — Ada Lovelace — Logo & Brand Systems$/);
    for (const value of [
      "Ada Lovelace",
      "Analytical Engines",
      "ada@example.com",
      "555-0100",
      "Text / SMS",
      "2026-12-01T00:00:00.000Z",
      "Please include the engine.",
      "mark.svg",
      "notes.pdf",
      "Files (2):",
    ]) {
      assert.equal(rendered.html.includes(value), true, value);
      assert.equal(rendered.text.includes(value), true, value);
    }
    assert.equal(rendered.text.includes("Logo & Brand Systems"), true);
    assert.equal(rendered.html.includes("Logo &amp; Brand Systems"), true);
    assert.equal(rendered.html.includes("Logo & Brand Systems"), false);
    assert.match(rendered.html, /View in admin/);
    assert.equal(rendered.text.includes(`Open in admin: ${ADMIN_URL}`), true);
    assert.equal(rendered.html.includes("href=\"https://demo.whobreystudios.llc/admin/projects/clh3am4n00000qwer1234abcd?x=1&amp;y=2\""), true);
  });

  it("HTML-escapes every user-provided value and keeps the plain-text part readable", () => {
    const rendered = renderProjectCreatedEmail(
      intake({
        fullName: `Jane\r\nBcc: bad@evil.com ${EVIL}`,
        businessName: EVIL,
        contactEmail: EVIL,
        phone: EVIL,
        preferredContactMethod: EVIL,
        projectType: EVIL,
        serviceTypeName: EVIL,
        deadline: EVIL,
        notes: `first line\n${EVIL}`,
        files: [{ filename: EVIL }],
      }),
      ADMIN_URL,
    );

    assert.equal(rendered.html.includes("<img"), false);
    assert.equal(rendered.html.includes("<script"), false);
    assert.equal(rendered.html.includes(EVIL), false);
    assert.equal(rendered.html.includes("&lt;img"), true);
    assert.equal(rendered.html.includes("&amp;"), true);
    assert.equal(rendered.html.includes("&#39;"), true);
    assert.equal(rendered.html.includes("<br>"), true);
    assert.equal(rendered.subject.includes("\n"), false);
    assert.equal(rendered.subject.includes("\r"), false);
    assert.match(rendered.subject, /^New request — Jane Bcc: bad@evil.com /);
    assert.equal(rendered.text.includes(EVIL), true);
    assert.equal(rendered.text.includes("first line\n"), true);
    assert.match(rendered.text, /Files \(1\):/);
  });

  it("says when business, notes, or files were not provided", () => {
    const rendered = renderProjectCreatedEmail(
      intake({ businessName: "  ", notes: null, files: [] }),
      ADMIN_URL,
    );
    assert.equal(rendered.text.includes("Business: (not provided)"), true);
    assert.equal(rendered.text.includes("Notes:\n(not provided)"), true);
    assert.equal(rendered.text.includes("Files: none"), true);
    assert.equal(rendered.html.includes("Files: none"), true);
  });
});
