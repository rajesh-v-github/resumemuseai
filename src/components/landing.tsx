"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Sparkles,
  Upload,
  FilePlus2,
  ShieldCheck,
  Download,
  Wand2,
  MessagesSquare,
  Target,
  Layers,
  GitBranch,
  BarChart3,
  Link2,
  FileText,
  XCircle,
  Menu,
} from "lucide-react";
import { Logo, LogoMark, Wordmark } from "@/components/brand";
import { Badge, Button, useToast } from "@/components/ui";
import { TemplateThumb } from "@/components/templates/thumbs";
import { ResumeView } from "@/components/templates/ResumeView";
import { TEMPLATES } from "@/components/templates/specs";
import { createDemoDoc } from "@/lib/demo";
import { FeedbackModal } from "@/components/feedback/FeedbackModal";
import { useResumeStore } from "@/lib/store";

const demoDoc = createDemoDoc();

/* ------------------------------------------------------------------ */
/* Navbar                                                              */
/* ------------------------------------------------------------------ */

export function LandingNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="ResumeMuseAI home" className="flex items-center gap-2.5">
          <Logo size={30} caption="Smart CV Crafter. Zero Cost" />
        </Link>
        <nav className="hidden items-center gap-6 text-[14px] font-medium text-slate-600 md:flex">
          <a className="transition-colors hover:text-brand-800" href="#templates">Templates</a>
          <a className="transition-colors hover:text-brand-800" href="#features">Features</a>
          <a className="transition-colors hover:text-brand-800" href="#how">How it works</a>
          <Link className="transition-colors hover:text-brand-800" href="/privacy">Privacy</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/create?mode=scratch" className="hidden sm:block">
            <Button size="sm">Start building</Button>
          </Link>
          <button
            type="button"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Toggle menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <XCircle size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-line bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
            <a href="#templates" onClick={() => setOpen(false)}>Templates</a>
            <a href="#features" onClick={() => setOpen(false)}>Features</a>
            <a href="#how" onClick={() => setOpen(false)}>How it works</a>
            <Link href="/privacy" onClick={() => setOpen(false)}>Privacy</Link>
            <Link href="/create?mode=scratch" className="text-brand-700" onClick={() => setOpen(false)}>
              Start building →
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 right-[-10%] size-[520px] rounded-full bg-brand-50 blur-3xl opacity-70"
      />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pt-20">
        <div className="rise-in">
          <Badge tone="brand" className="mb-4">
            <Sparkles size={12} /> Free forever · No sign-up
          </Badge>
          <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[54px]">
            Your resume,{" "}
            <span className="text-brand-700">finds its muse.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-slate-600">
            Upload the resume you already have or build one from scratch. ResumeMuseAI structures it,
            sharpens the wording with AI, and exports a polished, ATS-friendly PDF or DOCX —
            entirely in your browser.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <Link href="/create?mode=upload" className="group">
              <div className="flex h-full items-start gap-3.5 rounded-2xl border border-line bg-white p-5 shadow-sm transition-all hover:border-brand-300 hover:shadow-md">
                <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Upload size={19} />
                </span>
                <span>
                  <span className="flex items-center gap-1.5 font-semibold text-ink">
                    Upload existing resume
                    <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span className="mt-1 block text-[13.5px] leading-snug text-slate-500">
                    DOCX or ODT — we extract every section, link and detail for you to review.
                  </span>
                </span>
              </div>
            </Link>
            <Link href="/create?mode=scratch" className="group">
              <div className="flex h-full items-start gap-3.5 rounded-2xl border border-line bg-white p-5 shadow-sm transition-all hover:border-brand-300 hover:shadow-md">
                <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <FilePlus2 size={19} />
                </span>
                <span>
                  <span className="flex items-center gap-1.5 font-semibold text-ink">
                    Create from scratch
                    <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span className="mt-1 block text-[13.5px] leading-snug text-slate-500">
                    A guided, section-by-section builder with AI assistance along the way.
                  </span>
                </span>
              </div>
            </Link>
          </div>

          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium text-slate-500">
            <li className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-emerald-600" /> Privacy-first processing</li>
            <li className="flex items-center gap-1.5"><Download size={14} className="text-emerald-600" /> PDF & DOCX export</li>
            <li className="flex items-center gap-1.5"><Layers size={14} className="text-emerald-600" /> 21 professional templates</li>
          </ul>
        </div>

        {/* Live resume showcase */}
        <div className="relative hidden justify-self-end lg:flex" aria-hidden>
          <div className="absolute -inset-6 rounded-3xl bg-gradient-to-b from-brand-50 to-transparent" />
          <div className="relative w-[460px] overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
            <div className="flex items-center gap-1.5 border-b border-line bg-slate-50 px-4 py-2.5">
              <span className="size-2.5 rounded-full bg-red-400" />
              <span className="size-2.5 rounded-full bg-amber-400" />
              <span className="size-2.5 rounded-full bg-emerald-400" />
              <span className="ml-2 text-[11.5px] font-medium text-slate-400">live preview · Modern Minimalist</span>
            </div>
            <div className="h-[560px] overflow-hidden bg-slate-100 p-4">
              <div
                style={{
                  width: 794,
                  transform: "scale(0.505)",
                  transformOrigin: "top center",
                  marginLeft: "50%",
                  translate: "-50% 0",
                }}
              >
                <ResumeView doc={demoDoc} specId="modern" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

const ATS_TONE = {
  Excellent: "green",
  Good: "brand",
  Moderate: "amber",
} as const;

export function TemplateShowcase() {
  return (
    <section id="templates" className="border-t border-line bg-mist/70 py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <Badge tone="brand">Template library</Badge>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink">
            Twenty-one original, professionally designed templates
          </h2>
          <p className="mt-3 text-slate-600">
            Every template renders the same resume data — switch any time without losing a single
            detail. Each design ships with honest ATS compatibility notes.
          </p>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {TEMPLATES.map((t) => (
            <Link
              key={t.id}
              href={`/create?mode=scratch&template=${t.id}`}
              className="group rounded-xl border border-line bg-white p-3 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <div className="overflow-hidden rounded-lg">
                <TemplateThumb id={t.id} />
              </div>
              <div className="mt-2.5 flex items-start justify-between gap-1">
                <p className="text-[13px] font-semibold leading-tight text-ink group-hover:text-brand-800">
                  {t.name}
                </p>
              </div>
              <Badge tone={ATS_TONE[t.ats.rating]} className="mt-1.5">
                ATS: {t.ats.rating}
              </Badge>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* AI capabilities                                                     */
/* ------------------------------------------------------------------ */

export function AiSection() {
  const cards = [
    {
      icon: <Wand2 size={20} />,
      title: "Enhance what you wrote",
      body: "Fix grammar, sharpen phrasing and turn passive duties into achievement-oriented bullets — without changing a single fact.",
    },
    {
      icon: <MessagesSquare size={20} />,
      title: "Edit by instruction",
      body: "Just type: “make my summary more impactful” or “move skills above experience”. Review every proposed change before it applies.",
    },
    {
      icon: <Target size={20} />,
      title: "Tailor to a job post",
      body: "Paste a job description to surface relevant keywords, gaps and truthful ways to reposition your existing experience.",
    },
  ];
  return (
    <section id="ai" className="py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <Badge tone="brand"><Sparkles size={12} /> AI-powered</Badge>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink">
            An editor that suggests — never fabricates
          </h2>
          <p className="mt-3 text-slate-600">
            AI proposals always arrive as before/after diffs you accept or reject. Your contact
            details are never sent to the AI, and nothing is stored on a server.
          </p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {cards.map((c) => (
            <div key={c.title} className="rounded-2xl border border-line bg-white p-6 shadow-sm">
              <span className="flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                {c.icon}
              </span>
              <h3 className="mt-4 font-semibold text-ink">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{c.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Features                                                            */
/* ------------------------------------------------------------------ */

export function Features() {
  const items = [
    { icon: <Upload size={17} />, title: "DOCX & ODT import", body: "Structure, sections and hyperlinks extracted automatically — nothing silently dropped." },
    { icon: <FilePlus2 size={17} />, title: "Guided builder", body: "Experience, education, skills, projects, certifications, custom sections and more." },
    { icon: <Link2 size={17} />, title: "Profile links first-class", body: "LinkedIn, GitHub, portfolio, Kaggle… smart recognition, validation and visibility toggles." },
    { icon: <GitBranch size={17} />, title: "Multiple versions", body: "Keep a master resume and spin tailored versions per role — no account needed." },
    { icon: <BarChart3 size={17} />, title: "Quality analysis", body: "Actionable checks for completeness, readability, formatting and ATS friendliness." },
    { icon: <FileText size={17} />, title: "True PDF & DOCX", body: "Selectable text, working hyperlinks and real document structure — never screenshots." },
  ];
  return (
    <section id="features" className="border-t border-line bg-mist/70 py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <Badge tone="brand">Everything included</Badge>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink">
            A complete resume studio, free
          </h2>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((f) => (
            <div key={f.title} className="flex gap-3.5 rounded-xl border border-line bg-white p-5">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                {f.icon}
              </span>
              <div>
                <h3 className="text-[14.5px] font-semibold text-ink">{f.title}</h3>
                <p className="mt-1 text-[13.5px] leading-snug text-slate-600">{f.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* How it works                                                        */
/* ------------------------------------------------------------------ */

export function HowItWorks() {
  const steps = [
    { n: "1", t: "Bring your resume", d: "Upload a DOCX/ODT or start from scratch with the guided form." },
    { n: "2", t: "Review the extraction", d: "Confirm sections, profile links and anything we flagged — you stay in control." },
    { n: "3", t: "Enhance & design", d: "Apply AI suggestions, pick from 21 templates, tailor to a job post." },
    { n: "4", t: "Download", d: "Export a crisp PDF or editable DOCX that matches the preview exactly." },
  ];
  return (
    <section id="how" className="py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <Badge tone="brand">How it works</Badge>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink">From document to offer</h2>
        </div>
        <ol className="mt-10 grid gap-6 md:grid-cols-4">
          {steps.map((s) => (
            <li key={s.n} className="relative">
              <span className="flex size-9 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">
                {s.n}
              </span>
              <h3 className="mt-3 font-semibold text-ink">{s.t}</h3>
              <p className="mt-1.5 text-sm leading-snug text-slate-600">{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Privacy strip                                                       */
/* ------------------------------------------------------------------ */

export function PrivacyStrip() {
  const clearAll = useResumeStore((s) => s.clearAll);
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const onClear = () => {
    if (!window.confirm("Delete all resume data stored in this browser? This cannot be undone.")) return;
    setBusy(true);
    clearAll();
    toast.push("All local resume data deleted.", "success");
    setBusy(false);
  };

  return (
    <section className="border-t border-line bg-white py-14">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-4 sm:px-6 lg:flex-row lg:items-center">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <ShieldCheck size={26} />
        </span>
        <div className="flex-1">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink">
            Your resume stays yours
          </h2>
          <ul className="mt-3 grid gap-1.5 text-sm text-slate-600 sm:grid-cols-2">
            <li>✓ Processed locally in your browser — uploads never hit a server</li>
            <li>✓ No accounts, no emails, no phone numbers, no tracking</li>
            <li>✓ AI receives professional content only — never your contact details</li>
            <li>✓ One click wipes every trace from this device</li>
          </ul>
        </div>
        <Button variant="secondary" onClick={onClear} disabled={busy}>
          Clear my data
        </Button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */

export function LandingFooter() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  return (
    <footer className="border-t border-line bg-slate-950 text-slate-400">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <span className="flex items-center gap-2.5">
              <LogoMark size={28} />
              <span className="text-lg font-extrabold tracking-[-0.02em] text-white">
                Resume<span className="text-brand-400">Muse</span>
                <span className="text-brand-300">AI</span>
              </span>
            </span>
            <p className="mt-3 max-w-xs text-[13.5px] leading-relaxed">
              The free, privacy-first AI resume maker. Create, enhance and download
              professional resumes — no account required.
            </p>
          </div>
          <div>
            <p className="text-[12.5px] font-semibold uppercase tracking-wider text-slate-500">Product</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><a className="hover:text-white" href="#templates">Templates</a></li>
              <li><a className="hover:text-white" href="#features">Features</a></li>
              <li><Link className="hover:text-white" href="/create?mode=scratch">Create resume</Link></li>
              <li><Link className="hover:text-white" href="/create?mode=upload">Upload resume</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-[12.5px] font-semibold uppercase tracking-wider text-slate-500">Trust</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link className="hover:text-white" href="/privacy">Privacy & data</Link></li>
              <li>
                <button
                  type="button"
                  className="transition-colors hover:text-white"
                  onClick={() => setFeedbackOpen(true)}
                >
                  Send feedback
                </button>
              </li>
              <li><span className="text-slate-500">MIT licensed</span></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-slate-800 pt-6 text-[12.5px] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ResumeMuseAI. Crafted for job seekers everywhere.</p>
          <p className="flex items-center gap-1.5">
            <Wordmark size="text-[12.5px]" className="text-slate-300" /> · Free forever, by design.
          </p>
        </div>
      </div>
      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        context={{
          template: "landing",
          pageUrl: typeof window !== "undefined" ? window.location.href : "https://resumemuseai.vercel.app/",
        }}
      />
    </footer>
  );
}
