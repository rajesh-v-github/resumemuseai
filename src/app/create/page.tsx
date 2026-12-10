"use client";

/**
 * Create flow: choose a method → upload (parse + review) or guided form →
 * open the Studio. Parsing happens entirely in the browser.
 */

import { useCallback, useEffect, useMemo, useRef, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  FileUp,
  FileText,
  Loader2,
  PencilLine,
  Sparkles,
} from "lucide-react";
import { ClientGate } from "@/components/ClientGate";
import { Logo } from "@/components/brand";
import { Button, Card, Field, Input, Spinner, useToast } from "@/components/ui";
import {
  CertificationsForm,
  CustomSectionForm,
  EducationForm,
  ExperienceForm,
  ProfileLinksForm,
  ProjectsForm,
  SectionManager,
  SectionShell,
  SkillsForm,
  SummaryForm,
  BasicForm,
} from "@/components/form/sections";
import { parseDocx } from "@/lib/parse/docx";
import { parseOdt } from "@/lib/parse/odt";
import { extractResume, type ExtractionResult } from "@/lib/parse/extract";
import { ParseError } from "@/lib/parse/types";
import type { ResumeDoc, TemplateId } from "@/lib/model";
import { useResumeStore } from "@/lib/store";
import { cn, filenameSafe } from "@/lib/utils";
import { TEMPLATES } from "@/components/templates/specs";

type Step = "method" | "upload" | "review" | "form";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = [".docx", ".odt"];

/* ------------------------------------------------------------------ */

function CreateFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const mode = params.get("mode");
  const templateParam = params.get("template") as TemplateId | null;
  const toast = useToast();

  const ensureDoc = useResumeStore((s) => s.ensureDoc);
  const createDoc = useResumeStore((s) => s.createDoc);
  const replaceDoc = useResumeStore((s) => s.replaceDoc);
  const mutate = useResumeStore((s) => s.mutate);

  const [step, setStep] = useState<Step>("method");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [pending, setPending] = useState<ExtractionResult | null>(null);
  const [activeSection, setActiveSection] = useState("basics");
  const initializedRef = useRef(false);

  // Enter the form when a mode is requested (or a template was chosen).
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (mode === "scratch" || mode === "upload" || templateParam) {
      const id = ensureDoc();
      if (templateParam) {
        mutate((d) => {
          if (d.id === id) d.template = templateParam;
        }, { history: false });
      }
      setStep(mode === "upload" ? "upload" : "form");
    }
  }, [mode, templateParam, ensureDoc, mutate]);

  /* ---------------- Upload ---------------- */

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      const lower = file.name.toLowerCase();
      const ext = ACCEPT.find((e) => lower.endsWith(e));
      if (!ext) {
        setError("Unsupported format. Please upload a .docx or .odt file. (Old .doc files: open in Word and “Save as .docx” first.)");
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(`File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). The limit is 5 MB.`);
        return;
      }
      setBusy(true);
      setFileName(file.name);
      try {
        const buf = await file.arrayBuffer();
        const parsed = ext === ".docx" ? await parseDocx(buf) : await parseOdt(buf);
        const result = extractResume(parsed);
        const baseName = filenameSafe(file.name.replace(/\.[^.]+$/, "")).replace(/-/g, " ");
        result.doc.name = baseName || "My resume";
        setPending(result);
        setStep("review");
      } catch (e) {
        const msg =
          e instanceof ParseError
            ? e.message
            : "Something went wrong while reading this file. It may be corrupted.";
        setError(msg);
        setFileName("");
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const commitExtraction = () => {
    if (!pending) return;
    createDoc(pending.doc.name);
    replaceDoc(pending.doc);
    toast.push("Resume imported — review the details, then open the Studio.", "success");
    setStep("form");
    setActiveSection("basics");
  };

  /* ---------------- Render ---------------- */

  return (
    <div className="flex min-h-screen flex-col bg-mist">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="ResumeMuseAI home">
            <Logo size={28} />
          </Link>
          <div className="hidden items-center gap-1.5 text-[12.5px] font-medium text-slate-400 sm:flex">
            <span className={cn(step === "method" && "text-brand-700")}>Method</span>
            <span>›</span>
            <span className={cn((step === "upload" || step === "review") && "text-brand-700")}>Import</span>
            <span>›</span>
            <span className={cn(step === "form" && "text-brand-700")}>Details</span>
            <span>›</span>
            <span>Studio</span>
          </div>
          <div className="flex items-center gap-2">
            {step === "form" && (
              <Button size="sm" onClick={() => router.push("/editor")}>
                Open Studio <ArrowRight size={14} />
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {step === "method" && <MethodStep onPick={setStep} />}
        {step === "upload" && (
          <UploadStep busy={busy} error={error} fileName={fileName} onFile={handleFile} onBack={() => setStep("method")} />
        )}
        {step === "review" && pending && (
          <ReviewStep
            result={pending}
            onChange={(updater) => setPending((p) => (p ? { ...p, doc: updater(structuredClone(p.doc)) } : p))}
            onCommit={commitExtraction}
            onBack={() => setStep("upload")}
          />
        )}
        {step === "form" && (
          <FormStep activeSection={activeSection} onSectionChange={setActiveSection} onOpenStudio={() => router.push("/editor")} />
        )}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 1: method                                                      */
/* ------------------------------------------------------------------ */

function MethodStep({ onPick }: { onPick: (s: Step) => void }) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">How do you want to start?</h1>
        <p className="mt-2 text-slate-600">Both paths are free, private and lead to the same powerful Studio.</p>
      </div>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onPick("upload")}
          className="group rounded-2xl border border-line bg-white p-6 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-lg"
        >
          <span className="flex size-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-700 group-hover:text-white">
            <FileUp size={22} />
          </span>
          <h2 className="mt-4 text-lg font-bold text-ink">Upload existing resume</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Drop a DOCX or ODT file. We extract sections, dates, links and profile URLs — then you
            review everything before it becomes your new resume.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
            Choose file <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
        <button
          type="button"
          onClick={() => onPick("form")}
          className="group rounded-2xl border border-line bg-white p-6 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-lg"
        >
          <span className="flex size-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-700 group-hover:text-white">
            <PencilLine size={22} />
          </span>
          <h2 className="mt-4 text-lg font-bold text-ink">Create from scratch</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            A guided section-by-section builder. Fill what applies to you, skip the rest — AI can
            help polish the content as you go.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
            Start building <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
      </div>
      <p className="mt-6 text-center text-[13px] text-slate-500">
        No account. No email. Your data never leaves this browser (except optional AI polish —{" "}
        <Link href="/privacy" className="text-brand-700 underline-offset-2 hover:underline">
          see privacy
        </Link>
        ).
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 2: upload                                                      */
/* ------------------------------------------------------------------ */

function UploadStep({
  busy,
  error,
  fileName,
  onFile,
  onBack,
}: {
  busy: boolean;
  error: string | null;
  fileName: string;
  onFile: (f: File) => void;
  onBack: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  return (
    <div className="mx-auto max-w-2xl">
      <button type="button" onClick={onBack} className="mb-4 text-sm font-medium text-slate-500 hover:text-brand-700">
        ← Back
      </button>
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">Upload your resume</h1>
      <p className="mt-1.5 text-slate-600">
        Parsed entirely in your browser — the file is never sent to any server.
      </p>

      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a DOCX or ODT resume"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f) onFile(f);
        }}
        className={cn(
          "mt-6 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors",
          drag ? "border-brand-500 bg-brand-50" : "border-slate-300 bg-white hover:border-brand-400 hover:bg-brand-50/40",
          busy && "pointer-events-none opacity-70"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT.join(",")}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            e.target.value = "";
          }}
        />
        {busy ? (
          <>
            <Loader2 size={34} className="animate-spin text-brand-600" />
            <p className="mt-4 font-semibold text-ink">Reading {fileName || "your resume"}…</p>
            <p className="mt-1 text-sm text-slate-500">Extracting sections, links and structure.</p>
          </>
        ) : (
          <>
            <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <FileUp size={26} />
            </span>
            <p className="mt-4 text-lg font-semibold text-ink">Drop your resume here</p>
            <p className="mt-1 text-sm text-slate-500">or click to browse — DOCX & ODT, up to 5 MB</p>
            <div className="mt-4 flex gap-2">
              <span className="rounded-md border border-line bg-slate-50 px-2.5 py-1 text-[12px] font-medium text-slate-500">.docx</span>
              <span className="rounded-md border border-line bg-slate-50 px-2.5 py-1 text-[12px] font-medium text-slate-500">.odt</span>
            </div>
          </>
        )}
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-6 rounded-xl border border-line bg-white p-4 text-[13px] text-slate-600">
        <p className="font-semibold text-ink">What we extract</p>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          <li>✓ Contact & professional headline</li>
          <li>✓ Summary, experience, education</li>
          <li>✓ Skills, projects, certifications</li>
          <li>✓ Awards, languages, publications…</li>
          <li>✓ Hyperlinks & profile URLs</li>
          <li>✓ Everything else — nothing discarded</li>
        </ul>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 3: review extraction                                           */
/* ------------------------------------------------------------------ */

function ReviewStep({
  result,
  onChange,
  onCommit,
  onBack,
}: {
  result: ExtractionResult;
  onChange: (updater: (doc: ResumeDoc) => ResumeDoc) => void;
  onCommit: () => void;
  onBack: () => void;
}) {
  const { doc, warnings, stats, unmapped } = result;
  const importedSection = doc.customSections.find((s) => s.title === "Additional information (imported)");

  const setLink = (id: string, patch: Partial<(typeof doc.profileLinks)[number]>) =>
    onChange((d) => {
      const l = d.profileLinks.find((x) => x.id === id);
      if (l) Object.assign(l, patch);
      return d;
    });

  return (
    <div className="mx-auto max-w-3xl">
      <button type="button" onClick={onBack} className="mb-4 text-sm font-medium text-slate-500 hover:text-brand-700">
        ← Try another file
      </button>

      <div className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <CheckCircle2 size={22} />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">Review what we found</h1>
          <p className="text-sm text-slate-600">
            {stats.paragraphs} lines processed · {stats.sections.length || "no"} named sections ·{" "}
            {stats.links} profile link{stats.links === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {/* Sections found */}
      <Card className="mt-6">
        <p className="text-[13px] font-semibold uppercase tracking-wide text-slate-400">Sections detected</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {stats.sections.length ? (
            stats.sections.map((s) => (
              <span key={s} className="rounded-full bg-brand-50 px-3 py-1 text-[13px] font-medium text-brand-800">
                {s}
              </span>
            ))
          ) : (
            <span className="text-sm text-slate-500">No named sections — all text was preserved for you to organise.</span>
          )}
        </div>
      </Card>

      {/* Warnings */}
      {warnings.length > 0 && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="flex items-center gap-2 text-[13.5px] font-semibold text-amber-900">
            <AlertTriangle size={16} /> Please review
          </p>
          <ul className="mt-2 space-y-1.5 text-[13.5px] text-amber-900/90">
            {warnings.map((w, i) => (
              <li key={i}>• {w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Unmapped content */}
      {unmapped.length > 0 && importedSection && (
        <Card className="mt-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13.5px] font-semibold text-ink">
                {unmapped.length} line{unmapped.length > 1 ? "s" : ""} we couldn&apos;t classify
              </p>
              <p className="mt-0.5 text-[13px] text-slate-500">
                They were kept in “{importedSection.title}” so nothing was lost — edit or remove them next.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if (!window.confirm("Remove the imported ‘Additional information’ section?")) return;
                onChange((d) => {
                  d.customSections = d.customSections.filter((s) => s.id !== importedSection.id);
                  d.order = d.order.filter((r) => r.key !== `custom:${importedSection.id}`);
                  return d;
                });
              }}
            >
              Remove section
            </Button>
          </div>
          <details className="mt-3 text-[13px] text-slate-600">
            <summary className="cursor-pointer font-medium text-brand-700">Show the lines</summary>
            <ul className="mt-2 list-inside list-disc space-y-1">
              {unmapped.map((u, i) => (
                <li key={i}>{u}</li>
              ))}
            </ul>
          </details>
        </Card>
      )}

      {/* Profile links */}
      {doc.profileLinks.length > 0 && (
        <Card className="mt-4">
          <p className="text-[13.5px] font-semibold text-ink">Profile links found</p>
          <p className="mt-0.5 text-[13px] text-slate-500">
            Toggle which links should appear on your resume header.
          </p>
          <div className="mt-3 space-y-2">
            {doc.profileLinks.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-slate-50 px-3 py-2.5">
                <span className="rounded bg-white px-2 py-0.5 text-[12px] font-semibold text-slate-600 ring-1 ring-slate-200">
                  {l.label || l.platform}
                </span>
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1 truncate text-[13px] text-brand-700 hover:underline"
                  title={l.url}
                >
                  {l.url}
                </a>
                <label className="flex cursor-pointer items-center gap-1.5 text-[12.5px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={l.visible}
                    className="size-4 accent-brand-700"
                    onChange={(e) => setLink(l.id, { visible: e.target.checked })}
                  />
                  Show
                </label>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Doc name */}
      <Card className="mt-4">
        <Field label="Name this resume" hint="used for file exports">
          <Input value={doc.name} onChange={(e) => onChange((d) => ({ ...d, name: e.target.value }))} />
        </Field>
      </Card>

      <div className="sticky bottom-4 mt-6 flex justify-end gap-3">
        <Button variant="secondary" size="lg" onClick={onBack}>
          Start over
        </Button>
        <Button size="lg" onClick={onCommit}>
          Use this resume <ArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 4: guided form                                                 */
/* ------------------------------------------------------------------ */

interface NavItem {
  key: string;
  label: string;
}

function FormStep({
  activeSection,
  onSectionChange,
  onOpenStudio,
}: {
  activeSection: string;
  onSectionChange: (k: string) => void;
  onOpenStudio: () => void;
}) {
  const doc = useResumeStore((s) => s.docs.find((d) => d.id === s.activeId));
  const duplicateDoc = useResumeStore((s) => s.duplicateDoc);

  const nav: NavItem[] = useMemo(() => {
    const base: NavItem[] = [
      { key: "basics", label: "Basic info" },
      { key: "summary", label: "Summary" },
      { key: "profileLinks", label: "Profile links" },
      { key: "experience", label: "Experience" },
      { key: "education", label: "Education" },
      { key: "skills", label: "Skills" },
      { key: "projects", label: "Projects" },
      { key: "certifications", label: "Certifications" },
    ];
    const customs: NavItem[] = (doc?.customSections ?? []).map((s) => ({
      key: `custom:${s.id}`,
      label: s.title,
    }));
    return [...base, ...customs, { key: "sections", label: "Sections & order" }];
  }, [doc]);

  // Keep active section valid.
  useEffect(() => {
    if (!nav.some((n) => n.key === activeSection)) onSectionChange("basics");
  }, [nav, activeSection, onSectionChange]);

  const completion = doc ? completionBits(doc) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
      {/* Section nav */}
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="rounded-xl border border-line bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between px-1.5">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-400">Your resume</p>
            <Sparkles size={13} className="text-brand-500" />
          </div>
          <nav className="flex flex-wrap gap-1 lg:flex-col">
            {nav.map((n) => (
              <button
                key={n.key}
                type="button"
                onClick={() => onSectionChange(n.key)}
                className={cn(
                  "rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium transition-colors",
                  activeSection === n.key
                    ? "bg-brand-700 text-white"
                    : "text-slate-600 hover:bg-brand-50 hover:text-brand-800"
                )}
              >
                {n.label}
              </button>
            ))}
          </nav>
          {completion && (
            <div className="mt-3 border-t border-line px-1.5 pt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${Math.round(completion.pct)}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11.5px] text-slate-500">
                {completion.filled}/{completion.total} sections started
              </p>
            </div>
          )}
        </div>
        <div className="mt-3 hidden rounded-xl border border-line bg-white p-3 text-[12.5px] text-slate-500 shadow-sm lg:block">
          Changes save automatically to this browser.{" "}
          <button
            type="button"
            className="font-medium text-brand-700 hover:underline"
            onClick={() => doc && duplicateDoc(doc.id, `${doc.name} (copy)`)}
          >
            Duplicate as version
          </button>
        </div>
      </aside>

      {/* Active form */}
      <div className="min-w-0">
        <Card className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{doc?.name ?? "Untitled resume"}</p>
            <p className="text-[13px] text-slate-500">Fill what applies — optional sections can stay empty.</p>
          </div>
          <div className="flex gap-2">
            <Link href="/editor">
              <Button variant="secondary" size="sm">
                Preview in Studio
              </Button>
            </Link>
            <Button size="sm" onClick={onOpenStudio}>
              Open Studio <ArrowRight size={14} />
            </Button>
          </div>
        </Card>

        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-7">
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

        <div className="mt-5 flex justify-end">
          <Button size="lg" onClick={onOpenStudio}>
            Continue to Studio <ArrowRight size={16} />
          </Button>
        </div>
      </div>
    </div>
  );
}

function completionBits(doc: ResumeDoc): { filled: number; total: number; pct: number } {
  const bits = [
    Boolean(doc.basics.fullName && doc.basics.email),
    Boolean(doc.basics.headline),
    doc.summary.trim().length > 40,
    doc.experience.length > 0,
    doc.education.length > 0,
    doc.skills.reduce((n, g) => n + g.items.length, 0) >= 5,
    doc.projects.length > 0,
    doc.certifications.length > 0,
    doc.profileLinks.some((l) => l.visible && l.url),
  ];
  const filled = bits.filter(Boolean).length;
  return { filled, total: bits.length, pct: (filled / bits.length) * 100 };
}

/* ------------------------------------------------------------------ */

export default function CreatePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-mist">
          <Spinner />
        </div>
      }
    >
      <ClientGate
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-mist">
            <Spinner />
          </div>
        }
      >
        <CreateFlow />
      </ClientGate>
    </Suspense>
  );
}
