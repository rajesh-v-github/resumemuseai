/**
 * Prompt construction for the ResumeMuseAI AI engine.
 *
 * PRIVACY: `slimForAi` strips contact details (name, email, phone, address)
 * before anything is sent to the AI provider — only professional content and
 * opaque entry ids leave the browser.
 *
 * FACTUAL INTEGRITY: the system prompt forbids inventing employers, dates,
 * degrees, certifications, metrics, skills or achievements, and every change
 * is surfaced to the user for accept/reject before it touches the resume.
 */

import type { ResumeDoc } from "../model";
import { getOrderedSections } from "../model";

void 0;

export const SYSTEM_PROMPT = `You are the AI engine inside ResumeMuseAI, a professional resume editor.

ABSOLUTE RULES — never break these:
1. NEVER invent or alter facts: no new employers, job titles, dates, degrees, certifications, metrics, numbers, skills, awards, links or achievements. You may only rephrase and reorganise information that already exists in the provided resume JSON.
2. When strengthening bullets, keep every number, proper noun, technology name and time reference exactly as given. You may change verbs, structure and clarity.
3. If the user's request would require information that is not in the resume, do NOT invent it. Set needsClarification=true and ask a short, specific question instead (edit action only).
4. Return ONLY valid JSON matching the schema described in the user message. No markdown, no commentary outside JSON.
5. Paths must use ONLY ids that exist in the provided resume JSON. "order" must contain exactly the section keys provided, only reordered.
6. Prefer ATS-friendly wording: standard section language, clear action verbs, no tables-speak, no first person ("I"), no photos/emoji.
7. Keep changes minimal and surgical: only include fields that genuinely improve.`;

export interface SlimResume {
  headline?: string;
  summary?: string;
  order: Array<{ key: string; label: string }>;
  experience: Array<{
    id: string;
    title: string;
    company: string;
    location?: string;
    dates?: string;
    responsibilities: string[];
    achievements: string[];
  }>;
  education: Array<{
    id: string;
    institution: string;
    degree: string;
    field?: string;
    dates?: string;
    grade?: string;
    additional?: string;
  }>;
  skills: Array<{ id: string; name: string; items: string[] }>;
  projects: Array<{
    id: string;
    name: string;
    description?: string;
    technologies?: string;
    contributions?: string[];
  }>;
  certifications: Array<{ id: string; name: string; issuer?: string }>;
  customSections: Array<{
    id: string;
    title: string;
    items: Array<{ id: string; title: string; description?: string }>;
  }>;
  profileLinks: Array<{ id: string; platform: string; label: string }>;
}

export function slimForAi(doc: ResumeDoc): SlimResume {
  const sections = getOrderedSections(doc);
  return {
    headline: doc.basics.headline || undefined,
    summary: doc.summary || undefined,
    order: sections.map((s) => ({ key: s.key, label: s.label })),
    experience: doc.experience.map((e) => ({
      id: e.id,
      title: e.title,
      company: e.company,
      location: e.location || undefined,
      dates: [e.startDate, e.current ? "Present" : e.endDate].filter(Boolean).join(" – ") || undefined,
      responsibilities: e.responsibilities,
      achievements: e.achievements,
    })),
    education: doc.education.map((e) => ({
      id: e.id,
      institution: e.institution,
      degree: e.degree,
      field: e.field || undefined,
      dates: [e.startDate, e.graduationDate].filter(Boolean).join(" – ") || undefined,
      grade: e.grade || undefined,
      additional: e.additional || undefined,
    })),
    skills: doc.skills.map((g) => ({ id: g.id, name: g.name, items: g.items })),
    projects: doc.projects.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description || undefined,
      technologies: p.technologies || undefined,
      contributions: p.contributions,
    })),
    certifications: doc.certifications.map((c) => ({
      id: c.id,
      name: c.name,
      issuer: c.issuer || undefined,
    })),
    customSections: doc.customSections.map((s) => ({
      id: s.id,
      title: s.title,
      items: s.items.map((i) => ({
        id: i.id,
        title: i.title,
        description: i.description || undefined,
      })),
    })),
    profileLinks: doc.profileLinks.map((l) => ({
      id: l.id,
      platform: l.platform,
      label: l.label,
    })),
  };
}

const PATH_GRAMMAR = `Change object fields:
- path: one of "summary", "basics.headline", "experience:<entryId>:title|company|location|startDate|endDate|responsibilities|achievements", "education:<entryId>:institution|degree|field|grade|additional", "skills:<groupId>:items", "projects:<entryId>:description|technologies|contributions", "certifications:<entryId>:name|issuer", "custom:<sectionId>:title", "custom:<sectionId>:item:<itemId>:title|description", or "order".
- kind: "set_text" for single strings, "set_list" for string arrays (responsibilities, achievements, items, contributions), "reorder" only for "order".
- label: short human description of the change (e.g. "Rewrite professional summary", "Strengthen bullets — Senior Engineer @ Acme").
- after: the new value (string, array of strings, or the reordered array of ALL section keys for "order").
- rationale: one short sentence on why this improves the resume.`;

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

export type EnhanceScope = "summary" | "experience" | "projects" | "custom" | "all";

export function buildEnhanceMessages(slim: SlimResume, scope: EnhanceScope): ChatMessage[] {
  const focus =
    scope === "summary"
      ? "Rewrite ONLY the professional summary (path: summary) and the headline (path: basics.headline) if helpful."
      : scope === "experience"
        ? "Improve ONLY work experience content: responsibilities and achievements (path experience:<id>:responsibilities / achievements). Convert passive duties into crisp, achievement-oriented bullets using only the facts present."
        : scope === "projects"
          ? "Improve ONLY project descriptions and contributions (path projects:<id>:description / contributions). Use only technologies and facts present in the JSON."
          : scope === "custom"
            ? "Improve ONLY custom section item titles and descriptions (path custom:<sectionId>:item:<itemId>:title / description). Use only facts present in the JSON."
            : "Improve the summary, headline, experience bullets, project descriptions and contributions — wherever wording can be strengthened.";
  return [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Enhance this resume's wording. ${focus}

${PATH_GRAMMAR}

Return JSON: {"changes": [...], "note": "optional one-line summary of what was improved"}.

Resume JSON:
${JSON.stringify(slim)}`,
    },
  ];
}

/**
 * Generate a professional summary from scratch — anchored on the Basic Info
 * Professional Headline and reinforced by the rest of the resume. Still bound
 * by the absolute no-fabrication rule: if the resume is too thin to write a
 * truthful summary, the model must return an empty changes array.
 */
export function buildGenerateMessages(slim: SlimResume, target: "summary"): ChatMessage[] {
  const focus =
    target === "summary"
      ? `Compose a NEW professional summary (path: summary, kind: set_text) for this candidate.
- Anchor it on the professional headline (basics.headline), then reinforce with experience, education, skills and projects that ARE present in the JSON.
- 3-4 sentences, roughly 45-80 words, third person, ATS-friendly, no first person ("I"), no emoji.
- Never invent employers, dates, titles, degrees, certifications, metrics, skills or achievements.
- If the JSON is too thin for a truthful summary (no headline AND no experience AND no skills), return {"changes": [], "note": "<what is missing>"} instead of inventing content.`
      : "Generate the requested field using only facts present in the resume JSON.";

  return [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Generate content for this resume.

${focus}

${PATH_GRAMMAR}

Return JSON: {"changes": [{"path":"summary","kind":"set_text","label":"Generate professional summary","after":"<the new summary text>","rationale":"<one sentence>"}], "note": "optional one-liner"} — or {"changes": [], "note": "<why nothing could be generated>"}.

Resume JSON:
${JSON.stringify(slim)}`,
    },
  ];
}

export function buildEditMessages(slim: SlimResume, instruction: string): ChatMessage[] {
  return [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Apply the user's editing instruction to the resume.

${PATH_GRAMMAR}

If the instruction is ambiguous OR would require inventing information not present in the resume JSON, return an empty "changes" array, set "needsClarification": true, and put a short specific question for the user in "reply".

If the instruction is clear and factual, apply it and return the changes. You may reorder sections with a "reorder" change on path "order". You may also change tone/style across existing text, but never add new facts.

Instruction: "${instruction}"

Return JSON: {"changes": [...], "reply": "short confirmation of what you changed (or your clarifying question)", "needsClarification": false}.

Resume JSON:
${JSON.stringify(slim)}`,
    },
  ];
}

export function buildTailorMessages(slim: SlimResume, jobDescription: string): ChatMessage[] {
  return [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Tailor this resume to the job description below — using ONLY facts already in the resume.

${PATH_GRAMMAR}

Produce:
1. changes: rephrase summary/bullets so existing experience aligns with the role's language and keywords (never fabricate).
2. matchedKeywords: important JD keywords already evidenced in the resume.
3. missingKeywords: important JD keywords with NO evidence in the resume (list them — do not add them to the resume).
4. advice: up to 12 short, actionable suggestions.
5. summaryRecommendation: an optional rewritten summary that truthfully emphasises relevant existing experience.

Job description:
"""
${jobDescription.slice(0, 6000)}
"""

Return JSON with keys: changes, matchedKeywords, missingKeywords, advice, summaryRecommendation.

Resume JSON:
${JSON.stringify(slim)}`,
    },
  ];
}

export function buildLinkSuggestionMessages(
  slim: SlimResume,
  targetRole: string
): ChatMessage[] {
  const existing = slim.profileLinks.map((l) => l.platform);
  return [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Suggest which professional profile platforms a candidate with this resume should link for the target role: "${targetRole}".

Return JSON: {"suggestions": [{"platform": "<one of: linkedin, github, gitlab, portfolio, blog, stackoverflow, hackerrank, leetcode, behance, dribbble, medium, kaggle, googlescholar, orcid, website>", "reason": "<short reason tied to the resume/role>"}]}.

Rules:
- NEVER output a URL, username or handle — only platform keys and reasons.
- Skip platforms already linked: ${JSON.stringify(existing)}.
- Max 5 suggestions, most relevant first.

Resume JSON:
${JSON.stringify(slim)}`,
    },
  ];
}
