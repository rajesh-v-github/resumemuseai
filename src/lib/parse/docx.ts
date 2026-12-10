/**
 * DOCX (Office Open XML) parser built on JSZip — runs entirely in the browser.
 * Extracts paragraphs, headings, bold runs, list bullets and hyperlinks.
 * No content is uploaded anywhere.
 */

import JSZip from "jszip";
import type { PLink, ParsedDoc, Paragraph } from "./types";
import { ParseError } from "./types";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

function kids(node: Node, local: string): Element[] {
  const out: Element[] = [];
  node.childNodes.forEach((c) => {
    if (c.nodeType === 1 && (c as Element).localName === local) out.push(c as Element);
  });
  return out;
}

function first(node: Node, local: string): Element | null {
  const k = kids(node, local);
  return k[0] ?? null;
}

function onOff(parent: Element | null, local: string): boolean {
  if (!parent) return false;
  const el = first(parent, local);
  if (!el) return false;
  const v = el.getAttributeNS(W, "val") ?? el.getAttribute(`w:val`);
  return !(v === "0" || v === "false" || v === "off");
}

function relsMap(xml: string): Map<string, { target: string; external: boolean }> {
  const map = new Map<string, { target: string; external: boolean }>();
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  for (const rel of Array.from(doc.getElementsByTagName("*"))) {
    if (rel.localName !== "Relationship") continue;
    const id = rel.getAttribute("Id");
    const target = rel.getAttribute("Target");
    if (!id || !target) continue;
    map.set(id, {
      target,
      external: (rel.getAttribute("TargetMode") ?? "").toLowerCase() === "external",
    });
  }
  return map;
}

function headingLevelsByStyle(stylesXml: string | null): Map<string, number> {
  const map = new Map<string, number>();
  if (!stylesXml) return map;
  const doc = new DOMParser().parseFromString(stylesXml, "application/xml");
  for (const style of Array.from(doc.getElementsByTagName("*"))) {
    if (style.localName !== "style") continue;
    const id = style.getAttributeNS(W, "styleId") ?? style.getAttribute("w:styleId");
    if (!id) continue;
    let level: number | null = null;
    for (const n of Array.from(style.getElementsByTagName("*"))) {
      if (n.localName === "name") {
        const v = (n.getAttributeNS(W, "val") ?? n.getAttribute("w:val") ?? "").toLowerCase();
        const m = /heading\s*([1-6])/.exec(v) || /^heading([1-6])$/.exec(v);
        if (m) level = Number(m[1]);
      }
      if (n.localName === "outlineLvl") {
        const v = n.getAttributeNS(W, "val") ?? n.getAttribute("w:val");
        if (v != null && level == null) level = Number(v) + 1;
      }
    }
    if (level && level >= 1 && level <= 6) map.set(id, level);
  }
  return map;
}

/** Explicit walker that records hyperlink text and formatting properly. */
function paragraphFromElement(
  p: Element,
  rels: Map<string, { target: string; external: boolean }>,
  styleLevels: Map<string, number>
): Paragraph {
  let text = "";
  let bold = false;
  let italic = false;
  const links: PLink[] = [];
  let bullet = false;
  let heading: number | null = null;

  const pPr = first(p, "pPr");
  if (pPr) {
    const numPr = first(pPr, "numPr");
    if (numPr) bullet = true;
    const pStyle = first(pPr, "pStyle");
    const styleId = pStyle
      ? pStyle.getAttributeNS(W, "val") ?? pStyle.getAttribute("w:val")
      : null;
    if (styleId) {
      const lvl = styleLevels.get(styleId);
      if (lvl) heading = lvl;
      else if (/^heading([1-6])$/i.test(styleId)) heading = Number(styleId.slice(-1));
      else if (/^Heading([1-6])$/.test(styleId)) heading = Number(styleId.slice(-1));
    }
    const outline = first(pPr, "outlineLvl");
    if (outline && heading == null) {
      const v = outline.getAttributeNS(W, "val") ?? outline.getAttribute("w:val");
      if (v != null) heading = Number(v) + 1;
    }
    // Numbering with bullet formats still counts as a list.
    if (!bullet && numPr == null) {
      /* keep false */
    }
  }

  const walk = (node: Node, inheritedHref: string | null, inheritedBold: boolean, inheritedItalic: boolean) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType !== 1) return;
      const el = child as Element;
      switch (el.localName) {
        case "r": {
          const rPr = first(el, "rPr");
          const b = inheritedBold || onOff(rPr, "b");
          const i = inheritedItalic || onOff(rPr, "i");
          el.childNodes.forEach((rc) => {
            if (rc.nodeType !== 1) return;
            const t = (rc as Element).localName;
            if (t === "t") {
              text += rc.textContent ?? "";
              if (b) bold = true;
              if (i) italic = true;
            } else if (t === "tab") text += " ";
            else if (t === "br" || t === "cr") text += "\n";
            else if (t === "noBreakHyphen") text += "-";
          });
          break;
        }
        case "hyperlink": {
          const rid = el.getAttributeNS(R, "id") ?? el.getAttribute("r:id") ?? null;
          const rel = rid ? rels.get(rid) : null;
          const href = rel?.external ? rel.target : inheritedHref;
          const startLen = text.length;
          walk(el, href, inheritedBold, inheritedItalic);
          const added = text.slice(startLen);
          if (href && added.trim()) links.push({ text: added.trim(), href });
          break;
        }
        case "ins":
        case "smartTag":
        case "sdt":
        case "sdtContent":
        case "fldSimple":
          walk(el, inheritedHref, inheritedBold, inheritedItalic);
          break;
        default:
          break;
      }
    });
  };

  walk(p, null, false, false);

  // Tracked-insertion bold in rPr of runs not covered above is fine for resumes.
  void italic;
  return { text: text.replace(/\s+$/, ""), bold, bullet, heading, links };
}

function tableRowParagraph(tr: Element, rels: Map<string, { target: string; external: boolean }>, styleLevels: Map<string, number>): Paragraph | null {
  const cells: string[] = [];
  const links: PLink[] = [];
  for (const tc of kids(tr, "tc")) {
    let cellText = "";
    for (const p of kids(tc, "p")) {
      const parsed = paragraphFromElement(p, rels, styleLevels);
      if (parsed.text.trim()) {
        if (cellText) cellText += " ";
        cellText += parsed.text.trim();
        links.push(...parsed.links);
      }
    }
    if (cellText) cells.push(cellText);
  }
  if (!cells.length) return null;
  return { text: cells.join(" | "), bold: false, bullet: false, heading: null, links };
}

export async function parseDocx(data: ArrayBuffer): Promise<ParsedDoc> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new ParseError("This file could not be opened. It may be corrupted or not a valid .docx document.");
  }

  const docEntry = zip.file("word/document.xml");
  if (!docEntry) {
    // .doc (legacy binary) and other zips without word/document.xml
    throw new ParseError(
      "No Word document content found. If your file is an old .doc, open it in Word/LibreOffice and save as .docx."
    );
  }

  const warnings: string[] = [];
  const [docXml, relsXml, stylesXml] = await Promise.all([
    docEntry.async("string"),
    zip.file("word/_rels/document.xml.rels")?.async("string") ?? Promise.resolve(null),
    zip.file("word/styles.xml")?.async("string") ?? Promise.resolve(null),
  ]);

  const rels = relsXml ? relsMap(relsXml) : new Map();
  const styleLevels = headingLevelsByStyle(stylesXml);

  const xml = new DOMParser().parseFromString(docXml, "application/xml");
  if (xml.getElementsByTagName("parsererror").length) {
    throw new ParseError("The document XML is malformed and could not be read.");
  }

  const body = (() => {
    for (const n of Array.from(xml.getElementsByTagName("*"))) {
      if (n.localName === "body") return n;
    }
    return xml.documentElement;
  })();

  const paragraphs: Paragraph[] = [];
  let tableCount = 0;

  body.childNodes.forEach((node) => {
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (el.localName === "p") {
      const p = paragraphFromElement(el, rels, styleLevels);
      if (p.text.trim() || p.links.length) paragraphs.push(p);
    } else if (el.localName === "tbl") {
      tableCount += 1;
      for (const tr of kids(el, "tr")) {
        const row = tableRowParagraph(tr, rels, styleLevels);
        if (row) paragraphs.push(row);
      }
    } else if (el.localName === "sectPr") {
      /* page setup — ignored, export defines its own */
    }
  });

  if (/\baltChunk\b/.test(docXml)) {
    warnings.push("Some embedded content (altChunk) could not be extracted — please review the imported text.");
  }
  if (zip.file("word/embeddings/")) {
    warnings.push("Embedded objects (e.g. charts or text boxes) were not extracted — please review the imported text.");
  }
  if (!paragraphs.length) {
    throw new ParseError("No readable text was found in this document.");
  }

  void tableCount;
  return { paragraphs, warnings, source: "docx" };
}
