/**
 * Professional & social profile links — platform registry, smart URL
 * recognition, validation, normalization, de-duplication and role-based
 * suggestions. Used by: manual form, upload extraction, AI panel,
 * preview templates, PDF and DOCX export.
 */

import type { ProfileLink } from "./model";
import { uid } from "./model";

export interface PlatformDef {
  key: string;
  label: string;
  /** Host patterns used to recognise the platform from a URL. */
  hosts: string[];
  /** Optional path hints (e.g. linkedin requires /in/). */
  pathHint?: RegExp;
  placeholder: string;
  /** Letter shown in the badge icon (unless a brand icon key matches). */
  glyph: string;
  /** Brand icon key handled by PlatformIcon (BrandIcons.tsx), or "globe". */
  icon?: string;
}

export const PLATFORMS: PlatformDef[] = [
  { key: "linkedin", label: "LinkedIn", hosts: ["linkedin.com", "www.linkedin.com"], pathHint: /\/in\//i, placeholder: "https://linkedin.com/in/your-name", glyph: "in", icon: "linkedin" },
  { key: "github", label: "GitHub", hosts: ["github.com", "www.github.com"], placeholder: "https://github.com/your-username", glyph: "GH", icon: "github" },
  { key: "gitlab", label: "GitLab", hosts: ["gitlab.com", "www.gitlab.com"], placeholder: "https://gitlab.com/your-username", glyph: "GL", icon: "gitlab" },
  { key: "portfolio", label: "Portfolio", hosts: [], placeholder: "https://your-portfolio.com", glyph: "www", icon: "globe" },
  { key: "blog", label: "Blog", hosts: [], placeholder: "https://your-blog.com", glyph: "B" },
  { key: "stackoverflow", label: "Stack Overflow", hosts: ["stackoverflow.com", "www.stackoverflow.com"], pathHint: /\/users\//i, placeholder: "https://stackoverflow.com/users/…", glyph: "SO", icon: "stackoverflow" },
  { key: "hackerrank", label: "HackerRank", hosts: ["hackerrank.com", "www.hackerrank.com"], placeholder: "https://hackerrank.com/your-username", glyph: "HR", icon: "hackerrank" },
  { key: "leetcode", label: "LeetCode", hosts: ["leetcode.com", "www.leetcode.com"], placeholder: "https://leetcode.com/your-username", glyph: "LC", icon: "leetcode" },
  { key: "behance", label: "Behance", hosts: ["behance.net", "www.behance.net"], placeholder: "https://behance.net/your-username", glyph: "Be", icon: "behance" },
  { key: "dribbble", label: "Dribbble", hosts: ["dribbble.com", "www.dribbble.com"], placeholder: "https://dribbble.com/your-username", glyph: "Dr", icon: "dribbble" },
  { key: "medium", label: "Medium", hosts: ["medium.com", "www.medium.com"], placeholder: "https://medium.com/@your-username", glyph: "M", icon: "medium" },
  { key: "kaggle", label: "Kaggle", hosts: ["kaggle.com", "www.kaggle.com"], placeholder: "https://kaggle.com/your-username", glyph: "K", icon: "kaggle" },
  { key: "googlescholar", label: "Google Scholar", hosts: ["scholar.google.com", "scholar.google.co.in"], placeholder: "https://scholar.google.com/citations?user=…", glyph: "GS", icon: "googlescholar" },
  { key: "orcid", label: "ORCID", hosts: ["orcid.org", "www.orcid.org"], placeholder: "https://orcid.org/0000-0000-0000-0000", glyph: "iD", icon: "orcid" },
  { key: "x", label: "X (Twitter)", hosts: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"], placeholder: "https://x.com/your-handle", glyph: "X", icon: "x" },
  { key: "facebook", label: "Facebook", hosts: ["facebook.com", "www.facebook.com", "fb.com", "www.fb.com"], placeholder: "https://facebook.com/your-profile", glyph: "f", icon: "facebook" },
  { key: "instagram", label: "Instagram", hosts: ["instagram.com", "www.instagram.com"], placeholder: "https://instagram.com/your-handle", glyph: "Ig", icon: "instagram" },
  { key: "youtube", label: "YouTube", hosts: ["youtube.com", "www.youtube.com", "youtu.be"], placeholder: "https://youtube.com/@your-channel", glyph: "YT", icon: "youtube" },
  { key: "website", label: "Website", hosts: [], placeholder: "https://your-website.com", glyph: "W", icon: "globe" },
];

export const platformByKey = (key: string): PlatformDef | undefined =>
  PLATFORMS.find((p) => p.key === key);

export function platformLabel(key: string, fallback?: string): string {
  return platformByKey(key)?.label ?? fallback ?? key;
}

/* ------------------------------------------------------------------ */
/* URL handling                                                        */
/* ------------------------------------------------------------------ */

/** Add a scheme, trim noise. Returns "" when the input can't be a URL. */
export function normalizeUrl(raw: string): string {
  let s = raw.trim();
  if (!s) return "";
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  try {
    const u = new URL(s);
    if (!u.hostname.includes(".")) return "";
    u.hostname = u.hostname.toLowerCase();
    let out = u.toString();
    if (out.endsWith("/") && u.pathname === "/") out = out.slice(0, -1);
    return out;
  } catch {
    return "";
  }
}

export function validateUrl(raw: string): string | null {
  if (!raw.trim()) return null; // links are optional
  const n = normalizeUrl(raw);
  if (!n) return "Enter a valid URL, e.g. https://github.com/your-name";
  return null;
}

/** Recognise the platform from a URL. Falls back to "website". */
export function detectPlatform(raw: string): string {
  const n = normalizeUrl(raw);
  if (!n) return "website";
  let host = "";
  let path = "";
  try {
    const u = new URL(n);
    host = u.hostname.toLowerCase().replace(/^www\./, "");
    path = u.pathname;
  } catch {
    return "website";
  }
  for (const p of PLATFORMS) {
    if (!p.hosts.length) continue;
    const hit = p.hosts.some((h) => host === h.replace(/^www\./, "") || host.endsWith("." + h.replace(/^www\./, "")));
    if (!hit) continue;
    if (p.pathHint && !p.pathHint.test(path)) continue;
    return p.key;
  }
  // Personal site heuristic: anything else is a website/blog.
  return "website";
}

/** Stable identity for de-duplication (ignores scheme/www/trailing slash). */
export function urlIdentity(raw: string): string {
  const n = normalizeUrl(raw).toLowerCase();
  return n.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
}

export function isDuplicateUrl(a: string, b: string): boolean {
  const ia = urlIdentity(a);
  return !!ia && ia === urlIdentity(b);
}

/** Build a profile link from a URL, auto-filling platform + label. */
export function linkFromUrl(raw: string, labelOverride?: string): ProfileLink | null {
  const url = normalizeUrl(raw);
  if (!url) return null;
  const platform = detectPlatform(url);
  const def = platformByKey(platform);
  return {
    id: uid("lnk_"),
    platform,
    label: labelOverride || def?.label || "Website",
    url,
    visible: true,
  };
}

/* ------------------------------------------------------------------ */
/* Role-based suggestions (local rules — never fabricates URLs)        */
/* ------------------------------------------------------------------ */

const ROLE_RULES: Array<{ match: RegExp; keys: string[] }> = [
  { match: /(software|developer|engineer|full[\s-]?stack|backend|frontend|devops|sre|mobile|android|ios|architect|qa|test)/i, keys: ["linkedin", "github", "stackoverflow"] },
  { match: /(data|machine learning|ml|ai|nlp|analyst|analytics|research scientist|kaggle)/i, keys: ["linkedin", "github", "kaggle"] },
  { match: /(design|ux|ui|graphic|creative|brand|product design)/i, keys: ["linkedin", "behance", "dribbble"] },
  { match: /(academic|professor|phd|research|scholar|postdoc|scientist|lecturer)/i, keys: ["googlescholar", "orcid", "linkedin"] },
  { match: /(writer|author|content|journalist|editor|copywriter|marketing|seo)/i, keys: ["medium", "linkedin"] },
  { match: /(manager|lead|head|director|vp|principal|chief|product manager)/i, keys: ["linkedin", "github"] },
];

/** Suggest platform keys for a target role. Only platform ids — never URLs. */
export function suggestLinkPlatforms(role: string): string[] {
  if (!role.trim()) return ["linkedin", "github"];
  for (const rule of ROLE_RULES) {
    if (rule.match.test(role)) return rule.keys;
  }
  return ["linkedin", "website"];
}
