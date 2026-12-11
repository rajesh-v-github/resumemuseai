import { describe, expect, it } from "vitest";
import {
  PLATFORMS,
  detectPlatform,
  isDuplicateUrl,
  linkFromUrl,
  normalizeUrl,
  suggestLinkPlatforms,
  validateUrl,
} from "@/lib/profileLinks";

describe("normalizeUrl", () => {
  it("adds https and lowercases host", () => {
    expect(normalizeUrl("GitHub.com/User")).toBe("https://github.com/User");
  });
  it("strips trailing slash on root", () => {
    expect(normalizeUrl("https://example.com/")).toBe("https://example.com");
  });
  it("rejects garbage", () => {
    expect(normalizeUrl("not a url")).toBe("");
    expect(normalizeUrl("")).toBe("");
  });
});

describe("validateUrl", () => {
  it("passes empty (optional field)", () => {
    expect(validateUrl("")).toBeNull();
  });
  it("flags invalid", () => {
    expect(validateUrl("ht!tp://??")).not.toBeNull();
  });
});

describe("detectPlatform", () => {
  it("recognises LinkedIn", () => {
    expect(detectPlatform("https://www.linkedin.com/in/jane-doe")).toBe("linkedin");
  });
  it("recognises GitHub", () => {
    expect(detectPlatform("https://github.com/jane")).toBe("github");
  });
  it("recognises Google Scholar", () => {
    expect(detectPlatform("https://scholar.google.com/citations?user=ABC")).toBe("googlescholar");
  });
  it("falls back to website", () => {
    expect(detectPlatform("https://janedoe.dev")).toBe("website");
  });
});

describe("dedupe", () => {
  it("treats equivalent URLs as duplicates", () => {
    expect(isDuplicateUrl("https://github.com/jane", "http://www.github.com/jane/")).toBe(true);
    expect(isDuplicateUrl("https://github.com/jane", "https://github.com/jane2")).toBe(false);
  });
});

describe("linkFromUrl", () => {
  it("builds a labelled link", () => {
    const l = linkFromUrl("github.com/jane");
    expect(l).not.toBeNull();
    expect(l!.platform).toBe("github");
    expect(l!.label).toBe("GitHub");
    expect(l!.url).toBe("https://github.com/jane");
    expect(l!.visible).toBe(true);
  });
});

describe("suggestLinkPlatforms", () => {
  it("suggests dev links for engineering roles", () => {
    const s = suggestLinkPlatforms("Senior Software Engineer");
    expect(s).toContain("github");
    expect(s).toContain("linkedin");
  });
  it("suggests design links", () => {
    expect(suggestLinkPlatforms("UX Designer")).toContain("behance");
  });
  it("never returns URLs, only platform keys", () => {
    for (const role of ["developer", "writer", "professor", ""]) {
      for (const key of suggestLinkPlatforms(role)) {
        expect(key).not.toMatch(/https?:/);
      }
    }
  });
});

describe("social platform coverage", () => {
  it("recognises the new social platforms from URLs", () => {
    expect(detectPlatform("https://x.com/somehandle")).toBe("x");
    expect(detectPlatform("https://twitter.com/somehandle")).toBe("x");
    expect(detectPlatform("https://www.instagram.com/somehandle")).toBe("instagram");
    expect(detectPlatform("https://facebook.com/some.profile")).toBe("facebook");
    expect(detectPlatform("https://youtube.com/@somechannel")).toBe("youtube");
    expect(detectPlatform("https://gitlab.com/someone")).toBe("gitlab");
  });

  it("gives every platform a glyph and (almost) every platform a brand icon key", () => {
    expect(PLATFORMS.length).toBeGreaterThanOrEqual(19);
    for (const p of PLATFORMS) {
      expect(p.glyph.length).toBeGreaterThan(0);
      expect(typeof p.icon === "string" || p.key === "blog").toBe(true);
    }
  });
});
