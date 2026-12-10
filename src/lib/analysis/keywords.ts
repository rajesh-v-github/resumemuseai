/**
 * Job-description keyword extraction & resume matching — 100% local,
 * instant, free, and private (nothing leaves the browser).
 */

const STOPWORDS = new Set(
  `a an the and or but if then else of in on at to for from by with as is are was were be been being this that these those it its we our you your i my me he she they them their not no nor so than too very can will just should would could may might must have has had do does did done doing about into over under after before during while above below up down out off again further once here when where why how all any both each few more most other some such only own same too s t don now here's there's let's you're we're they're etc via per vs eg ie etc. also across among within without upon inside outside upon am pm new using used use work working works job jobs role roles position positions company companies team teams candidate candidates applicant applicants please required requirements requirement desired preferred preferred's years year experience experiences strong good great excellent ability abilities skills skill knowledge understanding background based well including include includes related required's must's plus across across`.split(
    /\s+/
  )
);

export interface KeywordCount {
  term: string;
  count: number;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s/-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.\/-]+|[.\/-]+$/g, ""))
    .filter((t) => t.length >= 2 && t.length <= 40 && !STOPWORDS.has(t) && !/^\d+$/.test(t));
}

/** Frequency-ranked keywords (unigrams + meaningful bigrams). */
export function extractKeywords(text: string, limit = 40): KeywordCount[] {
  const tokens = tokenize(text);
  const counts = new Map<string, number>();

  for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1);

  // Bigrams: skip stopword-adjacent pairs, keep tech-ish phrases.
  for (let i = 0; i < tokens.length - 1; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (STOPWORDS.has(a) || STOPWORDS.has(b)) continue;
    const bi = `${a} ${b}`;
    counts.set(bi, (counts.get(bi) ?? 0) + 1);
  }

  const list = [...counts.entries()]
    .map(([term, count]) => ({ term, count }))
    .filter((k) => k.count >= 1);

  // Prefer longer/multi-word and higher-frequency terms.
  list.sort((a, b) => {
    const score = (k: KeywordCount) =>
      k.count * 10 + (k.term.includes(" ") ? 6 : 0) + Math.min(k.term.length, 12) / 4;
    return score(b) - score(a);
  });

  // Drop bigrams that are just repeats of a dominant unigram ("experience experience").
  const out: KeywordCount[] = [];
  const unigramTop = new Set(
    list.filter((k) => !k.term.includes(" ")).slice(0, 15).map((k) => k.term)
  );
  for (const k of list) {
    if (k.term.includes(" ") && k.count === 1) {
      const [a, b] = k.term.split(" ");
      if (a === b) continue;
    }
    out.push(k);
    if (out.length >= limit) break;
  }
  void unigramTop;
  return out;
}

function includesTerm(haystackLower: string, term: string): boolean {
  if (term.includes(" ")) return haystackLower.includes(term);
  return new RegExp(`(?:^|[^a-z0-9+#])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:[^a-z0-9+#]|$)`).test(
    haystackLower
  );
}

export interface KeywordMatchResult {
  matched: string[];
  missing: string[];
  jdKeywords: KeywordCount[];
}

export function matchKeywords(resumeText: string, jobDescription: string): KeywordMatchResult {
  const jdKeywords = extractKeywords(jobDescription, 40);
  const hay = resumeText.toLowerCase();
  const matched: string[] = [];
  const missing: string[] = [];
  for (const k of jdKeywords) {
    if (includesTerm(hay, k.term)) matched.push(k.term);
    else missing.push(k.term);
  }
  return { matched, missing, jdKeywords };
}

/** Rough page estimate for guidance (≈500–550 words per A4 page). */
export function estimatePages(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / 520));
}
