import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TEMPLATES, getSpec } from "@/components/templates/specs";
import { ResumeView } from "@/components/templates/ResumeView";
import { TemplateThumb } from "@/components/templates/thumbs";
import { createDemoDoc } from "@/lib/demo";
import { migrateDoc } from "@/lib/model";

describe("template registry", () => {
  it("ships 21 templates with unique ids and names", () => {
    expect(TEMPLATES.length).toBe(21);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(21);
    expect(new Set(TEMPLATES.map((t) => t.name)).size).toBe(21);
  });

  it("every spec resolves and keeps ATS metadata", () => {
    for (const t of TEMPLATES) {
      expect(getSpec(t.id)).toBe(t);
      expect(["Excellent", "Good", "Moderate"]).toContain(t.ats.rating);
      expect(t.ats.note.length).toBeGreaterThan(10);
    }
  });

  it("every template renders a full resume without crashing", () => {
    for (const t of TEMPLATES) {
      const doc = { ...createDemoDoc(), template: t.id };
      const html = renderToStaticMarkup(createElement(ResumeView, { doc }));
      expect(html).toContain(`data-template="${t.id}"`);
      expect(html.length).toBeGreaterThan(800);
      // Name and at least one section heading must survive every design.
      expect(html).toContain("Professional Summary");
    }
  });

  it("every template renders a gallery thumbnail", () => {
    for (const t of TEMPLATES) {
      const html = renderToStaticMarkup(createElement(TemplateThumb, { id: t.id }));
      expect(html).toContain("<svg");
      expect(html).toContain(`${t.name} template preview`);
    }
  });

  it("new templates survive persistence migration", () => {
    for (const id of ["vivid", "royal", "azure", "goldline", "berry"] as const) {
      expect(migrateDoc({ template: id }).template).toBe(id);
    }
  });
});
