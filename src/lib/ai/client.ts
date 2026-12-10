"use client";

/** Client-side AI caller — talks only to our own /api/ai route. */

import type { z } from "zod";
import type { AiAction } from "./schema";

export class AiClientError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number
  ) {
    super(message);
  }
}

export async function callAi<T>(
  action: AiAction,
  payload: unknown,
  schema: z.ZodType<T>
): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });
  } catch {
    throw new AiClientError("Network error — check your connection and try again.", "NETWORK", 0);
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  };

  if (!res.ok) {
    throw new AiClientError(
      data.error || "AI request failed. Please try again.",
      data.code || "ERROR",
      res.status
    );
  }

  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new AiClientError(
      "The AI returned an unexpected format. Please try again.",
      "AI_BAD_RESPONSE",
      502
    );
  }
  return parsed.data;
}

/** True when the deployment has AI configured (derived from a lightweight probe). */
export function isNotConfigured(err: unknown): boolean {
  return err instanceof AiClientError && err.code === "AI_NOT_CONFIGURED";
}
