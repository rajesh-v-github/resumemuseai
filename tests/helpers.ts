/**
 * In-memory document fixtures: builds real DOCX/ODT zips for parser tests.
 */

import JSZip from "jszip";

export interface FixturePara {
  text: string;
  bold?: boolean;
  heading?: number; // 1–6 via style
  bullet?: boolean;
  link?: { text?: string; href: string };
}

export async function makeDocx(paras: FixturePara[]): Promise<ArrayBuffer> {
  const zip = new JSZip();

  const rels: string[] = [];
  const body: string[] = [];
  let rid = 100;

  for (const p of paras) {
    const pPr: string[] = [];
    if (p.heading) pPr.push(`<w:pStyle w:val="Heading${p.heading}"/>`);
    if (p.bullet) pPr.push(`<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>`);
    const pPrXml = pPr.length ? `<w:pPr>${pPr.join("")}</w:pPr>` : "";

    const rPr = p.bold ? "<w:rPr><w:b/></w:rPr>" : "";
    const t = escapeXml(p.text);

    if (p.link) {
      const id = `rId${rid++}`;
      rels.push(
        `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escapeXml(p.link.href)}" TargetMode="External"/>`
      );
      body.push(
        `${pPrXml}<w:hyperlink r:id="${id}"><w:r>${rPr}<w:t>${escapeXml(p.link.text ?? p.text)}</w:t></w:r></w:hyperlink>`
      );
    } else {
      body.push(`${pPrXml}<w:r>${rPr}<w:t>${t}</w:t></w:r>`);
    }
    // wrap each paragraph
    body[body.length - 1] = `<w:p>${body[body.length - 1]}</w:p>`;
  }

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
${[1, 2, 3, 4, 5, 6]
  .map(
    (n) =>
      `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/></w:style>`
  )
  .join("\n")}
</w:styles>`;

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<w:body>${body.join("")}</w:body></w:document>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`;

  zip.file("[Content_Types].xml", `<Types/>`);
  zip.file("word/document.xml", document);
  zip.file("word/styles.xml", styles);
  zip.file("word/_rels/document.xml.rels", relsXml);

  return zip.generateAsync({ type: "arraybuffer" });
}

export async function makeOdt(
  contentXmlInner: string
): Promise<ArrayBuffer> {
  const zip = new JSZip();
  const content = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
 xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
 xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
 xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
 xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
 xmlns:xlink="http://www.w3.org/1999/xlink">
<office:automatic-styles>
 <style:style style:name="TBold" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style>
</office:automatic-styles>
<office:text>${contentXmlInner}</office:text>
</office:document-content>`;
  zip.file("mimetype", "application/vnd.oasis.opendocument.text");
  zip.file("content.xml", content);
  return zip.generateAsync({ type: "arraybuffer" });
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
