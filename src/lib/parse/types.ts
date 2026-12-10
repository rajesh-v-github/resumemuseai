/** Shared intermediate representation produced by the DOCX/ODT parsers. */

export interface PLink {
  text: string;
  href: string;
}

export interface Paragraph {
  text: string;
  bold: boolean;
  bullet: boolean;
  /** Heading level 1–6 when the source marked this as a heading. */
  heading: number | null;
  links: PLink[];
}

export interface ParsedDoc {
  paragraphs: Paragraph[];
  warnings: string[];
  source: "docx" | "odt";
}

export class ParseError extends Error {}
