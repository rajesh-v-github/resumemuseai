/**
 * Post-export feedback: pure client logic — rating options, the one-time
 * storage flag, and form validation shared with the /api/feedback route.
 * Email delivery lives in feedbackEmail.ts (server-side only).
 */

/** localStorage flag: v2 ignores state left behind by the old mailto flow. */
export const FEEDBACK_STORAGE_KEY = "resumemuseai:feedback:v2";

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

/**
 * True when the export trigger should open the form. Every export offers it
 * — except after a successful submit (feedback already given). Dismissing
 * does not suppress future exports; only submitting does.
 */
export function shouldShowFeedback(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(FEEDBACK_STORAGE_KEY) !== "submitted";
  } catch {
    return true; // storage blocked → still offer the form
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
