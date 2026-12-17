import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const sendMock = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendMock };
    constructor(_apiKey: string) {
      void _apiKey;
    }
  },
}));

import { GET, POST } from "@/app/api/feedback/route";

const validBody = {
  firstName: "Jane",
  lastName: "E2E",
  location: "Berlin, Germany",
  ratingId: "great",
  comment: "Smooth export experience.",
  template: "twocol",
  pageUrl: "https://resumemuseai.vercel.app/editor",
};

let ipCounter = 0;
function makeRequest(body: unknown, ip?: string): NextRequest {
  return new NextRequest("http://localhost/api/feedback", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip ?? `10.1.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  delete process.env.RESEND_API_KEY;
  sendMock.mockReset();
  sendMock.mockResolvedValue({ data: { id: "email_1" }, error: null });
});

afterEach(() => {
  delete process.env.RESEND_API_KEY;
});

describe("GET /api/feedback", () => {
  it("reports configuration state without leaking the key", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ configured: false });
    process.env.RESEND_API_KEY = "re_secret_value";
    const res2 = await GET();
    expect(await res2.json()).toEqual({ configured: true });
  });
});

describe("POST /api/feedback", () => {
  it("returns 503 when Resend is not configured", async () => {
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.code).toBe("EMAIL_NOT_CONFIGURED");
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const res = await POST(makeRequest("{not json"));
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("BAD_REQUEST");
  });

  it("rejects an incomplete form with field errors", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const res = await POST(makeRequest({ ...validBody, lastName: "  ", location: "" }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("INVALID_FORM");
    expect(body.errors).toHaveProperty("lastName");
    expect(body.errors).toHaveProperty("location");
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("rejects an unknown rating id", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const res = await POST(makeRequest({ ...validBody, ratingId: "meh" }));
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("INVALID_FORM");
  });

  it("sends the feedback to the owner's inbox through Resend", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(sendMock).toHaveBeenCalledTimes(1);
    const payload = sendMock.mock.calls[0][0] as {
      from: string;
      to: string[];
      subject: string;
      text: string;
      html: string;
    };
    expect(payload.to).toEqual(["rajeshhitek18@gmail.com"]);
    expect(payload.from).toContain("onboarding@resend.dev");
    expect(payload.subject).toContain("Jane E2E");
    expect(payload.text).toContain("Smooth export experience.");
    expect(payload.html).toContain("Berlin, Germany");
  });

  it("throttles repeated submissions from one IP", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    const ip = "203.0.113.7";
    for (let i = 0; i < 5; i++) {
      const res = await POST(makeRequest(validBody, ip));
      expect(res.status).toBe(200);
    }
    const blocked = await POST(makeRequest(validBody, ip));
    expect(blocked.status).toBe(429);
    expect((await blocked.json()).code).toBe("RATE_LIMITED");
    expect(sendMock).toHaveBeenCalledTimes(5);
  });
});
