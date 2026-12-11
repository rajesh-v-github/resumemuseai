import { describe, expect, it } from "vitest";
import { AI_ACTIONS, responseSchemaFor, enhanceResponseSchema } from "@/lib/ai/schema";
import { buildGenerateMessages, buildEnhanceMessages, slimForAi } from "@/lib/ai/prompts";
import { createDemoDoc } from "@/lib/demo";

describe("generate action", () => {
  it("is a registered AI action with the changes schema", () => {
    expect(AI_ACTIONS).toContain("generate");
    const schema = responseSchemaFor("generate");
    const parsed = schema.safeParse({
      changes: [
        {
          path: "summary",
          kind: "set_text",
          label: "Generate professional summary",
          after: "Engineer with 8 years shipping reliable systems.",
        },
      ],
      note: "ok",
    });
    expect(parsed.success).toBe(true);
    expect(schema).toBe(enhanceResponseSchema);
  });

  it("anchors the summary on the headline and forbids fabrication", () => {
    const doc = createDemoDoc();
    doc.basics.headline = "Senior Platform Engineer";
    const messages = buildGenerateMessages(slimForAi(doc), "summary");
    const user = messages.find((m) => m.role === "user")?.content ?? "";
    expect(user).toContain('"path":"summary"');
    expect(user).toContain("Senior Platform Engineer");
    expect(user).toContain("Never invent");
    expect(user).toContain('"changes": []');
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("NEVER invent");
  });

  it("enhance now scopes to projects and custom sections", () => {
    const slim = slimForAi(createDemoDoc());
    const projects = buildEnhanceMessages(slim, "projects");
    expect(projects[1].content).toContain("ONLY project descriptions");
    const custom = buildEnhanceMessages(slim, "custom");
    expect(custom[1].content).toContain("ONLY custom section");
  });
});
