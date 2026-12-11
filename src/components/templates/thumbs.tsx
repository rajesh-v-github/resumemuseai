/**
 * Lightweight SVG thumbnails for the template gallery — no image files,
 * crisp at any size, colours derived from each TemplateSpec.
 */

import type { ReactNode } from "react";
import type { TemplateId } from "@/lib/model";
import { getSpec } from "./specs";

const W = 120;
const H = 168;

function line(x: number, y: number, w: number, h: number, fill: string, rx = 1) {
  return <rect key={`${x}-${y}-${w}`} x={x} y={y} width={w} height={h} rx={rx} fill={fill} />;
}

function textLines(x: number, y: number, widths: number[], fill: string, gap = 6) {
  return widths.map((w, i) => line(x, y + i * gap, w, 2.4, fill, 1.2));
}

function sectionBar(x: number, y: number, w: number, color: string, style: string) {
  if (style === "numbered") {
    return (
      <g key={`sb${x}-${y}`}>
        <rect x={x} y={y - 3.2} width={7} height={7} rx={1.5} fill={color} />
        <rect x={x + 11} y={y - 1.4} width={Math.min(w, 28)} height={3.6} rx={1} fill="#374151" />
        <rect x={x + 44} y={y - 0.4} width={Math.max(w - 48, 8)} height={1} fill="#d1d5db" />
      </g>
    );
  }
  if (style === "leftbar") {
    return (
      <g key={`sb${x}-${y}`}>
        <rect x={x} y={y - 3.6} width={2.6} height={8} rx={1} fill={color} />
        <rect x={x + 7} y={y - 1.4} width={Math.min(w, 32)} height={3.6} rx={1} fill="#374151" />
      </g>
    );
  }
  if (style === "boxed") {
    return (
      <g key={`sb${x}-${y}`}>
        <rect x={x} y={y - 3} width={Math.min(w, 34)} height={7} rx={1.5} fill={color} opacity={0.18} />
        <rect x={x + 3} y={y - 1.4} width={Math.min(w, 24)} height={3.4} rx={1} fill={color} />
      </g>
    );
  }
  if (style === "bar") {
    return (
      <g key={`sb${x}-${y}`}>
        <rect x={x} y={y - 2.6} width={5} height={6.4} rx={1} fill={color} />
        <rect x={x + 8} y={y - 1.4} width={Math.min(w, 30)} height={3.6} rx={1} fill="#374151" />
      </g>
    );
  }
  if (style === "serif") {
    return (
      <g key={`sb${x}-${y}`}>
        <rect x={x} y={y - 1.6} width={Math.min(w, 32)} height={3.4} rx={1} fill={color} />
        <rect x={x} y={y + 4.4} width={w} height={0.9} fill="#d1d5db" />
      </g>
    );
  }
  if (style === "plain") {
    return (
      <g key={`sb${x}-${y}`}>
        <rect x={x} y={y - 1.6} width={Math.min(w, 30)} height={3.4} rx={0} fill="#111111" />
        <rect x={x} y={y + 4.4} width={w} height={0.7} fill="#111111" />
      </g>
    );
  }
  // underline
  return (
    <g key={`sb${x}-${y}`}>
      <rect x={x} y={y - 1.6} width={Math.min(w, 30)} height={3.4} rx={1} fill={color} />
      <rect x={x} y={y + 4.4} width={w} height={1} fill={color} opacity={0.7} />
    </g>
  );
}

function headerBlock(
  spec: ReturnType<typeof getSpec>,
  mode: "center" | "left" | "exec" | "banner" | "plain" | "band"
) {
  const accent = spec.accent;
  if (mode === "band") {
    return (
      <g>
        <rect x="0" y="0" width={W} height="40" fill={spec.bannerColor ?? "#1e1b4b"} />
        <rect x="0" y="0" width="4" height="40" fill={accent} />
        <rect x="2" y="0" width="2" height="40" fill={spec.accent2 ?? accent} opacity="0.85" />
        {line(14, 12, 52, 6.5, "#ffffff", 1.5)}
        {line(14, 23, 70, 3.4, spec.accent2 ?? "#22d3ee", 1.2)}
        {line(14, 31, 58, 2.6, "#ffffff", 1.2)}
      </g>
    );
  }
  if (mode === "banner") {
    const fill = spec.bannerGradient
      ? `url(#grad-${spec.id})`
      : (spec.bannerColor ?? accent);
    return (
      <g>
        {spec.bannerGradient && (
          <defs>
            <linearGradient id={`grad-${spec.id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={spec.bannerGradient[0]} />
              <stop offset="100%" stopColor={spec.bannerGradient[1]} />
            </linearGradient>
          </defs>
        )}
        <rect x="0" y="0" width={W} height="40" fill={fill} />
        {line(14, 12, 52, 6.5, "#ffffff", 1.5)}
        {line(14, 23, 70, 3.4, "#ffffff", 1.2)}
        {line(14, 31, 44, 2.6, "#ffffff", 1.2)}
      </g>
    );
  }
  if (mode === "center") {
    return (
      <g>
        {line((W - 48) / 2, 12, 48, 6.5, "#111827", 1.5)}
        {line((W - 60) / 2, 23, 60, 3.4, accent, 1.2)}
        {line((W - 76) / 2, 31, 76, 2.6, "#9ca3af", 1.2)}
      </g>
    );
  }
  if (mode === "exec") {
    return (
      <g>
        <rect x="8" y="8" width={W - 16} height="2.4" fill={accent} />
        {line(10, 15, 50, 6.5, "#111827", 1.5)}
        {line(10, 26, 64, 3, accent, 1.2)}
        {line(10, 33, 84, 2.6, "#9ca3af", 1.2)}
        <rect x="8" y="40" width={W - 16} height="1" fill={accent} />
      </g>
    );
  }
  if (mode === "plain") {
    return (
      <g>
        {line(10, 12, 46, 6, "#111111", 1.5)}
        {line(10, 22, 58, 3.2, "#333333", 1.2)}
        {line(10, 30, 84, 2.6, "#666666", 1.2)}
      </g>
    );
  }
  // left
  return (
    <g>
      {line(10, 12, 52, 6.5, "#111827", 1.5)}
      {line(10, 23, 66, 3.4, accent, 1.2)}
      {line(10, 31, 80, 2.6, "#9ca3af", 1.2)}
    </g>
  );
}

export function TemplateThumb({ id, className }: { id: TemplateId; className?: string }) {
  const spec = getSpec(id);
  const accent = spec.accent;
  const gray = "#d1d5db";
  const soft = "#e5e7eb";
  const headStyle = spec.headingStyle;

  const headerMode =
    spec.headerVariant === "centered"
      ? "center"
      : spec.headerVariant === "exec"
        ? "exec"
        : spec.headerVariant === "banner"
          ? "banner"
          : spec.headerVariant === "band"
            ? "band"
            : spec.headerVariant === "plain"
              ? "plain"
              : "left";

  const content: ReactNode[] = [];

  if (spec.layout === "twocol") {
    content.push(
      <rect key="panel" x="0" y="44" width="40" height={H - 44} fill={spec.tint ?? "#f4f4fd"} />,
      sectionBar(5, 54, 30, accent, headStyle),
      ...textLines(5, 64, [26, 30, 22, 28, 24], gray, 5.4),
      sectionBar(48, 54, 60, accent, headStyle),
      ...textLines(48, 64, [60, 54, 58], soft, 5.4),
      sectionBar(48, 86, 60, accent, headStyle),
      ...textLines(48, 96, [62, 50, 56, 44], soft, 5.4),
      sectionBar(48, 126, 60, accent, headStyle),
      ...textLines(48, 136, [58, 48], soft, 5.4)
    );
  } else {
    let y = headerMode === "banner" ? 54 : 50;
    const pushes = [
      [64, 54, [64, 58, 62, 40]],
      [76, 50, [54, 60, 48]],
      [96, 44, [58, 52, 62, 46]],
      [124, 42, [60, 50]],
    ] as Array<[number, number, number[]]>;
    for (const [headY, , widths] of pushes) {
      const yy = headerMode === "banner" ? headY + 8 : headY;
      if (yy > H - 16) break;
      content.push(sectionBar(12, yy, W - 24, accent, headStyle));
      content.push(...textLines(12, yy + 9, widths, gray, 5.6));
      y = yy;
    }
    void y;
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={className}
      role="img"
      aria-label={`${spec.name} template preview`}
      style={{ display: "block", width: "100%", height: "auto" }}
    >
      <rect x="0" y="0" width={W} height={H} rx="4" fill="#ffffff" stroke="#e5e7eb" />
      <clipPath id={`clip-${id}`}>
        <rect x="0" y="0" width={W} height={H} rx="4" />
      </clipPath>
      <g clipPath={`url(#clip-${id})`}>
        {headerBlock(spec, headerMode as "center" | "left" | "exec" | "banner" | "plain" | "band")}
        {content}
      </g>
    </svg>
  );
}
