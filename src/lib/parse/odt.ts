/**
 * ODT (OpenDocument Text) parser built on JSZip — runs entirely in the browser.
 * Extracts headings, paragraphs, list bullets, bold/italic spans and links.
 */

import JSZip from "jszip";
import type { ParsedDoc, Paragraph } from "./types";
import { ParseError } from "./types";

const TEXT_NS = "http://openoffice.org/2000/text";
const XLINK_NS = "http://www.w3.org/1999/xlink";

function kids(node: Node, local: string): Element[] {
  const out: Element[] = [];
  node.childNodes.forEach((c) => {
    if (c.nodeType === 1 && (c as Element).localName === local) out.push(c as Element);
  });
  return out;
}

function parseStyleMap(stylesXml: string | null): Map<string, { bold: boolean; italic: boolean }> {
  const map = new Map<string, { bold: boolean; italic: boolean }>();
  if (!stylesXml) return map;
  const doc = new DOMParser().parseFromString(stylesXml, "application/xml");
  for (const style of Array.from(doc.getElementsByTagName("*"))) {
    if (style.localName !== "style") continue;
    const name = style.getAttributeNS(TEXT_NS, "name") ?? style.getAttribute("text:name");
    if (!name) continue;
    let bold = false;
    let italic = false;
    for (const n of Array.from(style.getElementsByTagName("*"))) {
      if (n.localName !== "text-properties") continue;
      const weight = n.getAttribute("fo:font-weight") ?? n.getAttributeNS("http://openoffice.org/2004/foma", "font-weight");
      const styleAttr = n.getAttribute("fo:font-style") ?? n.getAttributeNS("http://openoffice.org/2004/foma", "font-style");
      if (weight && weight !== "normal") bold = true;
      if (styleAttr && styleAttr !== "normal") italic = true;
    }
    map.set(name, { bold, italic });
  }
  return map;
}

export async function parseOdt(data: ArrayBuffer): Promise<ParsedDoc> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new ParseError("This file could not be opened. It may be corrupted or not a valid .odt document.");
  }

  const contentEntry = zip.file("content.xml");
  if (!contentEntry) {
    throw new ParseError("No OpenDocument content found in this file.");
  }

  const warnings: string[] = [];
  const [contentXml, stylesXml] = await Promise.all([
    contentEntry.async("string"),
    zip.file("styles.xml")?.async("string") ?? Promise.resolve(null),
  ]);
  const styleMap = parseStyleMap(stylesXml);

  const xml = new DOMParser().parseFromString(contentXml, "application/xml");
  if (xml.getElementsByTagName("parsererror").length) {
    throw new ParseError("The document XML is malformed and could not be read.");
  }

  let officeText: Element | null = null;
  for (const n of Array.from(xml.getElementsByTagName("*"))) {
    if (n.localName === "text") {
      officeText = n;
      break;
    }
  }
  if (!officeText) throw new ParseError("No readable text was found in this document.");

  const paragraphs: Paragraph[] = [];

  const readParagraph = (el: Element, bullet: boolean): Paragraph | null => {
    let text = "";
    let bold = false;
    let italic = false;
    const links: Array<{ text: string; href: string }> = [];

    const walk = (node: Node, href: string | null, startIdx: number) => {
      node.childNodes.forEach((child) => {
        if (child.nodeType === 3) {
          text += child.textContent ?? "";
          return;
        }
        if (child.nodeType !== 1) return;
        const e = child as Element;
        switch (e.localName) {
          case "s": {
            const c = e.getAttributeNS(TEXT_NS, "c");
            const n = c ? Math.min(Number(c) || 1, 10) : 1;
            text += " ".repeat(n);
            break;
          }
          case "tab":
            text += " ";
            break;
          case "line-break":
            text += "\n";
            break;
          case "span": {
            const styleName = e.getAttributeNS(TEXT_NS, "style-name") ?? e.getAttribute("text:style-name");
            const st = styleName ? styleMap.get(styleName) : null;
            if (st?.bold) bold = true;
            if (st?.italic) italic = true;
            walk(e, href, startIdx);
            break;
          }
          case "a": {
            const target = e.getAttributeNS(XLINK_NS, "href") ?? e.getAttribute("xlink:href");
            const before = text.length;
            walk(e, target, before);
            const added = text.slice(before);
            if (target && added.trim()) links.push({ text: added.trim(), href: target });
            break;
          }
          case "p": // nested paragraph (rare)
          case "h":
            walk(e, href, startIdx);
            break;
          case "soft-page-break":
            break;
          default:
            walk(e, href, startIdx);
            break;
        }
      });
    };

    walk(el, null, 0);

    // p style may itself be bold
    const pStyle = el.getAttributeNS(TEXT_NS, "style-name") ?? el.getAttribute("text:style-name");
    if (pStyle && styleMap.get(pStyle)?.bold) bold = true;

    const headingLevel = (() => {
      if (el.localName !== "h") return null;
      const lvl = el.getAttributeNS(TEXT_NS, "outline-level") ?? el.getAttribute("text:outline-level");
      const n = lvl ? Number(lvl) : 1;
      return n >= 1 && n <= 6 ? n : 1;
    })();

    const trimmed = text.replace(/\s+$/, "");
    if (!trimmed && !links.length) return null;
    return { text: trimmed, bold, bullet, heading: headingLevel, links };
  };

  const walkContainer = (node: Node, inList: boolean) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType !== 1) return;
      const e = child as Element;
      if (e.localName === "p" || e.localName === "h") {
        const p = readParagraph(e, inList);
        if (p) paragraphs.push(p);
      } else if (e.localName === "list") {
        walkContainer(e, true);
      } else if (e.localName === "list-item" || e.localName === "list-header") {
        walkContainer(e, inList);
      } else if (
        e.localName === "text" ||
        e.localName === "section" ||
        e.localName === "frame" ||
        e.localName === "text-box"
      ) {
        walkContainer(e, inList);
      }
    });
  };

  walkContainer(officeText, false);

  if (/\bdraw:object\b|\bdraw:frame\b/.test(contentXml)) {
    warnings.push("Embedded objects (images/frames) were not extracted — please review the imported text.");
  }
  if (!paragraphs.length) {
    throw new ParseError("No readable text was found in this document.");
  }

  return { paragraphs, warnings, source: "odt" };
}
