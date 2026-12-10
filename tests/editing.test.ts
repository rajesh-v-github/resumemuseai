import { describe, expect, it } from "vitest";
import { createEmptyDoc } from "@/lib/model";
import {
  addListItem,
  applyListPath,
  applyReorder,
  applyTextPath,
  getPathValue,
  removeListItem,
  sectionKeyForPath,
} from "@/lib/editing";

function sample() {
  const doc = createEmptyDoc();
  doc.basics.fullName = "Jane Doe";
  doc.summary = "Old summary";
  doc.experience.push({
    id: "e1",
    company: "Acme",
    title: "Engineer",
    employmentType: "",
    location: "",
    startDate: "2020",
    endDate: "",
    current: false,
    responsibilities: ["Did things", "More things"],
    achievements: ["Shipped X"],
  });
  doc.skills.push({ id: "s1", name: "Languages", items: ["Go", "Python"] });
  doc.order = [
    { key: "summary", visible: true },
    { key: "experience", visible: true },
    { key: "skills", visible: true },
  ];
  return doc;
}

describe("applyTextPath", () => {
  it("sets summary", () => {
    const d = sample();
    expect(applyTextPath(d, "summary", "New")).toBe(true);
    expect(d.summary).toBe("New");
  });
  it("sets basics fields", () => {
    const d = sample();
    expect(applyTextPath(d, "basics.headline", "SWE")).toBe(true);
    expect(d.basics.headline).toBe("SWE");
  });
  it("sets experience fields and array items", () => {
    const d = sample();
    expect(applyTextPath(d, "experience:e1:title", "Senior Engineer")).toBe(true);
    expect(d.experience[0].title).toBe("Senior Engineer");
    expect(applyTextPath(d, "experience:e1:responsibilities#1", "Updated")).toBe(true);
    expect(d.experience[0].responsibilities[1]).toBe("Updated");
    expect(applyTextPath(d, "experience:missing:title", "x")).toBe(false);
  });
  it("returns false for unknown paths", () => {
    const d = sample();
    expect(applyTextPath(d, "nope:whatever", "x")).toBe(false);
  });
});

describe("applyListPath", () => {
  it("replaces arrays", () => {
    const d = sample();
    expect(applyListPath(d, "experience:e1:achievements", ["A", "B"])).toBe(true);
    expect(d.experience[0].achievements).toEqual(["A", "B"]);
    expect(applyListPath(d, "skills:s1:items", ["Rust"])).toBe(true);
    expect(d.skills[0].items).toEqual(["Rust"]);
  });
});

describe("applyReorder", () => {
  it("reorders when keys match exactly", () => {
    const d = sample();
    expect(applyReorder(d, ["skills", "summary", "experience"])).toBe(true);
    expect(d.order.map((o) => o.key)).toEqual(["skills", "summary", "experience"]);
  });
  it("rejects key sets that differ", () => {
    const d = sample();
    expect(applyReorder(d, ["summary", "experience"])).toBe(false);
    expect(applyReorder(d, ["summary", "experience", "bogus"])).toBe(false);
    expect(d.order.map((o) => o.key)).toEqual(["summary", "experience", "skills"]);
  });
});

describe("list item helpers", () => {
  it("adds and removes", () => {
    const d = sample();
    expect(addListItem(d, "experience:e1:responsibilities", "New bullet")).toBe(true);
    expect(d.experience[0].responsibilities).toHaveLength(3);
    expect(removeListItem(d, "experience:e1:responsibilities", 0)).toBe(true);
    expect(d.experience[0].responsibilities).toHaveLength(2);
    expect(removeListItem(d, "experience:e1:responsibilities", 99)).toBe(false);
  });
});

describe("getPathValue", () => {
  it("reads strings and arrays", () => {
    const d = sample();
    expect(getPathValue(d, "summary")).toBe("Old summary");
    expect(getPathValue(d, "experience:e1:responsibilities")).toEqual(["Did things", "More things"]);
    expect(getPathValue(d, "order")).toEqual(["summary", "experience", "skills"]);
    expect(getPathValue(d, "missing:path")).toBeNull();
  });
});

describe("sectionKeyForPath", () => {
  it("maps paths to section keys", () => {
    expect(sectionKeyForPath("basics.email")).toBe("basics");
    expect(sectionKeyForPath("experience:e1:title")).toBe("experience");
    expect(sectionKeyForPath("custom:abc:item:x1:title")).toBe("custom:abc");
  });
});
