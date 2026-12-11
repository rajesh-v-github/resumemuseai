"use client";

/**
 * One-click AI proposal button for descriptive form fields (Professional
 * Summary, experience bullets, project descriptions, custom items).
 *
 * Calls our own /api/ai route, then opens the shared labelled before/after
 * diff — nothing touches the resume until the user confirms. Same guarantees
 * as the Studio AI panel: no fabrication, accept/reject per change, undo-safe.
 */

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button, useToast } from "@/components/ui";
import { callAi, AiClientError, isNotConfigured } from "@/lib/ai/client";
import { enhanceResponseSchema, type AiAction, type AiChange } from "@/lib/ai/schema";
import { useActiveDoc } from "@/lib/store";
import { AiDiffModal, isNoopChange } from "./AiDiff";

type EnhanceScope = "summary" | "experience" | "projects" | "custom" | "all";

export function AiAssist({
  action,
  scope,
  target,
  label = "Generate with AI",
  sourceLabel,
  variant = "secondary",
}: {
  action: AiAction;
  scope?: EnhanceScope;
  target?: "summary";
  label?: string;
  sourceLabel: string;
  variant?: "secondary" | "ghost" | "quiet";
}) {
  const doc = useActiveDoc();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [changes, setChanges] = useState<AiChange[] | null>(null);

  const run = async () => {
    if (!doc || busy) return;
    setBusy(true);
    try {
      const payload = {
        resume: doc,
        ...(scope ? { scope } : {}),
        ...(target ? { target } : {}),
      };
      const res = await callAi(action, payload, enhanceResponseSchema);
      const fresh = res.changes.filter((c) => !isNoopChange(doc, c));
      if (!fresh.length) {
        toast.push(
          res.note || "AI has no suggested changes for this section right now.",
          "info"
        );
        return;
      }
      setChanges(fresh);
    } catch (err) {
      const msg = isNotConfigured(err)
        ? "AI is not configured on this deployment — add an AI_API_KEY to enable it."
        : err instanceof AiClientError
          ? err.message
          : "AI request failed. Please try again.";
      toast.push(msg, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button size="sm" variant={variant} onClick={run} disabled={busy || !doc}>
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
        {busy ? "Working…" : label}
      </Button>
      {doc && (
        <AiDiffModal
          open={changes !== null}
          doc={doc}
          changes={changes ?? []}
          sourceLabel={sourceLabel}
          onCancel={() => setChanges(null)}
          onDone={(applied) => {
            setChanges(null);
            toast.push(
              applied > 0
                ? `Applied ${applied} AI change${applied === 1 ? "" : "s"}.`
                : "No changes applied.",
              applied > 0 ? "success" : "info"
            );
          }}
        />
      )}
    </>
  );
}
