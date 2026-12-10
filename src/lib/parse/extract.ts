/**
 * Structure extractor: turns a parsed paragraph stream (DOCX/ODT) into the
 * normalized ResumeDoc + a transparency report.
 *
 * Principles:
 *  - Never silently discard content: unclassifiable lines are preserved in an
 *    "Additional information (imported)" section and listed in the report.
 *  - Extract every hyperlink; platform-recognised profile links are enabled
 *    by default, others are preserved but hidden until the user opts in.
 *  - Heuristics are best-effort; the mandatory review step lets users fix
 *    anything before generating the resume.
 */

import {
  type ResumeDoc,
  type ExperienceEntry,
  type EducationEntry,
  type SkillGroup,
  type ProjectEntry,
  type CertificationEntry,
  type CustomSection,
  type CustomSectionKind,
  type ProfileLink,
  type SectionItem,
  createEmptyDoc,
  defaultOrder,
  uid,
} from "../model";
import { detectPlatform, isDuplicateUrl, normalizeUrl, platformByKey } from "../profileLinks";
import type { ParsedDoc, Paragraph } from "./types";

export interface ExtractionResult {
  doc: ResumeDoc;
  /** Lines we could not confidently classify — preserved, surfaced in review. */
  unmapped: string[];
  warnings: string[];
  stats: { paragraphs: number; links: number; sections: string[] };
}

/* ------------------------------------------------------------------ */
/* Regex helpers                                                       */
/* ------------------------------------------------------------------ */

const MON = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;
const YEAR = String.raw`(?:19|20)\d{2}`;
const SLASH_DATE = String.raw`\d{1,2}/\d{4}`;
const DATE_ONE = `${MON}\\.?\\s+${YEAR}|${YEAR}|${SLASH_DATE}`;
const DATE_END = `${DATE_ONE}|present|current|now|till\\s+date|to\\s+date`;
const DATE_RANGE = new RegExp(`(${DATE_ONE})\\s*(?:-|–|—|\\bto\\b)\\s*(${DATE_END})`, "i");
const EMAIL_RE = /[^\s@,;|<>"']+@[^\s@,;|<>"']+\.[A-Za-z]{2,}/g;
const URL_RE = /https?:\/\/[^\s,;|<>"')\]]+/gi;
const BULLET_GLYPH = /^[\s]*[•·▪◦‣∙*oO\-–—]\s+/;

const ACHIEVEMENT_RE =
  /(\d+(\.\d+)?\s*%)|\b(increas|reduc|improv|grew|growth|saved|saving|achiev|exceed|deliver|generat|launch|cut\b|boost|award|ranked|top\s+\d|faster|efficien|revenue|customers?|users?|clients?)/i;

const DEGREE_WORD_RE =
  /\b(bachelor(?:'?s)?|master(?:'?s)?|doctorate|mba|diploma|associate)\b/i;
/** Abbreviations are matched case-sensitively so "be"/"in" never match. */
const DEGREE_ABBR_RE =
  /\bB\.(?:S(?:\.C)?|Tech|E|A(?:rch)?|Com|CA|CS)\b|\bM\.(?:S(?:\.C)?|Tech|E|A(?:rch)?|Com|CA|CS)\b|\bBSc\b|\bMSc\b|\bBCA\b|\bMCA\b|\bPh\.?D\b|\bMBA\b/;
const isDegreeLine = (s: string): boolean => DEGREE_WORD_RE.test(s) || DEGREE_ABBR_RE.test(s);

const ORG_RE =
  /\b(university|college|institute|school|academy|academia|iit|nit|iiit|iim|inc|ltd|llc|corp|corp\.|company|association|society|foundation|consortium|committee|google|microsoft|amazon|aws|oracle|meta|facebook|apple|ibm|intel|nvidia|salesforce|adobe|sap|cisco|tcs|infosys|wipro|accenture|deloitte|coursera|udemy|edx|pluralsight|linkedin learning|ieee|acm|red hat|docker|kubernetes)\b/i;

const STREET_RE =
  /\b\d{1,4}\b[^,]*\b(road|rd\.?|street|st\.?|ave|avenue|lane|nagar|colony|cross|layout|apartment|apt\.?|floor|house|block|sector|phase|drive|way|court|place)\b|\b\d{6}\b|\bpin(?:code)?\b/i;

type BucketKind =
  | "preamble"
  | "contact"
  | "links"
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "custom";

interface Bucket {
  kind: BucketKind;
  title: string;
  customKind?: CustomSectionKind;
  paras: Paragraph[];
  /** Unknown-heading custom buckets must not be created for preamble text. */
  fromUnknownHeading?: boolean;
}

interface SectionPattern {
  test: RegExp;
  kind: BucketKind;
  customKind?: CustomSectionKind;
}

const SECTION_PATTERNS: SectionPattern[] = [
  { test: /^(?:\d+[\.)]\s*)?(?:professional|career|executive|management|personal)?\s*(?:summary|objective|profile|about(?:\s+me)?|introduction|personal\s+statement|career\s+highlights|career\s+objective)\s*:?\s*$/i, kind: "summary" },
  { test: /^(?:\d+[\.)]\s*)?(?:(?:work|professional|employment|relevant|industry|technical|leadership)\s+)*experience(?:\s+history)?\s*:?\s*$/i, kind: "experience" },
  { test: /^(?:\d+[\.)]\s*)?(?:education|academic\s+(?:background|qualifications?|history)|qualifications?|degrees?|schooling)\s*:?\s*$/i, kind: "education" },
  { test: /^(?:\d+[\.)]\s*)?(?:technical\s+)?(?:skills|technologies|competencies|expertise|tech\s+stack|core\s+strengths|areas?\s+of\s+expertise|proficiencies)\s*:?\s*$/i, kind: "skills" },
  { test: /^(?:\d+[\.)]\s*)?(?:key\s+|personal\s+|selected\s+|academic\s+)?projects?(?:\s+&\s+portfolio)?\s*:?\s*$/i, kind: "projects" },
  { test: /^(?:\d+[\.)]\s*)?(?:certifications?|certificates|licenses?|professional\s+development|courses|trainings?)\s*:?\s*$/i, kind: "certifications" },
  { test: /^(?:\d+[\.)]\s*)?(?:awards?|achievements?|honou?rs|recognitions?|accolades)\s*:?\s*$/i, kind: "custom", customKind: "awards" },
  { test: /^(?:\d+[\.)]\s*)?languages?\s*:?\s*$/i, kind: "custom", customKind: "languages" },
  { test: /^(?:\d+[\.)]\s*)?(?:publications?|papers|journal\s+articles?)\s*:?\s*$/i, kind: "custom", customKind: "publications" },
  { test: /^(?:\d+[\.)]\s*)?(?:volunteer(?:\s+experience)?|community\s+(?:service|involvement))\s*:?\s*$/i, kind: "custom", customKind: "volunteer" },
  { test: /^(?:\d+[\.)]\s*)?research\s+(?:experience|background|interests?)?\s*:?\s*$/i, kind: "custom", customKind: "research" },
  { test: /^(?:\d+[\.)]\s*)?(?:interests?|hobbies)\s*:?\s*$/i, kind: "custom", customKind: "interests" },
  { test: /^(?:\d+[\.)]\s*)?(?:memberships?|affiliations?|professional\s+memberships?)\s*:?\s*$/i, kind: "custom", customKind: "memberships" },
  { test: /^(?:\d+[\.)]\s*)?contact(?:\s+information| details| info)?\s*:?\s*$/i, kind: "contact" },
  { test: /^(?:\d+[\.)]\s*)?(?:links|online\s+presence|profiles|social\s+(?:media|links)|find\s+me\s+online|web\s+presence)\s*:?\s*$/i, kind: "links" },
];

function matchSection(text: string): SectionPattern | null {
  const t = text.trim().replace(/\s+/g, " ");
  for (const p of SECTION_PATTERNS) if (p.test.test(t)) return p;
  return null;
}

function stripBullet(t: string): string {
  return t.replace(BULLET_GLYPH, "").trim();
}

interface DateExtract {
  found: boolean;
  start: string;
  end: string;
  current: boolean;
  rest: string;
}

function extractDateRange(line: string): DateExtract {
  const m = DATE_RANGE.exec(line);
  if (!m) return { found: false, start: "", end: "", current: false, rest: line };
  const start = m[1].trim();
  const endRaw = m[2].trim();
  const current = /present|current|now|till\s+date|to\s+date/i.test(endRaw);
  const rest = (line.slice(0, m.index) + " " + line.slice(m.index + m[0].length))
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[|,;:.\s]+/, "")
    .replace(/[|,;:\s]+$/, "")
    .trim();
  return { found: true, start, end: current ? "" : endRaw, current, rest };
}

function splitSegments(s: string): string[] {
  return s
    .split(/\s*[|•·▪]\s*|\s+[–—]\s+(?![A-Za-z]*\d{4})|\s+-\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* Contact extraction                                                  */
/* ------------------------------------------------------------------ */

interface ContactInfo {
  email: string;
  phone: string;
  city: string;
  country: string;
  address: string;
}

function extractContact(lines: string[], contact: ContactInfo, exclude: string[] = []): void {
  const skip = new Set(exclude.map((s) => s.trim()).filter(Boolean));
  for (const raw of lines) {
    let line = raw;
    if (skip.has(line.trim())) continue;
    // Remove date ranges first so "2019 - 2021" is never read as a phone number.
    line = extractDateRange(line).rest;
    if (!contact.email) {
      const em = EMAIL_RE.exec(line);
      EMAIL_RE.lastIndex = 0;
      if (em) contact.email = em[0];
    }
    if (!contact.phone) {
      const candidates = line.match(/\+?\d[\d\s().-]{6,}\d/g) ?? [];
      for (const c of candidates) {
        const digits = c.replace(/\D/g, "");
        if (digits.length >= 7 && digits.length <= 15 && !/^\d{4}$/.test(c.trim())) {
          contact.phone = c.trim().replace(/\s+/g, " ");
          break;
        }
      }
    }
    if (!contact.address && STREET_RE.test(line) && !line.includes("@")) {
      contact.address = line.trim();
    }
    if (!contact.city && !line.includes("@")) {
      const loc = /^([^,]{2,40}),\s*([^,]{2,40})$/.exec(line.trim());
      const noDigits = !/\d/.test(line);
      if (loc && noDigits && line.length <= 60) {
        contact.city = loc[1].trim();
        contact.country = loc[2].trim();
      } else if (
        noDigits &&
        line.length <= 30 &&
        !line.includes(":") &&
        !DATE_RANGE.test(line) &&
        /^[A-Za-zÀ-ÿ'.\s-]+$/.test(line) &&
        !/(experience|summary|skills|education|contact|links|engineer|developer|manager|analyst|designer|scientist|architect|consultant|student)/i.test(line)
      ) {
        // Single-word location (e.g. "Bengaluru") only in the preamble zone.
        contact.city = contact.city || line.trim();
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Entry parsers                                                       */
/* ------------------------------------------------------------------ */

function parseExperience(paras: Paragraph[]): ExperienceEntry[] {
  const entries: ExperienceEntry[] = [];
  let cur: ExperienceEntry | null = null;
  let awaitingCompany = false;

  const newEntry = (): ExperienceEntry => ({
    id: uid("exp_"),
    company: "",
    title: "",
    employmentType: "",
    location: "",
    startDate: "",
    endDate: "",
    current: false,
    responsibilities: [],
    achievements: [],
  });

  const applyHeader = (entry: ExperienceEntry, header: string) => {
    let rest = header;
    const typeMatch = /\b(full[\s-]?time|part[\s-]?time|contract|internship|intern|freelance|temporary|permanent)\b/i.exec(rest);
    if (typeMatch) {
      entry.employmentType = typeMatch[1].replace(/\b\w/g, (c) => c.toUpperCase());
      rest = (rest.slice(0, typeMatch.index) + " " + rest.slice(typeMatch.index + typeMatch[0].length)).replace(/\s+/g, " ").trim();
    }
    const parts = splitSegments(rest);
    if (parts.length === 1) {
      const at = /^(.*?)\s+(?:at|@)\s+(.*)$/i.exec(parts[0]);
      if (at) {
        entry.title = at[1].trim();
        entry.company = at[2].trim();
        awaitingCompany = false;
      } else {
        if (!entry.title) {
          entry.title = parts[0];
          awaitingCompany = true;
        } else if (!entry.company && awaitingCompany) {
          entry.company = parts[0];
          awaitingCompany = false;
        } else if (!entry.company) {
          entry.company = parts[0];
        } else {
          entry.responsibilities.push(parts[0]);
        }
      }
    } else {
      entry.title = entry.title || parts[0];
      entry.company = entry.company || parts[1] || "";
      if (parts[2]) entry.location = entry.location || parts[2];
      awaitingCompany = false;
    }
  };

  for (const p of paras) {
    const raw = p.text.trim();
    if (!raw) continue;
    const isBullet = p.bullet || BULLET_GLYPH.test(raw);
    const t = stripBullet(raw);

    if (isBullet) {
      if (!cur) {
        cur = newEntry();
        entries.push(cur);
      }
      if (ACHIEVEMENT_RE.test(t)) cur.achievements.push(t);
      else cur.responsibilities.push(t);
      continue;
    }

    const date = extractDateRange(t);

    if (date.found) {
      if (!cur) {
        cur = newEntry();
        entries.push(cur);
        if (date.rest) applyHeader(cur, date.rest);
      } else if (!cur.startDate) {
        // Date line belonging to the current entry (possibly with location).
        if (date.rest && !cur.location) {
          const segs = splitSegments(date.rest);
          if (segs.length === 1 && !cur.title) applyHeader(cur, date.rest);
          else if (segs.length >= 1 && !cur.location) cur.location = segs[segs.length - 1];
        }
      } else {
        // Current entry already has dates → this starts a new one.
        const next = newEntry();
        entries.push(next);
        cur = next;
        if (date.rest) applyHeader(cur, date.rest);
      }
      cur.startDate = date.start || cur.startDate;
      cur.endDate = date.end || cur.endDate;
      cur.current = date.current || cur.current;
      continue;
    }

    const hasContent = !!cur && (cur.responsibilities.length > 0 || cur.achievements.length > 0);
    const headerLike = p.bold || /(?:\s|^)(?:at|@)(?:\s|$)/i.test(t);

    if (!cur) {
      cur = newEntry();
      entries.push(cur);
      applyHeader(cur, t);
      continue;
    }
    if (awaitingCompany && !hasContent && t.length <= 60) {
      cur.company = cur.company || t;
      awaitingCompany = false;
      continue;
    }
    if (!cur.title) {
      applyHeader(cur, t);
      continue;
    }
    if (!cur.company && t.length <= 60 && !hasContent) {
      cur.company = t;
      continue;
    }
    if (hasContent && (headerLike || (!p.bold && t.split(/\s+/).length <= 10 && /^[A-Z]/.test(t)))) {
      // Likely a new entry header without dates.
      const next = newEntry();
      entries.push(next);
      cur = next;
      applyHeader(cur, t);
      continue;
    }
    if (!hasContent && !cur.company && !cur.title) {
      applyHeader(cur, t);
      continue;
    }
    // Trailing descriptive line → keep as responsibility (never discard).
    cur.responsibilities.push(t);
  }

  return entries.filter((e) => e.title || e.company || e.responsibilities.length || e.achievements.length);
}

function parseEducation(paras: Paragraph[]): EducationEntry[] {
  const entries: EducationEntry[] = [];
  let cur: EducationEntry | null = null;

  const newEntry = (): EducationEntry => ({
    id: uid("edu_"),
    institution: "",
    degree: "",
    field: "",
    location: "",
    startDate: "",
    graduationDate: "",
    grade: "",
    additional: "",
  });

  for (const p of paras) {
    const raw = p.text.trim();
    if (!raw) continue;
    const isBullet = p.bullet || BULLET_GLYPH.test(raw);
    const t = stripBullet(raw);

    const date = extractDateRange(t);
    if (date.found && (!cur || !cur.graduationDate || !cur.startDate)) {
      if (!cur) {
        cur = newEntry();
        entries.push(cur);
        if (date.rest) handleLine(cur, date.rest);
      } else {
        if (date.rest && !cur.institution && !cur.degree) handleLine(cur, date.rest);
        else if (date.rest && !cur.location && splitSegments(date.rest).length === 1 && !isDegreeLine(date.rest) && !ORG_RE.test(date.rest)) {
          cur.location = date.rest;
        }
      }
      if (!cur.startDate) cur.startDate = date.start;
      cur.graduationDate = date.end || cur.graduationDate || date.start;
      continue;
    }

    if (!cur) {
      cur = newEntry();
      entries.push(cur);
    }
    handleLine(cur, t);
    void isBullet;
  }

  function handleLine(e: EducationEntry, line: string) {
    if (!line) return;
    if (!e.degree && isDegreeLine(line)) {
      const inSplit = /^(.*?)\s+(?:in|of)\s+(.*)$/i.exec(line);
      if (inSplit && inSplit[1].length > 3) {
        e.degree = inSplit[1].trim();
        e.field = inSplit[2].trim().replace(/[.,;]+$/, "");
      } else {
        e.degree = line;
      }
      return;
    }
    if (!e.institution && ORG_RE.test(line) && !isDegreeLine(line)) {
      e.institution = line;
      return;
    }
    if (!e.grade && /^(?:gpa|cgpa|grade|percentage|marks|score)\b|^[\d.]+\/\s*10\b|\bfirst class\b|\bdistinction\b|\d{2,3}(?:\.\d+)?\s*%/i.test(line) && line.length <= 60) {
      e.grade = line;
      return;
    }
    if (!e.institution && line.length <= 70 && !e.degree) {
      e.institution = line;
      return;
    }
    if (!e.location && /^[^,]{2,30},\s*[^,]{2,30}$/.test(line) && !/\d{4}/.test(line)) {
      e.location = line;
      return;
    }
    e.additional = e.additional ? `${e.additional} • ${line}` : line;
  }

  return entries.filter((e) => e.institution || e.degree || e.field || e.additional);
}

function parseSkills(paras: Paragraph[], bucketTitle: string): SkillGroup[] {
  const groups: SkillGroup[] = [];
  let defaultGroup: SkillGroup | null = null;

  const ensureDefault = () => {
    if (!defaultGroup) {
      defaultGroup = { id: uid("skl_"), name: bucketTitle.replace(/:$/, "") || "Skills", items: [] };
      groups.push(defaultGroup);
    }
    return defaultGroup;
  };

  const splitItems = (s: string): string[] =>
    s
      .split(/\s*[|,;•·]\s*|\s+\/\s+/)
      .map((x) => x.trim())
      .filter((x) => x.length > 0 && x.length <= 80);

  for (const p of paras) {
    const t = stripBullet(p.text);
    if (!t) continue;
    const colon = /^([^:]{2,45}):\s*(.+)$/.exec(t);
    if (colon && !/https?:|@/i.test(colon[1])) {
      const name = colon[1].trim();
      const existing = groups.find((g) => g.name.toLowerCase() === name.toLowerCase());
      const g = existing ?? { id: uid("skl_"), name, items: [] };
      if (!existing) groups.push(g);
      g.items.push(...splitItems(colon[2]));
      continue;
    }
    const items = splitItems(t);
    const g = ensureDefault();
    g.items.push(...items);
  }

  for (const g of groups) {
    g.items = Array.from(new Set(g.items));
  }
  return groups.filter((g) => g.items.length);
}

function parseProjects(paras: Paragraph[]): ProjectEntry[] {
  const entries: ProjectEntry[] = [];
  let cur: ProjectEntry | null = null;

  const newEntry = (): ProjectEntry => ({
    id: uid("prj_"),
    name: "",
    description: "",
    technologies: "",
    role: "",
    url: "",
    repoUrl: "",
    contributions: [],
  });

  for (const p of paras) {
    const raw = p.text.trim();
    if (!raw) continue;
    const isBullet = p.bullet || BULLET_GLYPH.test(raw);
    const t = stripBullet(raw);

    if (!cur || (!isBullet && p.bold && cur.name)) {
      cur = newEntry();
      entries.push(cur);
    }

    if (isBullet) {
      cur.contributions.push(t);
      continue;
    }

    const urlMatch = /(https?:\/\/[^\s,;|)]+)/i.exec(t);
    if (urlMatch && t.length <= 120) {
      const u = urlMatch[1];
      if (/github\.com/i.test(u)) cur.repoUrl = cur.repoUrl || u;
      else cur.url = cur.url || u;
      const without = t.replace(urlMatch[0], "").replace(/^[\s:–—-]+/, "").trim();
      if (!cur.name && without) cur.name = without;
      continue;
    }

    const tech = /^(?:technologies|tech\s*stack|stack|built\s+with|tools)\s*:?\s*(.+)$/i.exec(t);
    if (tech) {
      cur.technologies = cur.technologies ? `${cur.technologies}, ${tech[1].trim()}` : tech[1].trim();
      continue;
    }
    const role = /^role\s*:?\s*(.+)$/i.exec(t);
    if (role) {
      cur.role = role[1].trim();
      continue;
    }

    if (!cur.name) {
      cur.name = t;
      continue;
    }
    cur.description = cur.description ? `${cur.description} ${t}` : t;
  }

  return entries.filter((e) => e.name || e.description || e.contributions.length);
}

function parseCertifications(paras: Paragraph[], links: Paragraph["links"]): CertificationEntry[] {
  const entries: CertificationEntry[] = [];
  let cur: CertificationEntry | null = null;

  for (const p of paras) {
    const raw = p.text.trim();
    if (!raw) continue;
    const isBullet = p.bullet || BULLET_GLYPH.test(raw);
    const t = stripBullet(raw);

    if (isBullet && cur) {
      // Extra detail line.
      if (!cur.issuer && t.length <= 60) cur.issuer = t;
      continue;
    }

    const date = extractDateRange(t);
    const idMatch = /(?:credential|cert(?:ificate)?|registration)?\s*id\s*:?\s*([A-Za-z0-9][A-Za-z0-9-]{2,})/i.exec(t);
    const urlMatch = /(https?:\/\/[^\s,;|)]+)/i.exec(t);

    const entry: CertificationEntry = {
      id: uid("cert_"),
      name: "",
      issuer: "",
      issueDate: date.found ? date.start : "",
      expirationDate: date.found && !date.current ? date.end : "",
      credentialId: idMatch ? idMatch[1] : "",
      credentialUrl: urlMatch ? urlMatch[1] : "",
    };

    let rest = date.found ? date.rest : t;
    if (idMatch) rest = rest.replace(idMatch[0], "").trim();
    if (urlMatch) rest = rest.replace(urlMatch[0], "").trim();
    rest = rest.replace(/^[\s|,;:–—-]+|[\s|,;:–—-]+$/g, "");

    const parts = splitSegments(rest).filter((s) => !/^(?:issued|expires?)\b/i.test(s));
    if (parts.length) {
      entry.name = parts[0];
      const org = parts.slice(1).find((s) => ORG_RE.test(s)) ?? (parts.length > 1 && !/\d{4}/.test(parts[1]) ? parts[1] : "");
      entry.issuer = org || entry.issuer;
      const extra = parts.slice(1).filter((s) => s !== org && s.length <= 80);
      if (extra.length && !entry.credentialId) {
        const maybeId = extra.find((s) => /^[A-Za-z0-9-]{6,}$/.test(s));
        if (maybeId) entry.credentialId = maybeId;
      }
    }

    if (!entry.name) continue;
    entries.push(entry);
    cur = entry;
  }

  void links;
  return entries;
}

function parseCustomItems(paras: Paragraph[], title: string, kind: CustomSectionKind): CustomSection {
  const items: SectionItem[] = [];
  let cur: SectionItem | null = null;

  for (const p of paras) {
    const raw = p.text.trim();
    if (!raw) continue;
    const isBullet = p.bullet || BULLET_GLYPH.test(raw);
    const t = stripBullet(raw);

    const urlMatch = /(https?:\/\/[^\s,;|)]+)/i.exec(t);

    if (!isBullet || !cur) {
      cur = {
        id: uid("itm_"),
        title: t.replace(urlMatch?.[0] ?? "", "").replace(/^[\s:–—-]+|[\s:–—-]+$/g, "").trim() || t,
        subtitle: "",
        date: "",
        description: "",
        url: urlMatch?.[0] ?? "",
      };
      const date = extractDateRange(cur.title);
      if (date.found) {
        cur.date = date.current ? `${date.start} – Present` : `${date.start} – ${date.end}`;
        cur.title = date.rest || cur.title;
      }
      items.push(cur);
      continue;
    }
    cur.description = cur.description ? `${cur.description} • ${t}` : t;
    if (urlMatch && !cur.url) cur.url = urlMatch[0];
  }

  return { id: uid("sec_"), kind, title, items };
}

/* ------------------------------------------------------------------ */
/* Main entry point                                                    */
/* ------------------------------------------------------------------ */

const NON_PROFILE_HOSTS = /^(?:www\.)?(?:google\.com|accounts\.google\.com|drive\.google\.com|mail\.google\.com|youtube\.com|youtu\.be)$/i;

function collectLinks(paras: Paragraph[]): ProfileLink[] {
  const out: ProfileLink[] = [];
  const push = (rawUrl: string, anchor: string) => {
    const url = normalizeUrl(rawUrl);
    if (!url || /^mailto:/i.test(rawUrl)) return;
    let host = "";
    try {
      host = new URL(url).hostname;
    } catch {
      return;
    }
    if (NON_PROFILE_HOSTS.test(host)) return;
    if (out.some((l) => isDuplicateUrl(l.url, url))) return;

    const platform = detectPlatform(url);
    const recognized = platform !== "website";
    const hint =
      recognized ||
      /portfolio|website|blog|site|profile|page|handle|account/i.test(anchor) ||
      /\/in\/|\/users\/|\/@|\/profile/i.test(new URL(url).pathname);
    const def = platformByKey(platform);
    out.push({
      id: uid("lnk_"),
      platform,
      label: (recognized ? def?.label : anchor.trim().slice(0, 40)) || "Website",
      url,
      visible: recognized || hint,
    });
  };

  for (const p of paras) {
    for (const l of p.links) {
      if (/^(https?:|www\.)/i.test(l.href)) push(l.href, l.text || "");
    }
    const bare = p.text.match(URL_RE) ?? [];
    for (const b of bare) push(b.replace(/[.)]+$/, ""), "");
    URL_RE.lastIndex = 0;
  }
  return out;
}

export function extractResume(parsed: ParsedDoc): ExtractionResult {
  const warnings = [...parsed.warnings];
  const paragraphs = parsed.paragraphs.filter((p) => p.text.trim() || p.links.length);

  /* ---- 1. Sectionise ------------------------------------------- */
  const buckets: Bucket[] = [];
  let currentBucket: Bucket = { kind: "preamble", title: "", paras: [] };
  buckets.push(currentBucket);
  let sawKnownSection = false;

  for (const p of paragraphs) {
    const t = p.text.trim();
    const known = t.length <= 60 ? matchSection(t) : null;
    const isHeadingStyle = p.heading !== null && t.length <= 60 && !t.includes("@") && !/https?:\/\//i.test(t);
    const isCaps =
      t.length <= 45 &&
      t === t.toUpperCase() &&
      /[A-Z]/.test(t) &&
      t.split(/\s+/).length <= 6 &&
      !/\d{4}/.test(t);

    const looksHeading = !!known || (isHeadingStyle && sawKnownSection) || (isCaps && (known || sawKnownSection));

    if (looksHeading && !(p.bullet && !known)) {
      if (known) {
        sawKnownSection = true;
        currentBucket = {
          kind: known.kind,
          title: t.replace(/:$/, ""),
          customKind: known.customKind,
          paras: [],
        };
      } else if (isHeadingStyle || isCaps) {
        // Unknown heading AFTER known sections → preserve as its own section.
        currentBucket = {
          kind: "custom",
          title: t.replace(/:$/, ""),
          customKind: "custom",
          paras: [],
          fromUnknownHeading: true,
        };
      } else {
        currentBucket.paras.push(p);
        continue;
      }
      buckets.push(currentBucket);
      continue;
    }
    currentBucket.paras.push(p);
  }

  /* ---- 2. Contact & name from preamble + contact buckets -------- */
  const contact: ContactInfo = { email: "", phone: "", city: "", country: "", address: "" };
  const preamble = buckets.find((b) => b.kind === "preamble")!;
  const contactBuckets = buckets.filter((b) => b.kind === "contact");
  const contactLines = [...preamble.paras, ...contactBuckets.flatMap((b) => b.paras)].map((p) => p.text);

  // Name & headline: first clean lines of the preamble (before contact parsing
  // so the name is never mistaken for a location).
  let fullName = "";
  let headline = "";
  for (const p of preamble.paras) {
    const t = p.text.trim();
    if (!t) continue;
    const isClean =
      t.length <= 60 &&
      !t.includes("@") &&
      !/https?:\/\//i.test(t) &&
      !DATE_RANGE.test(t) &&
      !STREET_RE.test(t) &&
      !/^(?:phone|email|tel|mobile|address)\b/i.test(t);
    if (!isClean) continue;
    const hasDigits = /\d/.test(t);
    if (!fullName && !hasDigits) {
      fullName = t;
      continue;
    }
    if (!headline && t !== fullName && !/^[^,]+,[^,]+$/.test(t)) {
      headline = t;
      break;
    }
  }

  extractContact(contactLines, contact, [fullName, headline]);
  if (!contact.city && !contact.country) {
    // "City, Country" may have been consumed as headline — recover it.
    if (headline && /^[^,]{2,30},\s*[^,]{2,30}$/.test(headline) && !/\d/.test(headline)) {
      const [c, co] = headline.split(",");
      contact.city = c.trim();
      contact.country = co.trim();
      headline = "";
    }
  }

  /* ---- 3. Parse each content bucket ----------------------------- */
  const doc = createEmptyDoc();
  doc.basics = {
    fullName,
    headline,
    email: contact.email,
    phone: contact.phone,
    city: contact.city,
    country: contact.country,
    address: contact.address,
  };

  const unmapped: string[] = [];
  const sectionTitles: string[] = [];
  const customSections: CustomSection[] = [];

  const contentBuckets = buckets.filter(
    (b) => b.kind !== "preamble" && b.kind !== "contact" && b.paras.length > 0
  );

  for (const b of contentBuckets) {
    if (b.kind === "summary") {
      doc.summary = b.paras.map((p) => p.text.trim()).filter(Boolean).join("\n");
      sectionTitles.push("Professional Summary");
    } else if (b.kind === "experience") {
      doc.experience = parseExperience(b.paras);
      sectionTitles.push("Work Experience");
    } else if (b.kind === "education") {
      doc.education = parseEducation(b.paras);
      sectionTitles.push("Education");
    } else if (b.kind === "skills") {
      doc.skills = parseSkills(b.paras, b.title || "Skills");
      sectionTitles.push("Skills");
    } else if (b.kind === "projects") {
      doc.projects = parseProjects(b.paras);
      sectionTitles.push("Projects");
    } else if (b.kind === "certifications") {
      doc.certifications = parseCertifications(b.paras, []);
      sectionTitles.push("Certifications");
    } else if (b.kind === "links") {
      // Handled by collectLinks below; text lines with URLs are covered.
      sectionTitles.push(b.title || "Links");
    } else if (b.kind === "custom") {
      const custom = parseCustomItems(b.paras, b.title || "Section", b.customKind ?? "custom");
      if (custom.items.length) {
        customSections.push(custom);
        sectionTitles.push(custom.title);
        doc.order.push({ key: `custom:${custom.id}`, visible: true });
      }
    }
  }

  /* ---- 4. Profile links ---------------------------------------- */
  doc.profileLinks = collectLinks(paragraphs);

  /* ---- 5. Unmapped content → preserved section ------------------ */
  // Anything that never reached a model field: preamble leftovers + link-bucket
  // text lines without URLs.
  for (const p of preamble.paras) {
    const t = p.text.trim();
    if (!t) continue;
    if (t === fullName || t === headline) continue;
    if (t.includes(contact.email) && contact.email) continue;
    if (contact.phone && t.includes(contact.phone)) continue;
    if (contact.address && t === contact.address) continue;
    if (URL_RE.test(t)) {
      URL_RE.lastIndex = 0;
      continue;
    }
    URL_RE.lastIndex = 0;
    if (DATE_RANGE.test(t)) continue;
    unmapped.push(t);
  }
  for (const b of buckets.filter((x) => x.kind === "links")) {
    for (const p of b.paras) {
      const t = p.text.trim();
      if (t && !URL_RE.test(t)) unmapped.push(t);
      URL_RE.lastIndex = 0;
    }
  }

  if (unmapped.length) {
    const imported: CustomSection = {
      id: uid("sec_"),
      kind: "custom",
      title: "Additional information (imported)",
      items: unmapped.map((t) => ({ id: uid("itm_"), title: t, subtitle: "", date: "", description: "", url: "" })),
    };
    customSections.push(imported);
    doc.order.push({ key: `custom:${imported.id}`, visible: true });
    warnings.push(
      `${unmapped.length} line${unmapped.length > 1 ? "s" : ""} could not be automatically classified — they were kept in "Additional information (imported)" so nothing is lost.`
    );
  }

  doc.customSections = customSections;
  if (!doc.order.length) doc.order = defaultOrder();

  /* ---- 6. Sanity: at least the summary must hold stray text ----- */
  const hasAnyContent = Boolean(
    doc.experience.length ||
      doc.education.length ||
      doc.skills.length ||
      doc.projects.length ||
      doc.summary ||
      doc.basics.fullName
  );
  if (!hasAnyContent) {
    doc.summary = paragraphs.map((p) => p.text.trim()).filter(Boolean).join("\n");
    warnings.push("No resume structure was detected — all text was placed in the summary for you to reorganise.");
  }

  const usedLinks = doc.profileLinks.length;
  if (usedLinks) {
    warnings.push(
      `${usedLinks} profile link${usedLinks > 1 ? "s" : ""} extracted — review which ones should appear on your resume.`
    );
  }

  return {
    doc,
    unmapped,
    warnings,
    stats: {
      paragraphs: paragraphs.length,
      links: usedLinks,
      sections: sectionTitles,
    },
  };
}
