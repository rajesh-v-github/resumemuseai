"use client";

/**
 * Post-export feedback dialog: emoji rating + first/last name + location +
 * comment → Submit drafts an email in the visitor's own mail app (mailto:).
 * Nothing is stored server-side; the one-time flag lives in localStorage.
 */

import { useState } from "react";
import { X, Send, CheckCircle2 } from "lucide-react";
import { Button, Input, Textarea } from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  FEEDBACK_RATINGS,
  rememberFeedback,
  validateFeedback,
  type FeedbackForm,
  type FeedbackValidation,
} from "@/lib/feedback";

export function FeedbackModal({
  open,
  onClose,
  context,
}: {
  open: boolean;
  onClose: () => void;
  /** Template / page / time stamped into the email body. */
  context: { template: string; pageUrl: string };
}) {
  const [form, setForm] = useState<FeedbackForm>({
    firstName: "",
    lastName: "",
    location: "",
    ratingId: "",
    comment: "",
  });
  const [validation, setValidation] = useState<FeedbackValidation>({
    ok: false,
    errors: {},
  });
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (!open) return null;

  const set = (patch: Partial<FeedbackForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setValidation((v) => ({ ...v, errors: { ...v.errors, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) } }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateFeedback(form);
    setValidation(v);
    if (!v.ok) return;

    setSending(true);
    setSendError(null);
    try {
      // Server-side send via Resend — the key never reaches the browser.
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          template: context.template || "",
          pageUrl: context.pageUrl,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setSendError(data?.error || "Couldn't send your feedback. Please try again.");
        return;
      }
      rememberFeedback("submitted");
      setSent(true);
    } catch {
      setSendError("Couldn't reach us — check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const close = () => {
    if (!sent) rememberFeedback("dismissed");
    onClose();
  };

  const err = (k: keyof FeedbackForm) => validation.errors[k];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-6 shadow-2xl">
        <div className="mb-1 flex items-start justify-between gap-3">
          <h2 id="feedback-title" className="text-lg font-bold text-ink">
            {sent ? "Thank you!" : "How was your experience?"}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close feedback form"
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        {sent ? (
          <div className="py-4">
            <div className="mb-3 flex items-center gap-2 text-emerald-700">
              <CheckCircle2 size={20} />
              <p className="font-semibold">Your feedback is on its way.</p>
            </div>
            <p className="text-sm text-slate-600">
              Sent straight to our team — we read every note. Thanks for helping
              us improve ResumeMuseAI.
            </p>
            <Button className="mt-4 w-full" onClick={close}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <p className="mb-4 text-sm text-slate-600">
              One quick question after your export — it goes straight to our
              team.
            </p>

            {/* Emoji rating */}
            <fieldset className="mb-4">
              <legend className="mb-2 text-sm font-semibold text-ink">
                Rate the site & service
              </legend>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Experience rating">
                {FEEDBACK_RATINGS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    role="radio"
                    aria-checked={form.ratingId === r.id}
                    aria-label={r.label}
                    title={r.label}
                    onClick={() => set({ ratingId: r.id })}
                    className={cn(
                      "flex flex-col items-center gap-0.5 rounded-xl border px-3 py-2 text-xl transition-all",
                      form.ratingId === r.id
                        ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200"
                        : "border-line bg-white hover:border-brand-300 hover:bg-slate-50"
                    )}
                  >
                    <span aria-hidden>{r.emoji}</span>
                    <span className="text-[11px] font-medium text-slate-600">
                      {r.label}
                    </span>
                  </button>
                ))}
              </div>
              {err("ratingId") && <p className="mt-1 text-xs text-red-600">{err("ratingId")}</p>}
            </fieldset>

            <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="fb-first" className="mb-1 block text-sm font-medium text-ink">
                  First name
                </label>
                <Input
                  id="fb-first"
                  value={form.firstName}
                  onChange={(e) => set({ firstName: e.target.value })}
                  placeholder="Priya"
                  autoComplete="given-name"
                />
                {err("firstName") && <p className="mt-1 text-xs text-red-600">{err("firstName")}</p>}
              </div>
              <div>
                <label htmlFor="fb-last" className="mb-1 block text-sm font-medium text-ink">
                  Last name
                </label>
                <Input
                  id="fb-last"
                  value={form.lastName}
                  onChange={(e) => set({ lastName: e.target.value })}
                  placeholder="Sharma"
                  autoComplete="family-name"
                />
                {err("lastName") && <p className="mt-1 text-xs text-red-600">{err("lastName")}</p>}
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="fb-location" className="mb-1 block text-sm font-medium text-ink">
                Location
              </label>
              <Input
                id="fb-location"
                value={form.location}
                onChange={(e) => set({ location: e.target.value })}
                placeholder="Hyderabad, India"
                autoComplete="country-name"
              />
              {err("location") && <p className="mt-1 text-xs text-red-600">{err("location")}</p>}
            </div>

            <div className="mb-4">
              <label htmlFor="fb-comment" className="mb-1 block text-sm font-medium text-ink">
                Comments <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <Textarea
                id="fb-comment"
                value={form.comment}
                onChange={(e) => set({ comment: e.target.value })}
                placeholder="What did you like, or what could be better?"
                rows={4}
                maxLength={2000}
              />
            </div>

            {sendError && (
              <p
                role="alert"
                className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {sendError}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={sending}>
              <Send size={16} /> {sending ? "Sending…" : "Submit feedback"}
            </Button>
            <p className="mt-2 text-center text-xs text-slate-400">
              Sent securely to our team — we never store your details.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
