"use client";

/**
 * Shared AI proposal review UI — used by the Studio AI panel AND the
 * Create-flow form "Generate with AI" buttons. Nothing is applied to the
 * resume until the user confirms the labelled before/after diff here.
 */

import { useEffect, useState } from "react";
import { Info, Lightbulb } from "lucide-react";
import { useResumeStore } from "@/lib/store";
import { Button, Modal } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { AiChange } from "@/lib/ai/schema";
import {
  applyListPath,
  applyReorder,
  applyTextPath,
  getPathValue,
} from "@/lib/editing";
import type { ResumeDoc } from "@/lib/model";

export function isNoopChange(doc: ResumeDoc, c: AiChange): boolean {
  const before = getPathValue(doc, c.path);
  if (typeof before === "string" && typeof c.after === "string") {
    return before.trim() === c.after.trim();
  }
  if (Array.isArray(before) && Array.isArray(c.after)) {
    if (c.kind === "reorder") return before.join("|") === (c.after as string[]).join("|");
    return JSON.stringify(before) === JSON.stringify(c.after);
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
    onDone(applied, chosen.length - applied);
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
          <Button onClick={apply} disabled={selected.size === 0}>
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
