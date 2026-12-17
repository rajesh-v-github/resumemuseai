/**
 * ResumeMuseAI feedback endpoint. Validates the post-export feedback form
 * server-side and sends it to the site owner's inbox through Resend.
 * The API key never reaches the browser; visitor input is size-capped,
 * validated, and never logged.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Resend } from "resend";
import { FEEDBACK_RATINGS, validateFeedback } from "@/lib/feedback";
import {
  FEEDBACK_EMAIL,
  FEEDBACK_FROM,
  feedbackHtml,
  feedbackSubject,
  feedbackText,
} from "@/lib/feedbackEmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_CHARS = 8_000;

const bodySchema = z.object({
  firstName: z.string().max(100),
  lastName: z.string().max(100),
  location: z.string().max(200),
  ratingId: z.string().max(40),
  comment: z.string().max(2000),
  template: z.string().max(64).optional().default(""),
  pageUrl: z.string().max(500).optional().default(""),
});

/** Best-effort per-instance throttle (one function instance, ~5/min/IP). */
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60_000;
const hits = new Map<string, { count: number; at: number }>();
function isThrottled(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.at > RATE_WINDOW_MS) {
    hits.set(ip, { count: 1, at: now });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT;
}

/** GET reports whether sending is wired up (no secrets exposed). */
export async function GET() {
  return NextResponse.json({ configured: Boolean(process.env.RESEND_API_KEY?.trim()) });
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.RESEND_API_KEY?.trim()) {
      return NextResponse.json(
        { error: "Feedback is not available right now.", code: "EMAIL_NOT_CONFIGURED" },
        { status: 503 }
      );
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";
    if (isThrottled(ip)) {
      return NextResponse.json(
        { error: "You're sending feedback too quickly — wait a minute and try again.", code: "RATE_LIMITED" },
        { status: 429 }
      );
    }

    const text = await req.text();
    if (text.length > MAX_BODY_CHARS) {
      return NextResponse.json({ error: "Request too large.", code: "TOO_LARGE" }, { status: 413 });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body.", code: "BAD_REQUEST" }, { status: 400 });
    }

    const body = bodySchema.safeParse(parsed);
    if (!body.success) {
      return NextResponse.json({ error: "Invalid request.", code: "BAD_REQUEST" }, { status: 400 });
    }

    const form = {
      firstName: body.data.firstName,
      lastName: body.data.lastName,
      location: body.data.location,
      ratingId: body.data.ratingId,
      comment: body.data.comment,
    };
    const validation = validateFeedback(form);
    if (!validation.ok) {
      return NextResponse.json(
        { error: "Please complete the required fields.", code: "INVALID_FORM", errors: validation.errors },
        { status: 400 }
      );
    }
    if (!FEEDBACK_RATINGS.some((r) => r.id === form.ratingId)) {
      return NextResponse.json(
        { error: "Unknown rating.", code: "INVALID_FORM", errors: { ratingId: "Pick an emoji." } },
        { status: 400 }
      );
    }

    const ctx = {
      template: body.data.template || "—",
      pageUrl: body.data.pageUrl || "",
      now: new Date().toISOString(),
    };

    const resend = new Resend(process.env.RESEND_API_KEY!.trim());
    const { error } = await resend.emails.send({
      from: FEEDBACK_FROM,
      to: [FEEDBACK_EMAIL],
      subject: feedbackSubject(form),
      text: feedbackText(form, ctx),
      html: feedbackHtml(form, ctx),
    });

    if (error) {
      // Resend error object contains no visitor data — safe to surface briefly.
      console.error("feedback send failed:", error.message);
      return NextResponse.json(
        { error: "Couldn't send your feedback. Please try again.", code: "SEND_FAILED" },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("feedback route error:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Couldn't send your feedback. Please try again.", code: "SEND_FAILED" },
      { status: 502 }
    );
  }
}
