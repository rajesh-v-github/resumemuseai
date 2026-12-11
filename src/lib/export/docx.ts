/**
 * DOCX export — builds a real, editable Word document (selectable text,
 * heading structure, working hyperlinks) styled to mirror the selected
 * template. Shared spec with the HTML preview keeps preview ≈ export.
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  TabStopType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  type IParagraphOptions,
} from "docx";
import type { ResumeDoc } from "@/lib/model";
import { getOrderedSections, sectionHasContent } from "@/lib/model";
import { docxFont, getSpec, type TemplateSpec } from "@/components/templates/specs";
import { filenameSafe } from "@/lib/utils";

export type PageSize = "a4" | "letter";

const MM_TO_TWIP = 56.692913;
const A4 = { width: 11906, height: 16838 };
const LETTER = { width: 12240, height: 15840 };

const pxToHp = (px: number) => Math.round(px * 0.75 * 2); // half-points
const hex = (c: string) => c.replace("#", "").toUpperCase();

function dateRange(start: string, end: string, current: boolean): string {
  const e = current ? "Present" : end;
  if (start && e) return `${start} – ${e}`;
  return start || e || "";
}

interface Ctx {
  spec: TemplateSpec;
  fonts: { body: string; heading: string };
  baseHp: number;
  nameHp: number;
  line: number; // spacing line (240 = single)
  muted: string;
  accent: string;
  text: string;
  contentWidth: number;
}

interface RunOpts {
  bold?: boolean;
  italics?: boolean;
  color?: string;
  size?: number;
  font?: string;
  underline?: { type: "single" };
  characterSpacing?: number;
}

function run(ctx: Ctx, text: string, opts: RunOpts = {}): TextRun {
  return new TextRun({
    text,
    font: ctx.fonts.body,
    size: ctx.baseHp,
    color: hex(ctx.text),
    ...opts,
  });
}

function para(ctx: Ctx, opts: IParagraphOptions): Paragraph {
  return new Paragraph({
    spacing: { after: 60, line: ctx.line, lineRule: "auto" as never },
    ...opts,
  });
}

function sectionHeading(ctx: Ctx, label: string, index?: number): Paragraph {
  const { spec } = ctx;
  const caps = label.toUpperCase();
  const common: IParagraphOptions = {
    spacing: { before: 240, after: 100, line: ctx.line, lineRule: "auto" as never },
    keepNext: true,
  };

  switch (spec.headingStyle) {
    case "numbered":
      return new Paragraph({
        ...common,
        border: { left: { style: BorderStyle.SINGLE, size: 28, color: hex(spec.accent), space: 6 } },
        indent: { left: 120 },
        children: [
          new TextRun({
            text: `${String(index ?? 1).padStart(2, "0")}   ${caps}`,
            font: ctx.fonts.heading,
            size: pxToHp(13),
            bold: true,
            color: hex(spec.text),
            characterSpacing: 14,
          }),
        ],
      });
    case "underline":
      return new Paragraph({
        ...common,
        border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: hex(spec.accent), space: 3 } },
        children: [
          new TextRun({
            text: caps,
            font: ctx.fonts.heading,
            size: pxToHp(13.5),
            bold: true,
            color: hex(spec.accent),
            characterSpacing: 24,
          }),
        ],
      });
    case "bar":
    case "leftbar":
      return new Paragraph({
        ...common,
        border: { left: { style: BorderStyle.SINGLE, size: 28, color: hex(spec.accent), space: 6 } },
        indent: { left: 120 },
        children: [
          new TextRun({
            text: caps,
            font: ctx.fonts.heading,
            size: pxToHp(14),
            bold: true,
            color: hex(ctx.text),
            characterSpacing: 12,
          }),
        ],
      });
    case "boxed": {
      const fill = spec.tint ? hex(spec.tint) : hex(spec.accent);
      const fg = spec.tint ? hex(spec.accent) : "FFFFFF";
      return new Paragraph({
        ...common,
        shading: { type: ShadingType.CLEAR, fill },
        spacing: { before: 240, after: 120, line: ctx.line, lineRule: "auto" as never },
        children: [
          new TextRun({
            text: `  ${caps}  `,
            font: ctx.fonts.heading,
            size: pxToHp(12.5),
            bold: true,
            color: fg,
            characterSpacing: 18,
          }),
        ],
      });
    }
    case "serif":
      return new Paragraph({
        ...common,
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "BBBBBB", space: 2 } },
        children: [
          new TextRun({
            text: label,
            font: ctx.fonts.heading,
            size: pxToHp(15.5),
            bold: true,
            italics: true,
            color: hex(spec.accent),
          }),
        ],
      });
    case "plain":
    default:
      return new Paragraph({
        ...common,
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 2 } },
        children: [
          new TextRun({
            text: caps,
            font: ctx.fonts.heading,
            size: pxToHp(13),
            bold: true,
            color: "000000",
            characterSpacing: 8,
          }),
        ],
      });
  }
}

function linkRun(ctx: Ctx, label: string, url: string): ExternalHyperlink {
  return new ExternalHyperlink({
    link: url,
    children: [
      new TextRun({
        text: label,
        font: ctx.fonts.body,
        size: ctx.baseHp,
        color: hex(ctx.accent),
        underline: { type: "single" as never },
      }),
    ],
  });
}

function bullets(ctx: Ctx, items: string[]): Paragraph[] {
  return items
    .filter((t) => t.trim())
    .map(
      (t) =>
        new Paragraph({
          numbering: { reference: "rb-bullets", level: 0 },
          spacing: { after: 30, line: ctx.line, lineRule: "auto" as never },
          children: [run(ctx, t)],
        })
    );
}

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

function sectionChildren(ctx: Ctx, doc: ResumeDoc, key: string, customId?: string): Paragraph[] {
  const { spec } = ctx;
  const out: Paragraph[] = [];

  if (key === "summary") {
    out.push(
      para(ctx, {
        children: [run(ctx, doc.summary)],
      })
    );
    return out;
  }

  if (key === "experience") {
    for (const e of doc.experience) {
      out.push(
        new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: ctx.contentWidth }],
          spacing: { before: 60, after: 20, line: ctx.line, lineRule: "auto" as never },
          keepNext: true,
          children: [
            run(ctx, e.title, { bold: true, size: ctx.baseHp + 2 }),
            run(ctx, "\t"),
            run(ctx, dateRange(e.startDate, e.endDate, e.current), {
              color: hex(ctx.muted),
              size: ctx.baseHp - 2,
            }),
          ],
        })
      );
      const companyBits = [
        e.company,
        e.location,
        e.employmentType,
      ].filter(Boolean);
      out.push(
        para(ctx, {
          spacing: { after: 40, line: ctx.line, lineRule: "auto" as never },
          children: [
            run(ctx, companyBits.join(" · "), {
              color: hex(ctx.accent),
              bold: true,
              size: ctx.baseHp - 1,
            }),
          ],
        })
      );
      out.push(...bullets(ctx, e.responsibilities));
      out.push(...bullets(ctx, e.achievements));
    }
    return out;
  }

  if (key === "education") {
    for (const e of doc.education) {
      const degreeLine = [e.degree, e.field ? `in ${e.field}` : ""].filter(Boolean).join(" ");
      out.push(
        new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: ctx.contentWidth }],
          spacing: { before: 40, after: 20, line: ctx.line, lineRule: "auto" as never },
          keepNext: true,
          children: [
            run(ctx, degreeLine || e.institution, { bold: true, size: ctx.baseHp + 2 }),
            run(ctx, "\t"),
            run(ctx, dateRange(e.startDate, e.graduationDate, false), {
              color: hex(ctx.muted),
              size: ctx.baseHp - 2,
            }),
          ],
        })
      );
      const line2 = [e.institution, e.location].filter(Boolean).join(" · ");
      if (degreeLine && line2) {
        out.push(
          para(ctx, {
            spacing: { after: 20, line: ctx.line, lineRule: "auto" as never },
            children: [run(ctx, line2, { color: hex(ctx.muted) })],
          })
        );
      }
      const line3 = [e.grade, e.additional].filter(Boolean).join(" · ");
      if (line3) {
        out.push(
          para(ctx, {
            spacing: { after: 40, line: ctx.line, lineRule: "auto" as never },
            children: [run(ctx, line3, { color: hex(ctx.muted), size: ctx.baseHp - 2 })],
          })
        );
      }
    }
    return out;
  }

  if (key === "skills") {
    for (const g of doc.skills) {
      if (!g.items.length) continue;
      out.push(
        para(ctx, {
          spacing: { after: 50, line: ctx.line, lineRule: "auto" as never },
          children: [
            run(ctx, `${g.name}: `, { bold: true }),
            run(ctx, g.items.join(" · "), {}),
          ],
        })
      );
    }
    return out;
  }

  if (key === "projects") {
    for (const p of doc.projects) {
      const links: (TextRun | ExternalHyperlink)[] = [];
      if (p.url) {
        links.push(run(ctx, "  Live ", { color: hex(ctx.accent), underline: { type: "single" as never } }));
      }
      out.push(
        new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: ctx.contentWidth }],
          spacing: { before: 40, after: 20, line: ctx.line, lineRule: "auto" as never },
          keepNext: true,
          children: [
            run(ctx, p.name, { bold: true, size: ctx.baseHp + 2 }),
            ...(links.length ? [run(ctx, "\t"), ...links] : []),
          ],
        })
      );
      // Real hyperlinks for project urls
      const urlLine: (TextRun | ExternalHyperlink)[] = [];
      if (p.url) urlLine.push(linkRun(ctx, "Live demo", p.url));
      if (p.repoUrl) {
        if (urlLine.length) urlLine.push(run(ctx, "   ", {}));
        urlLine.push(linkRun(ctx, "Repository", p.repoUrl));
      }
      if (urlLine.length) {
        out.push(
          new Paragraph({
            spacing: { after: 20, line: ctx.line, lineRule: "auto" as never },
            children: urlLine,
          })
        );
      }
      const meta = [p.role, p.technologies].filter(Boolean).join(" · ");
      if (meta) {
        out.push(
          para(ctx, {
            spacing: { after: 20, line: ctx.line, lineRule: "auto" as never },
            children: [run(ctx, meta, { color: hex(ctx.muted), size: ctx.baseHp - 2 })],
          })
        );
      }
      if (p.description) {
        out.push(
          para(ctx, {
            spacing: { after: 20, line: ctx.line, lineRule: "auto" as never },
            children: [run(ctx, p.description)],
          })
        );
      }
      out.push(...bullets(ctx, p.contributions));
    }
    return out;
  }

  if (key === "certifications") {
    for (const c of doc.certifications) {
      const dates = [c.issueDate, c.expirationDate].filter(Boolean).join(" – ");
      const children: (TextRun | ExternalHyperlink)[] = [run(ctx, c.name, { bold: true })];
      const tail = [c.issuer, dates].filter(Boolean).join(" · ");
      if (tail) children.push(run(ctx, ` — ${tail}`, { color: hex(ctx.muted) }));
      if (c.credentialUrl) children.push(run(ctx, "   ", {}), linkRun(ctx, "Verify", c.credentialUrl));
      out.push(
        para(ctx, {
          spacing: { after: 50, line: ctx.line, lineRule: "auto" as never },
          children,
        })
      );
    }
    return out;
  }

  if (key.startsWith("custom:") && customId) {
    const s = doc.customSections.find((c) => c.id === customId);
    if (!s) return out;
    for (const item of s.items) {
      const head = [item.title, item.date].filter(Boolean).join("  —  ");
      out.push(
        para(ctx, {
          spacing: { before: 20, after: 10, line: ctx.line, lineRule: "auto" as never },
          children: [run(ctx, head, { bold: true })],
        })
      );
      if (item.subtitle) {
        out.push(
          para(ctx, {
            spacing: { after: 10, line: ctx.line, lineRule: "auto" as never },
            children: [run(ctx, item.subtitle, { color: hex(ctx.muted) })],
          })
        );
      }
      if (item.description) {
        const parts = item.description.includes("•")
          ? item.description.split("•").map((x) => x.trim()).filter(Boolean)
          : [item.description];
        if (parts.length > 1) out.push(...bullets(ctx, parts));
        else
          out.push(
            para(ctx, {
              spacing: { after: 30, line: ctx.line, lineRule: "auto" as never },
              children: [run(ctx, parts[0])],
            })
          );
      }
      if (item.url) {
        out.push(
          new Paragraph({
            spacing: { after: 40, line: ctx.line, lineRule: "auto" as never },
            children: [linkRun(ctx, item.url.replace(/^https?:\/\//, "").slice(0, 60), item.url)],
          })
        );
      }
    }
    return out;
  }

  return out;
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

function headerChildren(ctx: Ctx, doc: ResumeDoc): Paragraph[] {
  const { spec } = ctx;
  const b = doc.basics;
  const out: Paragraph[] = [];
  const banner = spec.headerVariant === "banner" || spec.headerVariant === "band";
  const fg = banner ? "FFFFFF" : hex(spec.text);
  const sub = banner ? "F3E8FF" : hex(spec.accent);
  const mutedColor = banner ? "EDE9FE" : hex(ctx.muted);
  const align =
    spec.headerVariant === "centered" || spec.headerVariant === "plain"
      ? AlignmentType.CENTER
      : AlignmentType.LEFT;

  out.push(
    new Paragraph({
      alignment: align,
      spacing: { before: banner ? 120 : 0, after: 40, line: ctx.line, lineRule: "auto" as never },
      shading: banner ? { type: ShadingType.CLEAR, fill: hex(spec.bannerColor ?? spec.accent) } : undefined,
      children: [
        new TextRun({
          text: b.fullName || "Your Name",
          font: ctx.fonts.heading,
          size: ctx.nameHp,
          bold: true,
          color: fg,
        }),
      ],
    })
  );

  if (b.headline) {
    out.push(
      new Paragraph({
        alignment: align,
        spacing: { after: 40, line: ctx.line, lineRule: "auto" as never },
        shading: banner ? { type: ShadingType.CLEAR, fill: hex(spec.bannerColor ?? spec.accent) } : undefined,
        children: [
          new TextRun({
            text: b.headline,
            font: ctx.fonts.body,
            size: ctx.baseHp + 1,
            bold: true,
            color: sub,
          }),
        ],
      })
    );
  }

  const contact = [b.email, b.phone, [b.city, b.country].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join("  ·  ");
  if (contact) {
    out.push(
      new Paragraph({
        alignment: align,
        spacing: { after: 30, line: ctx.line, lineRule: "auto" as never },
        shading: banner ? { type: ShadingType.CLEAR, fill: hex(spec.bannerColor ?? spec.accent) } : undefined,
        children: [
          new TextRun({
            text: contact,
            font: ctx.fonts.body,
            size: ctx.baseHp - 1,
            color: mutedColor,
          }),
        ],
      })
    );
  }

  const links = doc.profileLinks.filter((l) => l.visible && l.url.trim());
  if (links.length) {
    const children: (TextRun | ExternalHyperlink)[] = [];
    links.forEach((l, i) => {
      if (i > 0) {
        children.push(
          new TextRun({
            text: "   ·   ",
            font: ctx.fonts.body,
            size: ctx.baseHp - 1,
            color: mutedColor,
          })
        );
      }
      children.push(
        new ExternalHyperlink({
          link: l.url,
          children: [
            new TextRun({
              text: l.label.trim() || l.url.replace(/^https?:\/\//, ""),
              font: ctx.fonts.body,
              size: ctx.baseHp - 1,
              color: banner ? "FFFFFF" : hex(spec.accent),
              underline: { type: "single" as never },
            }),
          ],
        })
      );
    });
    out.push(
      new Paragraph({
        alignment: align,
        spacing: { after: banner ? 160 : 60, line: ctx.line, lineRule: "auto" as never },
        shading: banner ? { type: ShadingType.CLEAR, fill: hex(spec.bannerColor ?? spec.accent) } : undefined,
        children,
      })
    );
  } else if (banner) {
    out.push(
      new Paragraph({
        spacing: { after: 160 },
        shading: { type: ShadingType.CLEAR, fill: hex(spec.bannerColor ?? spec.accent) },
        children: [new TextRun({ text: "", size: 8 })],
      })
    );
  }

  if (!banner) {
    out.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [new TextRun({ text: "", size: 4 })],
      })
    );
  }

  return out;
}

/* ------------------------------------------------------------------ */
/* Document assembly                                                   */
/* ------------------------------------------------------------------ */

export interface DocxOptions {
  pageSize?: PageSize;
}

export async function buildDocxBlob(doc: ResumeDoc, opts: DocxOptions = {}): Promise<Blob> {
  const spec = getSpec(doc.template);
  const fonts = docxFont(spec);
  const page = opts.pageSize === "letter" ? LETTER : A4;
  const marginMm = Math.max(spec.marginMm, spec.layout === "twocol" || spec.headerVariant === "banner" ? 12 : 10);
  const marginTwip = Math.round(marginMm * MM_TO_TWIP);
  const contentWidth = page.width - marginTwip * 2;

  const ctx: Ctx = {
    spec,
    fonts,
    baseHp: pxToHp(spec.baseSize),
    nameHp: pxToHp(spec.nameSize),
    line: Math.round(240 * spec.lineHeight),
    muted: spec.muted,
    accent: spec.accent,
    text: spec.text,
    contentWidth,
  };

  const sections = getOrderedSections(doc).filter(
    (s) => s.visible && sectionHasContent(doc, s.key)
  );

  const bodyChildren: (Paragraph | Table)[] = [];

  // Header
  bodyChildren.push(...headerChildren(ctx, doc));

  if (spec.layout === "twocol") {
    const sidebarKeys = new Set(spec.sidebarKeys);
    const main = sections.filter((s) => !sidebarKeys.has(s.key));
    const side = sections.filter((s) => sidebarKeys.has(s.key));

    const renderList = (list: typeof sections): Paragraph[] => {
      const paras: Paragraph[] = [];
      for (const s of list) {
        paras.push(sectionHeading(ctx, s.label, sections.indexOf(s) + 1));
        paras.push(
          ...sectionChildren(ctx, doc, s.key, s.custom?.id)
        );
      }
      return paras;
    };

    const leftWidth = Math.round(contentWidth * 0.34);
    const rightWidth = contentWidth - leftWidth;

    bodyChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        columnWidths: [leftWidth, rightWidth],
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: leftWidth, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, fill: hex(spec.tint ?? "#f4f4fd") },
                margins: { top: 140, bottom: 140, left: 140, right: 140 },
                verticalAlign: VerticalAlign.TOP,
                children: renderList(side),
              }),
              new TableCell({
                width: { size: rightWidth, type: WidthType.DXA },
                margins: { top: 140, bottom: 160, left: 200, right: 140 },
                verticalAlign: VerticalAlign.TOP,
                children: renderList(main),
              }),
            ],
          }),
        ],
      })
    );
  } else {
    for (const s of sections) {
      bodyChildren.push(sectionHeading(ctx, s.label, sections.indexOf(s) + 1));
      bodyChildren.push(...sectionChildren(ctx, doc, s.key, s.custom?.id));
    }
  }

  const document = new Document({
    creator: "ResumeMuseAI",
    title: `${doc.basics.fullName || doc.name} — Resume`,
    description: "Created with ResumeMuseAI (resumemuseai.vercel.app)",
    styles: {
      default: {
        document: {
          run: { font: fonts.body, size: ctx.baseHp, color: hex(spec.text) },
          paragraph: { spacing: { line: ctx.line, lineRule: "auto" as never } },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: "rb-bullets",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "•",
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 420, hanging: 210 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: page.width, height: page.height },
            margin: { top: marginTwip, right: marginTwip, bottom: marginTwip, left: marginTwip },
          },
        },
        children: bodyChildren,
      },
    ],
  });

  return Packer.toBlob(document);
}

export function docxFileName(doc: ResumeDoc): string {
  const who = doc.basics.fullName.trim() || doc.name || "Resume";
  return `${filenameSafe(who)}-Resume.docx`;
}

export async function downloadDocx(doc: ResumeDoc, opts: DocxOptions = {}): Promise<void> {
  const blob = await buildDocxBlob(doc, opts);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = docxFileName(doc);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
