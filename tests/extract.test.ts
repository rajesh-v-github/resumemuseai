// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { makeDocx, makeOdt } from "./helpers";
import { parseDocx } from "@/lib/parse/docx";
import { parseOdt } from "@/lib/parse/odt";
import { extractResume } from "@/lib/parse/extract";
import { ParseError } from "@/lib/parse/types";

describe("DOCX parsing + extraction", () => {
  it("extracts a full structured resume", async () => {
    const buf = await makeDocx([
      { text: "Jane Doe", heading: 1 },
      { text: "Senior Software Engineer" },
      { text: "jane@example.com" },
      { text: "+1 555 123 4567" },
      { text: "Austin, TX" },
      { text: "Find me:", link: { text: "LinkedIn", href: "https://linkedin.com/in/janedoe" } },
      { text: "Also: https://github.com/janedoe" },
      { text: "Professional Summary", heading: 1 },
      { text: "Results-focused engineer with a love for reliable systems." },
      { text: "Work Experience", heading: 1 },
      { text: "Senior Engineer at Acme Corp", bold: true },
      { text: "Jan 2021 - Present" },
      { text: "Led a team of 5 engineers", bullet: true },
      { text: "Increased deploy speed by 40%", bullet: true },
      { text: "Education", heading: 1 },
      { text: "B.S. in Computer Science", bold: true },
      { text: "University of Texas at Austin" },
      { text: "2015 - 2019" },
      { text: "Skills", heading: 1 },
      { text: "Languages: Python, Go, React" },
      { text: "AWS, Docker" },
      { text: "Conferences", heading: 2 },
      { text: "Spoke at PyCon 2024" },
    ]);

    const parsed = await parseDocx(buf);
    expect(parsed.source).toBe("docx");
    expect(parsed.paragraphs.length).toBeGreaterThan(15);

    const { doc, warnings } = extractResume(parsed);

    // Contact & identity
    expect(doc.basics.fullName).toBe("Jane Doe");
    expect(doc.basics.headline).toBe("Senior Software Engineer");
    expect(doc.basics.email).toBe("jane@example.com");
    expect(doc.basics.phone).toContain("555");
    expect(doc.basics.city).toBe("Austin");
    expect(doc.basics.country).toBe("TX");

    // Summary
    expect(doc.summary).toContain("Results-focused engineer");

    // Experience
    expect(doc.experience).toHaveLength(1);
    const exp = doc.experience[0];
    expect(exp.title).toContain("Senior Engineer");
    expect(exp.company).toContain("Acme Corp");
    expect(exp.startDate).toBe("Jan 2021");
    expect(exp.current).toBe(true);
    expect(exp.responsibilities.length + exp.achievements.length).toBeGreaterThanOrEqual(2);
    expect(exp.achievements.some((a) => a.includes("40%"))).toBe(true);

    // Education
    expect(doc.education).toHaveLength(1);
    expect(doc.education[0].degree).toContain("B.S.");
    expect(doc.education[0].field).toContain("Computer Science");
    expect(doc.education[0].institution).toContain("University of Texas");
    expect(doc.education[0].graduationDate).toBe("2019");

    // Skills
    const langGroup = doc.skills.find((g) => g.name === "Languages");
    expect(langGroup?.items).toEqual(["Python", "Go", "React"]);
    expect(doc.skills.some((g) => g.items.includes("AWS"))).toBe(true);

    // Unknown heading preserved as custom section
    const conf = doc.customSections.find((s) => s.title === "Conferences");
    expect(conf).toBeTruthy();
    expect(conf!.items[0].title).toContain("PyCon");

    // Profile links: anchor + bare URL
    const platforms = doc.profileLinks.map((l) => l.platform);
    expect(platforms).toContain("linkedin");
    expect(platforms).toContain("github");
    expect(doc.profileLinks.find((l) => l.platform === "linkedin")!.visible).toBe(true);

    // Order covers builtins + custom
    expect(doc.order.some((o) => o.key.startsWith("custom:"))).toBe(true);
    expect(Array.isArray(warnings)).toBe(true);
  });

  it("rejects corrupted zips", async () => {
    const junk = new TextEncoder().encode("this is not a zip").buffer as ArrayBuffer;
    await expect(parseDocx(junk)).rejects.toBeInstanceOf(ParseError);
  });

  it("rejects zips without word/document.xml", async () => {
    const buf = await makeDocx([{ text: "hi" }]);
    // simulate a random zip: rebuild without document
    const JSZip = (await import("jszip")).default;
    const zip = await JSZip.loadAsync(buf);
    zip.remove("word/document.xml");
    const broken = await zip.generateAsync({ type: "arraybuffer" });
    await expect(parseDocx(broken)).rejects.toBeInstanceOf(ParseError);
  });
});

describe("ODT parsing + extraction", () => {
  it("extracts headings, lists and links", async () => {
    const buf = await makeOdt(`
      <text:h text:outline-level="1">John Smith</text:h>
      <text:p>Product Designer</text:p>
      <text:p>john@site.com</text:p>
      <text:h text:outline-level="1">Work Experience</text:h>
      <text:p text:style-name="TBold">Designer at Studio X</text:p>
      <text:p>Mar 2020 - Dec 2023</text:p>
      <text:list><text:list-item><text:p>Redesigned checkout lifting conversion 18%</text:p></text:list-item></text:list>
      <text:h text:outline-level="1">Links</text:h>
      <text:p><text:a xlink:href="https://dribbble.com/john">Dribbble</text:a></text:p>
    `);

    const parsed = await parseOdt(buf);
    expect(parsed.source).toBe("odt");
    const { doc } = extractResume(parsed);
    expect(doc.basics.fullName).toBe("John Smith");
    expect(doc.basics.headline).toBe("Product Designer");
    expect(doc.basics.email).toBe("john@site.com");
    expect(doc.experience).toHaveLength(1);
    expect(doc.experience[0].company).toContain("Studio X");
    expect(doc.experience[0].startDate).toBe("Mar 2020");
    expect(
      [...doc.experience[0].responsibilities, ...doc.experience[0].achievements].join(" ")
    ).toContain("18%");
    expect(doc.profileLinks.some((l) => l.platform === "dribbble")).toBe(true);
  });

  it("rejects invalid odt", async () => {
    const junk = new TextEncoder().encode("nope").buffer as ArrayBuffer;
    await expect(parseOdt(junk)).rejects.toBeInstanceOf(ParseError);
  });
});
