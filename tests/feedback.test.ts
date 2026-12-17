import { afterEach, describe, expect, it } from "vitest";
import {
  FEEDBACK_EMAIL,
  FEEDBACK_RATINGS,
  FEEDBACK_STORAGE_KEY,
  buildFeedbackMailto,
  rememberFeedback,
  shouldShowFeedback,
  validateFeedback,
  type FeedbackForm,
} from "@/lib/feedback";

const baseForm: FeedbackForm = {
  firstName: "Priya",
  lastName: "Sharma",
  location: "Hyderabad, India",
  ratingId: "great",
  comment: "Loved the templates!",
};

const ctx = {
  template: "vivid",
  pageUrl: "https://resumemuseai.vercel.app/editor",
  now: "2026-12-10T10:00:00.000Z",
};

describe("feedback ratings", () => {
  it("offers five emoji options, best to worst", () => {
    expect(FEEDBACK_RATINGS).toHaveLength(5);
    for (const r of FEEDBACK_RATINGS) {
      expect(r.emoji.length).toBeGreaterThan(0);
      expect(r.label.length).toBeGreaterThan(0);
    }
    expect(FEEDBACK_RATINGS[0].emoji).toBe("🤩");
    expect(FEEDBACK_RATINGS[4].emoji).toBe("😞");
  });
});

describe("validateFeedback", () => {
  it("accepts a complete form", () => {
    expect(validateFeedback(baseForm).ok).toBe(true);
  });

  it("requires first name, last name, location and a rating", () => {
    const v = validateFeedback({
      firstName: "  ",
      lastName: "",
      location: "",
      ratingId: "",
      comment: "",
    });
    expect(v.ok).toBe(false);
    expect(Object.keys(v.errors).sort()).toEqual([
      "firstName",
      "lastName",
      "location",
      "ratingId",
    ]);
  });

  it("treats the comment as optional", () => {
    expect(validateFeedback({ ...baseForm, comment: "" }).ok).toBe(true);
  });
});

describe("buildFeedbackMailto", () => {
  it("addresses the site owner and encodes the subject", () => {
    const url = buildFeedbackMailto(baseForm, ctx);
    expect(url.startsWith(`mailto:${FEEDBACK_EMAIL}?subject=`)).toBe(true);
    const subject = decodeURIComponent(url.split("subject=")[1].split("&body=")[0]);
    expect(subject).toContain("ResumeMuseAI feedback:");
    expect(subject).toContain("😊 Great");
    expect(subject).toContain("Priya Sharma");
  });

  it("carries every form answer plus export context in the body", () => {
    const url = buildFeedbackMailto(baseForm, ctx);
    const body = decodeURIComponent(url.split("&body=")[1]);
    expect(body).toContain("Name: Priya Sharma");
    expect(body).toContain("Location: Hyderabad, India");
    expect(body).toContain("Experience: 😊 Great");
    expect(body).toContain("Comment: Loved the templates!");
    expect(body).toContain("Template: vivid");
    expect(body).toContain("Page: https://resumemuseai.vercel.app/editor");
    expect(body).toContain("Sent: 2026-12-10T10:00:00.000Z");
  });

  it("falls back to an explicit no-comment marker", () => {
    const body = decodeURIComponent(
      buildFeedbackMailto({ ...baseForm, comment: "   " }, ctx).split("&body=")[1]
    );
    expect(body).toContain("Comment: (no comment)");
  });

  it("accepts a custom recipient", () => {
    const url = buildFeedbackMailto(baseForm, ctx, "other@example.com");
    expect(url.startsWith("mailto:other@example.com?")).toBe(true);
  });
});

describe("one-time show flag", () => {
  const store = new Map<string, string>();
  const fakeWindow = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  };

  afterEach(() => {
    store.clear();
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it("shows on first visit, never again after dismiss or submit", () => {
    expect(shouldShowFeedback()).toBe(false); // no window in node env
    (globalThis as unknown as { window: unknown }).window = fakeWindow;
    expect(shouldShowFeedback()).toBe(true);
    rememberFeedback("dismissed");
    expect(store.get(FEEDBACK_STORAGE_KEY)).toBe("dismissed");
    expect(shouldShowFeedback()).toBe(false);
    rememberFeedback("submitted");
    expect(shouldShowFeedback()).toBe(false);
  });
});
