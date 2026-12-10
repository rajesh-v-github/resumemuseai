/**
 * Resume quality analysis — fully local, instant, free, private.
 *
 * Deliberately NOT a fake "ATS score": each check explains WHY the
 * recommendation matters. Framed as guidance, never as a hiring prediction.
 */

import type { ResumeDoc } from "../model";
import { getOrderedSections, wordCount } from "../model";
import { isValidEmail, isValidPhone, parseDateYM } from "../utils";
import { estimatePages } from "./keywords";

export type CheckStatus = "pass" | "warn" | "fail" | "info";

export interface QualityCheck {
  id: string;
  category:
    | "Completeness"
    | "Content"
    | "Readability"
    | "Formatting"
    | "ATS"
    | "Presentation";
  status: CheckStatus;
  title: string;
  detail: string;
  suggestion?: string;
  /** Editor path to jump to ("summary", "basics", "experience", …). */
  path?: string;
}

export interface QualityReport {
  checks: QualityCheck[];
  passed: number;
  total: number;
  verdict: "Strong" | "Good" | "Needs work";
  wordCount: number;
  pages: number;
}

const ACHIEVE_VERB_RE =
  /\b(led|built|designed|launched|delivered|increased|reduced|improved|grew|saved|migrated|automated|implemented|introduced|owned|drove|created|developed|shipped|streamlined|mentored|negotiated|generated|cut|scaled|optimized|optimised|accelerated|resolved|established|pioneered|orchestrated|managed|architected)\b/i;

export function analyzeResume(doc: ResumeDoc): QualityReport {
  const checks: QualityCheck[] = [];
  const b = doc.basics;
  const words = wordCount(doc);
  const pages = estimatePages(words);

  /* -------- Completeness -------- */
  const missingContact = [
    !b.email && "email",
    !b.phone && "phone",
    !b.city && !b.country && "location",
  ].filter(Boolean) as string[];
  checks.push(
    missingContact.length === 0
      ? {
          id: "contact",
          category: "Completeness",
          status: "pass",
          title: "Contact details complete",
          detail: "Email, phone and location are present — recruiters can reach you.",
          path: "basics",
        }
      : {
          id: "contact",
          category: "Completeness",
          status: "warn",
          title: `Missing ${missingContact.join(", ")}`,
          detail: "Recruiters commonly filter on contact completeness; missing details can stall follow-ups.",
          suggestion: `Add your ${missingContact.join(" and ")}.`,
          path: "basics",
        }
  );

  if (b.email && !isValidEmail(b.email)) {
    checks.push({
      id: "email-format",
      category: "Completeness",
      status: "fail",
      title: "Email address looks invalid",
      detail: "A malformed email can break ATS contact parsing and recruiter replies.",
      suggestion: "Fix the email format (e.g. name@example.com).",
      path: "basics",
    });
  }
  if (b.phone && !isValidPhone(b.phone)) {
    checks.push({
      id: "phone-format",
      category: "Completeness",
      status: "warn",
      title: "Phone number looks unusual",
      detail: "7–15 digits is the expected range for parsing systems.",
      path: "basics",
    });
  }

  checks.push(
    b.headline.trim()
      ? {
          id: "headline",
          category: "Completeness",
          status: "pass",
          title: "Professional headline present",
          detail: "A headline gives instant context above the summary.",
          path: "basics",
        }
      : {
          id: "headline",
          category: "Completeness",
          status: "warn",
          title: "No professional headline",
          detail: "Headlines help recruiters and ATS quickly classify your seniority and focus.",
          suggestion: "Add one, e.g. “Senior Software Engineer | Distributed Systems”.",
          path: "basics",
        }
  );

  const summaryLen = doc.summary.trim().length;
  checks.push(
    summaryLen === 0
      ? {
          id: "summary",
          category: "Content",
          status: "warn",
          title: "Professional summary missing",
          detail: "The summary is the first thing humans read and a keyword-rich zone for ATS.",
          suggestion: "Write 2–4 sentences covering experience, strengths and focus.",
          path: "summary",
        }
      : summaryLen < 120
        ? {
            id: "summary",
            category: "Content",
            status: "info",
            title: "Summary is very short",
            detail: "120–600 characters lets you cover core keywords without padding.",
            suggestion: "Expand with specific strengths and domains.",
            path: "summary",
          }
        : summaryLen > 900
          ? {
              id: "summary",
              category: "Content",
              status: "info",
              title: "Summary is long",
              detail: "Very long summaries lose reader attention in the first 6 seconds.",
              suggestion: "Tighten to the three most relevant points.",
              path: "summary",
            }
          : {
              id: "summary",
              category: "Content",
              status: "pass",
              title: "Summary length is on target",
              detail: "Concise and scannable.",
              path: "summary",
            }
  );

  checks.push(
    doc.experience.length > 0
      ? {
          id: "experience-present",
          category: "Completeness",
          status: "pass",
          title: `${doc.experience.length} work experience ${doc.experience.length === 1 ? "entry" : "entries"}`,
          detail: "Employment history is the core of most resumes.",
          path: "experience",
        }
      : {
          id: "experience-present",
          category: "Completeness",
          status: "fail",
          title: "No work experience added",
          detail: "Even fresh graduates benefit from internships, freelance or volunteer roles.",
          suggestion: "Add experience — including internships or substantial projects.",
          path: "experience",
        }
  );

  checks.push(
    doc.education.length > 0
      ? {
          id: "education-present",
          category: "Completeness",
          status: "pass",
          title: "Education present",
          detail: "Degrees and institutions are verified by most recruiters early.",
          path: "education",
        }
      : {
          id: "education-present",
          category: "Completeness",
          status: "warn",
          title: "No education added",
          detail: "Missing education sections raise questions for most roles.",
          suggestion: "Add degrees, bootcamps or certifications you hold.",
          path: "education",
        }
  );

  const skillCount = doc.skills.reduce((n, g) => n + g.items.length, 0);
  checks.push(
    skillCount >= 8
      ? {
          id: "skills-count",
          category: "Content",
          status: "pass",
          title: `${skillCount} skills listed`,
          detail: "A broad, grouped skill set improves keyword coverage for ATS.",
          path: "skills",
        }
      : skillCount > 0
        ? {
            id: "skills-count",
            category: "Content",
            status: "info",
            title: "Few skills listed",
            detail: "Most JDs screen for 10+ relevant skills; group them (Languages, Cloud, Tools…).",
            suggestion: "Add relevant, truthful skills in grouped categories.",
            path: "skills",
          }
        : {
            id: "skills-count",
            category: "Content",
            status: "warn",
            title: "No skills section",
            detail: "Skills are a primary keyword zone for applicant tracking systems.",
            suggestion: "Add grouped skills that match your real abilities.",
            path: "skills",
          }
  );

  /* -------- Experience quality -------- */
  const allBullets = doc.experience.flatMap((e) => [...e.responsibilities, ...e.achievements]);
  if (doc.experience.length > 0) {
    const entriesMissingDates = doc.experience.filter((e) => !e.startDate);
    checks.push(
      entriesMissingDates.length === 0
        ? {
            id: "dates",
            category: "Formatting",
            status: "pass",
            title: "All roles dated",
            detail: "Consistent date ranges keep chronology trustworthy.",
            path: "experience",
          }
        : {
            id: "dates",
            category: "Formatting",
            status: "warn",
            title: `${entriesMissingDates.length} role${entriesMissingDates.length > 1 ? "s" : ""} missing start dates`,
            detail: "Undated roles are often flagged as gaps by reviewers and parsers.",
            suggestion: "Add start (and end) dates to every role.",
            path: "experience",
          }
    );

    const dateIssues: string[] = [];
    for (const e of doc.experience) {
      const s = parseDateYM(e.startDate);
      const end = e.current ? null : parseDateYM(e.endDate);
      if (s && end && end < s) dateIssues.push(e.title || e.company);
    }
    checks.push(
      dateIssues.length === 0
        ? {
            id: "date-order",
            category: "Formatting",
            status: "pass",
            title: "Date ranges are consistent",
            detail: "No end-before-start anomalies detected.",
            path: "experience",
          }
        : {
            id: "date-order",
            category: "Formatting",
            status: "fail",
            title: `Date conflict in ${dateIssues.length} role${dateIssues.length > 1 ? "s" : ""}`,
            detail: `End date precedes start date (${dateIssues.slice(0, 3).join(", ")}). Chronology errors undermine credibility.`,
            suggestion: "Fix the affected date ranges.",
            path: "experience",
          }
    );

    const thinEntries = doc.experience.filter(
      (e) => e.responsibilities.length + e.achievements.length < 2
    );
    checks.push(
      thinEntries.length === 0
        ? {
            id: "bullet-depth",
            category: "Content",
            status: "pass",
            title: "Every role has substance",
            detail: "Each role carries at least two supporting points.",
            path: "experience",
          }
        : {
            id: "bullet-depth",
            category: "Content",
            status: "warn",
            title: `${thinEntries.length} thin role${thinEntries.length > 1 ? "s" : ""}`,
            detail: "Roles with fewer than 2 bullets look incomplete to recruiters.",
            suggestion: "Add responsibilities and measurable achievements for each role.",
            path: "experience",
          }
    );

    const quantified = allBullets.filter((t) => /\d/.test(t)).length;
    const ratio = allBullets.length ? quantified / allBullets.length : 0;
    checks.push(
      ratio >= 0.3
        ? {
            id: "quantified",
            category: "Content",
            status: "pass",
            title: "Strong use of numbers",
            detail: `${Math.round(ratio * 100)}% of bullets contain figures — quantified impact reads as evidence.`,
            path: "experience",
          }
        : {
            id: "quantified",
            category: "Content",
            status: allBullets.length ? "info" : "warn",
            title: "Bullets could be more results-driven",
            detail: "Only " +
              Math.round(ratio * 100) +
              "% of bullets include numbers. Metrics (%, time, scale) make claims credible.",
            suggestion: "Add truthful metrics: “reduced build time by 40%”, “served 12k users”.",
            path: "experience",
          }
    );

    const weakVerbs = allBullets.filter(
      (t) => /^(responsible for|worked on|helped|assisted|duties included|involved in)\b/i.test(t.trim())
    );
    checks.push(
      weakVerbs.length === 0
        ? {
            id: "weak-verbs",
            category: "Readability",
            status: "pass",
            title: "Bullets start strong",
            detail: "No duty-style openers (“responsible for…”) detected.",
            path: "experience",
          }
        : {
            id: "weak-verbs",
            category: "Readability",
            status: "warn",
            title: `${weakVerbs.length} bullet${weakVerbs.length > 1 ? "s" : ""} start weakly`,
            detail: "Openers like “responsible for” describe duties, not impact.",
            suggestion: "Start with strong verbs: led, built, reduced, launched.",
            path: "experience",
          }
    );
  }

  /* -------- Readability -------- */
  const firstPerson = [doc.summary, ...allBullets].filter((t) => /\b(I |I'|my |me )\b/.test(t));
  checks.push(
    firstPerson.length === 0
      ? {
          id: "first-person",
          category: "Readability",
          status: "pass",
          title: "Third-person/implied voice throughout",
          detail: "Standard resume convention — reads confident, not conversational.",
          path: "summary",
        }
      : {
          id: "first-person",
          category: "Readability",
          status: "info",
          title: "First-person language found",
          detail: `${firstPerson.length} line${firstPerson.length > 1 ? "s" : ""} use “I/my/me”. Resumes usually imply the subject.`,
          suggestion: "Drop pronouns: “I led the migration” → “Led the migration”.",
          path: "summary",
        }
  );

  if (allBullets.length >= 6) {
    const starters = allBullets.map((t) => (t.trim().split(/\s+/)[0] || "").toLowerCase());
    const freq = new Map<string, number>();
    for (const s of starters) if (s && ACHIEVE_VERB_RE.test(s)) freq.set(s, (freq.get(s) ?? 0) + 1);
    const repeated = [...freq.entries()].filter(([, n]) => n >= 4);
    checks.push(
      repeated.length === 0
        ? {
            id: "verb-variety",
            category: "Readability",
            status: "pass",
            title: "Varied action verbs",
            detail: "No single opening verb dominates your bullets.",
            path: "experience",
          }
        : {
            id: "verb-variety",
            category: "Readability",
            status: "info",
            title: "Repeated action verbs",
            detail: `“${repeated.map(([v]) => v).join("”, “")}” opens4+ bullets. Variety keeps energy high.`,
            suggestion: "Rotate synonyms: built/designed/shipped/implemented.",
            path: "experience",
          }
    );
  }

  /* -------- Links & presentation -------- */
  const visibleLinks = doc.profileLinks.filter((l) => l.visible);
  const badLinks = doc.profileLinks.filter((l) => !/^https?:\/\//i.test(l.url));
  checks.push(
    badLinks.length
      ? {
          id: "link-format",
          category: "Presentation",
          status: "fail",
          title: "Invalid profile link URL",
          detail: `${badLinks.length} link${badLinks.length > 1 ? "s do" : " does"} not start with http(s):// and won't be clickable in exports.`,
          suggestion: "Edit the link URL (e.g. https://github.com/you).",
          path: "profileLinks",
        }
      : visibleLinks.length > 0
        ? {
            id: "link-format",
            category: "Presentation",
            status: "pass",
            title: `${visibleLinks.length} profile link${visibleLinks.length > 1 ? "s" : ""} will be clickable`,
            detail: "PDF and DOCX exports embed working hyperlinks.",
            path: "profileLinks",
          }
        : {
            id: "link-format",
            category: "Presentation",
            status: "info",
            title: "No profile links shown",
            detail: "LinkedIn/GitHub/portfolio links let recruiters verify your work instantly.",
            suggestion: "Add at least one professional profile link.",
            path: "profileLinks",
          }
  );

  const sections = getOrderedSections(doc);
  const hidden = sections.filter((s) => !s.visible).length;
  checks.push(
    hidden === 0
      ? { id: "section-visibility", category: "Formatting", status: "pass", title: "All sections visible", detail: "Nothing is hidden from your export.", path: "sections" }
      : {
          id: "section-visibility",
          category: "Formatting",
          status: "info",
          title: `${hidden} section${hidden > 1 ? "s" : ""} hidden`,
          detail: "Hidden sections are excluded from preview and exports — intended?",
          path: "sections",
        }
  );

  checks.push({
    id: "length",
    category: "ATS",
    status: pages <= 2 ? "pass" : pages === 3 ? "info" : "warn",
    title: `≈${pages} page${pages > 1 ? "s" : ""} (${words} words)`,
    detail:
      pages <= 2
        ? "One to two pages is the recruiter-friendly norm for most experience levels."
        : "Three-plus pages is justified mainly for senior/academic profiles; otherwise trim older roles.",
    suggestion: pages > 2 ? "Condense older roles to 1–2 bullets each." : undefined,
    path: "sections",
  });

  checks.push({
    id: "ats-template",
    category: "ATS",
    status: "info",
    title: "ATS readability depends on template choice",
    detail:
      "Single-column templates with standard headings parse most reliably. Avoid over-stylised layouts for high-volume applications.",
    suggestion: "The “ATS-Friendly Single Column” template is the safest bet for large employers.",
    path: "templates",
  });

  const optionalMissing = (
    [
      !doc.projects.length && "Projects",
      !doc.certifications.length && "Certifications",
      !doc.customSections.some((s) => s.kind === "languages") && "Languages",
    ].filter(Boolean) as string[]
  );
  if (optionalMissing.length && words > 200) {
    checks.push({
      id: "optional-sections",
      category: "Completeness",
      status: "info",
      title: `Consider adding: ${optionalMissing.join(", ")}`,
      detail: "These sections are optional but can strengthen applications when relevant to the role.",
      path: "sections",
    });
  }

  /* -------- Verdict -------- */
  const scored = checks.filter((c) => c.status !== "info");
  const passed = scored.filter((c) => c.status === "pass").length;
  const total = scored.length;
  const ratio = total ? passed / total : 0;
  const verdict: QualityReport["verdict"] =
    ratio >= 0.8 ? "Strong" : ratio >= 0.55 ? "Good" : "Needs work";

  return { checks, passed, total, verdict, wordCount: words, pages };
}
