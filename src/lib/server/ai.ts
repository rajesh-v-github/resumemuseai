/**
 * Server-side AI provider adapters (OpenAI-compatible + Gemini).
 * API keys never leave this module — never imported by client components.
 */

import {
  SYSTEM_PROMPT,
  type ChatMessage,
  type EnhanceScope,
  buildEnhanceMessages,
  buildEditMessages,
  buildGenerateMessages,
  buildLinkSuggestionMessages,
  buildTailorMessages,
} from "@/lib/ai/prompts";
import type { AiAction } from "@/lib/ai/schema";
import type { ResumeDoc } from "@/lib/model";
import { slimForAi } from "@/lib/ai/prompts";

export class AiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

type Provider = "groq" | "openai" | "openrouter" | "gemini";

const PROVIDERS: Record<
  Provider,
  { label: string; chatUrl: string; defaultModel: string }
> = {
  groq: {
    label: "Groq",
    chatUrl: "https://api.groq.com/openai/v1/chat/completions",
    defaultModel: "openai/gpt-oss-120b",
  },
  openai: {
    label: "OpenAI",
    chatUrl: "https://api.openai.com/v1/chat/completions",
    defaultModel: "gpt-4o-mini",
  },
  openrouter: {
    label: "OpenRouter",
    chatUrl: "https://openrouter.ai/api/v1/chat/completions",
    defaultModel: "meta-llama/llama-3.3-70b-instruct",
  },
  gemini: {
    label: "Google Gemini",
    chatUrl: "https://generativelanguage.googleapis.com/v1beta/models",
    defaultModel: "gemini-2.0-flash",
  },
};

function getConfig(): { provider: Provider; key: string; model: string } {
  const key = process.env.AI_API_KEY?.trim();
  if (!key) {
    throw new AiError(
      503,
      "AI_NOT_CONFIGURED",
      "AI is not configured on this deployment. Add the AI_API_KEY environment variable to enable AI features."
    );
  }
  const provider = (process.env.AI_PROVIDER?.trim() || "groq").toLowerCase() as Provider;
  if (!PROVIDERS[provider]) {
    throw new AiError(500, "AI_BAD_PROVIDER", `Unknown AI_PROVIDER "${provider}".`);
  }
  const model = process.env.AI_MODEL?.trim() || PROVIDERS[provider].defaultModel;
  return { provider, key, model };
}

async function callWithTimeout(url: string, init: RequestInit, ms = 30000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") {
      throw new AiError(504, "AI_TIMEOUT", "The AI provider timed out. Please try again.");
    }
    throw new AiError(502, "AI_NETWORK", "Could not reach the AI provider. Please try again.");
  } finally {
    clearTimeout(timer);
  }
}

function extractJson(text: string): unknown {
  let t = text.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/m.exec(t);
  if (fence) t = fence[1].trim();
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  try {
    return JSON.parse(t);
  } catch {
    throw new AiError(502, "AI_BAD_RESPONSE", "The AI returned an unreadable response. Please try again.");
  }
}

async function openAiCompatible(
  cfg: ReturnType<typeof getConfig>,
  messages: ChatMessage[]
): Promise<unknown> {
  const body = {
    model: cfg.model,
    messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages.filter((m) => m.role !== "system")],
    temperature: 0.4,
    max_tokens: 4096,
    response_format: { type: "json_object" },
  };

  let res = await callWithTimeout(cfg.provider === "openrouter" ? PROVIDERS[cfg.provider].chatUrl : PROVIDERS[cfg.provider].chatUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.key}`,
      ...(cfg.provider === "openrouter" ? { "HTTP-Referer": "https://resumemuseai.vercel.app", "X-Title": "ResumeMuseAI" } : {}),
    },
    body: JSON.stringify(body),
  });

  // Some models/endpoints reject response_format — retry once without it.
  if (res.status === 400) {
    const retryBody = { ...body };
    delete (retryBody as Record<string, unknown>).response_format;
    res = await callWithTimeout(PROVIDERS[cfg.provider].chatUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.key}`,
        ...(cfg.provider === "openrouter" ? { "HTTP-Referer": "https://resumemuseai.vercel.app", "X-Title": "ResumeMuseAI" } : {}),
      },
      body: JSON.stringify(retryBody),
    });
  }

  if (!res.ok) {
    throw await providerError(res, cfg.provider);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new AiError(502, "AI_BAD_RESPONSE", "The AI returned an empty response. Please try again.");
  }
  return extractJson(content);
}

async function gemini(
  cfg: ReturnType<typeof getConfig>,
  messages: ChatMessage[]
): Promise<unknown> {
  const sys = messages.find((m) => m.role === "system")?.content ?? SYSTEM_PROMPT;
  const user = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const url = `${PROVIDERS.gemini.chatUrl}/${cfg.model}:generateContent?key=${encodeURIComponent(cfg.key)}`;
  const res = await callWithTimeout(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: sys }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!res.ok) throw await providerError(res, "gemini");
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) {
    throw new AiError(502, "AI_BAD_RESPONSE", "The AI returned an empty response. Please try again.");
  }
  return extractJson(text);
}

async function providerError(res: Response, provider: Provider): Promise<AiError> {
  let detail = "";
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    detail = body?.error?.message ?? "";
  } catch {
    /* ignore */
  }
  if (res.status === 401 || res.status === 403) {
    return new AiError(502, "AI_AUTH", `The ${provider} API key was rejected. Check AI_API_KEY.`);
  }
  if (res.status === 429) {
    return new AiError(429, "AI_RATE_LIMITED", "The AI provider rate limit was hit. Wait a moment and retry.");
  }
  const short = detail.slice(0, 300);
  return new AiError(502, "AI_PROVIDER_ERROR", `AI provider error (${res.status}). ${short}`);
}

/* ------------------------------------------------------------------ */
/* Public entry                                                        */
/* ------------------------------------------------------------------ */

export interface AiPayloadMap {
  enhance: { resume: ResumeDoc; scope: EnhanceScope };
  edit: { resume: ResumeDoc; instruction: string };
  tailor: { resume: ResumeDoc; jobDescription: string };
  linkSuggestions: { resume: ResumeDoc; targetRole: string };
  generate: { resume: ResumeDoc; target: "summary" };
}

export async function runAi<A extends AiAction>(
  action: A,
  payload: AiPayloadMap[A]
): Promise<unknown> {
  const cfg = getConfig();

  // Build messages + verify payload contains a resume object.
  const resume = (payload as { resume?: ResumeDoc }).resume;
  if (!resume || typeof resume !== "object" || !Array.isArray(resume.experience)) {
    throw new AiError(400, "BAD_REQUEST", "Missing resume payload.");
  }
  const slim = slimForAi(resume);

  let messages: ChatMessage[];
  switch (action) {
    case "enhance": {
      const scope = (payload as AiPayloadMap["enhance"]).scope ?? "all";
      messages = buildEnhanceMessages(slim, scope);
      break;
    }
    case "edit": {
      const instruction = String((payload as AiPayloadMap["edit"]).instruction ?? "").slice(0, 2000);
      if (!instruction.trim()) throw new AiError(400, "BAD_REQUEST", "Instruction is required.");
      messages = buildEditMessages(slim, instruction);
      break;
    }
    case "tailor": {
      const jd = String((payload as AiPayloadMap["tailor"]).jobDescription ?? "").slice(0, 8000);
      if (jd.trim().length < 40) {
        throw new AiError(400, "BAD_REQUEST", "Please paste a longer job description (at least ~40 characters).");
      }
      messages = buildTailorMessages(slim, jd);
      break;
    }
    case "linkSuggestions": {
      const role = String((payload as AiPayloadMap["linkSuggestions"]).targetRole ?? "").slice(0, 200);
      if (!role.trim()) throw new AiError(400, "BAD_REQUEST", "Target role is required.");
      messages = buildLinkSuggestionMessages(slim, role);
      break;
    }
    case "generate": {
      const target = (payload as AiPayloadMap["generate"]).target ?? "summary";
      if (target !== "summary") throw new AiError(400, "BAD_REQUEST", "Unsupported generate target.");
      messages = buildGenerateMessages(slim, "summary");
      break;
    }
    default:
      throw new AiError(400, "BAD_REQUEST", "Unknown action.");
  }

  if (cfg.provider === "gemini") return gemini(cfg, messages);
  return openAiCompatible(cfg, messages);
}
