import { describe, expect, it } from "vitest";
import {
  createEmptyDoc,
  docText,
  getOrderedSections,
  migrateDoc,
  sectionHasContent,
  wordCount,
} from "@/lib/model";
import { createDemoDoc } from "@/lib/demo";

describe("migrateDoc", () => {
  it("never throws on garbage", () => {
    for (const junk of [null, undefined, 42, "str", {}, { experience: "nope", order: 5 }]) {
      const d = migrateDoc(junk);
      expect(d.id).toBeTruthy();
      expect(Array.isArray(d.experience)).toBe(true);
      expect(Array.isArray(d.order)).toBe(true);
      expect(d.order.length).toBeGreaterThan(0);
    }
  });

  it("keeps recognizable content", () => {
    const d = migrateDoc({
      name: "Old session",
      template: "twocol",
      basics: { fullName: "A B", email: "a@b.co" },
      summary: "hello",
      experience: [{ id: "x", title: "T", company: "C", responsibilities: ["r1"] }],
      customSections: [{ id: "c1", kind: "languages", title: "Languages", items: [{ id: "i1", title: "Hindi" }] }],
      order: [{ key: "summary", visible: true }],
    });
    expect(d.name).toBe("Old session");
    expect(d.template).toBe("twocol");
    expect(d.basics.fullName).toBe("A B");
    expect(d.experience[0].title).toBe("T");
    expect(d.customSections[0].items[0].title).toBe("Hindi");
  });

  it("falls back from unknown templates", () => {
    expect(migrateDoc({ template: "hologram" }).template).toBe("classic");
  });
});

describe("getOrderedSections", () => {
  it("appends custom sections missing from order (no content loss)", () => {
    const doc = createEmptyDoc();
    doc.customSections.push({
      id: "c9",
      kind: "awards",
      title: "Awards",
      items: [{ id: "i", title: "Best hack", subtitle: "", date: "", description: "", url: "" }],
    });
    const keys = getOrderedSections(doc).map((s) => s.key);
    expect(keys).toContain("custom:c9");
  });

  it("dedupes repeated order keys", () => {
    const doc = createEmptyDoc();
    doc.order = [
      { key: "summary", visible: true },
      { key: "summary", visible: false },
      { key: "experience", visible: true },
    ];
    const sections = getOrderedSections(doc);
    expect(sections.filter((s) => s.key === "summary")).toHaveLength(1);
  });

  it("drops stale refs to deleted custom sections", () => {
    const doc = createEmptyDoc();
    doc.order.push({ key: "custom:ghost", visible: true });
    expect(getOrderedSections(doc).some((s) => s.key === "custom:ghost")).toBe(false);
  });
});

describe("docText / wordCount", () => {
  it("includes major content", () => {
    const t = docText(createDemoDoc());
    expect(t).toContain("Alex Morgan");
    expect(t).toContain("Northwind Labs");
    expect(wordCount(createDemoDoc())).toBeGreaterThan(80);
  });
});

describe("sectionHasContent", () => {
  it("detects empties", () => {
    const doc = createEmptyDoc();
    expect(sectionHasContent(doc, "summary")).toBe(false);
    doc.summary = "x";
    expect(sectionHasContent(doc, "summary")).toBe(true);
    expect(sectionHasContent(doc, "experience")).toBe(false);
    expect(sectionHasContent(doc, "custom:zzz")).toBe(false);
  });
});
