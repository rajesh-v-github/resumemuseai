import { ImageResponse } from "next/og";
import { LogoMark } from "@/components/brand";

export function createSocialPreviewImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        background: "linear-gradient(135deg, #f8fafc 0%, #f5f3ff 100%)",
        color: "#111827",
        fontFamily: "Arial, sans-serif",
        padding: "58px 76px",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -250,
          right: -120,
          width: 620,
          height: 620,
          borderRadius: 310,
          backgroundColor: "#ede9fe",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -300,
          left: -160,
          width: 500,
          height: 500,
          borderRadius: 250,
          backgroundColor: "#fee2e2",
          opacity: 0.55,
        }}
      />
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <LogoMark size={72} />
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 44,
              fontWeight: 800,
              letterSpacing: "-1.5px",
            }}
          >
            <span>Resume</span>
            <span style={{ color: "#6d28d9" }}>Muse</span>
            <span style={{ color: "#ed1a4b" }}>AI</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 38 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 62,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-2px",
            }}
          >
            <div>Smart CV Crafter.</div>
            <div style={{ color: "#6d28d9" }}>Zero Cost.</div>
          </div>
          <div
            style={{
              maxWidth: 850,
              marginTop: 16,
              color: "#475569",
              fontSize: 25,
              lineHeight: 1.35,
            }}
          >
            Create, refine, and export an ATS-ready resume with AI-powered tools.
          </div>
        </div>
        <div style={{ display: "flex", gap: 12, marginTop: "auto" }}>
          {["AI-powered editing", "Professional templates", "PDF + DOCX export"].map((item) => (
            <div
              key={item}
              style={{
                display: "flex",
                alignItems: "center",
                padding: "11px 16px",
                border: "1px solid #e2e8f0",
                borderRadius: 999,
                backgroundColor: "#ffffff",
                color: "#334155",
                fontSize: 16,
                fontWeight: 600,
              }}
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
