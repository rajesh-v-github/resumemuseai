/**
 * Strict schemas for AI responses (validated on the server before returning
 * to the client, and again on the client before anything is applied).
 *
 * Change path grammar (documented for the model in prompts.ts):
 *   summary
 *   basics.<field>
 *   experience:<entryId>:<field>
 *   education:<entryId>:<field>
 *   skills:<groupId>:items
 *   projects:<entryId>:<field>
 *   certifications:<entryId>:<field>
 *   custom:<sectionId>:title
 *   custom:<sectionId>:item:<itemId>:<field>
 *   order            (kind=reorder, after = full array of section keys)
 */

import { z } from "zod";

export const aiChangeSchema = z.object({
  path: z.string().min(1).max(220),
  kind: z.enum(["set_text", "set_list", "reorder"]),
  label: z.string().min(1).max(300),
  after: z.union([
    z.string().max(12000),
    z.array(z.string().max(3000)).max(120),
    z.null(),
  ]),
  rationale: z.string().max(600).optional(),
});
export type AiChange = z.infer<typeof aiChangeSchema>;

export const enhanceResponseSchema = z.object({
  changes: z.array(aiChangeSchema).max(80),
  note: z.string().max(1500).optional(),
});
export type EnhanceResponse = z.infer<typeof enhanceResponseSchema>;

export const editResponseSchema = z.object({
  changes: z.array(aiChangeSchema).max(80),
  reply: z.string().max(2500),
  needsClarification: z.boolean().optional(),
});
export type EditResponse = z.infer<typeof editResponseSchema>;

export const tailorResponseSchema = z.object({
  changes: z.array(aiChangeSchema).max(80),
  matchedKeywords: z.array(z.string().max(80)).max(100),
  missingKeywords: z.array(z.string().max(80)).max(100),
  advice: z.array(z.string().max(400)).max(15),
  summaryRecommendation: z.string().max(3000).optional(),
});
export type TailorResponse = z.infer<typeof tailorResponseSchema>;

export const linkSuggestionSchema = z.object({
  platform: z.string().min(1).max(60),
  reason: z.string().max(300),
});
export const linkSuggestionsResponseSchema = z.object({
  suggestions: z.array(linkSuggestionSchema).max(10),
});
export type LinkSuggestionsResponse = z.infer<typeof linkSuggestionsResponseSchema>;

export type AiAction = "enhance" | "edit" | "tailor" | "linkSuggestions" | "generate";

export const AI_ACTIONS: AiAction[] = ["enhance", "edit", "tailor", "linkSuggestions", "generate"];

export function responseSchemaFor(action: AiAction) {
  switch (action) {
    case "enhance":
    case "generate":
      return enhanceResponseSchema;
    case "edit":
      return editResponseSchema;
    case "tailor":
      return tailorResponseSchema;
    case "linkSuggestions":
      return linkSuggestionsResponseSchema;
  }
}
