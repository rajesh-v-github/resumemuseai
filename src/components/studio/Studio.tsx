"use client";

/**
 * The ResumeMuseAI Studio: side-by-side editing, live A4 preview with zoom &
 * page navigation, template switching, AI panel with diff review,
 * analysis, version management and export.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  GitBranch,
  LayoutTemplate,
  Maximize,
  Minus,
  PencilLine,
  Plus,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import { ClientGate } from "@/components/ClientGate";
import { LogoMark } from "@/components/brand";
import { Badge, Button, Spinner, useToast } from "@/components/ui";
import { ResumeView } from "@/components/templates/ResumeView";
import { EditorProvider, type EditorActions } from "@/components/templates/EditableText";
import { PrintPortal } from "@/components/export/PrintPortal";
import { FeedbackModal } from "@/components/feedback/FeedbackModal";
import { shouldShowFeedback } from "@/lib/feedback";
import {
  AiDiffModal,
  AiPanel,
  AnalyzePanel,
  ContentPanel,
  DesignPanel,
  ExportPanel,
  VersionsPanel,
  type StudioTab,
} from "@/components/studio/panels";
import { useActiveDoc, useResumeStore } from "@/lib/store";
import { addListItem, applyTextPath, removeListItem, sectionKeyForPath } from "@/lib/editing";
import type { AiChange } from "@/lib/ai/schema";
import { clamp, cn } from "@/lib/utils";

const A4_PX_H = 1123; // 297mm @ 96dpi
const A4_PX_W = 794; // 210mm @ 96dpi

const TABS: Array<{ id: StudioTab; label: string; icon: typeof PencilLine }> = [
  { id: "content", label: "Content", icon: PencilLine },
  { id: "design", label: "Design", icon: LayoutTemplate },
  { id: "ai", label: "AI", icon: Sparkles },
  { id: "analyze", label: "Analyze", icon: BarChart3 },
  { id: "versions", label: "Versions", icon: GitBranch },
  { id: "export", label: "Export", icon: Download },
];

function StudioInner() {
  const router = useRouter();
  const toast = useToast();
  const doc = useActiveDoc();
  const docsLen = useResumeStore((s) => s.docs.length);
  const mutate = useResumeStore((s) => s.mutate);
  const renameDoc = useResumeStore((s) => s.renameDoc);
  const undo = useResumeStore((s) => s.undo);
  const redo = useResumeStore((s) => s.redo);
  const canUndo = useResumeStore((s) => s.past.length > 0);
  const canRedo = useResumeStore((s) => s.future.length > 0);
  const clearAll = useResumeStore((s) => s.clearAll);

  const [tab, setTab] = useState<StudioTab>("content");
  const [activeSection, setActiveSection] = useState("basics");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [zoom, setZoom] = useState(0.72);
  const [sheetH, setSheetH] = useState(A4_PX_H);
  const [page, setPage] = useState(1);
  const [printOpen, setPrintOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // Offer the feedback form after the first export of this browser — unless
  // it was already dismissed or submitted (one-time prompt, never a nag).
  const maybeOpenFeedback = () => {
    if (shouldShowFeedback()) setFeedbackOpen(true);
  };
  const [pending, setPending] = useState<{ changes: AiChange[]; label: string } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const fittedRef = useRef(false);

  /* Redirect when there is no active resume */
  useEffect(() => {
    if (docsLen === 0) router.replace("/create");
  }, [docsLen, router]);

  /* Fit-to-width once */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || fittedRef.current) return;
    fittedRef.current = true;
    const w = el.clientWidth - 72;
    setZoom(clamp(w / A4_PX_W, 0.4, 1.15));
  }, []);

  /* Measure sheet height for page math */
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSheetH(el.offsetHeight || A4_PX_H));
    ro.observe(el);
    setSheetH(el.offsetHeight || A4_PX_H);
    return () => ro.disconnect();
  }, [doc]);

  const pages = Math.max(1, Math.ceil((sheetH - 4) / A4_PX_H));

  const goToPage = useCallback(
    (p: number) => {
      const el = scrollRef.current;
      if (!el) return;
      const target = clamp(p, 1, pages);
      el.scrollTo({ top: (target - 1) * A4_PX_H * zoom + 12, behavior: "smooth" });
      setPage(target);
    },
    [pages, zoom]
  );

  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const p = clamp(Math.floor(el.scrollTop / (A4_PX_H * zoom)) + 1, 1, pages);
    setPage((prev) => (prev === p ? prev : p));
  }, [zoom, pages]);

  /* Editor actions wired to the store */
  const actions = useMemo<EditorActions>(() => {
    const focusField = (path: string) => {
      const key = sectionKeyForPath(path);
      setTab("content");
      setActiveSection(key);
      setDrawerOpen((v) => v); // no-op keeps drawer state on desktop
      window.requestAnimationFrame(() => {
        const el = document.querySelector(`[data-focus="${key}"]`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          el.classList.add("field-flash");
          window.setTimeout(() => el.classList.remove("field-flash"), 1100);
        }
      });
    };
    return {
      editable: true,
      setText: (path, value) =>
        mutate((d) => void applyTextPath(d, path, value), { coalesceKey: path }),
      setListItem: (path, index, value) =>
        mutate((d) => void applyTextPath(d, `${path}#${index}`, value), {
          coalesceKey: `${path}#${index}`,
        }),
      removeListItem: (path, index) =>
        mutate((d) => void removeListItem(d, path, index), { coalesceKey: `del:${path}#${index}` }),
      addListItem: (path) => {
        mutate((d) => void addListItem(d, path, ""), { coalesceKey: `add:${path}` });
        window.requestAnimationFrame(() => {
          const nodes = document.querySelectorAll(`[data-path^="${path}#"]`);
          const last = nodes[nodes.length - 1] as HTMLElement | undefined;
          last?.focus();
        });
      },
      focusField,
    };
  }, [mutate]);

  /* Undo/redo shortcuts (skip when typing) */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && t.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  if (!doc) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const panelBody = (s: StudioTab) => {
    switch (s) {
      case "content":
        return <ContentPanel activeSection={activeSection} onSectionChange={setActiveSection} />;
      case "design":
        return <DesignPanel />;
      case "ai":
        return (
          <AiPanel
            onPropose={(changes, label) => setPending({ changes, label })}
          />
        );
      case "analyze":
        return (
          <AnalyzePanel
            onFocusPath={(path) => {
              const key = sectionKeyForPath(path);
              setTab("content");
              setActiveSection(key);
              setDrawerOpen(true);
              window.requestAnimationFrame(() => {
                const el = document.querySelector(`[data-focus="${key}"]`);
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "start" });
                  el.classList.add("field-flash");
                  window.setTimeout(() => el.classList.remove("field-flash"), 1100);
                }
              });
            }}
          />
        );
      case "versions":
        return <VersionsPanel />;
      case "export":
        return (
          <ExportPanel
            onDownloadPdf={() => setPrintOpen(true)}
            onExported={maybeOpenFeedback}
          />
        );
    }
  };

  return (
    <>
      <EditorProvider actions={actions}>
        <div className="flex h-screen flex-col overflow-hidden bg-mist">
        {/* Toolbar */}
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-white px-3 sm:gap-3 sm:px-4">
          <Link href="/" aria-label="Back to home" title="Back to home" className="shrink-0">
            <LogoMark size={27} />
          </Link>
          <div className="min-w-0 flex-1">
            <input
              value={doc.name}
              aria-label="Resume name"
              onChange={(e) => renameDoc(doc.id, e.target.value)}
              className="w-full max-w-56 truncate rounded-md border border-transparent bg-transparent px-1.5 py-1 text-[14.5px] font-semibold text-ink hover:border-line focus:border-brand-400 focus:outline-none"
            />
            <p className="hidden px-1.5 text-[11px] text-slate-400 sm:block">
              Saved locally · {doc.template && ""}
              <span className="capitalize">{doc.template.replace(/([A-Z])/g, " $1")}</span>
            </p>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              disabled={!canUndo}
              onClick={undo}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-ink disabled:opacity-30"
            >
              <Undo2 size={17} />
            </button>
            <button
              type="button"
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
              disabled={!canRedo}
              onClick={redo}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-ink disabled:opacity-30"
            >
              <Redo2 size={17} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!window.confirm("Delete ALL resume data stored in this browser?")) return;
              clearAll();
              router.replace("/");
            }}
            className="hidden rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-500 hover:bg-red-50 hover:text-red-600 md:block"
          >
            Clear data
          </button>

          <Button size="sm" onClick={() => { setTab("export"); setDrawerOpen(true); }}>
            <Download size={15} /> <span className="hidden sm:inline">Download</span>
          </Button>

          <button
            type="button"
            aria-label="Open panels"
            onClick={() => setDrawerOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <SlidersHorizontal size={18} />
          </button>
        </header>

        <div className="flex min-h-0 flex-1">
          {/* Drawer backdrop (mobile) */}
          {drawerOpen && (
            <div
              className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
              onClick={() => setDrawerOpen(false)}
              aria-hidden
            />
          )}

          {/* Left panel */}
          <aside
            className={cn(
              "fixed inset-y-0 left-0 z-40 flex w-[min(94vw,440px)] flex-col border-r border-line bg-white transition-transform duration-200 lg:static lg:z-auto lg:w-[430px] lg:translate-x-0",
              drawerOpen ? "translate-x-0" : "-translate-x-full"
            )}
          >
            <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
              <div className="grid flex-1 grid-cols-6 gap-1">
                {TABS.map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      title={t.label}
                      aria-label={t.label}
                      aria-selected={active}
                      onClick={() => setTab(t.id)}
                      className={cn(
                        "flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-medium transition-colors",
                        active
                          ? "bg-brand-700 text-white"
                          : "text-slate-500 hover:bg-brand-50 hover:text-brand-800"
                      )}
                    >
                      <Icon size={16} />
                      <span className="hidden sm:block">{t.label}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                aria-label="Close panels"
                onClick={() => setDrawerOpen(false)}
                className="ml-1.5 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
              >
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1">{panelBody(tab)}</div>
          </aside>

          {/* Preview */}
          <main className="relative flex min-w-0 flex-1 flex-col">
            <div
              ref={scrollRef}
              onScroll={onScroll}
              className="flex-1 overflow-auto bg-slate-200/60 p-6 sm:p-8 hide-scroll"
            >
              <div
                style={{ width: A4_PX_W * zoom, height: sheetH * zoom, margin: "0 auto", position: "relative" }}
              >
                <div
                  ref={sheetRef}
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: "top left",
                    width: A4_PX_W,
                    position: "absolute",
                    top: 0,
                    left: 0,
                  }}
                >
                  <div style={{ position: "relative" }}>
                    <ResumeView doc={doc} />
                    {/* estimated page guides */}
                    {Array.from({ length: Math.max(0, pages - 1) }).map((_, i) => (
                      <div
                        key={i}
                        aria-hidden
                        style={{
                          position: "absolute",
                          top: (i + 1) * A4_PX_H,
                          left: 0,
                          right: 0,
                          borderTop: "1px dashed #94a3b8",
                          pointerEvents: "none",
                        }}
                      >
                        <span
                          style={{
                            position: "absolute",
                            top: 4,
                            right: 8,
                            fontSize: 10,
                            color: "#94a3b8",
                            background: "#f8fafc",
                            padding: "1px 5px",
                            borderRadius: 4,
                          }}
                        >
                          page {i + 2}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Page navigation */}
            <div className="absolute bottom-4 left-4 flex items-center gap-1 rounded-full border border-line bg-white/95 px-2 py-1.5 shadow-lg backdrop-blur">
              <button
                type="button"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="min-w-20 text-center text-[12.5px] font-medium text-slate-600">
                Page {page} / {pages}
              </span>
              <button
                type="button"
                aria-label="Next page"
                disabled={page >= pages}
                onClick={() => goToPage(page + 1)}
                className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            {/* Zoom controls */}
            <div className="absolute bottom-4 right-4 flex items-center gap-1 rounded-full border border-line bg-white/95 px-2 py-1.5 shadow-lg backdrop-blur">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => clamp(z - 0.1, 0.35, 1.6))}
                className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <Minus size={15} />
              </button>
              <button
                type="button"
                title="Fit width"
                onClick={() => {
                  const el = scrollRef.current;
                  if (el) setZoom(clamp((el.clientWidth - 72) / A4_PX_W, 0.35, 1.6));
                }}
                className="min-w-14 rounded-full px-1 py-1 text-center text-[12.5px] font-medium text-slate-600 hover:bg-slate-100"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => clamp(z + 0.1, 0.35, 1.6))}
                className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <Plus size={15} />
              </button>
              <button
                type="button"
                aria-label="Fit width"
                title="Fit width"
                onClick={() => {
                  const el = scrollRef.current;
                  if (el) setZoom(clamp((el.clientWidth - 72) / A4_PX_W, 0.35, 1.6));
                }}
                className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <Maximize size={15} />
              </button>
            </div>

            {/* Inline-edit hint */}
            <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2">
              <Badge tone="slate" className="bg-white/90 shadow-sm backdrop-blur">
                <Sparkles size={11} className="text-brand-500" /> Click any text in the preview to
                edit it directly
              </Badge>
            </div>
          </main>
        </div>

        {/* AI diff review */}
        <AiDiffModal
          open={!!pending}
          doc={doc}
          changes={pending?.changes ?? []}
          sourceLabel={pending?.label ?? "AI suggestions"}
          onCancel={() => setPending(null)}
          onDone={(applied, failed) => {
            setPending(null);
            if (applied > 0) {
              toast.push(
                `${applied} change${applied === 1 ? "" : "s"} applied${failed ? `, ${failed} skipped` : ""} — Ctrl+Z to undo.`,
                "success"
              );
            } else {
              toast.push("No changes were applied.", "info");
            }
          }}
        />

      </div>
      </EditorProvider>
      {/* Print / PDF lives OUTSIDE EditorProvider so the printed copy renders
          fully read-only (no "+ add" chips or edit affordances in exports). */}
      <PrintPortal
        doc={doc}
        open={printOpen}
        onDone={() => {
          setPrintOpen(false);
          maybeOpenFeedback();
        }}
      />
      {/* Post-export feedback: First/Last name, location, emoji rating,
          comment → pre-addressed email drafted in the visitor's mail app. */}
      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        context={{
          template: doc.template,
          pageUrl: typeof window !== "undefined" ? window.location.href : "",
        }}
      />
    </>
  );
}

export function Studio() {
  return (
    <ClientGate
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Spinner />
        </div>
      }
    >
      <StudioInner />
    </ClientGate>
  );
}
