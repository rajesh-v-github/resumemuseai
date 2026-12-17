/**
 * End-to-end journey tests against a running production server.
 * Start the server first:  npm run build && npm run start  (port 3000)
 * Then:  npx vitest run tests/e2e.test.ts
 */

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "playwright";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { makeDocx } from "./helpers";
import { TEMPLATES } from "@/components/templates/specs";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";

let browser: Browser;
const pageErrors: string[] = [];

function track(page: Page) {
  page.on("pageerror", (err) => pageErrors.push(`${page.url()} :: ${err.message}`));
}

async function visible(page: Page, locator: ReturnType<Page["locator"]>) {
  await locator.waitFor({ state: "visible", timeout: 20000 });
}

async function textOf(locator: ReturnType<Page["locator"]>): Promise<string> {
  return (await locator.first().innerText()).trim();
}

beforeAll(async () => {
  browser = await chromium.launch();
}, 60000);

afterAll(async () => {
  await browser?.close();
  if (pageErrors.length) {
    console.warn("Collected page errors:\n" + pageErrors.join("\n"));
  }
});

describe("Landing page", () => {
  it("renders hero, all templates, CTAs and no page errors", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    track(page);
    await page.goto(BASE + "/", { waitUntil: "networkidle" });

    expect(await textOf(page.locator("h1"))).toContain("finds its muse");
    const thumbs = page.locator('[role="img"][aria-label*="template preview"]');
    expect(await thumbs.count()).toBe(TEMPLATES.length);

    await visible(page, page.getByRole("link", { name: /Upload existing resume/ }));
    await visible(page, page.getByRole("link", { name: /Create from scratch/ }));

    for (const id of ["templates", "features", "how"]) {
      expect(await page.locator(`#${id}`).count()).toBe(1);
    }
    expect(await textOf(page.getByText("Your resume stays yours"))).toContain("Your resume stays yours");
    expect(await page.getByText(/uploads never hit a server/).count()).toBe(1);

    // Footer entry point opens the feedback form (name/location/emoji/comment)
    await page.getByRole("button", { name: "Send feedback" }).click();
    await visible(page, page.getByRole("dialog"));
    expect(await page.getByLabel("First name").count()).toBe(1);
    expect(await page.getByLabel("Last name").count()).toBe(1);
    expect(await page.getByLabel("Location").count()).toBe(1);
    expect(await page.getByRole("radiogroup", { name: "Experience rating" }).count()).toBe(1);
    await page.getByRole("button", { name: "Close feedback form" }).click();

    expect(pageErrors).toEqual([]);
    await page.close();
  });

  it("privacy page explains data handling", async () => {
    const page = await browser.newPage();
    track(page);
    await page.goto(BASE + "/privacy");
    await visible(page, page.getByRole("heading", { name: /Privacy & data handling/ }));
    expect(await textOf(page.getByText("never transmitted to our servers").first())).toContain("never transmitted");
    await page.close();
  });
});

describe("Create from scratch → Studio → export", () => {
  it("guides through the form into the studio, switches templates, exports DOCX", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    track(page);

    await page.goto(BASE + "/create?mode=scratch");
    await page.getByRole("heading", { name: "Basic information" }).waitFor();

    await page.getByPlaceholder("e.g. Alex Morgan").fill("Jane E2E");
    await page.getByPlaceholder("Senior Software Engineer").fill("Full Stack Engineer");
    await page.getByPlaceholder("you@example.com").fill("jane@example.com");
    await page.getByPlaceholder("+1 555 000 1234").fill("+1 555 000 1234");
    await page.getByPlaceholder("e.g. Hyderabad").fill("Hyderabad");

    // Summary
    await page.getByRole("button", { name: "Summary", exact: true }).first().click();
    await page.getByPlaceholder(/Results-driven/).fill("Engineer who ships reliable systems with a smile.");

    // Profile link
    await page.getByRole("button", { name: "Profile links" }).first().click();
    await page.getByRole("button", { name: "Add link" }).first().click();
    await page.getByPlaceholder("https://linkedin.com/in/your-name").fill("github.com/jane-e2e");
    await page.getByPlaceholder("https://linkedin.com/in/your-name").blur();

    // Open studio
    await page.getByRole("button", { name: /Continue to Studio/ }).first().click();
    await page.waitForURL(/\/editor/);
    await page.locator("[data-resume-root]").waitFor();

    const root = page.locator("[data-resume-root]");
    expect(await textOf(root.getByText("Jane E2E"))).toContain("Jane E2E");
    expect(await textOf(root.getByText("Full Stack Engineer"))).toContain("Full Stack Engineer");

    // Inline editing directly on the preview
    const headline = root.locator('[contenteditable][data-path="basics.headline"]').first();
    await headline.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Staff Engineer");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    expect(await textOf(root.locator('[data-path="basics.headline"]'))).toContain("Staff Engineer");

    // Undo restores the previous headline
    await page.getByRole("button", { name: "Undo" }).click();
    await page.waitForTimeout(400);
    expect(await textOf(root.locator('[data-path="basics.headline"]'))).toContain("Full Stack Engineer");

    // Template switching
    await page.getByRole("button", { name: "Design" }).click();
    await page.getByRole("button", { name: /Contemporary Two-Column/ }).click();
    await page.locator('[data-resume-root][data-template="twocol"]').waitFor();
    expect(await textOf(root.getByText("Jane E2E"))).toContain("Jane E2E");
    await page.getByRole("button", { name: /ATS-Friendly Single Column/ }).click();
    await page.locator('[data-resume-root][data-template="ats"]').waitFor();

    // Analysis runs locally
    await page.getByRole("button", { name: "Analyze" }).click();
    await visible(page, page.getByText(/Resume health/));
    await visible(page, page.getByText(/guidance only/i));

    // AI: either the server reports missing configuration, or a real
    // proposal flow starts (works against local and live deployments).
    await page.getByRole("button", { name: "AI", exact: true }).click();
    await page.getByRole("button", { name: "Enhance", exact: true }).click();
    const aiOutcome = await Promise.race([
      page
        .getByText(/AI is not configured/)
        .waitFor({ state: "visible", timeout: 30000 })
        .then(() => "unconfigured"),
      page
        .getByText(/Apply \d+ selected change/)
        .waitFor({ state: "visible", timeout: 30000 })
        .then(() => "configured"),
    ]).catch(() => null);
    expect(aiOutcome).not.toBeNull();
    if (aiOutcome === "configured") {
      // Full accept flow: apply the proposal, then make sure the modal is gone.
      const applyBtn = page.getByRole("button", { name: /Apply \d+ selected change/ });
      await applyBtn.click();
      await applyBtn.waitFor({ state: "hidden", timeout: 15000 });
    }

    // Versions: create a second version
    await page.getByRole("button", { name: "Versions" }).click();
    await page.getByLabel("New version name").fill("Jane E2E — Alt");
    await page.getByRole("button", { name: "Create" }).click();
    await expect
      .poll(async () => page.locator('input[aria-label="Version name"]').evaluateAll(
        (els) => els.map((e) => (e as HTMLInputElement).value),
      ), { timeout: 10000 })
      .toContain("Jane E2E — Alt");

    // DOCX export produces a real download
    await page.getByRole("button", { name: "Export" }).click();
    const downloadPromise = page.waitForEvent("download", { timeout: 30000 });
    await page.getByRole("button", { name: /Download DOCX/ }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.docx$/);

    // First export prompts for feedback: emoji rating + name + location + comment
    await visible(page, page.getByRole("dialog"));
    const feedbackConfigured = await (
      await page.request.get(`${BASE}/api/feedback`)
    ).json();
    await page.getByRole("radio", { name: "Great" }).click();
    await page.getByLabel("First name").fill("Jane");
    await page.getByLabel("Last name").fill("E2E");
    await page.getByLabel("Location").fill("Berlin, Germany");
    await page.getByLabel(/Comments/).fill("Smooth export experience.");
    await page.getByRole("button", { name: "Submit feedback" }).click();
    if (feedbackConfigured?.configured) {
      await visible(page, page.getByText("Your feedback is on its way."));
      await page.getByRole("button", { name: "Done" }).click();
    } else {
      // No RESEND_API_KEY on this server: the form must fail gracefully
      // and keep the visitor's input for a retry.
      await visible(page, page.getByText(/not available right now/i));
      expect(await page.getByLabel("First name").inputValue()).toBe("Jane");
      await page.getByRole("button", { name: "Close feedback form" }).click();
    }

    // Session persists across reload
    await page.reload();
    await page.locator("[data-resume-root]").waitFor();
    await page.waitForTimeout(600);
    expect(await page.getByLabel("Resume name").inputValue()).toContain("Jane E2E");

    await page.close();
  }, 180000);
});

describe("Upload workflow", () => {
  it("parses a DOCX, reviews extraction, and imports it", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "resumemuseai-"));
    const fixture = path.join(dir, "jane-doe-resume.docx");
    const buf = await makeDocx([
      { text: "John Upload", heading: 1 },
      { text: "DevOps Engineer" },
      { text: "john@upload.test" },
      { text: "+1 999 888 7766" },
      { text: "Berlin, Germany" },
      { text: "Professional Summary", heading: 1 },
      { text: "Infrastructure engineer focused on reliability and cost." },
      { text: "Work Experience", heading: 1 },
      { text: "SRE at CloudCo", bold: true },
      { text: "2020 - Present" },
      { text: "Reduced incident time by 55%", bullet: true },
      { text: "Skills", heading: 1 },
      { text: "Tools: Kubernetes, Terraform, AWS" },
    ]);
    writeFileSync(fixture, Buffer.from(buf));

    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    track(page);
    await page.goto(BASE + "/create?mode=upload");
    await page.locator('input[type="file"]').setInputFiles(fixture);

    await page.getByRole("heading", { name: /Review what we found/ }).waitFor({ timeout: 20000 });
    expect(await textOf(page.getByText("Professional Summary"))).toContain("Professional Summary");
    expect(await page.getByText(/\d+ profile links?/).count()).toBeGreaterThan(0);
    expect(await page.getByText("Berlin, Germany").count()).toBeGreaterThan(0);

    await page.getByRole("button", { name: /Use this resume/ }).click();
    await page.getByRole("heading", { name: "Basic information" }).waitFor();
    expect(await page.getByPlaceholder("e.g. Alex Morgan").inputValue()).toBe("John Upload");
    expect(await page.getByPlaceholder("you@example.com").inputValue()).toBe("john@upload.test");

    await page.getByRole("button", { name: /Continue to Studio/ }).first().click();
    await page.waitForURL(/\/editor/);
    const root = page.locator("[data-resume-root]");
    expect(await textOf(root.getByText("John Upload"))).toContain("John Upload");
    expect(await textOf(root.getByText("DevOps Engineer"))).toContain("DevOps Engineer");
    expect(await textOf(root.getByText(/55%/))).toContain("55%");

    await page.close();
  }, 120000);

  it("rejects unsupported files with a helpful message", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "resumemuseai-"));
    const bad = path.join(dir, "resume.pdf");
    writeFileSync(bad, "%PDF-1.4 fake");

    const page = await browser.newPage();
    track(page);
    await page.goto(BASE + "/create?mode=upload");
    await page.locator('input[type="file"]').setInputFiles(bad);
    await visible(page, page.getByText(/Unsupported format/));
    await page.close();
  });
});

describe("Mobile responsiveness", () => {
  it("landing and studio work at 390px", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    track(page);

    await page.goto(BASE + "/");
    const toggle = page.getByRole("button", { name: "Toggle menu" });
    await visible(page, toggle);
    await toggle.click();
    await visible(page, page.getByRole("link", { name: "How it works" }));

    await page.goto(BASE + "/create?mode=scratch");
    await page.getByRole("heading", { name: "Basic information" }).waitFor();
    await page.getByRole("button", { name: /Continue to Studio/ }).first().click();
    await page.waitForURL(/\/editor/);
    await page.locator("[data-resume-root]").waitFor();

    const openPanels = page.getByRole("button", { name: "Open panels" });
    await visible(page, openPanels);
    await openPanels.click();
    await visible(page, page.getByRole("button", { name: "Design" }));

    await page.close();
  }, 120000);
});
