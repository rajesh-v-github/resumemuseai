/**
 * Path-based editing engine. The SAME path grammar is used by:
 *  - inline preview editing (EditableText)
 *  - AI change application (accept/reject)
 *  - focus/jump navigation from analysis reports
 *
 * Grammar (see ai/schema.ts):
 *   summary | basics.<field> | experience:<id>:<field> | education:<id>:<field>
 *   skills:<id>:items | projects:<id>:<field> | certifications:<id>:<field>
 *   custom:<sectionId>:title | custom:<sectionId>:item:<itemId>:<field>
 *   array item: append "#<index>" to an array-valued path
 *   order: handled by applyReorder
 */

import type { ResumeDoc } from "@/lib/model";

function segs(path: string): { parts: string[]; index: number | null } {
  let p = path;
  let index: number | null = null;
  const hash = p.indexOf("#");
  if (hash >= 0) {
    const idx = Number(p.slice(hash + 1));
    if (Number.isInteger(idx)) index = idx;
    p = p.slice(0, hash);
  }
  return { parts: p.split(":"), index };
}

function setText(arr: string[], index: number | null, value: string): boolean {
  if (index === null) return false;
  if (index < 0 || index >= arr.length) return false;
  arr[index] = value;
  return true;
}

/** Apply a single-string edit. Returns false when the path doesn't resolve. */
export function applyTextPath(doc: ResumeDoc, path: string, value: string): boolean {
  const { parts, index } = segs(path);

  if (parts[0] === "summary" && parts.length === 1) {
    doc.summary = value;
    return true;
  }

  if (parts[0].startsWith("basics")) {
    const field = (
      parts.length === 2 ? parts[1] : parts[0].slice("basics.".length)
    ) as keyof ResumeDoc["basics"];
    if (field && field in doc.basics) {
      (doc.basics as unknown as Record<string, string>)[field] = value;
      return true;
    }
    return false;
  }

  if (parts[0] === "experience" && parts.length === 3) {
    const e = doc.experience.find((x) => x.id === parts[1]);
    if (!e) return false;
    const field = parts[2];
    if (field === "responsibilities" || field === "achievements") {
      return setText(e[field], index, value);
    }
    if (field in e) {
      (e as unknown as Record<string, unknown>)[field] = value;
      return true;
    }
    return false;
  }

  if (parts[0] === "education" && parts.length === 3) {
    const e = doc.education.find((x) => x.id === parts[1]);
    if (!e) return false;
    if (parts[2] in e) {
      (e as unknown as Record<string, unknown>)[parts[2]] = value;
      return true;
    }
    return false;
  }

  if (parts[0] === "skills" && parts.length === 3) {
    const g = doc.skills.find((x) => x.id === parts[1]);
    if (!g) return false;
    if (parts[2] === "items") return setText(g.items, index, value);
    if (parts[2] === "name") {
      g.name = value;
      return true;
    }
    return false;
  }

  if (parts[0] === "projects" && parts.length === 3) {
    const p = doc.projects.find((x) => x.id === parts[1]);
    if (!p) return false;
    const field = parts[2];
    if (field === "contributions") return setText(p.contributions, index, value);
    if (field in p) {
      (p as unknown as Record<string, unknown>)[field] = value;
      return true;
    }
    return false;
  }

  if (parts[0] === "certifications" && parts.length === 3) {
    const c = doc.certifications.find((x) => x.id === parts[1]);
    if (!c) return false;
    if (parts[2] in c) {
      (c as unknown as Record<string, unknown>)[parts[2]] = value;
      return true;
    }
    return false;
  }

  if (parts[0] === "custom" && parts.length >= 2) {
    const s = doc.customSections.find((x) => x.id === parts[1]);
    if (!s) return false;
    if (parts.length === 3 && parts[2] === "title") {
      s.title = value;
      return true;
    }
    if (parts.length === 5 && parts[2] === "item") {
      const item = s.items.find((x) => x.id === parts[3]);
      if (!item) return false;
      const field = parts[4];
      if (field in item) {
        (item as unknown as Record<string, unknown>)[field] = value;
        return true;
      }
    }
    return false;
  }

  return false;
}

/** Apply a whole-array replacement (AI set_list changes). */
export function applyListPath(doc: ResumeDoc, path: string, value: string[]): boolean {
  const { parts } = segs(path);

  if (parts[0] === "experience" && parts.length === 3) {
    const e = doc.experience.find((x) => x.id === parts[1]);
    if (!e) return false;
    const field = parts[2];
    if (field === "responsibilities" || field === "achievements") {
      e[field] = value.filter((v) => typeof v === "string");
      return true;
    }
    return false;
  }
  if (parts[0] === "skills" && parts.length === 3 && parts[2] === "items") {
    const g = doc.skills.find((x) => x.id === parts[1]);
    if (!g) return false;
    g.items = value.filter((v) => typeof v === "string");
    return true;
  }
  if (parts[0] === "projects" && parts.length === 3 && parts[2] === "contributions") {
    const p = doc.projects.find((x) => x.id === parts[1]);
    if (!p) return false;
    p.contributions = value.filter((v) => typeof v === "string");
    return true;
  }
  if (parts[0] === "order") {
    return applyReorder(doc, value);
  }
  return false;
}

/** Reorder sections; keys must be the exact current set (no add/remove). */
export function applyReorder(doc: ResumeDoc, keys: string[]): boolean {
  const current = doc.order.map((o) => o.key);
  if (keys.length !== current.length) return false;
  const set = new Set(current);
  if (keys.some((k) => !set.has(k))) return false;
  const visibility = new Map(doc.order.map((o) => [o.key, o.visible]));
  doc.order = keys.map((key) => ({ key, visible: visibility.get(key) ?? true }));
  return true;
}

/** Read the current value at a path (for AI before-values & focus). Pure read. */
export function getPathValue(doc: ResumeDoc, path: string): string | string[] | null {
  const { parts } = segs(path);
  if (parts[0] === "order") return doc.order.map((o) => o.key);

  if (parts[0] === "experience" && parts.length === 3) {
    const f = parts[2];
    if (f === "responsibilities" || f === "achievements") {
      const e = doc.experience.find((x) => x.id === parts[1]);
      return e ? e[f] : null;
    }
  }
  if (parts[0] === "skills" && parts.length === 3 && parts[2] === "items") {
    const g = doc.skills.find((x) => x.id === parts[1]);
    return g ? g.items : null;
  }
  if (parts[0] === "projects" && parts.length === 3 && parts[2] === "contributions") {
    const p = doc.projects.find((x) => x.id === parts[1]);
    return p ? p.contributions : null;
  }
  return getPathText(doc, path);
}

function getPathText(doc: ResumeDoc, path: string): string | null {
  const { parts } = segs(path);
  if (parts[0] === "summary") return doc.summary;
  if (parts[0].startsWith("basics")) {
    const f = (
      parts.length === 2 ? parts[1] : parts[0].slice("basics.".length)
    ) as keyof ResumeDoc["basics"];
    return f in doc.basics ? doc.basics[f] : null;
  }
  const targets: Array<Record<string, unknown>> = [];
  if (parts[0] === "experience") {
    const e = doc.experience.find((x) => x.id === parts[1]);
    if (e) targets.push(e as unknown as Record<string, unknown>);
  } else if (parts[0] === "education") {
    const e = doc.education.find((x) => x.id === parts[1]);
    if (e) targets.push(e as unknown as Record<string, unknown>);
  } else if (parts[0] === "projects") {
    const p = doc.projects.find((x) => x.id === parts[1]);
    if (p) targets.push(p as unknown as Record<string, unknown>);
  } else if (parts[0] === "certifications") {
    const c = doc.certifications.find((x) => x.id === parts[1]);
    if (c) targets.push(c as unknown as Record<string, unknown>);
  } else if (parts[0] === "custom" && parts.length === 3 && parts[2] === "title") {
    const s = doc.customSections.find((x) => x.id === parts[1]);
    return s?.title ?? null;
  } else if (parts[0] === "custom" && parts.length === 5) {
    const s = doc.customSections.find((x) => x.id === parts[1]);
    const item = s?.items.find((x) => x.id === parts[3]);
    if (item) targets.push(item as unknown as Record<string, unknown>);
  }
  if (targets.length && parts.length >= 3) {
    const field = parts[parts.length - 1];
    const v = targets[0][field];
    return typeof v === "string" ? v : null;
  }
  return null;
}

/** Add/remove items in array paths (preview inline controls). */
export function addListItem(doc: ResumeDoc, path: string, value: string): boolean {
  const { parts } = segs(path);
  if (parts[0] === "experience" && parts[2] === "responsibilities" || parts[0] === "experience" && parts[2] === "achievements") {
    const e = doc.experience.find((x) => x.id === parts[1]);
    if (!e) return false;
    (e[parts[2] as "responsibilities" | "achievements"]).push(value);
    return true;
  }
  if (parts[0] === "skills" && parts[2] === "items") {
    const g = doc.skills.find((x) => x.id === parts[1]);
    if (!g) return false;
    g.items.push(value);
    return true;
  }
  if (parts[0] === "projects" && parts[2] === "contributions") {
    const p = doc.projects.find((x) => x.id === parts[1]);
    if (!p) return false;
    p.contributions.push(value);
    return true;
  }
  return false;
}

export function removeListItem(doc: ResumeDoc, path: string, index: number): boolean {
  const { parts } = segs(path);
  if (parts[0] === "experience" && (parts[2] === "responsibilities" || parts[2] === "achievements")) {
    const e = doc.experience.find((x) => x.id === parts[1]);
    if (!e || index < 0 || index >= e[parts[2] as "responsibilities" | "achievements"].length) return false;
    e[parts[2] as "responsibilities" | "achievements"].splice(index, 1);
    return true;
  }
  if (parts[0] === "skills" && parts[2] === "items") {
    const g = doc.skills.find((x) => x.id === parts[1]);
    if (!g || index < 0 || index >= g.items.length) return false;
    g.items.splice(index, 1);
    return true;
  }
  if (parts[0] === "projects" && parts[2] === "contributions") {
    const p = doc.projects.find((x) => x.id === parts[1]);
    if (!p || index < 0 || index >= p.contributions.length) return false;
    p.contributions.splice(index, 1);
    return true;
  }
  return false;
}

/** Section key that owns a path (for left-panel focus). */
export function sectionKeyForPath(path: string): string {
  const { parts } = segs(path);
  const head = parts[0].split(".")[0];
  if (head === "custom") return `custom:${parts[1]}`;
  if (head === "basics") return "basics";
  if (head === "profileLinks") return "profileLinks";
  return head;
}
