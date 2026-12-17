/**
 * Post-export feedback: pure logic only — rating options, one-time-show
 * storage flag, and the mailto: builder that turns a submitted form into a
 * pre-addressed email drafted in the visitor's own mail app.
 *
 * Nothing here talks to a server: names, location and comments leave the
 * browser only when the visitor presses Send in their mail client.
 */

/** Where feedback goes. Not a secret — a plain public mailbox address. */
export const FEEDBACK_EMAIL = "rajeshhitek18@gmail.com";

/** localStorage flag: shown once per browser, ever. */
export const FEEDBACK_STORAGE_KEY = "resumemuseai:feedback:v1";

export interface FeedbackRating {
  id: string;
  emoji: string;
  label: string;
}

/** The emoji picker options, best → worst. */
export const FEEDBACK_RATINGS: FeedbackRating[] = [
  { id: "amazing", emoji: "🤩", label: "Amazing" },
  { id: "great", emoji: "😊", label: "Great" },
  { id: "good", emoji: "🙂", label: "Good" },
  { id: "okay", emoji: "😐", label: "Okay" },
  { id: "poor", emoji: "😞", label: "Not good" },
];

export type FeedbackFlag = "dismissed" | "submitted";

/** True when the modal has never been dismissed or submitted in this browser. */
export function shouldShowFeedback(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(FEEDBACK_STORAGE_KEY) === null;
  } catch {
    return false; // storage blocked → don't nag
  }
}

export function rememberFeedback(state: FeedbackFlag): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FEEDBACK_STORAGE_KEY, state);
  } catch {
    /* ignore */
  }
}

export interface FeedbackForm {
  firstName: string;
  lastName: string;
  location: string;
  ratingId: string;
  comment: string;
}

export interface FeedbackContext {
  template: string;
  pageUrl: string;
  /** ISO timestamp — injected so the builder stays pure/testable. */
  now: string;
}

export interface FeedbackValidation {
  ok: boolean;
  errors: Partial<Record<keyof FeedbackForm, string>>;
}

/** Names + location + a chosen emoji are required; the comment is optional. */
export function validateFeedback(form: FeedbackForm): FeedbackValidation {
  const errors: FeedbackValidation["errors"] = {};
  if (!form.firstName.trim()) errors.firstName = "First name is required.";
  if (!form.lastName.trim()) errors.lastName = "Last name is required.";
  if (!form.location.trim()) errors.location = "Location is required.";
  if (!form.ratingId) errors.ratingId = "Pick an emoji to rate your experience.";
  return { ok: Object.keys(errors).length === 0, errors };
}

/**
 * Build the mailto: URL. Subject carries the headline; body carries the
 * form answers plus light context (template, page, time) for the inbox.
 */
export function buildFeedbackMailto(
  form: FeedbackForm,
  ctx: FeedbackContext,
  recipient: string = FEEDBACK_EMAIL
): string {
  const rating =
    FEEDBACK_RATINGS.find((r) => r.id === form.ratingId) ?? FEEDBACK_RATINGS[2];
  const subject = `ResumeMuseAI feedback: ${rating.emoji} ${rating.label} — ${form.firstName.trim()} ${form.lastName.trim()}`;
  const comment = form.comment.trim() || "(no comment)";
  const body = [
    `Hi Rajesh,`,
    ``,
    `Here is feedback from a ResumeMuseAI visitor:`,
    ``,
    `Name: ${form.firstName.trim()} ${form.lastName.trim()}`,
    `Location: ${form.location.trim()}`,
    `Experience: ${rating.emoji} ${rating.label}`,
    `Comment: ${comment}`,
    ``,
    `—`,
    `Template: ${ctx.template}`,
    `Page: ${ctx.pageUrl}`,
    `Sent: ${ctx.now}`,
  ].join("\n");
  return `mailto:${recipient}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}
