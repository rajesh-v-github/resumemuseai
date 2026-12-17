import { describe, expect, it } from "vitest";
import {
  FEEDBACK_EMAIL,
  FEEDBACK_FROM,
  feedbackHtml,
  feedbackSubject,
  feedbackText,
  type FeedbackMailContext,
} from "@/lib/feedbackEmail";
import type { FeedbackForm } from "@/lib/feedback";

const form: FeedbackForm = {
  firstName: "Priya",
  lastName: "Sharma",
  location: "Hyderabad, India",
  ratingId: "great",
  comment: "Loved the templates!",
};

const ctx: FeedbackMailContext = {
  template: "vivid",
  pageUrl: "https://resumemuseai.vercel.app/editor",
  now: "2026-12-10T10:00:00.000Z",
};

describe("feedback email routing", () => {
  it("targets the site owner through Resend's no-DNS sender", () => {
    expect(FEEDBACK_EMAIL).toBe("rajeshhitek18@gmail.com");
    expect(FEEDBACK_FROM).toContain("onboarding@resend.dev");
    expect(FEEDBACK_FROM).toContain("ResumeMuseAI");
  });
});

describe("feedbackSubject", () => {
  it("carries the emoji rating and the visitor's name", () => {
    const s = feedbackSubject(form);
    expect(s).toContain("ResumeMuseAI feedback:");
    expect(s).toContain("😊 Great");
    expect(s).toContain("Priya Sharma");
  });
});

describe("feedbackText", () => {
  it("contains every field plus export context", () => {
    const t = feedbackText(form, ctx);
    expect(t).toContain("Priya Sharma");
    expect(t).toContain("Location: Hyderabad, India");
    expect(t).toContain("Experience: 😊 Great");
    expect(t).toContain("Comment: Loved the templates!");
    expect(t).toContain("Template: vivid");
    expect(t).toContain("Page: https://resumemuseai.vercel.app/editor");
    expect(t).toContain("Sent: 2026-12-10T10:00:00.000Z");
  });

  it("falls back to an explicit no-comment marker", () => {
    expect(feedbackText({ ...form, comment: "   " }, ctx)).toContain(
      "Comment: (no comment)"
    );
  });
});

describe("feedbackHtml", () => {
  it("renders the fields in styled markup", () => {
    const html = feedbackHtml(form, ctx);
    expect(html).toContain("Priya Sharma");
    expect(html).toContain("Hyderabad, India");
    expect(html).toContain("Loved the templates!");
    expect(html).toContain("ResumeMuseAI — new feedback");
  });

  it("escapes visitor input so comments can't inject markup", () => {
    const html = feedbackHtml(
      {
        ...form,
        firstName: "<script>alert(1)</script>",
        comment: '<img src=x onerror="steal()">',
      },
      ctx
    );
    expect(html).not.toContain("<script>");
    expect(html).not.toContain('onerror="');
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img");
  });
});
