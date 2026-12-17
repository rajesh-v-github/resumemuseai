/**
 * Feedback email content: pure builders for the subject/text/html of the
 * message the /api/feedback route sends through Resend. All visitor input
 * is HTML-escaped before it reaches the markup.
 *
 * Sender: Resend's no-DNS testing sender (onboarding@resend.dev). Resend
 * allows that from-address only when the recipient is the account's own
 * email — which matches our single recipient (the site owner), so no paid
 * domain or DNS setup is needed.
 */

import { FEEDBACK_RATINGS, type FeedbackForm } from "@/lib/feedback";

/** Inbox every feedback email is delivered to. */
export const FEEDBACK_EMAIL = "rajeshhitek18@gmail.com";

/** Resend-suggested from address (works without verifying a domain). */
export const FEEDBACK_FROM = "ResumeMuseAI Feedback <onboarding@resend.dev>";

export interface FeedbackMailContext {
  template: string;
  pageUrl: string;
  /** ISO timestamp — injected so builders stay pure/testable. */
  now: string;
}

function ratingFor(form: FeedbackForm) {
  return FEEDBACK_RATINGS.find((r) => r.id === form.ratingId) ?? FEEDBACK_RATINGS[2];
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function feedbackSubject(form: FeedbackForm): string {
  const rating = ratingFor(form);
  return `ResumeMuseAI feedback: ${rating.emoji} ${rating.label} — ${form.firstName.trim()} ${form.lastName.trim()}`;
}

/** Plain-text alternative (also used as the body Resend falls back to). */
export function feedbackText(form: FeedbackForm, ctx: FeedbackMailContext): string {
  const rating = ratingFor(form);
  return [
    `Feedback from ${form.firstName.trim()} ${form.lastName.trim()}`,
    ``,
    `Experience: ${rating.emoji} ${rating.label}`,
    `Location: ${form.location.trim()}`,
    `Comment: ${form.comment.trim() || "(no comment)"}`,
    ``,
    `Template: ${ctx.template}`,
    `Page: ${ctx.pageUrl}`,
    `Sent: ${ctx.now}`,
  ].join("\n");
}

/** HTML email — every visitor-provided value is escaped. */
export function feedbackHtml(form: FeedbackForm, ctx: FeedbackMailContext): string {
  const rating = ratingFor(form);
  const name = esc(`${form.firstName.trim()} ${form.lastName.trim()}`);
  const location = esc(form.location.trim());
  const comment = esc(form.comment.trim() || "(no comment)");
  const template = esc(ctx.template);
  const pageUrl = esc(ctx.pageUrl);
  const now = esc(ctx.now);
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f7fb;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
      <div style="background:linear-gradient(90deg,#6d28d9,#8b5cf6);padding:18px 24px;">
        <p style="margin:0;font-size:16px;font-weight:700;color:#ffffff;">ResumeMuseAI — new feedback</p>
      </div>
      <div style="padding:24px;">
        <p style="margin:0 0 16px;font-size:14px;color:#475569;">A visitor just submitted the post-export feedback form.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:8px 0;color:#64748b;width:130px;">Name</td><td style="padding:8px 0;font-weight:600;">${name}</td></tr>
          <tr><td style="padding:8px 0;color:#64748b;">Location</td><td style="padding:8px 0;">${location}</td></tr>
          <tr><td style="padding:8px 0;color:#64748b;">Experience</td><td style="padding:8px 0;">${esc(rating.emoji)} ${esc(rating.label)}</td></tr>
          <tr><td style="padding:8px 0;color:#64748b;vertical-align:top;">Comment</td><td style="padding:8px 0;white-space:pre-wrap;">${comment}</td></tr>
        </table>
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;" />
        <p style="margin:0;font-size:12px;color:#94a3b8;">Template: ${template}<br/>Page: ${pageUrl}<br/>Sent: ${now}</p>
      </div>
    </div>
  </body>
</html>`;
}
