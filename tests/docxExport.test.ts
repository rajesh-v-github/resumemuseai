import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { buildDocxBlob, docxFileName } from "@/lib/export/docx";
import { createDemoDoc } from "@/lib/demo";
import { createEmptyDoc } from "@/lib/model";

describe("DOCX export", () => {
  it("produces a valid zip with content and hyperlinks", async () => {
    const doc = createDemoDoc();
    doc.template = "classic";
    const blob = await buildDocxBlob(doc, { pageSize: "a4" });
    expect(blob.size).toBeGreaterThan(5000);

    const buf = await blob.arrayBuffer();
    const zip = await JSZip.loadAsync(buf);
    const documentXml = await zip.file("word/document.xml")!.async("string");

    // Selectable text present (not an image export)
    expect(documentXml).toContain("Alex Morgan");
    expect(documentXml).toContain("Northwind Labs");
    // Clickable hyperlinks: <w:hyperlink> refs + relationship targets
    expect(documentXml).toContain("hyperlink");
    const relsXml = await zip.file("word/_rels/document.xml.rels")!.async("string");
    expect(relsXml).toContain("linkedin.com/in/alexmorgan");
    expect(relsXml).toContain("github.com/alexmorgan");
    // Structure: paragraphs + bullet numbering
    expect(documentXml).toContain("<w:p>");
    expect(documentXml).toContain("<w:numPr>");
    expect(zip.file("word/numbering.xml")).toBeTruthy();
  });

  it("renders two-column template as a table", async () => {
    const doc = createDemoDoc();
    doc.template = "twocol";
    const blob = await buildDocxBlob(doc);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const xml = await zip.file("word/document.xml")!.async("string");
    expect(xml).toContain("<w:tbl>");
  });

  it("supports Letter page size", async () => {
    const doc = createDemoDoc();
    const blob = await buildDocxBlob(doc, { pageSize: "letter" });
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const xml = await zip.file("word/document.xml")!.async("string");
    // 12240 twips = US Letter width
    expect(xml).toContain('w:w="12240"');
  });

  it("handles empty resumes without crashing", async () => {
    const blob = await buildDocxBlob(createEmptyDoc());
    expect(blob.size).toBeGreaterThan(1000);
  });

  it("names files after the candidate", () => {
    const doc = createDemoDoc();
    expect(docxFileName(doc)).toBe("Alex-Morgan-Resume.docx");
  });
});
