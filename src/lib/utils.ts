import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Filesystem/URL-safe slug for export filenames: "Jane Doe" -> "Jane-Doe". */
export function filenameSafe(s: string): string {
  return (
    s
      .trim()
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 60) || "Resume"
  );
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** "2021-03" | "Mar 2021" | "March 2021" → comparable number (YYYYMM) or null. */
export function parseDateYM(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  const iso = /^(\d{4})-(\d{1,2})$/.exec(t);
  if (iso) return Number(iso[1]) * 100 + Number(iso[2]);
  const months: Record<string, number> = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
    january: 1, february: 2, march: 3, april: 4, june: 6,
    july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  };
  const m = /^([A-Za-z]+)\s+(\d{4})$/.exec(t);
  if (m && months[m[1].toLowerCase()]) return Number(m[2]) * 100 + months[m[1].toLowerCase()];
  const y = /^(\d{4})$/.exec(t);
  if (y) return Number(y[1]) * 100;
  return null;
}

export function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
}

export function isValidPhone(s: string): boolean {
  const digits = s.replace(/[^\d]/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

/** Truncate a URL for display while keeping the real href intact. */
export function abbreviateUrl(url: string, max = 42): string {
  try {
    const u = new URL(url);
    const pretty = u.host.replace(/^www\./, "") + (u.pathname === "/" ? "" : u.pathname);
    return pretty.length > max ? pretty.slice(0, max - 1) + "…" : pretty;
  } catch {
    return url.length > max ? url.slice(0, max - 1) + "…" : url;
  }
}
