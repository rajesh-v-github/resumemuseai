/**
 * ResumeMuseAI template library —10 original designs built from common
 * professional resume conventions (not copied from any proprietary
 * template). Each spec drives: HTML preview, print/PDF output, DOCX export
 * and the gallery thumbnail, so preview == export by construction.
 */

import type { TemplateId } from "@/lib/model";

export type HeadingStyle = "underline" | "bar" | "boxed" | "serif" | "plain";
export type HeaderVariant = "centered" | "left" | "exec" | "banner" | "plain";
export type SkillStyle = "tags" | "inline" | "columns";

export interface TemplateSpec {
  id: TemplateId;
  name: string;
  description: string;
  ats: { rating: "Excellent" | "Good" | "Moderate"; note: string };
  fontBody: string;
  fontHeading: string;
  accent: string;
  text: string;
  muted: string;
  headingStyle: HeadingStyle;
  headerVariant: HeaderVariant;
  layout: "single" | "twocol";
  sidebarKeys: string[];
  skillStyle: SkillStyle;
  marginMm: number;
  nameSize: number; // px
  baseSize: number; // px
  lineHeight: number;
  bannerColor?: string;
  tint?: string;
}

const SERIF = "Georgia, 'Times New Roman', Times, serif";
const SANS = "Arial, Helvetica, sans-serif";
const MONO = "'Courier New', Courier, monospace";

export const TEMPLATES: TemplateSpec[] = [
  {
    id: "classic",
    name: "Classic Professional",
    description: "Timeless serif design with centred header — safe for any industry.",
    ats: { rating: "Excellent", note: "Single column, standard headings, no tables." },
    fontBody: SERIF,
    fontHeading: SERIF,
    accent: "#1f4e79",
    text: "#1a1a1a",
    muted: "#555555",
    headingStyle: "underline",
    headerVariant: "centered",
    layout: "single",
    sidebarKeys: [],
    skillStyle: "inline",
    marginMm: 16,
    nameSize: 27,
    baseSize: 12.5,
    lineHeight: 1.45,
  },
  {
    id: "modern",
    name: "Modern Minimalist",
    description: "Clean sans-serif with an indigo accent and airy spacing.",
    ats: { rating: "Excellent", note: "Single column, standard headings, generous spacing." },
    fontBody: SANS,
    fontHeading: SANS,
    accent: "#4f46e5",
    text: "#111827",
    muted: "#6b7280",
    headingStyle: "bar",
    headerVariant: "left",
    layout: "single",
    sidebarKeys: [],
    skillStyle: "tags",
    marginMm: 15,
    nameSize: 30,
    baseSize: 12.5,
    lineHeight: 1.5,
  },
  {
    id: "executive",
    name: "Executive",
    description: "Authoritative layout with a charcoal header rule and gold accent.",
    ats: { rating: "Good", note: "Single column; slightly stylised headings still parse well." },
    fontBody: SERIF,
    fontHeading: SERIF,
    accent: "#92400e",
    text: "#111827",
    muted: "#4b5563",
    headingStyle: "serif",
    headerVariant: "exec",
    layout: "single",
    sidebarKeys: [],
    skillStyle: "inline",
    marginMm: 17,
    nameSize: 28,
    baseSize: 12.5,
    lineHeight: 1.5,
  },
  {
    id: "corporate",
    name: "Corporate",
    description: "Structured navy design that fits finance, consulting and enterprise.",
    ats: { rating: "Excellent", note: "Single column, conservative styling, clear hierarchy." },
    fontBody: SANS,
    fontHeading: SANS,
    accent: "#0f3d68",
    text: "#0f172a",
    muted: "#475569",
    headingStyle: "boxed",
    headerVariant: "left",
    layout: "single",
    sidebarKeys: [],
    skillStyle: "inline",
    marginMm: 15,
    nameSize: 26,
    baseSize: 12.5,
    lineHeight: 1.45,
    tint: "#e8eef5",
  },
  {
    id: "technical",
    name: "Technical / Software Engineer",
    description: "Developer-focused with mono accents and grouped skill tags.",
    ats: { rating: "Excellent", note: "Single column; keyword-rich grouped skills." },
    fontBody: SANS,
    fontHeading: SANS,
    accent: "#0f766e",
    text: "#0f172a",
    muted: "#475569",
    headingStyle: "bar",
    headerVariant: "left",
    layout: "single",
    sidebarKeys: [],
    skillStyle: "columns",
    marginMm: 14,
    nameSize: 27,
    baseSize: 12,
    lineHeight: 1.45,
  },
  {
    id: "creative",
    name: "Creative Professional",
    description: "Violet banner header with coral highlights — design, media and marketing.",
    ats: { rating: "Moderate", note: "Colour banner may parse as a graphic; content is still single-column text." },
    fontBody: SANS,
    fontHeading: SANS,
    accent: "#7c3aed",
    text: "#1f2937",
    muted: "#6b7280",
    headingStyle: "boxed",
    headerVariant: "banner",
    layout: "single",
    sidebarKeys: [],
    skillStyle: "tags",
    marginMm: 0,
    nameSize: 30,
    baseSize: 12.5,
    lineHeight: 1.5,
    bannerColor: "#6d28d9",
    tint: "#f5f3ff",
  },
  {
    id: "academic",
    name: "Academic",
    description: "Serif publication style for research, teaching and PhD applications.",
    ats: { rating: "Good", note: "Single column, conventional headings, publication-friendly." },
    fontBody: SERIF,
    fontHeading: SERIF,
    accent: "#1e3a5f",
    text: "#111827",
    muted: "#4b5563",
    headingStyle: "serif",
    headerVariant: "centered",
    layout: "single",
    sidebarKeys: [],
    skillStyle: "inline",
    marginMm: 18,
    nameSize: 25,
    baseSize: 12.5,
    lineHeight: 1.55,
  },
  {
    id: "fresh",
    name: "Fresh Graduate / Entry Level",
    description: "Friendly teal design that puts projects and education forward.",
    ats: { rating: "Excellent", note: "Single column with standard section names." },
    fontBody: SANS,
    fontHeading: SANS,
    accent: "#0d9488",
    text: "#111827",
    muted: "#64748b",
    headingStyle: "underline",
    headerVariant: "centered",
    layout: "single",
    sidebarKeys: [],
    skillStyle: "tags",
    marginMm: 15,
    nameSize: 27,
    baseSize: 12.5,
    lineHeight: 1.5,
  },
  {
    id: "twocol",
    name: "Contemporary Two-Column",
    description: "Tinted sidebar for skills and certifications beside a focused main column.",
    ats: { rating: "Good", note: "Two columns can reorder in some parsers — review before high-volume ATS submissions." },
    fontBody: SANS,
    fontHeading: SANS,
    accent: "#4338ca",
    text: "#111827",
    muted: "#6b7280",
    headingStyle: "bar",
    headerVariant: "left",
    layout: "twocol",
    sidebarKeys: ["skills", "certifications"],
    skillStyle: "tags",
    marginMm: 0,
    nameSize: 27,
    baseSize: 12,
    lineHeight: 1.45,
    tint: "#f4f4fd",
  },
  {
    id: "ats",
    name: "ATS-Friendly Single Column",
    description: "Ultra-clean black-on-white with plain headings — maximum parse safety.",
    ats: { rating: "Excellent", note: "Plain text layout, no graphics, no columns — the safest for ATS." },
    fontBody: SANS,
    fontHeading: SANS,
    accent: "#000000",
    text: "#000000",
    muted: "#333333",
    headingStyle: "plain",
    headerVariant: "plain",
    layout: "single",
    sidebarKeys: [],
    skillStyle: "inline",
    marginMm: 14,
    nameSize: 24,
    baseSize: 12,
    lineHeight: 1.4,
  },
];

const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

export function getSpec(id: TemplateId): TemplateSpec {
  return BY_ID.get(id) ?? TEMPLATES[0];
}

/** DOCX-friendly font names (must exist on Word installs). */
export function docxFont(spec: TemplateSpec): { body: string; heading: string } {
  const pick = (css: string) => {
    if (css.startsWith("Georgia")) return "Georgia";
    if (css.startsWith("'Courier New'")) return "Courier New";
    return "Arial";
  };
  return { body: pick(spec.fontBody), heading: pick(spec.fontHeading) };
}
