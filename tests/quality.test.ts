import { describe, expect, it } from "vitest";
import { analyzeResume } from "@/lib/analysis/quality";
import { createDemoDoc } from "@/lib/demo";
import { createEmptyDoc } from "@/lib/model";

describe("analyzeResume", () => {
  it("rates a complete demo resume highly", () => {
    const report = analyzeResume(createDemoDoc());
    expect(report.total).toBeGreaterThan(8);
    expect(report.verdict).toBe("Strong");
    expect(report.passed / report.total).toBeGreaterThanOrEqual(0.8);
    // No fabricated ATS score framing
    expect(report.pages).toBeGreaterThanOrEqual(1);
  });

  it("flags an empty resume", () => {
    const report = analyzeResume(createEmptyDoc());
    expect(["Needs work", "Good"]).toContain(report.verdict);
    const ids = report.checks.map((c) => c.id);
    expect(ids).toContain("summary");
    expect(ids).toContain("experience-present");
    const summaryCheck = report.checks.find((c) => c.id === "summary")!;
    expect(summaryCheck.status).toBe("warn");
  });

  it("detects date conflicts", () => {
    const doc = createDemoDoc();
    doc.experience[0].startDate = "2023";
    doc.experience[0].endDate = "2021";
    doc.experience[0].current = false;
    const report = analyzeResume(doc);
    const dateCheck = report.checks.find((c) => c.id === "date-order")!;
    expect(dateCheck.status).toBe("fail");
  });

  it("detects invalid email", () => {
    const doc = createDemoDoc();
    doc.basics.email = "not-an-email";
    const report = analyzeResume(doc);
    expect(report.checks.find((c) => c.id === "email-format")?.status).toBe("fail");
  });

  it("every check explains why", () => {
    const report = analyzeResume(createDemoDoc());
    for (const c of report.checks) {
      expect(c.detail.length).toBeGreaterThan(15);
      expect(c.title.length).toBeGreaterThan(3);
    }
  });
});
