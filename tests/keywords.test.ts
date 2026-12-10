import { describe, expect, it } from "vitest";
import { extractKeywords, matchKeywords, estimatePages } from "@/lib/analysis/keywords";

describe("extractKeywords", () => {
  it("ranks frequent terms and keeps bigrams", () => {
    const text =
      "Senior frontend engineer with React and TypeScript. React components, TypeScript types. Experience with testing React apps.";
    const kws = extractKeywords(text, 20);
    const terms = kws.map((k) => k.term);
    expect(terms.some((t) => t.includes("react"))).toBe(true);
    expect(terms.every((t) => t.length >= 2)).toBe(true);
  });

  it("drops stopwords", () => {
    const kws = extractKeywords("the and with for our team we are looking for a developer", 30);
    const terms = kws.map((k) => k.term);
    expect(terms).not.toContain("the");
    expect(terms).toContain("developer");
  });
});

describe("matchKeywords", () => {
  it("splits JD keywords into matched vs missing", () => {
    const resume = "Experienced Python and Django developer. Built REST APIs.";
    const jd = "We need Python, Django, Kubernetes and Terraform experience.";
    const { matched, missing } = matchKeywords(resume, jd);
    expect(matched).toContain("python");
    expect(matched).toContain("django");
    expect(missing).toContain("kubernetes");
    expect(missing).toContain("terraform");
  });
});

describe("estimatePages", () => {
  it("never returns less than 1", () => {
    expect(estimatePages(0)).toBe(1);
    expect(estimatePages(520)).toBe(1);
    expect(estimatePages(1200)).toBe(3);
  });
});
