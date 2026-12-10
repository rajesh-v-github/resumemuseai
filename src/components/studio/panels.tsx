"use client";

/** Studio left-panel views: Content, Design, AI, Analyze, Versions, Export. */

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Info,
  Lightbulb,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Wand2,
} from "lucide-react";
import { useActiveDoc, useResumeStore } from "@/lib/store";
import { TEMPLATES } from "@/components/templates/specs";
import { TemplateThumb } from "@/components/templates/thumbs";
import {
  CertificationsForm,
  CustomSectionForm,
  EducationForm,
  ExperienceForm,
  ProfileLinksForm,
  ProjectsForm,
  SectionManager,
  SkillsForm,
  SummaryForm,
  BasicForm,
} from "@/components/form/sections";
import { Badge, Button, Field, Input, Modal, Segmented, Textarea, useToast } from "@/components/ui";
import { cn, filenameSafe } from "@/lib/utils";
import {
  type AiChange,
  editResponseSchema,
  enhanceResponseSchema,
  linkSuggestionsResponseSchema,
  tailorResponseSchema,
} from "@/lib/ai/schema";
import { callAi, AiClientError } from "@/lib/ai/client";
import {
  applyListPath,
  applyReorder,
  applyTextPath,
  getPathValue,
} from "@/lib/editing";
import { analyzeResume } from "@/lib/analysis/quality";
import { docText, type ResumeDoc } from "@/lib/model";
import { matchKeywords } from "@/lib/analysis/keywords";
import { platformByKey, suggestLinkPlatforms } from "@/lib/profileLinks";

export type StudioTab = "content" | "design" | "ai" | "analyze" | "versions" | "export";

/* ------------------------------------------------------------------ */
/* Change helpers                                                      */
/* ------------------------------------------------------------------ */

export function isNoopChange(doc: ResumeDoc, c: AiChange): boolean {
  const before = getPathValue(doc, c.path);
  if (typeof before === "string" && typeof c.after === "string") {
    return before.trim() === c.after.trim();
  }
  if (Array.isArray(before) && Array.isArray(c.after)) {
    if (c.kind === "reorder") return before.join("|") === (c.after as string[]).join("|");
    return before.join("\u0001") === (c.after as string[]).join("\u0001");
  }
  return false;
}

export function applyAiChanges(
  doc: ResumeDoc,
  changes: AiChange[]
): { applied: number; failed: number } {
  let applied = 0;
  let failed = 0;
  for (const c of changes) {
    let ok = false;
    if (c.kind === "set_text" && typeof c.after === "string") {
      ok = applyTextPath(doc, c.path, c.after);
    } else if (c.kind === "set_list" && Array.isArray(c.after)) {
      ok = applyListPath(doc, c.path, c.after as string[]);
    } else if (c.kind === "reorder" && Array.isArray(c.after)) {
      ok = applyReorder(doc, c.after as string[]);
    }
    if (ok) applied++;
    else failed++;
  }
  return { applied, failed };
}

function beforeLabel(doc: ResumeDoc, c: AiChange): string {
  const v = getPathValue(doc, c.path);
  if (v == null) return "—";
  if (Array.isArray(v)) return v.length ? v.join("\n") : "(empty)";
  return v.trim() || "(empty)";
}

/* ------------------------------------------------------------------ */
/* Diff modal                                                          */
/* ------------------------------------------------------------------ */

export function AiDiffModal({
  open,
  doc,
  changes,
  sourceLabel,
  onCancel,
  onDone,
}: {
  open: boolean;
  doc: ResumeDoc;
  changes: AiChange[];
  sourceLabel: string;
  onCancel: () => void;
  onDone: (applied: number, rejected: number) => void;
}) {
  const replaceDoc = useResumeStore((s) => s.replaceDoc);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(changes.map((_, i) => `${i}`)));

  // Reset selection whenever a new batch arrives.
  useEffect(() => {
    if (open) setSelected(new Set(changes.map((_, i) => `${i}`)));
  }, [open, changes]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const apply = () => {
    const chosen = changes.filter((_, i) => selected.has(`${i}`));
    const next = structuredClone(doc);
    const { applied, failed } = applyAiChanges(next, chosen);
    replaceDoc(next);
    onDone(applied, chosen.length - applied + failed - failed);
  };

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={sourceLabel}
      width="max-w-3xl"
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            onClick={apply}
            disabled={selected.size === 0}
          >
            Apply {selected.size} selected change{selected.size === 1 ? "" : "s"}
          </Button>
        </>
      }
    >
      <div>
        <p className="mb-4 flex items-start gap-2 rounded-lg bg-brand-50 px-3.5 py-2.5 text-[13px] text-brand-900">
          <Info size={15} className="mt-0.5 shrink-0" />
          Review each proposal. Nothing is applied until you confirm — and nothing here adds facts
          that weren&apos;t already in your resume.
        </p>
        <div className="space-y-4">
          {changes.map((c, i) => {
            const id = `${i}`;
            const checked = selected.has(id);
            return (
              <div
                key={id}
                className={cn(
                  "rounded-xl border p-4 transition-colors",
                  checked ? "border-brand-300 bg-white" : "border-line bg-slate-50 opacity-70"
                )}
              >
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(id)}
                    className="mt-1 size-4 accent-brand-700"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold text-ink">{c.label}</p>
                    <p className="mt-0.5 font-mono text-[11.5px] text-slate-400">{c.path}</p>
                  </div>
                </label>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg bg-red-50/70 p-3">
                    <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-red-400">Before</p>
                    <p className="whitespace-pre-wrap break-words text-[13px] leading-snug text-slate-700">
                      {beforeLabel(doc, c)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-emerald-50/70 p-3">
                    <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-emerald-500">After</p>
                    <p className="whitespace-pre-wrap break-words text-[13px] leading-snug text-slate-800">
                      {typeof c.after === "string"
                        ? c.after || "(empty)"
                        : Array.isArray(c.after)
                          ? c.after.join("\n")
                          : "—"}
                    </p>
                  </div>
                </div>
                {c.rationale && (
                  <p className="mt-2 flex items-start gap-1.5 text-[12.5px] italic text-slate-500">
                    <Lightbulb size={13} className="mt-0.5 shrink-0" /> {c.rationale}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Content panel                                                       */
/* ------------------------------------------------------------------ */

const CONTENT_NAV = [
  { key: "basics", label: "Basic info" },
  { key: "summary", label: "Summary" },
  { key: "profileLinks", label: "Profile links" },
  { key: "experience", label: "Experience" },
  { key: "education", label: "Education" },
  { key: "skills", label: "Skills" },
  { key: "projects", label: "Projects" },
  { key: "certifications", label: "Certifications" },
];

export function ContentPanel({
  activeSection,
  onSectionChange,
}: {
  activeSection: string;
  onSectionChange: (k: string) => void;
}) {
  const doc = useActiveDoc();
  const nav = useMemo(() => {
    const customs = (doc?.customSections ?? []).map((s) => ({
      key: `custom:${s.id}`,
      label: s.title,
    }));
    return [...CONTENT_NAV, ...customs, { key: "sections", label: "Sections & order" }];
  }, [doc]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex gap-1 overflow-x-auto border-b border-line px-3 py-2 hide-scroll">
        {nav.map((n) => (
          <button
            key={n.key}
            type="button"
            onClick={() => onSectionChange(n.key)}
            className={cn(
              "whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-colors",
              activeSection === n.key
                ? "bg-brand-700 text-white"
                : "text-slate-600 hover:bg-brand-50 hover:text-brand-800"
            )}
          >
            {n.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 hide-scroll">
        {activeSection === "basics" && <BasicForm />}
        {activeSection === "summary" && <SummaryForm />}
        {activeSection === "profileLinks" && <ProfileLinksForm />}
        {activeSection === "experience" && <ExperienceForm />}
        {activeSection === "education" && <EducationForm />}
        {activeSection === "skills" && <SkillsForm />}
        {activeSection === "projects" && <ProjectsForm />}
        {activeSection === "certifications" && <CertificationsForm />}
        {activeSection === "sections" && <SectionManager onEditSection={onSectionChange} />}
        {activeSection.startsWith("custom:") && (
          <CustomSectionForm sectionId={activeSection.slice(7)} />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Design panel                                                        */
/* ------------------------------------------------------------------ */

export function DesignPanel() {
  const doc = useActiveDoc();
  const mutate = useResumeStore((s) => s.mutate);
  if (!doc) return null;
  const current = TEMPLATES.find((t) => t.id === doc.template) ?? TEMPLATES[0];

  return (
    <div className="h-full overflow-y-auto p-4 hide-scroll">
      <p className="text-[13.5px] text-slate-600">
        The same data, restyled instantly — switching never changes your content.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => mutate((d) => void (d.template = t.id), { coalesceKey: `template:${t.id}` })}
            className={cn(
              "rounded-xl border-2 bg-white p-2.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md",
              doc.template === t.id ? "border-brand-600 shadow-md" : "border-line"
            )}
          >
            <div className="overflow-hidden rounded-lg ring-1 ring-slate-100">
              <TemplateThumb id={t.id} />
            </div>
            <p className="mt-2 truncate text-[12.5px] font-semibold text-ink">{t.name}</p>
            <Badge tone={t.ats.rating === "Excellent" ? "green" : t.ats.rating === "Good" ? "brand" : "amber"} className="mt-1">
              ATS {t.ats.rating}
            </Badge>
          </button>
        ))}
      </div>
      <div className="mt-5 rounded-xl border border-line bg-slate-50 p-4">
        <p className="text-[13px] font-semibold text-ink">{current.name}</p>
        <p className="mt-1 text-[13px] leading-snug text-slate-600">{current.description}</p>
        <p className="mt-2.5 flex items-start gap-1.5 text-[12.5px] text-slate-500">
          <Eye size={14} className="mt-0.5 shrink-0" /> {current.ats.note}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* AI panel                                                            */
/* ------------------------------------------------------------------ */

type AiState =
  | { status: "idle" }
  | { status: "busy" }
  | { status: "error"; message: string; notConfigured?: boolean };

export function AiPanel({ onPropose }: { onPropose: (changes: AiChange[], label: string) => void }) {
  const doc = useActiveDoc();
  const toast = useToast();
  const [enhanceScope, setEnhanceScope] = useState<"summary" | "experience" | "all">("all");
  const [state, setState] = useState<AiState>({ status: "idle" });
  const [instruction, setInstruction] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [jd, setJd] = useState("");
  const [tailor, setTailor] = useState<{
    matched: string[];
    missing: string[];
    advice: string[];
    summaryRec?: string;
  } | null>(null);
  const [role, setRole] = useState("");
  const [linkIdeas, setLinkIdeas] = useState<Array<{ platform: string; reason: string }> | null>(null);
  const [appliedSummary, setAppliedSummary] = useState(false);

  const replaceDoc = useResumeStore((s) => s.replaceDoc);

  if (!doc) return null;

  const run = async <T,>(fn: () => Promise<T>, onOk: (v: T) => void) => {
    setState({ status: "busy" });
    try {
      const v = await fn();
      setState({ status: "idle" });
      onOk(v);
    } catch (e) {
      const notConfigured = e instanceof AiClientError && e.code === "AI_NOT_CONFIGURED";
      setState({
        status: "error",
        message: e instanceof AiClientError ? e.message : "Unexpected error. Please try again.",
        notConfigured,
      });
    }
  };

  const propose = (changes: AiChange[], label: string) => {
    const fresh = changes.filter((c) => !isNoopChange(doc, c));
    if (!fresh.length) {
      toast.push("The AI had no factual improvements to propose this time.", "info");
      return;
    }
    onPropose(fresh, label);
  };

  const localMissing = jd.trim().length > 40 ? matchKeywords(docText(doc), jd) : null;

  return (
    <div className="h-full space-y-5 overflow-y-auto p-4 hide-scroll">
      <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3.5 text-[12.5px] leading-relaxed text-brand-900">
        <p className="flex items-center gap-1.5 font-semibold">
          <Sparkles size={14} /> How AI works here
        </p>
        <p className="mt-1">
          Every suggestion is a before/after diff you approve. Contact details (name, email, phone,
          address) are never sent to the AI.
        </p>
      </div>

      {state.status === "error" && (
        <div
          className={cn(
            "rounded-xl border p-3.5 text-[13px]",
            state.notConfigured
              ? "border-amber-300 bg-amber-50 text-amber-900"
              : "border-red-200 bg-red-50 text-red-700"
          )}
        >
          <p className="flex items-start gap-2">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>{state.message}</span>
          </p>
          {state.notConfigured && (
            <p className="mt-2 rounded-lg bg-white/70 p-2.5 text-[12.5px]">
              Deployment owner: set <code className="font-mono">AI_PROVIDER</code> +{" "}
              <code className="font-mono">AI_API_KEY</code> env vars (see README). Everything else —
              templates, editing, analysis, exports — works without AI.
            </p>
          )}
        </div>
      )}

      {/* Quick enhance */}
      <section>
        <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
          <Wand2 size={15} className="text-brand-600" /> Enhance wording
        </h3>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Segmented
            size="sm"
            ariaLabel="Enhancement scope"
            value={enhanceScope}
            onChange={setEnhanceScope}
            options={[
              { value: "summary", label: "Summary" },
              { value: "experience", label: "Experience" },
              { value: "all", label: "Everything" },
            ]}
          />
          <Button
            size="sm"
            loading={state.status === "busy"}
            onClick={() =>
              run(
                () => callAi("enhance", { resume: doc, scope: enhanceScope }, enhanceResponseSchema),
                (res) => propose(res.changes, "AI enhancement")
              )
            }
          >
            Enhance
          </Button>
        </div>
      </section>

      {/* Natural language editing */}
      <section>
        <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
          <Pencil size={15} className="text-brand-600" /> Edit by instruction
        </h3>
        <Textarea
          className="mt-2"
          rows={3}
          value={instruction}
          placeholder="e.g. Make my summary more impactful, move skills above work experience, use a formal corporate tone…"
          onChange={(e) => setInstruction(e.target.value)}
        />
        <div className="mt-2 flex items-center gap-2">
          <Button
            size="sm"
            disabled={!instruction.trim()}
            loading={state.status === "busy"}
            onClick={() =>
              run(
                () => callAi("edit", { resume: doc, instruction }, editResponseSchema),
                (res) => {
                  setReply(res.reply);
                  if (res.needsClarification) {
                    toast.push("The AI needs a little more detail.", "info");
                  } else {
                    propose(res.changes, "AI instruction");
                    setInstruction("");
                  }
                }
              )
            }
          >
            Run instruction
          </Button>
          <span className="text-[11.5px] text-slate-400">Ctrl/⌘ + Enter</span>
        </div>
        {reply && (
          <div className="mt-2.5 rounded-lg border border-line bg-slate-50 p-3 text-[13px] text-slate-700">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">AI reply</p>
            {reply}
          </div>
        )}
      </section>

      {/* Job tailoring */}
      <section>
        <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
          <Target size={15} className="text-brand-600" /> Tailor to a job description
        </h3>
        <Textarea
          className="mt-2"
          rows={5}
          value={jd}
          placeholder="Paste the job description here…"
          onChange={(e) => setJd(e.target.value)}
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={jd.trim().length < 40}
            loading={state.status === "busy"}
            onClick={() =>
              run(
                () => callAi("tailor", { resume: doc, jobDescription: jd }, tailorResponseSchema),
                (res) => {
                  setTailor({
                    matched: res.matchedKeywords,
                    missing: res.missingKeywords,
                    advice: res.advice,
                    summaryRec: res.summaryRecommendation,
                  });
                  setAppliedSummary(false);
                  if (res.changes.length) propose(res.changes, "Job-fit suggestions");
                }
              )
            }
          >
            Analyse & tailor
          </Button>
          <span className="text-[11.5px] text-slate-400">
            {localMissing
              ? `${localMissing.matched.length} keywords matched locally · ${localMissing.missing.length} missing`
              : "Paste ≥40 characters"}
          </span>
        </div>

        {tailor && (
          <div className="mt-3 space-y-3">
            {tailor.missing.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-[12.5px] font-semibold text-amber-900">Missing from your resume</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {tailor.missing.slice(0, 24).map((k) => (
                    <span key={k} className="rounded-full bg-white px-2 py-0.5 text-[11.5px] font-medium text-amber-800 ring-1 ring-amber-200">
                      {k}
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-[11.5px] text-amber-700">
                  Add only what&apos;s true — never claim skills you don&apos;t have.
                </p>
              </div>
            )}
            {tailor.matched.length > 0 && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-[12.5px] font-semibold text-emerald-900">Already covered</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {tailor.matched.slice(0, 24).map((k) => (
                    <span key={k} className="rounded-full bg-white px-2 py-0.5 text-[11.5px] font-medium text-emerald-800 ring-1 ring-emerald-200">
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {tailor.summaryRec && !appliedSummary && (
              <div className="rounded-lg border border-brand-200 bg-brand-50/60 p-3">
                <p className="text-[12.5px] font-semibold text-brand-900">Suggested summary</p>
                <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-snug text-slate-700">
                  {tailor.summaryRec}
                </p>
                <div className="mt-2 flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      const change: AiChange = {
                        path: "summary",
                        kind: "set_text",
                        label: "Apply tailored professional summary",
                        after: tailor.summaryRec ?? "",
                      };
                      const next = structuredClone(doc);
                      applyAiChanges(next, [change]);
                      replaceDoc(next);
                      setAppliedSummary(true);
                      toast.push("Tailored summary applied (undo available).", "success");
                    }}
                  >
                    Apply summary
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setAppliedSummary(true)}>
                    Dismiss
                  </Button>
                </div>
              </div>
            )}
            {tailor.advice.length > 0 && (
              <div className="rounded-lg border border-line bg-white p-3">
                <p className="text-[12.5px] font-semibold text-ink">Recommendations</p>
                <ul className="mt-1.5 space-y-1.5 text-[13px] text-slate-600">
                  {tailor.advice.map((a, i) => (
                    <li key={i} className="flex gap-1.5">
                      <CheckCircle2 size={13} className="mt-1 shrink-0 text-brand-500" />
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Profile link suggestions */}
      <section>
        <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
          <Lightbulb size={15} className="text-brand-600" /> Suggest profile links for a role
        </h3>
        <div className="mt-2 flex gap-2">
          <Input
            value={role}
            placeholder="e.g. Senior Frontend Engineer"
            onChange={(e) => setRole(e.target.value)}
            aria-label="Target role"
          />
          <Button
            size="sm"
            variant="secondary"
            loading={state.status === "busy"}
            disabled={!role.trim()}
            onClick={() =>
              run(
                () =>
                  callAi("linkSuggestions", { resume: doc, targetRole: role }, linkSuggestionsResponseSchema),
                (res) => setLinkIdeas(res.suggestions)
              )
            }
          >
            Suggest
          </Button>
        </div>
        {linkIdeas && (
          <div className="mt-3 space-y-2">
            {linkIdeas.length === 0 && (
              <p className="text-[13px] text-slate-500">
                Nothing new to suggest — your links already fit this role.
              </p>
            )}
            {linkIdeas.map((s) => (
              <div key={s.platform} className="rounded-lg border border-line bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-ink">
                    {platformByKey(s.platform)?.label ?? s.platform}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const def = platformByKey(s.platform);
                      const next = structuredClone(doc);
                      next.profileLinks.push({
                        id: `lnk_${Date.now().toString(36)}`,
                        platform: def?.key ?? s.platform,
                        label: def?.label ?? s.platform,
                        url: "",
                        visible: true,
                      });
                      replaceDoc(next);
                      setLinkIdeas((prev) => (prev ?? []).filter((x) => x.platform !== s.platform));
                      toast.push("Link added — paste your URL in Profile links.", "success");
                    }}
                  >
                    <Plus size={13} /> Add
                  </Button>
                </div>
                <p className="mt-1 text-[12.5px] text-slate-500">{s.reason}</p>
              </div>
            ))}
            <p className="text-[11.5px] text-slate-400">
              Suggestions only include platform names — never invented URLs.
            </p>
          </div>
        )}
        {!linkIdeas && (
          <div className="mt-3 rounded-lg border border-dashed border-slate-300 p-3 text-[12.5px] text-slate-500">
            Quick local picks for this role:{" "}
            {suggestLinkPlatforms(role || doc.basics.headline || "professional")
              .map((k) => platformByKey(k)?.label ?? k)
              .join(", ")}
          </div>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Analyze panel                                                       */
/* ------------------------------------------------------------------ */

const STATUS_META = {
  pass: { icon: CheckCircle2, cls: "text-emerald-600", label: "Pass" },
  warn: { icon: AlertTriangle, cls: "text-amber-500", label: "Improve" },
  fail: { icon: AlertTriangle, cls: "text-red-600", label: "Fix" },
  info: { icon: Info, cls: "text-slate-400", label: "Note" },
} as const;

export function AnalyzePanel({
  onFocusPath,
}: {
  onFocusPath: (path: string) => void;
}) {
  const doc = useActiveDoc();
  const report = useMemo(() => (doc ? analyzeResume(doc) : null), [doc]);
  if (!doc || !report) return null;

  const categories = [...new Set(report.checks.map((c) => c.category))];

  return (
    <div className="h-full space-y-4 overflow-y-auto p-4 hide-scroll">
      <div className="rounded-xl border border-line bg-gradient-to-br from-brand-50 to-white p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-400">
              Resume health
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-ink">{report.verdict}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-brand-700">
              {report.passed}/{report.total}
            </p>
            <p className="text-[11.5px] text-slate-500">checks passed</p>
          </div>
        </div>
        <p className="mt-2.5 text-[11.5px] leading-snug text-slate-500">
          Guidance only — not a hiring prediction. Each check explains how it helps.
        </p>
      </div>

      {categories.map((cat) => (
        <section key={cat}>
          <h3 className="mb-2 text-[12px] font-bold uppercase tracking-wide text-slate-400">{cat}</h3>
          <div className="space-y-2">
            {report.checks
              .filter((c) => c.category === cat)
              .map((c) => {
                const meta = STATUS_META[c.status];
                const Icon = meta.icon;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => c.path && onFocusPath(c.path)}
                    className="w-full rounded-lg border border-line bg-white p-3 text-left transition-colors hover:border-brand-300"
                  >
                    <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                      <Icon size={15} className={meta.cls} />
                      {c.title}
                    </p>
                    <p className="mt-1 text-[12.5px] leading-snug text-slate-600">{c.detail}</p>
                    {c.suggestion && (
                      <p className="mt-1.5 rounded bg-brand-50 px-2 py-1.5 text-[12.5px] text-brand-900">
                        💡 {c.suggestion}
                      </p>
                    )}
                    {c.path && (
                      <span className="mt-1.5 inline-block text-[11.5px] font-medium text-brand-600">
                        Fix in editor →
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Versions panel                                                      */
/* ------------------------------------------------------------------ */

export function VersionsPanel() {
  const docs = useResumeStore((s) => s.docs);
  const activeId = useResumeStore((s) => s.activeId);
  const switchDoc = useResumeStore((s) => s.switchDoc);
  const duplicateDoc = useResumeStore((s) => s.duplicateDoc);
  const deleteDoc = useResumeStore((s) => s.deleteDoc);
  const createDoc = useResumeStore((s) => s.createDoc);
  const renameDoc = useResumeStore((s) => s.renameDoc);
  const [newName, setNewName] = useState("");

  return (
    <div className="h-full overflow-y-auto p-4 hide-scroll">
      <p className="text-[13.5px] text-slate-600">
        Keep a master resume and create tailored versions per role — all stored only in this
        browser.
      </p>

      <div className="mt-4 space-y-2">
        {docs.map((d) => (
          <div
            key={d.id}
            className={cn(
              "rounded-xl border p-3.5",
              d.id === activeId ? "border-brand-500 bg-brand-50/50" : "border-line bg-white"
            )}
          >
            <div className="flex items-center gap-2">
              <input
                className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-[14px] font-semibold text-ink hover:border-line focus:border-brand-400 focus:outline-none"
                value={d.name}
                aria-label="Version name"
                onChange={(e) => renameDoc(d.id, e.target.value)}
              />
              {d.id === activeId && <Badge tone="brand">editing</Badge>}
            </div>
            <p className="mt-1 px-1.5 text-[11.5px] text-slate-400">
              {d.experience.length} roles · updated {new Date(d.updatedAt).toLocaleDateString()}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5 px-1">
              {d.id !== activeId && (
                <Button size="sm" variant="secondary" onClick={() => switchDoc(d.id)}>
                  Switch to this
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => duplicateDoc(d.id)}>
                Duplicate
              </Button>
              {docs.length > 1 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-500 hover:text-red-700"
                  onClick={() => {
                    if (!window.confirm(`Delete “${d.name}”? This cannot be undone.`)) return;
                    deleteDoc(d.id);
                  }}
                >
                  <Trash2 size={14} /> Delete
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-3.5">
        <p className="text-[13px] font-semibold text-ink">New version</p>
        <div className="mt-2 flex gap-2">
          <Input
            value={newName}
            placeholder="e.g. Senior SWE — FinTech"
            onChange={(e) => setNewName(e.target.value)}
            aria-label="New version name"
          />
          <Button
            size="sm"
            onClick={() => {
              const id = createDoc(newName.trim() || `Version ${docs.length + 1}`);
              setNewName("");
              switchDoc(id);
            }}
          >
            <Plus size={14} /> Create
          </Button>
        </div>
        <p className="mt-1.5 text-[11.5px] text-slate-400">
          Or duplicate your current resume to edit a copy.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Export panel                                                        */
/* ------------------------------------------------------------------ */

export function ExportPanel({ onDownloadPdf }: { onDownloadPdf: () => void }) {
  const doc = useActiveDoc();
  const toast = useToast();
  const [pageSize, setPageSize] = useState<"a4" | "letter">("a4");
  const [exporting, setExporting] = useState(false);
  if (!doc) return null;

  const baseName = filenameSafe(doc.basics.fullName.trim() || doc.name || "Resume");

  const doDocx = async () => {
    setExporting(true);
    try {
      const { downloadDocx } = await import("@/lib/export/docx");
      await downloadDocx(doc, { pageSize });
      toast.push("DOCX downloaded.", "success");
    } catch {
      toast.push("DOCX export failed — please retry.", "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="h-full space-y-5 overflow-y-auto p-4 hide-scroll">
      <section className="rounded-xl border border-brand-200 bg-brand-50/60 p-4">
        <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-brand-900">
          <FileText size={16} /> PDF — print-ready
        </h3>
        <p className="mt-1.5 text-[12.5px] leading-snug text-brand-900/80">
          Real selectable text and clickable links (never an image). A4, exact preview styling.
        </p>
        <Button className="mt-3 w-full" size="lg" onClick={onDownloadPdf}>
          <Download size={17} /> Download PDF
        </Button>
        <p className="mt-2 text-center text-[11.5px] text-brand-800/70">
          In the print dialog choose destination <strong>“Save as PDF”</strong> — filename
          suggested: {baseName}-Resume.pdf
        </p>
      </section>

      <section className="rounded-xl border border-line bg-white p-4">
        <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-ink">
          <FileText size={16} /> DOCX — editable Word file
        </h3>
        <p className="mt-1.5 text-[12.5px] leading-snug text-slate-600">
          Structured headings, styled to match your template, with working hyperlinks — open and
          keep editing in Word or Google Docs.
        </p>
        <div className="mt-3">
          <Field label="Page size">
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={pageSize === "a4" ? "primary" : "secondary"}
                onClick={() => setPageSize("a4")}
              >
                A4
              </Button>
              <Button
                size="sm"
                variant={pageSize === "letter" ? "primary" : "secondary"}
                onClick={() => setPageSize("letter")}
              >
                US Letter
              </Button>
            </div>
          </Field>
        </div>
        <Button className="mt-3 w-full" size="lg" variant="secondary" loading={exporting} onClick={doDocx}>
          <Download size={17} /> Download DOCX
        </Button>
        <p className="mt-2 text-center text-[11.5px] text-slate-400">
          Filename: {baseName}-Resume.docx
        </p>
      </section>

      <section className="rounded-xl border border-line bg-slate-50 p-4 text-[12.5px] text-slate-600">
        <p className="font-semibold text-ink">Before you send it</p>
        <ul className="mt-1.5 space-y-1">
          <li>• Double-check dates and contact details in the preview.</li>
          <li>• For large employers, consider the ATS-Friendly template.</li>
          <li>• Hyperlinks are clickable in both formats.</li>
        </ul>
      </section>
    </div>
  );
}
