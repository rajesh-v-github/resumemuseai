"use client";

/**
 * Resume section forms — used by the Create flow AND the Studio's
 * Content tab. All mutations go through the store (history-aware).
 */

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Globe,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { PlatformIcon } from "@/components/BrandIcons";
import {
  type CustomSectionKind,
  type ExperienceEntry,
  type EducationEntry,
  type ProjectEntry,
  type CertificationEntry,
  type ResumeDoc,
  type SectionItem,
  uid,
} from "@/lib/model";
import { useActiveDoc, useResumeStore } from "@/lib/store";
import {
  PLATFORMS,
  detectPlatform,
  isDuplicateUrl,
  normalizeUrl,
  platformByKey,
  validateUrl,
  suggestLinkPlatforms,
} from "@/lib/profileLinks";
import { Button, Field, Input, Select, Textarea, useToast } from "@/components/ui";
import { AiAssist } from "@/components/ai/AiAssist";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Shared plumbing                                                     */
/* ------------------------------------------------------------------ */

function useDoc() {
  const doc = useActiveDoc();
  const mutate = useResumeStore((s) => s.mutate);
  const update = (fn: (d: ResumeDoc) => void, opts?: { history?: boolean }) =>
    mutate(fn, opts);
  return { doc, update };
}

function moveItem<T>(arr: T[], from: number, to: number): void {
  if (to < 0 || to >= arr.length) return;
  const [item] = arr.splice(from, 1);
  arr.splice(to, 0, item);
}

export function SectionShell({
  focusKey,
  title,
  desc,
  children,
  right,
}: {
  focusKey: string;
  title: string;
  desc?: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <section data-focus={focusKey} className="scroll-mt-24">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          {desc && <p className="mt-0.5 text-[13.5px] text-slate-500">{desc}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

function EntryCard({
  index,
  total,
  title,
  subtitle,
  onUp,
  onDown,
  onRemove,
  children,
}: {
  index: number;
  total: number;
  title: string;
  subtitle?: string;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold text-ink">
            {title || `Entry ${index + 1}`}
          </p>
          {subtitle && <p className="truncate text-[12px] text-slate-500">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-0.5 text-slate-400">
          <button type="button" aria-label="Move up" disabled={index === 0} onClick={onUp}
            className="rounded p-1 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30">
            <ChevronUp size={15} />
          </button>
          <button type="button" aria-label="Move down" disabled={index === total - 1} onClick={onDown}
            className="rounded p-1 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30">
            <ChevronDown size={15} />
          </button>
          <button type="button" aria-label="Remove" onClick={onRemove}
            className="rounded p-1 hover:bg-red-50 hover:text-red-600">
            <Trash2 size={15} />
          </button>
        </div>
      </div>
      <div className="grid gap-3">{children}</div>
    </div>
  );
}

/** Bullet-style list editor (responsibilities, achievements, …). */
function BulletList({
  label,
  hint,
  items,
  onChange,
  placeholder,
}: {
  label: string;
  hint?: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <p className="mb-1 text-[13px] font-medium text-slate-700">
        {label}
        {hint && <span className="ml-2 font-normal text-slate-400">{hint}</span>}
      </p>
      <div className="space-y-1.5">
        {items.map((item, i) => (
          <div key={i} className="flex gap-1.5">
            <Input
              value={item}
              placeholder={placeholder}
              aria-label={`${label} ${i + 1}`}
              onChange={(e) => {
                const next = [...items];
                next[i] = e.target.value;
                onChange(next);
              }}
            />
            <button
              type="button"
              aria-label={`Remove ${label} ${i + 1}`}
              className="shrink-0 rounded-lg border border-line px-2.5 text-slate-400 hover:border-red-200 hover:text-red-600"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
      <Button variant="secondary" size="sm" className="mt-2" onClick={() => onChange([...items, ""])}>
        <Plus size={14} /> Add {label.toLowerCase().replace(/s$/, "")}
      </Button>
    </div>
  );
}

/** Chip/tag editor used for skills. */
function TagEditor({
  items,
  onChange,
  placeholder,
  ariaLabel,
}: {
  items: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  ariaLabel: string;
}) {
  const [draft, setDraft] = useState("");
  const commit = (raw: string) => {
    const parts = raw
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const next = [...items];
    for (const p of parts) {
      if (!next.some((x) => x.toLowerCase() === p.toLowerCase())) next.push(p);
    }
    onChange(next);
    setDraft("");
  };
  return (
    <div className="rounded-lg border border-line bg-white p-2">
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[12.5px] font-medium text-brand-800"
          >
            {item}
            <button
              type="button"
              aria-label={`Remove ${item}`}
              className="rounded-full text-brand-400 hover:text-brand-800"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
            >
              <X size={12} />
            </button>
          </span>
        ))}
        {items.length === 0 && (
          <span className="px-1 py-1 text-[12.5px] text-slate-400">No items yet</span>
        )}
      </div>
      <div className="mt-2 flex gap-1.5">
        <Input
          value={draft}
          aria-label={ariaLabel}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit(draft);
            }
          }}
          className="border-0 px-1 py-1 shadow-none focus:ring-0"
        />
        <Button variant="quiet" size="sm" onClick={() => commit(draft)}>
          Add
        </Button>
      </div>
      <p className="mt-1 px-1 text-[11.5px] text-slate-400">Enter or comma to add multiple at once</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Basic information                                                   */
/* ------------------------------------------------------------------ */

export function BasicForm() {
  const { doc, update } = useDoc();
  if (!doc) return null;
  const b = doc.basics;
  const set = (k: keyof typeof b, v: string) => update((d) => void (d.basics[k] = v));

  return (
    <SectionShell
      focusKey="basics"
      title="Basic information"
      desc="Contact details appear in the resume header. These are resume content — never account data."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required>
          <Input value={b.fullName} placeholder="e.g. Alex Morgan" onChange={(e) => set("fullName", e.target.value)} />
        </Field>
        <Field label="Professional headline" hint="shown under your name">
          <Input
            value={b.headline}
            placeholder="e.g. Senior Software Engineer"
            onChange={(e) => set("headline", e.target.value)}
          />
        </Field>
        <Field label="Email address">
          <Input type="email" value={b.email} placeholder="you@example.com" onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label="Phone number">
          <Input value={b.phone} placeholder="+1 555 000 1234" onChange={(e) => set("phone", e.target.value)} />
        </Field>
        <Field label="City">
          <Input value={b.city} placeholder="e.g. Hyderabad" onChange={(e) => set("city", e.target.value)} />
        </Field>
        <Field label="Country">
          <Input value={b.country} placeholder="e.g. India" onChange={(e) => set("country", e.target.value)} />
        </Field>
        <Field label="Street address" hint="optional" className="sm:col-span-2">
          <Input value={b.address} placeholder="House, street, pincode (optional)" onChange={(e) => set("address", e.target.value)} />
        </Field>
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Summary                                                             */
/* ------------------------------------------------------------------ */

export function SummaryForm() {
  const { doc, update } = useDoc();
  if (!doc) return null;
  const len = doc.summary.length;
  return (
    <SectionShell
      focusKey="summary"
      title="Professional summary"
      desc="2–4 sentences: who you are, what you've done, where you're going."
      right={
        <AiAssist
          action="generate"
          target="summary"
          label="Generate with AI"
          sourceLabel="AI: Professional summary"
        />
      }
    >
      <Textarea
        value={doc.summary}
        rows={7}
        maxLength={2000}
        placeholder="Results-driven software engineer with 6 years of experience…"
        onChange={(e) => update((d) => void (d.summary = e.target.value))}
      />
      <div className="mt-1.5 flex justify-between text-[12px] text-slate-400">
        <span>Tip: lead with your strongest, most relevant signal.</span>
        <span className={len > 900 ? "text-amber-600" : ""}>{len}/2000</span>
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Profile links                                                       */
/* ------------------------------------------------------------------ */

/** Brand glyph for a platform key — globe for site-like links, mark or nothing otherwise. */
function PlatformGlyph({ platform, size = 14 }: { platform: string; size?: number }) {
  if (platform === "website" || platform === "portfolio" || platform === "blog")
    return <Globe size={size} aria-hidden />;
  return <PlatformIcon platform={platform} size={size} />;
}

export function ProfileLinksForm() {
  const { doc, update } = useDoc();
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  if (!doc) return null;
  const links = doc.profileLinks;

  const add = (platformKey?: string) => {
    const def = platformByKey(platformKey ?? "linkedin");
    update((d) => {
      d.profileLinks.push({
        id: uid("lnk_"),
        platform: def?.key ?? "linkedin",
        label: def?.label ?? "LinkedIn",
        url: "",
        visible: true,
      });
    });
  };

  const setLink = (id: string, patch: Partial<(typeof links)[number]>) =>
    update((d) => {
      const l = d.profileLinks.find((x) => x.id === id);
      if (l) Object.assign(l, patch);
    });

  const remove = (id: string) =>
    update((d) => {
      d.profileLinks = d.profileLinks.filter((x) => x.id !== id);
    });

  const validate = (id: string) => {
    const l = doc.profileLinks.find((x) => x.id === id);
    if (!l) return;
    if (!l.url.trim()) {
      setErrors((e) => ({ ...e, [id]: null }));
      return;
    }
    const err = validateUrl(l.url);
    if (err) {
      setErrors((e) => ({ ...e, [id]: err }));
      return;
    }
    const url = normalizeUrl(l.url);
    const dup = doc.profileLinks.some((x) => x.id !== id && !!x.url && isDuplicateUrl(x.url, url));
    if (dup) {
      setErrors((e) => ({ ...e, [id]: "This URL is already in your links." }));
      return;
    }
    setLink(id, { url, platform: detectPlatform(url) });
    setErrors((e) => ({ ...e, [id]: null }));
  };

  const missingSuggestions = suggestLinkPlatforms(doc.basics.headline || "professional")
    .filter((k) => !links.some((l) => l.platform === k));

  return (
    <SectionShell
      focusKey="profileLinks"
      title="Professional profile links"
      desc="LinkedIn, GitHub, portfolio and more — shown in the resume header as clickable links."
      right={
        <Button size="sm" variant="secondary" onClick={() => add()}>
          <Plus size={14} /> Add link
        </Button>
      }
    >
      {links.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
          No profile links yet. Recruiters often click these first — add at least your LinkedIn.
        </div>
      )}

      <div className="space-y-3">
        {links.map((l) => (
          <div key={l.id} className="rounded-xl border border-line bg-white p-3.5 shadow-sm">
            <div className="grid gap-3 sm:grid-cols-[150px_1fr_auto]">
              <Field label="Platform">
                {PLATFORMS.some((p) => p.key === l.platform) ? (
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-brand-600">
                      <PlatformGlyph platform={l.platform} size={14} />
                    </span>
                  <Select
                    value={l.platform}
                    aria-label="Platform"
                    className="pl-9"
                    onChange={(e) => {
                      const def = platformByKey(e.target.value);
                      setLink(l.id, { platform: e.target.value, label: def?.label ?? l.label });
                    }}
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                    {!PLATFORMS.some((p) => p.key === l.platform) && (
                      <option value={l.platform}>{l.platform}</option>
                    )}
                  </Select>
                  </div>
                ) : (
                  <Input
                    value={l.label}
                    aria-label="Custom platform name"
                    placeholder="Custom platform"
                    onChange={(e) => setLink(l.id, { label: e.target.value, platform: e.target.value })}
                  />
                )}
              </Field>
              <Field label="Label on resume" error={errors[l.id]}>
                <Input
                  value={l.label}
                  placeholder="e.g. GitHub"
                  onChange={(e) => setLink(l.id, { label: e.target.value })}
                />
              </Field>
              <Field label="Visibility" hint={l.visible ? "shown" : "hidden"}>
                <button
                  type="button"
                  aria-label={l.visible ? "Hide link" : "Show link"}
                  onClick={() => setLink(l.id, { visible: !l.visible })}
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-lg border transition-colors",
                    l.visible
                      ? "border-brand-200 bg-brand-50 text-brand-700"
                      : "border-line bg-slate-50 text-slate-400"
                  )}
                >
                  {l.visible ? <Eye size={17} /> : <EyeOff size={17} />}
                </button>
              </Field>
            </div>
            <div className="mt-3 flex gap-2">
              <div className="flex-1">
                <Field label="URL">
                  <Input
                    value={l.url}
                    inputMode="url"
                    placeholder={platformByKey(l.platform)?.placeholder ?? "https://…"}
                    onChange={(e) => setLink(l.id, { url: e.target.value })}
                    onBlur={() => validate(l.id)}
                  />
                </Field>
              </div>
              <button
                type="button"
                aria-label="Remove link"
                className="mt-6 h-10 rounded-lg px-3 text-slate-400 hover:bg-red-50 hover:text-red-600"
                onClick={() => remove(l.id)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {missingSuggestions.length > 0 && links.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px] text-slate-500">
          <span>Suggested for your profile:</span>
          {missingSuggestions.map((k) => (
            <button
              key={k}
              type="button"
              className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[12.5px] font-medium text-brand-800 hover:bg-brand-100"
              onClick={() => {
                add(k);
                toast.push(`Added ${platformByKey(k)?.label ?? k} — paste your URL.`, "info");
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <PlatformGlyph platform={k} size={12} />
                + {platformByKey(k)?.label ?? k}
              </span>
            </button>
          ))}
        </div>
      )}
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Experience                                                          */
/* ------------------------------------------------------------------ */

const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Freelance", "Temporary"];

export function ExperienceForm() {
  const { doc, update } = useDoc();
  if (!doc) return null;
  const list = doc.experience;

  const add = () =>
    update((d) => {
      d.experience.push({
        id: uid("exp_"),
        company: "",
        title: "",
        employmentType: "Full-time",
        location: "",
        startDate: "",
        endDate: "",
        current: false,
        responsibilities: [""],
        achievements: [""],
      });
    });

  const patch = (id: string, fn: (e: ExperienceEntry) => void) =>
    update((d) => {
      const e = d.experience.find((x) => x.id === id);
      if (e) fn(e);
    });

  return (
    <SectionShell
      focusKey="experience"
      title="Work experience"
      desc="Most recent roles first. Focus on impact — numbers especially."
      right={
        <div className="flex flex-wrap gap-2">
          <AiAssist
            action="enhance"
            scope="experience"
            label="Polish bullets with AI"
            sourceLabel="AI: Experience bullets"
          />
          <Button size="sm" variant="secondary" onClick={add}>
            <Plus size={14} /> Add role
          </Button>
        </div>
      }
    >
      {list.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
          No roles yet — internships, freelance and volunteer work count too.
        </div>
      )}
      <div className="space-y-4">
        {list.map((e, i) => (
          <EntryCard
            key={e.id}
            index={i}
            total={list.length}
            title={e.title}
            subtitle={[e.company, e.location].filter(Boolean).join(" · ")}
            onUp={() => update((d) => moveItem(d.experience, i, i - 1))}
            onDown={() => update((d) => moveItem(d.experience, i, i + 1))}
            onRemove={() => update((d) => void (d.experience = d.experience.filter((x) => x.id !== e.id)))}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Job title" required>
                <Input value={e.title} placeholder="Senior Software Engineer" onChange={(ev) => patch(e.id, (x) => void (x.title = ev.target.value))} />
              </Field>
              <Field label="Company" required>
                <Input value={e.company} placeholder="Acme Inc." onChange={(ev) => patch(e.id, (x) => void (x.company = ev.target.value))} />
              </Field>
              <Field label="Employment type">
                <Select value={e.employmentType} onChange={(ev) => patch(e.id, (x) => void (x.employmentType = ev.target.value))}>
                  <option value="">—</option>
                  {EMPLOYMENT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Location">
                <Input value={e.location} placeholder="Remote / City, Country" onChange={(ev) => patch(e.id, (x) => void (x.location = ev.target.value))} />
              </Field>
              <Field label="Start date">
                <Input value={e.startDate} placeholder="Mar 2021" onChange={(ev) => patch(e.id, (x) => void (x.startDate = ev.target.value))} />
              </Field>
              <Field label="End date" hint={e.current ? "current role" : undefined}>
                <Input
                  value={e.current ? "" : e.endDate}
                  disabled={e.current}
                  placeholder={e.current ? "Present" : "Feb 2024"}
                  onChange={(ev) => patch(e.id, (x) => void (x.endDate = ev.target.value))}
                />
              </Field>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-600">
              <input
                type="checkbox"
                checked={e.current}
                className="size-4 rounded border-slate-300 accent-brand-700"
                onChange={(ev) =>
                  patch(e.id, (x) => {
                    x.current = ev.target.checked;
                    if (ev.target.checked) x.endDate = "";
                  })
                }
              />
              I currently work here
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <BulletList
                label="Responsibilities"
                items={e.responsibilities}
                onChange={(next) => patch(e.id, (x) => void (x.responsibilities = next))}
                placeholder="Owned the billing service…"
              />
              <BulletList
                label="Key achievements"
                hint="with metrics when possible"
                items={e.achievements}
                onChange={(next) => patch(e.id, (x) => void (x.achievements = next))}
                placeholder="Cut latency by 40%…"
              />
            </div>
          </EntryCard>
        ))}
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Education                                                           */
/* ------------------------------------------------------------------ */

export function EducationForm() {
  const { doc, update } = useDoc();
  if (!doc) return null;
  const list = doc.education;

  const add = () =>
    update((d) => {
      d.education.push({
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
    });

  const patch = (id: string, fn: (e: EducationEntry) => void) =>
    update((d) => {
      const e = d.education.find((x) => x.id === id);
      if (e) fn(e);
    });

  return (
    <SectionShell
      focusKey="education"
      title="Education"
      desc="Degrees, bootcamps and certifications of study."
      right={
        <Button size="sm" variant="secondary" onClick={add}>
          <Plus size={14} /> Add education
        </Button>
      }
    >
      {list.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
          No education added yet.
        </div>
      )}
      <div className="space-y-4">
        {list.map((e, i) => (
          <EntryCard
            key={e.id}
            index={i}
            total={list.length}
            title={e.degree || e.institution}
            subtitle={[e.institution, e.field].filter(Boolean).join(" · ")}
            onUp={() => update((d) => moveItem(d.education, i, i - 1))}
            onDown={() => update((d) => moveItem(d.education, i, i + 1))}
            onRemove={() => update((d) => void (d.education = d.education.filter((x) => x.id !== e.id)))}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Institution" required>
                <Input value={e.institution} placeholder="University of …" onChange={(ev) => patch(e.id, (x) => void (x.institution = ev.target.value))} />
              </Field>
              <Field label="Degree">
                <Input value={e.degree} placeholder="B.S. / B.Tech / MBA" onChange={(ev) => patch(e.id, (x) => void (x.degree = ev.target.value))} />
              </Field>
              <Field label="Field of study">
                <Input value={e.field} placeholder="Computer Science" onChange={(ev) => patch(e.id, (x) => void (x.field = ev.target.value))} />
              </Field>
              <Field label="Location">
                <Input value={e.location} placeholder="City, Country" onChange={(ev) => patch(e.id, (x) => void (x.location = ev.target.value))} />
              </Field>
              <Field label="Start date">
                <Input value={e.startDate} placeholder="2015" onChange={(ev) => patch(e.id, (x) => void (x.startDate = ev.target.value))} />
              </Field>
              <Field label="Graduation date">
                <Input value={e.graduationDate} placeholder="2019" onChange={(ev) => patch(e.id, (x) => void (x.graduationDate = ev.target.value))} />
              </Field>
              <Field label="Grade / GPA" hint="optional">
                <Input value={e.grade} placeholder="3.8 GPA / First Class" onChange={(ev) => patch(e.id, (x) => void (x.grade = ev.target.value))} />
              </Field>
              <Field label="Additional info" hint="optional">
                <Input value={e.additional} placeholder="Dean's List, relevant coursework…" onChange={(ev) => patch(e.id, (x) => void (x.additional = ev.target.value))} />
              </Field>
            </div>
          </EntryCard>
        ))}
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Skills                                                              */
/* ------------------------------------------------------------------ */

export function SkillsForm() {
  const { doc, update } = useDoc();
  if (!doc) return null;
  const groups = doc.skills;

  const addGroup = () =>
    update((d) => {
      d.skills.push({ id: uid("skl_"), name: `Group ${d.skills.length + 1}`, items: [] });
    });

  return (
    <SectionShell
      focusKey="skills"
      title="Skills"
      desc="Group skills so both humans and ATS can scan them quickly."
      right={
        <Button size="sm" variant="secondary" onClick={addGroup}>
          <Plus size={14} /> Add group
        </Button>
      }
    >
      {groups.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
          No skill groups yet. Try “Languages”, “Frameworks”, “Tools”…
        </div>
      )}
      <div className="space-y-4">
        {groups.map((g, i) => (
          <div key={g.id} className="rounded-xl border border-line bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <Input
                value={g.name}
                aria-label="Group name"
                className="max-w-56 font-medium"
                placeholder="Group name"
                onChange={(e) =>
                  update((d) => {
                    const grp = d.skills.find((x) => x.id === g.id);
                    if (grp) grp.name = e.target.value;
                  })
                }
              />
              <span className="text-[12.5px] text-slate-400">{g.items.length} items</span>
              <div className="ml-auto flex gap-0.5 text-slate-400">
                <button type="button" aria-label="Move up" disabled={i === 0}
                  className="rounded p-1 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                  onClick={() => update((d) => moveItem(d.skills, i, i - 1))}>
                  <ChevronUp size={15} />
                </button>
                <button type="button" aria-label="Move down" disabled={i === groups.length - 1}
                  className="rounded p-1 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                  onClick={() => update((d) => moveItem(d.skills, i, i + 1))}>
                  <ChevronDown size={15} />
                </button>
                <button type="button" aria-label="Remove group"
                  className="rounded p-1 hover:bg-red-50 hover:text-red-600"
                  onClick={() => update((d) => void (d.skills = d.skills.filter((x) => x.id !== g.id)))}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
            <TagEditor
              items={g.items}
              ariaLabel={`${g.name} items`}
              placeholder="e.g. React, TypeScript, Node.js…"
              onChange={(next) =>
                update((d) => {
                  const grp = d.skills.find((x) => x.id === g.id);
                  if (grp) grp.items = next;
                })
              }
            />
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export function ProjectsForm() {
  const { doc, update } = useDoc();
  if (!doc) return null;
  const list = doc.projects;

  const add = () =>
    update((d) => {
      d.projects.push({
        id: uid("prj_"),
        name: "",
        description: "",
        technologies: "",
        role: "",
        url: "",
        repoUrl: "",
        contributions: [""],
      });
    });

  const patch = (id: string, fn: (p: ProjectEntry) => void) =>
    update((d) => {
      const p = d.projects.find((x) => x.id === id);
      if (p) fn(p);
    });

  return (
    <SectionShell
      focusKey="projects"
      title="Projects"
      desc="Showcase work that proves your skills — especially valuable early in your career."
      right={
        <div className="flex flex-wrap gap-2">
          <AiAssist
            action="enhance"
            scope="projects"
            label="Polish descriptions with AI"
            sourceLabel="AI: Project descriptions"
          />
          <Button size="sm" variant="secondary" onClick={add}>
            <Plus size={14} /> Add project
          </Button>
        </div>
      }
    >
      {list.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
          No projects yet — side projects, open source and major coursework all count.
        </div>
      )}
      <div className="space-y-4">
        {list.map((p, i) => (
          <EntryCard
            key={p.id}
            index={i}
            total={list.length}
            title={p.name}
            subtitle={p.technologies}
            onUp={() => update((d) => moveItem(d.projects, i, i - 1))}
            onDown={() => update((d) => moveItem(d.projects, i, i + 1))}
            onRemove={() => update((d) => void (d.projects = d.projects.filter((x) => x.id !== p.id)))}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Project name" required>
                <Input value={p.name} placeholder="OpenMeter" onChange={(e) => patch(p.id, (x) => void (x.name = e.target.value))} />
              </Field>
              <Field label="Role">
                <Input value={p.role} placeholder="Creator / Maintainer" onChange={(e) => patch(p.id, (x) => void (x.role = e.target.value))} />
              </Field>
              <Field label="Technologies" className="sm:col-span-2">
                <Input value={p.technologies} placeholder="Go, ClickHouse, Kubernetes" onChange={(e) => patch(p.id, (x) => void (x.technologies = e.target.value))} />
              </Field>
              <Field label="Description" className="sm:col-span-2">
                <Textarea rows={3} value={p.description} placeholder="What it does and why it matters…" onChange={(e) => patch(p.id, (x) => void (x.description = e.target.value))} />
              </Field>
              <Field label="Project URL" hint="optional">
                <Input value={p.url} inputMode="url" placeholder="https://…" onChange={(e) => patch(p.id, (x) => void (x.url = e.target.value))} />
              </Field>
              <Field label="Repository URL" hint="optional">
                <Input value={p.repoUrl} inputMode="url" placeholder="https://github.com/…" onChange={(e) => patch(p.id, (x) => void (x.repoUrl = e.target.value))} />
              </Field>
              <div className="sm:col-span-2">
                <BulletList
                  label="Key contributions"
                  items={p.contributions}
                  onChange={(next) => patch(p.id, (x) => void (x.contributions = next))}
                  placeholder="Designed the streaming aggregation engine…"
                />
              </div>
            </div>
          </EntryCard>
        ))}
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Certifications                                                      */
/* ------------------------------------------------------------------ */

export function CertificationsForm() {
  const { doc, update } = useDoc();
  if (!doc) return null;
  const list = doc.certifications;

  const add = () =>
    update((d) => {
      d.certifications.push({
        id: uid("cert_"),
        name: "",
        issuer: "",
        issueDate: "",
        expirationDate: "",
        credentialId: "",
        credentialUrl: "",
      });
    });

  const patch = (id: string, fn: (c: CertificationEntry) => void) =>
    update((d) => {
      const c = d.certifications.find((x) => x.id === id);
      if (c) fn(c);
    });

  return (
    <SectionShell
      focusKey="certifications"
      title="Certifications"
      desc="Courses, licenses and vendor certifications."
      right={
        <Button size="sm" variant="secondary" onClick={add}>
          <Plus size={14} /> Add certification
        </Button>
      }
    >
      {list.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
          No certifications yet.
        </div>
      )}
      <div className="space-y-4">
        {list.map((c, i) => (
          <EntryCard
            key={c.id}
            index={i}
            total={list.length}
            title={c.name}
            subtitle={c.issuer}
            onUp={() => update((d) => moveItem(d.certifications, i, i - 1))}
            onDown={() => update((d) => moveItem(d.certifications, i, i + 1))}
            onRemove={() => update((d) => void (d.certifications = d.certifications.filter((x) => x.id !== c.id)))}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Certification name" required className="sm:col-span-2">
                <Input value={c.name} placeholder="AWS Solutions Architect – Associate" onChange={(e) => patch(c.id, (x) => void (x.name = e.target.value))} />
              </Field>
              <Field label="Issuing organization">
                <Input value={c.issuer} placeholder="Amazon Web Services" onChange={(e) => patch(c.id, (x) => void (x.issuer = e.target.value))} />
              </Field>
              <Field label="Issue date">
                <Input value={c.issueDate} placeholder="2024-06" onChange={(e) => patch(c.id, (x) => void (x.issueDate = e.target.value))} />
              </Field>
              <Field label="Expiration date" hint="optional">
                <Input value={c.expirationDate} placeholder="2027-06" onChange={(e) => patch(c.id, (x) => void (x.expirationDate = e.target.value))} />
              </Field>
              <Field label="Credential ID" hint="optional">
                <Input value={c.credentialId} placeholder="AWS-XXX-XXXX" onChange={(e) => patch(c.id, (x) => void (x.credentialId = e.target.value))} />
              </Field>
              <Field label="Credential URL" hint="optional" className="sm:col-span-2">
                <Input value={c.credentialUrl} inputMode="url" placeholder="https://…" onChange={(e) => patch(c.id, (x) => void (x.credentialUrl = e.target.value))} />
              </Field>
            </div>
          </EntryCard>
        ))}
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Custom sections                                                     */
/* ------------------------------------------------------------------ */

export const CUSTOM_SECTION_PRESETS: Array<{ kind: CustomSectionKind; title: string }> = [
  { kind: "awards", title: "Awards & Achievements" },
  { kind: "languages", title: "Languages" },
  { kind: "publications", title: "Publications" },
  { kind: "volunteer", title: "Volunteer Experience" },
  { kind: "research", title: "Research Experience" },
  { kind: "interests", title: "Interests" },
  { kind: "memberships", title: "Professional Memberships" },
  { kind: "custom", title: "Other" },
];

export function CustomSectionForm({ sectionId }: { sectionId: string }) {
  const { doc, update } = useDoc();
  if (!doc) return null;
  const section = doc.customSections.find((s) => s.id === sectionId);
  if (!section) return null;

  const patchItem = (itemId: string, fn: (i: SectionItem) => void) =>
    update((d) => {
      const s = d.customSections.find((x) => x.id === sectionId);
      const item = s?.items.find((x) => x.id === itemId);
      if (item) fn(item);
    });

  return (
    <SectionShell
      focusKey={`custom:${sectionId}`}
      title={section.title}
      desc="Flexible items: title, subtitle, date, description and an optional link."
      right={
        <div className="flex flex-wrap gap-2">
          <AiAssist
            action="enhance"
            scope="custom"
            label="Polish descriptions with AI"
            sourceLabel="AI: Section descriptions"
          />
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              update((d) => {
                const s = d.customSections.find((x) => x.id === sectionId);
                if (s) s.items.push({ id: uid("itm_"), title: "", subtitle: "", date: "", description: "", url: "" });
              })
            }
          >
            <Plus size={14} /> Add item
          </Button>
        </div>
      }
    >
      <div className="mb-4 max-w-md">
        <Field label="Section title">
          <Input
            value={section.title}
            onChange={(e) =>
              update((d) => {
                const s = d.customSections.find((x) => x.id === sectionId);
                if (s) s.title = e.target.value;
              })
            }
          />
        </Field>
      </div>

      {section.items.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
          No items yet.
        </div>
      )}

      <div className="space-y-4">
        {section.items.map((item, i) => (
          <EntryCard
            key={item.id}
            index={i}
            total={section.items.length}
            title={item.title}
            subtitle={item.subtitle}
            onUp={() =>
              update((d) => {
                const s = d.customSections.find((x) => x.id === sectionId);
                if (s) moveItem(s.items, i, i - 1);
              })
            }
            onDown={() =>
              update((d) => {
                const s = d.customSections.find((x) => x.id === sectionId);
                if (s) moveItem(s.items, i, i + 1);
              })
            }
            onRemove={() =>
              update((d) => {
                const s = d.customSections.find((x) => x.id === sectionId);
                if (s) s.items = s.items.filter((x) => x.id !== item.id);
              })
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title" required>
                <Input value={item.title} placeholder="Item title" onChange={(e) => patchItem(item.id, (x) => void (x.title = e.target.value))} />
              </Field>
              <Field label="Subtitle" hint="optional">
                <Input value={item.subtitle} placeholder="e.g. Organization / context" onChange={(e) => patchItem(item.id, (x) => void (x.subtitle = e.target.value))} />
              </Field>
              <Field label="Date" hint="optional">
                <Input value={item.date} placeholder="2023 or Mar 2023 – May 2023" onChange={(e) => patchItem(item.id, (x) => void (x.date = e.target.value))} />
              </Field>
              <Field label="Link" hint="optional">
                <Input value={item.url} inputMode="url" placeholder="https://…" onChange={(e) => patchItem(item.id, (x) => void (x.url = e.target.value))} />
              </Field>
              <Field label="Description" hint="optional" className="sm:col-span-2">
                <Textarea rows={2} value={item.description} placeholder="Details…" onChange={(e) => patchItem(item.id, (x) => void (x.description = e.target.value))} />
              </Field>
            </div>
          </EntryCard>
        ))}
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Section manager (order / visibility / add)                          */
/* ------------------------------------------------------------------ */

export function SectionManager({
  onEditSection,
}: {
  onEditSection?: (key: string) => void;
}) {
  const { doc, update } = useDoc();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  if (!doc) return null;

  const addCustom = (preset: (typeof CUSTOM_SECTION_PRESETS)[number]) => {
    const id = uid("sec_");
    update((d) => {
      d.customSections.push({ id, kind: preset.kind, title: preset.title, items: [] });
      d.order.push({ key: `custom:${id}`, visible: true });
    });
    setAdding(false);
    toast.push(`Added “${preset.title}” — it appears in your form list.`, "success");
    onEditSection?.(`custom:${id}`);
  };

  return (
    <SectionShell
      focusKey="sections"
      title="Sections"
      desc="Reorder sections, hide the ones you don't need, or add new ones."
      right={
        <Button size="sm" variant="secondary" onClick={() => setAdding((v) => !v)}>
          <Plus size={14} /> Add section
        </Button>
      }
    >
      {adding && (
        <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50/60 p-4">
          <p className="mb-2.5 text-[13px] font-medium text-brand-900">Choose a section type:</p>
          <div className="flex flex-wrap gap-2">
            {CUSTOM_SECTION_PRESETS.map((p) => (
              <button
                key={p.kind + p.title}
                type="button"
                className="rounded-full border border-brand-200 bg-white px-3.5 py-1.5 text-[13px] font-medium text-brand-800 hover:bg-brand-50"
                onClick={() => addCustom(p)}
              >
                {p.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        {doc.order.map((ref, i) => {
          const custom = ref.key.startsWith("custom:")
            ? doc.customSections.find((s) => s.id === ref.key.slice(7))
            : null;
          const label = custom?.title ?? SECTION_LABELS[ref.key] ?? ref.key;
          return (
            <div
              key={ref.key}
              className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2.5 shadow-sm"
            >
              <span className="w-5 text-center text-[12px] font-semibold text-slate-400">{i + 1}</span>
              <button
                type="button"
                className="flex-1 truncate text-left text-sm font-medium text-ink hover:text-brand-700"
                onClick={() => onEditSection?.(ref.key)}
              >
                {label}
              </button>
              <button
                type="button"
                aria-label={ref.visible ? `Hide ${label}` : `Show ${label}`}
                className={cn(
                  "rounded p-1.5",
                  ref.visible ? "text-brand-700 hover:bg-brand-50" : "text-slate-300 hover:bg-slate-100"
                )}
                onClick={() =>
                  update((d) => {
                    const r = d.order.find((x) => x.key === ref.key);
                    if (r) r.visible = !r.visible;
                  })
                }
              >
                {ref.visible ? <Eye size={16} /> : <EyeOff size={16} />}
              </button>
              <button type="button" aria-label="Move up" disabled={i === 0}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                onClick={() => update((d) => moveItem(d.order, i, i - 1))}>
                <ChevronUp size={15} />
              </button>
              <button type="button" aria-label="Move down" disabled={i === doc.order.length - 1}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                onClick={() => update((d) => moveItem(d.order, i, i + 1))}>
                <ChevronDown size={15} />
              </button>
              {custom && (
                <button
                  type="button"
                  aria-label={`Delete ${label}`}
                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  onClick={() => {
                    if (!window.confirm(`Delete the “${custom.title}” section and its ${custom.items.length} item(s)?`)) return;
                    update((d) => {
                      d.customSections = d.customSections.filter((s) => s.id !== custom.id);
                      d.order = d.order.filter((r) => r.key !== ref.key);
                    });
                  }}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </SectionShell>
  );
}

const SECTION_LABELS: Record<string, string> = {
  summary: "Professional Summary",
  experience: "Work Experience",
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  certifications: "Certifications",
  basics: "Basic information",
  profileLinks: "Profile links",
};
