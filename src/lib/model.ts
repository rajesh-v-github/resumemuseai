/**
 * ResumeMuseAI — normalized resume data model.
 *
 * Single source of truth for: manual creation, document upload extraction,
 * AI edits, live preview, all 21 templates, PDF export and DOCX export.
 * Plain serializable data only (safe for localStorage + structuredClone).
 */

export type TemplateId =
  | "classic"
  | "modern"
  | "executive"
  | "corporate"
  | "technical"
  | "creative"
  | "academic"
  | "fresh"
  | "twocol"
  | "ats"
  | "vivid"
  | "royal"
  | "emerald"
  | "crimson"
  | "ocean"
  | "sunset"
  | "graphite"
  | "goldline"
  | "berry"
  | "forest"
  | "azure";

/* ------------------------------------------------------------------ */
/* Identifiers                                                         */
/* ------------------------------------------------------------------ */

export const uid = (prefix = ""): string =>
  prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);

/* ------------------------------------------------------------------ */
/* Entries                                                             */
/* ------------------------------------------------------------------ */

export interface ProfileLink {
  id: string;
  /** Platform key ("linkedin", "github", …) or a custom platform name. */
  platform: string;
  /** User-facing display label (e.g. "GitHub"). */
  label: string;
  url: string;
  /** User controls whether this link appears on the resume. */
  visible: boolean;
}

export interface ExperienceEntry {
  id: string;
  company: string;
  title: string;
  employmentType: string; // Full-time | Part-time | Contract | Internship | Freelance | ""
  location: string;
  startDate: string; // free text, e.g. "Mar 2021"
  endDate: string;
  current: boolean;
  responsibilities: string[];
  achievements: string[];
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  field: string;
  location: string;
  startDate: string;
  graduationDate: string;
  grade: string;
  additional: string;
}

export interface SkillGroup {
  id: string;
  name: string; // "Languages", "Frameworks", "Soft skills", …
  items: string[];
}

export interface ProjectEntry {
  id: string;
  name: string;
  description: string;
  technologies: string;
  role: string;
  url: string;
  repoUrl: string;
  contributions: string[];
}

export interface CertificationEntry {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  expirationDate: string;
  credentialId: string;
  credentialUrl: string;
}

export type CustomSectionKind =
  | "awards"
  | "languages"
  | "publications"
  | "volunteer"
  | "research"
  | "interests"
  | "memberships"
  | "custom";

export interface SectionItem {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  description: string;
  url: string;
}

export interface CustomSection {
  id: string;
  kind: CustomSectionKind;
  title: string;
  items: SectionItem[];
}

/* ------------------------------------------------------------------ */
/* Sections & ordering                                                 */
/* ------------------------------------------------------------------ */

export const BUILTIN_SECTION_KEYS = [
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
] as const;

export type BuiltinSectionKey = (typeof BUILTIN_SECTION_KEYS)[number];

export interface SectionRef {
  /** Builtin key ("summary"…) or "custom:<sectionId>". */
  key: string;
  visible: boolean;
}

/** Does this section have renderable content? Empty sections are skipped. */
export function sectionHasContent(doc: ResumeDoc, key: string): boolean {
  switch (key) {
    case "summary":
      return doc.summary.trim().length > 0;
    case "experience":
      return doc.experience.length > 0;
    case "education":
      return doc.education.length > 0;
    case "skills":
      return doc.skills.some((g) => g.items.length > 0);
    case "projects":
      return doc.projects.length > 0;
    case "certifications":
      return doc.certifications.length > 0;
    default: {
      if (key.startsWith("custom:")) {
        const s = doc.customSections.find((c) => c.id === key.slice(7));
        return !!s && s.items.length > 0;
      }
      return false;
    }
  }
}

export function sectionLabel(key: string, doc: ResumeDoc): string {
  switch (key) {
    case "summary":
      return "Professional Summary";
    case "experience":
      return "Work Experience";
    case "education":
      return "Education";
    case "skills":
      return "Skills";
    case "projects":
      return "Projects";
    case "certifications":
      return "Certifications";
    default: {
      if (key.startsWith("custom:")) {
        const s = doc.customSections.find((c) => c.id === key.slice(7));
        return s?.title ?? "Section";
      }
      return "Section";
    }
  }
}

export function defaultOrder(): SectionRef[] {
  return BUILTIN_SECTION_KEYS.map((key) => ({ key, visible: true }));
}

export interface ResolvedSection {
  key: string;
  label: string;
  visible: boolean;
  custom: CustomSection | null;
}

/**
 * Ordered, de-duplicated section list. Custom sections missing from `order`
 * (e.g. added by an older session) are appended so no content is ever lost.
 */
export function getOrderedSections(doc: ResumeDoc): ResolvedSection[] {
  const seen = new Set<string>();
  const out: ResolvedSection[] = [];
  for (const ref of doc.order ?? []) {
    if (!ref || typeof ref.key !== "string" || seen.has(ref.key)) continue;
    if (ref.key.startsWith("custom:")) {
      const cs = doc.customSections.find((c) => c.id === ref.key.slice(7));
      if (!cs) continue; // stale ref — custom section was deleted
    }
    seen.add(ref.key);
    out.push({
      key: ref.key,
      label: sectionLabel(ref.key, doc),
      visible: ref.visible !== false,
      custom: ref.key.startsWith("custom:")
        ? doc.customSections.find((c) => c.id === ref.key.slice(7)) ?? null
        : null,
    });
  }
  // Safety: never lose a custom section that isn't listed in order.
  for (const cs of doc.customSections) {
    const key = `custom:${cs.id}`;
    if (!seen.has(key)) {
      out.push({ key, label: cs.title, visible: true, custom: cs });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Document                                                            */
/* ------------------------------------------------------------------ */

export interface ResumeBasics {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  address: string;
}

export interface ResumeDoc {
  id: string;
  /** Version label, e.g. "Master resume", "Senior SWE". */
  name: string;
  template: TemplateId;
  createdAt: number;
  updatedAt: number;
  basics: ResumeBasics;
  summary: string;
  experience: ExperienceEntry[];
  education: EducationEntry[];
  skills: SkillGroup[];
  projects: ProjectEntry[];
  certifications: CertificationEntry[];
  profileLinks: ProfileLink[];
  customSections: CustomSection[];
  order: SectionRef[];
}

export const DEFAULT_TEMPLATE: TemplateId = "classic";

export function createEmptyDoc(name = "My resume"): ResumeDoc {
  const now = Date.now();
  return {
    id: uid("doc_"),
    name,
    template: DEFAULT_TEMPLATE,
    createdAt: now,
    updatedAt: now,
    basics: {
      fullName: "",
      headline: "",
      email: "",
      phone: "",
      city: "",
      country: "",
      address: "",
    },
    summary: "",
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    profileLinks: [],
    customSections: [],
    order: defaultOrder(),
  };
}

/* ------------------------------------------------------------------ */
/* Migration / lenient hydration of persisted data                     */
/* ------------------------------------------------------------------ */

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}
function bool(v: unknown, fallback = false): boolean {
  return typeof v === "boolean" ? v : fallback;
}
function arr<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}
function idOf(v: unknown): string {
  return typeof v === "string" && v ? v : uid();
}

const TEMPLATE_IDS: TemplateId[] = [
  "classic",
  "modern",
  "executive",
  "corporate",
  "technical",
  "creative",
  "academic",
  "fresh",
  "twocol",
  "ats",
  "vivid",
  "royal",
  "emerald",
  "crimson",
  "ocean",
  "sunset",
  "graphite",
  "goldline",
  "berry",
  "forest",
  "azure",
];

/** Field-level migration: never throws, never drops recognizable content. */
export function migrateDoc(raw: unknown): ResumeDoc {
  const base = createEmptyDoc();
  const r = (raw ?? {}) as Record<string, unknown>;
  const b = (r.basics ?? {}) as Record<string, unknown>;
  const doc: ResumeDoc = {
    ...base,
    id: idOf(r.id),
    name: str(r.name, base.name) || base.name,
    template: TEMPLATE_IDS.includes(r.template as TemplateId)
      ? (r.template as TemplateId)
      : DEFAULT_TEMPLATE,
    createdAt: typeof r.createdAt === "number" ? r.createdAt : base.createdAt,
    updatedAt: typeof r.updatedAt === "number" ? r.updatedAt : base.updatedAt,
    basics: {
      fullName: str(b.fullName),
      headline: str(b.headline),
      email: str(b.email),
      phone: str(b.phone),
      city: str(b.city),
      country: str(b.country),
      address: str(b.address),
    },
    summary: str(r.summary),
    experience: arr<Record<string, unknown>>(r.experience).map((e) => ({
      id: idOf(e.id),
      company: str(e.company),
      title: str(e.title),
      employmentType: str(e.employmentType),
      location: str(e.location),
      startDate: str(e.startDate),
      endDate: str(e.endDate),
      current: bool(e.current),
      responsibilities: arr<string>(e.responsibilities).filter((x) => typeof x === "string"),
      achievements: arr<string>(e.achievements).filter((x) => typeof x === "string"),
    })),
    education: arr<Record<string, unknown>>(r.education).map((e) => ({
      id: idOf(e.id),
      institution: str(e.institution),
      degree: str(e.degree),
      field: str(e.field),
      location: str(e.location),
      startDate: str(e.startDate),
      graduationDate: str(e.graduationDate),
      grade: str(e.grade),
      additional: str(e.additional),
    })),
    skills: arr<Record<string, unknown>>(r.skills).map((g) => ({
      id: idOf(g.id),
      name: str(g.name),
      items: arr<string>(g.items).filter((x) => typeof x === "string"),
    })),
    projects: arr<Record<string, unknown>>(r.projects).map((p) => ({
      id: idOf(p.id),
      name: str(p.name),
      description: str(p.description),
      technologies: str(p.technologies),
      role: str(p.role),
      url: str(p.url),
      repoUrl: str(p.repoUrl),
      contributions: arr<string>(p.contributions).filter((x) => typeof x === "string"),
    })),
    certifications: arr<Record<string, unknown>>(r.certifications).map((c) => ({
      id: idOf(c.id),
      name: str(c.name),
      issuer: str(c.issuer),
      issueDate: str(c.issueDate),
      expirationDate: str(c.expirationDate),
      credentialId: str(c.credentialId),
      credentialUrl: str(c.credentialUrl),
    })),
    profileLinks: arr<Record<string, unknown>>(r.profileLinks).map((l) => ({
      id: idOf(l.id),
      platform: str(l.platform, "custom"),
      label: str(l.label),
      url: str(l.url),
      visible: bool(l.visible, true),
    })),
    customSections: arr<Record<string, unknown>>(r.customSections).map((c) => ({
      id: idOf(c.id),
      kind: str(c.kind, "custom") as CustomSectionKind,
      title: str(c.title, "Section"),
      items: arr<Record<string, unknown>>(c.items).map((i) => ({
        id: idOf(i.id),
        title: str(i.title),
        subtitle: str(i.subtitle),
        date: str(i.date),
        description: str(i.description),
        url: str(i.url),
      })),
    })),
    order: arr<Record<string, unknown>>(r.order)
      .filter((o) => typeof o.key === "string")
      .map((o) => ({ key: str(o.key), visible: bool(o.visible, true) })),
  };
  if (!doc.order.length) doc.order = defaultOrder();
  return doc;
}

/* ------------------------------------------------------------------ */
/* Text extraction (analysis, keyword matching, AI payloads)           */
/* ------------------------------------------------------------------ */

export function docText(doc: ResumeDoc): string {
  const parts: string[] = [];
  const b = doc.basics;
  parts.push(b.fullName, b.headline, b.email, b.phone, b.city, b.country, b.address);
  parts.push(doc.summary);
  for (const e of doc.experience) {
    parts.push(e.company, e.title, e.employmentType, e.location, e.startDate, e.endDate);
    parts.push(...e.responsibilities, ...e.achievements);
  }
  for (const e of doc.education) {
    parts.push(e.institution, e.degree, e.field, e.location, e.grade, e.additional);
  }
  for (const g of doc.skills) parts.push(g.name, ...g.items);
  for (const p of doc.projects) {
    parts.push(p.name, p.description, p.technologies, p.role, ...p.contributions);
  }
  for (const c of doc.certifications) parts.push(c.name, c.issuer, c.credentialId);
  for (const s of doc.customSections) {
    parts.push(s.title);
    for (const i of s.items) parts.push(i.title, i.subtitle, i.date, i.description);
  }
  for (const l of doc.profileLinks) parts.push(l.label, l.url);
  return parts.filter(Boolean).join("\n");
}

export function wordCount(doc: ResumeDoc): number {
  const t = docText(doc).trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Deep clone safe for our plain-data docs. */
export function cloneDoc(doc: ResumeDoc): ResumeDoc {
  return structuredClone(doc);
}
