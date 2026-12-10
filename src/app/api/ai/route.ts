/**
 * ResumeMuseAI AI endpoint. Runs server-side so API keys are never exposed to
 * the browser. Request bodies are validated, size-capped, and never logged.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AI_ACTIONS, responseSchemaFor, type AiAction } from "@/lib/ai/schema";
import { AiError, runAi } from "@/lib/server/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_CHARS = 120_000; // generous for long resumes + job descriptions

const bodySchema = z.object({
  action: z.enum(AI_ACTIONS as [AiAction, ...AiAction[]]),
  payload: z.unknown(),
});

export async function POST(req: NextRequest) {
  try {
    if (!process.env.AI_API_KEY?.trim()) {
      return NextResponse.json(
        {
          error: "AI is not configured on this deployment. Add the AI_API_KEY environment variable to enable AI features.",
          code: "AI_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const text = await req.text();
    if (text.length > MAX_BODY_CHARS) {
      return NextResponse.json(
        { error: "Request too large. Try removing very long job descriptions.", code: "TOO_LARGE" },
        { status: 413 }
      );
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

    const result = await runAi(body.data.action, body.data.payload as never);

    const schema = responseSchemaFor(body.data.action);
    const validated = schema.safeParse(result);
    if (!validated.success) {
      return NextResponse.json(
        { error: "The AI returned an unexpected format. Please try again.", code: "AI_BAD_RESPONSE" },
        { status: 502 }
      );
    }

    return NextResponse.json(validated.data);
  } catch (e) {
    if (e instanceof AiError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    }
    // Never leak internals or payload contents.
    return NextResponse.json(
      { error: "Something went wrong while contacting the AI. Please try again.", code: "INTERNAL" },
      { status: 500 }
    );
  }
}
