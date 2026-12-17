import { afterEach, describe, expect, it } from "vitest";
import {
  FEEDBACK_RATINGS,
  FEEDBACK_STORAGE_KEY,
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

  it("shows on export after first visit and dismissal, never after submit", () => {
    expect(shouldShowFeedback()).toBe(false); // no window in node env
    (globalThis as unknown as { window: unknown }).window = fakeWindow;
    expect(shouldShowFeedback()).toBe(true);
    rememberFeedback("dismissed");
    expect(store.get(FEEDBACK_STORAGE_KEY)).toBe("dismissed");
    expect(shouldShowFeedback()).toBe(true); // dismissal must not suppress
    rememberFeedback("submitted");
    expect(shouldShowFeedback()).toBe(false);
  });
});
