"use client";

/**
 * The single resume renderer used by: live preview, print/PDF export,
 * landing showcase and (via spec) mirrors the DOCX export. Rendering is
 * purely a function of ResumeDoc + TemplateSpec, so switching templates
 * can never corrupt data.
 */

import type { CSSProperties, ReactNode } from "react";
import { Globe } from "lucide-react";
import { PlatformIcon } from "@/components/BrandIcons";
import {
  getOrderedSections,
  sectionHasContent,
  type ResumeDoc,
  type ResolvedSection,
  type ExperienceEntry,
  type EducationEntry,
  type CustomSection,
} from "@/lib/model";
import { getSpec, type TemplateSpec } from "./specs";
import { EditableBullets, EditableText, useEditor } from "./EditableText";
import { abbreviateUrl } from "@/lib/utils";

export { sectionHasContent };

function dateRange(start: string, end: string, current: boolean): string {
  const e = current ? "Present" : end;
  if (start && e) return `${start} – ${e}`;
  return start || e || "";
}

function LinkIcon({ platform, size = 11 }: { platform: string; size?: number }) {
  if (platform === "website" || platform === "portfolio" || platform === "blog")
    return <Globe size={size} aria-hidden />;
  return <PlatformIcon platform={platform} size={size} />;
}

function ProfileLinkItems({ doc }: { doc: ResumeDoc }) {
  const links = doc.profileLinks.filter((l) => l.visible && l.url.trim());
  if (!links.length) return null;
  return (
    <>
      {links.map((l) => {
        const icon = <LinkIcon platform={l.platform} />;
        const label = l.label.trim() || abbreviateUrl(l.url, 34);
        return (
          <a
            key={l.id}
            className="rb-link"
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            title={l.url}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.7mm" }}
          >
            {icon}
            <span>{label}</span>
          </a>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Header variants                                                     */
/* ------------------------------------------------------------------ */

function ResumeHeader({ doc, spec }: { doc: ResumeDoc; spec: TemplateSpec }) {
  const { basics } = doc;
  const contactBits = [
    basics.email,
    basics.phone,
    [basics.city, basics.country].filter(Boolean).join(", "),
  ].filter(Boolean);

  const nameEl = (
    <EditableText
      tag="h1"
      path="basics.fullName"
      value={basics.fullName}
      placeholder="Your Name"
      ariaLabel="Full name"
      className="rb-name"
      style={{ margin: 0, fontWeight: 700, lineHeight: 1.15 } as CSSProperties}
    />
  );
  const headlineEl = basics.headline || spec.headerVariant === "banner" ? (
    <EditableText
      tag="div"
      path="basics.headline"
      value={basics.headline}
      placeholder="Professional headline"
      ariaLabel="Professional headline"
      className="rb-headline"
    />
  ) : null;

  const contactEl =
    contactBits.length > 0 ? (
      <div className="rb-contact">
        {contactBits.map((c, i) => (
          <span key={i} style={{ display: "inline-flex", gap: "1.6mm" }}>
            {i > 0 && <span aria-hidden style={{ opacity: 0.5 }}>·</span>}
            <span>{c}</span>
          </span>
        ))}
      </div>
    ) : null;

  const linksEl = (
    <div className="rb-links">
      <ProfileLinkItems doc={doc} />
    </div>
  );

  const base: CSSProperties = {
    fontFamily: spec.fontHeading,
    color: spec.text,
  };

  switch (spec.headerVariant) {
    case "centered":
      return (
        <header style={{ ...base, textAlign: "center", paddingBottom: "2mm" }}>
          <div style={{ fontSize: spec.nameSize, letterSpacing: "0.01em" }}>{nameEl}</div>
          {headlineEl && (
            <div
              style={{
                fontSize: spec.baseSize + 0.5,
                color: spec.accent,
                fontWeight: 600,
                marginTop: "1.2mm",
              }}
            >
              {headlineEl}
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "1mm 4mm",
              fontSize: spec.baseSize - 0.5,
              color: spec.muted,
              marginTop: "2mm",
            }}
          >
            {contactEl}
            {linksEl}
          </div>
        </header>
      );

    case "exec":
      return (
        <header style={{ ...base, borderTop: `3px solid ${spec.accent}`, borderBottom: `1px solid ${spec.accent}`, padding: "3mm 0", marginTop: "1mm" }}>
          <div style={{ fontSize: spec.nameSize, fontWeight: 700 }}>{nameEl}</div>
          {headlineEl && (
            <div
              style={{
                fontSize: spec.baseSize - 0.5,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                color: spec.accent,
                fontWeight: 600,
                marginTop: "1.4mm",
              }}
            >
              {headlineEl}
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: "1mm 4mm",
              fontSize: spec.baseSize - 0.5,
              color: spec.muted,
              marginTop: "2mm",
            }}
          >
            {contactEl}
            {linksEl}
          </div>
        </header>
      );

    case "banner":
      return (
        <header
          style={{
            ...base,
            background: spec.bannerGradient
              ? `linear-gradient(135deg, ${spec.bannerGradient[0]}, ${spec.bannerGradient[1]})`
              : (spec.bannerColor ?? spec.accent),
            color: "#ffffff",
            padding: "12mm 16mm 7mm",
          }}
        >
          <div style={{ fontSize: spec.nameSize, fontWeight: 700 }}>{nameEl}</div>
          {headlineEl && (
            <div style={{ fontSize: spec.baseSize + 0.5, opacity: 0.92, marginTop: "1.2mm", fontWeight: 500 }}>
              {headlineEl}
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "1mm 5mm",
              fontSize: spec.baseSize - 0.5,
              marginTop: "2.5mm",
              opacity: 0.95,
            }}
          >
            {contactEl}
            {linksEl}
          </div>
        </header>
      );

    case "band":
      return (
        <header
          style={{
            ...base,
            position: "relative",
            overflow: "hidden",
            background: spec.bannerColor ?? "#1e1b4b",
            color: "#ffffff",
            padding: "9mm 16mm 7mm",
          }}
        >
          <span
            aria-hidden
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: "3.5mm",
              background: `linear-gradient(180deg, ${spec.accent}, ${spec.accent2 ?? spec.accent})`,
            }}
          />
          <div style={{ fontSize: spec.nameSize, fontWeight: 700 }}>{nameEl}</div>
          {headlineEl && (
            <div
              style={{
                fontSize: spec.baseSize + 0.5,
                color: spec.accent2 ?? "#22d3ee",
                fontWeight: 600,
                marginTop: "1.2mm",
              }}
            >
              {headlineEl}
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "1mm 5mm",
              fontSize: spec.baseSize - 0.5,
              marginTop: "2.5mm",
              opacity: 0.92,
            }}
          >
            {contactEl}
            {linksEl}
          </div>
        </header>
      );

    case "plain":
      return (
        <header style={{ ...base, paddingBottom: "1mm" }}>
          <div style={{ fontSize: spec.nameSize, fontWeight: 700 }}>{nameEl}</div>
          {headlineEl && (
            <div style={{ fontSize: spec.baseSize, fontWeight: 600, marginTop: "0.8mm" }}>
              {headlineEl}
            </div>
          )}
          <div
            style={{
              fontSize: spec.baseSize - 0.5,
              color: spec.muted,
              marginTop: "1.4mm",
              display: "flex",
              flexWrap: "wrap",
              gap: "1mm 4mm",
            }}
          >
            {contactEl}
            {linksEl}
          </div>
        </header>
      );

    case "left":
    default:
      return (
        <header style={{ ...base, paddingBottom: "1mm" }}>
          <div style={{ fontSize: spec.nameSize, fontWeight: 700, letterSpacing: "-0.01em" }}>
            {nameEl}
          </div>
          {headlineEl && (
            <div
              style={{
                fontSize: spec.baseSize + 0.5,
                color: spec.accent,
                fontWeight: 600,
                marginTop: "1mm",
              }}
            >
              {headlineEl}
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "1mm 4.5mm",
              fontSize: spec.baseSize - 0.5,
              color: spec.muted,
              marginTop: "1.8mm",
            }}
          >
            {contactEl}
            {linksEl}
          </div>
        </header>
      );
  }
}

/* ------------------------------------------------------------------ */
/* Section heading                                                     */
/* ------------------------------------------------------------------ */

function SectionHeading({
  label,
  spec,
  index,
  editableTitlePath,
}: {
  label: string;
  spec: TemplateSpec;
  index?: number;
  editableTitlePath?: string;
}) {
  const common: CSSProperties = {
    fontFamily: spec.fontHeading,
    margin: "0 0 2.4mm",
    breakAfter: "avoid",
  };

  const numbered =
    spec.headingStyle === "numbered" ? (
      <span
        aria-hidden
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          minWidth: "6.5mm",
          height: "5.5mm",
          padding: "0 1.4mm",
          borderRadius: "1.2mm",
          background: spec.accent2 && (index ?? 1) % 2 === 0 ? spec.accent2 : spec.accent,
          color: "#ffffff",
          fontSize: 10.5,
          fontWeight: 800,
          letterSpacing: "0.04em",
        }}
      >
        {String(index ?? 1).padStart(2, "0")}
      </span>
    ) : null;

  if (editableTitlePath) {
    if (numbered) {
      return (
        <h2
          style={{
            ...common,
            display: "flex",
            alignItems: "center",
            gap: "2.5mm",
            fontSize: 13,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.1em",
            color: spec.text,
          }}
        >
          {numbered}
          <EditableText path={editableTitlePath} value={label} ariaLabel="Section title" />
          <span aria-hidden style={{ flex: 1, height: 1, background: "rgba(0,0,0,0.14)" }} />
        </h2>
      );
    }
    return (
      <h2 style={{ ...common, fontSize: 14, fontWeight: 700, color: spec.accent }}>
        <EditableText path={editableTitlePath} value={label} ariaLabel="Section title" />
      </h2>
    );
  }

  switch (spec.headingStyle) {
    case "numbered":
      return (
        <h2
          style={{
            ...common,
            display: "flex",
            alignItems: "center",
            gap: "2.5mm",
            fontSize: 13,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.1em",
            color: spec.text,
          }}
        >
          {numbered}
          {label}
          <span aria-hidden style={{ flex: 1, height: 1, background: "rgba(0,0,0,0.14)" }} />
        </h2>
      );
    case "leftbar":
      return (
        <h2
          style={{
            ...common,
            borderLeft: `4px solid ${spec.accent}`,
            paddingLeft: "3mm",
            fontSize: 13.5,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            color: spec.text,
          }}
        >
          {label}
        </h2>
      );
    case "underline":
      return (
        <h2
          style={{
            ...common,
            fontSize: 13.5,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.07em",
            color: spec.accent,
            borderBottom: `1.5px solid ${spec.accent}`,
            paddingBottom: "0.8mm",
          }}
        >
          {label}
        </h2>
      );
    case "bar":
      return (
        <h2
          style={{
            ...common,
            display: "flex",
            alignItems: "center",
            gap: "2.4mm",
            fontSize: 14,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            color: spec.text,
          }}
        >
          <span
            aria-hidden
            style={{ width: "3.6mm", height: "3.6mm", background: spec.accent, borderRadius: "0.8mm", display: "inline-block" }}
          />
          {label}
        </h2>
      );
    case "boxed":
      return (
        <h2
          style={{
            ...common,
            display: "inline-block",
            background: spec.tint ?? spec.accent,
            color: spec.tint ? spec.accent : "#ffffff",
            padding: "1mm 3mm",
            fontSize: 12.5,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
          }}
        >
          {label}
        </h2>
      );
    case "serif":
      return (
        <h2
          style={{
            ...common,
            fontStyle: "italic",
            fontSize: 15.5,
            fontWeight: 600,
            color: spec.accent,
            borderBottom: `1px solid rgba(0,0,0,0.25)`,
            paddingBottom: "0.6mm",
          }}
        >
          {label}
        </h2>
      );
    case "plain":
    default:
      return (
        <h2
          style={{
            ...common,
            fontSize: 13,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.03em",
            color: "#000000",
            borderBottom: "1px solid #000000",
            paddingBottom: "0.6mm",
          }}
        >
          {label}
        </h2>
      );
  }
}

/* ------------------------------------------------------------------ */
/* Entry blocks                                                        */
/* ------------------------------------------------------------------ */

function ExperienceBlock({ e, spec }: { e: ExperienceEntry; spec: TemplateSpec }) {
  const { editable } = useEditor();
  const dates = dateRange(e.startDate, e.endDate, e.current);
  return (
    <div className="rb-entry">
      <div className="rb-row">
        <strong style={{ fontSize: spec.baseSize + 0.3 }}>
          <EditableText path={`experience:${e.id}:title`} value={e.title} placeholder="Job title" ariaLabel="Job title" />
        </strong>
        <span style={{ fontSize: spec.baseSize - 0.5, color: spec.muted, whiteSpace: "nowrap" }}>{dates}</span>
      </div>
      <div style={{ fontSize: spec.baseSize - 0.2, color: spec.accent, fontWeight: 600, marginTop: "0.4mm" }}>
        <EditableText path={`experience:${e.id}:company`} value={e.company} placeholder="Company" ariaLabel="Company" />
        {(e.location || editable) && (
          <span style={{ color: spec.muted, fontWeight: 400 }}>
            {" · "}
            <EditableText path={`experience:${e.id}:location`} value={e.location} placeholder="Location" ariaLabel="Location" />
          </span>
        )}
        {e.employmentType ? (
          <span style={{ color: spec.muted, fontWeight: 400, fontSize: spec.baseSize - 1 }}>{` · ${e.employmentType}`}</span>
        ) : null}
      </div>
      <EditableBullets path={`experience:${e.id}:responsibilities`} items={e.responsibilities} ariaLabel="Responsibilities" />
      <EditableBullets path={`experience:${e.id}:achievements`} items={e.achievements} ariaLabel="Achievements" />
    </div>
  );
}

function EducationBlock({ e, spec }: { e: EducationEntry; spec: TemplateSpec }) {
  const dates = dateRange(e.startDate, e.graduationDate, false);
  const hasDegree = Boolean(e.degree || e.field);
  return (
    <div className="rb-entry" style={{ marginBottom: "3mm" }}>
      <div className="rb-row">
        <strong style={{ fontSize: spec.baseSize + 0.3 }}>
          {hasDegree ? (
            <>
              <EditableText path={`education:${e.id}:degree`} value={e.degree} placeholder="Degree" ariaLabel="Degree" />
              {e.field && <span> in </span>}
              {e.field && <EditableText path={`education:${e.id}:field`} value={e.field} placeholder="Field of study" ariaLabel="Field of study" />}
            </>
          ) : (
            <EditableText path={`education:${e.id}:institution`} value={e.institution} placeholder="Institution" ariaLabel="Institution" />
          )}
        </strong>
        <span style={{ fontSize: spec.baseSize - 0.5, color: spec.muted, whiteSpace: "nowrap" }}>{dates}</span>
      </div>
      {hasDegree && (
        <div style={{ fontSize: spec.baseSize - 0.2, color: spec.muted }}>
          <EditableText path={`education:${e.id}:institution`} value={e.institution} placeholder="Institution" ariaLabel="Institution" />
          {e.location ? <span>{` · ${e.location}`}</span> : null}
        </div>
      )}
      {(e.grade || e.additional) && (
        <div style={{ fontSize: spec.baseSize - 0.5, color: spec.muted, marginTop: "0.4mm" }}>
          {e.grade && <span>{e.grade}</span>}
          {e.grade && e.additional && <span> · </span>}
          {e.additional && <span>{e.additional}</span>}
        </div>
      )}
    </div>
  );
}

function SkillsBlock({ doc, spec }: { doc: ResumeDoc; spec: TemplateSpec }) {
  if (spec.skillStyle === "cards") {
    const groups = doc.skills.filter((g) => g.items.length || g.name);
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "2.5mm" }}>
        {groups.map((g, i) => (
          <div
            key={g.id}
            style={{
              background: spec.tint ?? `${spec.accent}12`,
              border: `1px solid ${spec.accent}26`,
              borderRadius: "2mm",
              padding: "2.4mm 3mm",
            }}
          >
            <div
              style={{
                fontWeight: 700,
                fontSize: spec.baseSize - 0.5,
                marginBottom: "1.2mm",
                color: spec.accent2 && i % 2 === 1 ? spec.accent2 : spec.accent,
              }}
            >
              <EditableText path={`skills:${g.id}:name`} value={g.name} placeholder="Group name" ariaLabel="Skill group name" />
            </div>
            <div style={{ lineHeight: 1.6 }}>
              {g.items.map((item, j) => (
                <span key={j}>
                  <EditableText path={`skills:${g.id}:items#${j}`} value={item} ariaLabel="Skill" />
                  {j < g.items.length - 1 ? <span style={{ opacity: 0.5 }}> · </span> : null}
                </span>
              ))}
              <AddItemChip path={`skills:${g.id}:items`} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div style={{ fontSize: spec.baseSize }}>
      {doc.skills
        .filter((g) => g.items.length || g.name)
        .map((g) => (
          <div key={g.id} style={{ marginBottom: "1.8mm" }}>
            <div style={{ marginBottom: "0.8mm" }}>
              <strong>
                <EditableText path={`skills:${g.id}:name`} value={g.name} placeholder="Group name" ariaLabel="Skill group name" />
              </strong>
            </div>
            <SkillItems group={g} spec={spec} />
          </div>
        ))}
    </div>
  );
}

function SkillItems({ group, spec }: { group: { id: string; name: string; items: string[] }; spec: TemplateSpec }) {
  if (spec.skillStyle === "tags") {
    return (
      <div style={{ display: "flex", flexWrap: "wrap" }}>
        {group.items.map((item, i) => (
          <span key={i} className="rb-tag" style={{ color: spec.accent, borderColor: `${spec.accent}66` }}>
            <EditableText path={`skills:${group.id}:items#${i}`} value={item} ariaLabel="Skill" />
          </span>
        ))}
        <AddItemChip path={`skills:${group.id}:items`} />
      </div>
    );
  }
  if (spec.skillStyle === "columns") {
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0 4mm" }}>
        {group.items.map((item, i) => (
          <span key={i} style={{ fontFamily: "'Courier New', monospace", fontSize: spec.baseSize - 0.5 }}>
            <EditableText path={`skills:${group.id}:items#${i}`} value={item} ariaLabel="Skill" />
            {i < group.items.length - 1 ? <span style={{ opacity: 0.45 }}>, </span> : null}
          </span>
        ))}
        <AddItemChip path={`skills:${group.id}:items`} />
      </div>
    );
  }
  return (
    <div style={{ lineHeight: 1.7 }}>
      {group.items.map((item, i) => (
        <span key={i}>
          <EditableText path={`skills:${group.id}:items#${i}`} value={item} ariaLabel="Skill" />
          {i < group.items.length - 1 ? <span style={{ opacity: 0.5 }}> · </span> : null}
        </span>
      ))}
      <AddItemChip path={`skills:${group.id}:items`} />
    </div>
  );
}

function AddItemChip({ path }: { path: string }) {
  const { editable, addListItem } = useEditor();
  if (!editable) return null;
  return (
    <button
      type="button"
      onClick={() => addListItem(path)}
      className="rb-tag"
      style={{ cursor: "pointer", borderStyle: "dashed", background: "transparent", color: "#6d28d9" }}
      aria-label="Add item"
    >
      + add
    </button>
  );
}

function CustomBlock({ section, spec }: { section: CustomSection; spec: TemplateSpec }) {
  return (
    <div style={{ fontSize: spec.baseSize }}>
      {section.items.map((item) => (
        <div key={item.id} className="rb-entry" style={{ marginBottom: "2.4mm" }}>
          <div className="rb-row" style={{ alignItems: "baseline" }}>
            <strong>
              <EditableText path={`custom:${section.id}:item:${item.id}:title`} value={item.title} ariaLabel="Item title" />
            </strong>
            <span style={{ fontSize: spec.baseSize - 0.5, color: spec.muted, whiteSpace: "nowrap" }}>
              <EditableText path={`custom:${section.id}:item:${item.id}:date`} value={item.date} ariaLabel="Item date" />
            </span>
          </div>
          {item.subtitle && (
            <div style={{ color: spec.muted, fontSize: spec.baseSize - 0.3 }}>
              <EditableText path={`custom:${section.id}:item:${item.id}:subtitle`} value={item.subtitle} ariaLabel="Item subtitle" />
            </div>
          )}
          {item.description && (
            <div style={{ marginTop: "0.6mm" }}>
              {item.description.includes("•") ? (
                <ul className="rb-bullets">
                  {item.description.split("•").map((d, i) => (
                    <li key={i}>{d.trim()}</li>
                  ))}
                </ul>
              ) : (
                <EditableText
                  multiline
                  path={`custom:${section.id}:item:${item.id}:description`}
                  value={item.description}
                  ariaLabel="Item description"
                />
              )}
            </div>
          )}
          {item.url && (
            <a className="rb-link" href={item.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: spec.baseSize - 0.5, color: spec.accent }}>
              {abbreviateUrl(item.url, 48)}
            </a>
          )}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section body dispatch                                               */
/* ------------------------------------------------------------------ */

function SectionBody({ doc, section, spec }: { doc: ResumeDoc; section: ResolvedSection; spec: TemplateSpec }) {
  switch (section.key) {
    case "summary":
      return (
        <p style={{ margin: 0, fontSize: spec.baseSize, lineHeight: spec.lineHeight, whiteSpace: "pre-wrap" }}>
          <EditableText multiline path="summary" value={doc.summary} placeholder="Write a concise professional summary…" ariaLabel="Professional summary" />
        </p>
      );
    case "experience":
      return (
        <>
          {doc.experience.map((e) => (
            <ExperienceBlock key={e.id} e={e} spec={spec} />
          ))}
        </>
      );
    case "education":
      return (
        <>
          {doc.education.map((e) => (
            <EducationBlock key={e.id} e={e} spec={spec} />
          ))}
        </>
      );
    case "skills":
      return <SkillsBlock doc={doc} spec={spec} />;
    case "projects":
      return (
        <>
          {doc.projects.map((p) => (
            <div key={p.id} className="rb-entry">
              <div className="rb-row">
                <strong style={{ fontSize: spec.baseSize + 0.3 }}>
                  <EditableText path={`projects:${p.id}:name`} value={p.name} placeholder="Project name" ariaLabel="Project name" />
                </strong>
                <span style={{ display: "inline-flex", gap: "3mm", fontSize: spec.baseSize - 0.5 }}>
                  {p.url && (
                    <a className="rb-link" href={p.url} target="_blank" rel="noopener noreferrer" style={{ color: spec.accent }}>
                      Live
                    </a>
                  )}
                  {p.repoUrl && (
                    <a className="rb-link" href={p.repoUrl} target="_blank" rel="noopener noreferrer" style={{ color: spec.accent }}>
                      Repository
                    </a>
                  )}
                </span>
              </div>
              {(p.role || p.technologies) && (
                <div style={{ fontSize: spec.baseSize - 0.5, color: spec.muted, marginTop: "0.3mm" }}>
                  {p.role && <span>{p.role}</span>}
                  {p.role && p.technologies && <span> · </span>}
                  {p.technologies && <span>{p.technologies}</span>}
                </div>
              )}
              {p.description && (
                <div style={{ marginTop: "0.6mm", fontSize: spec.baseSize }}>
                  <EditableText multiline path={`projects:${p.id}:description`} value={p.description} ariaLabel="Project description" />
                </div>
              )}
              <EditableBullets path={`projects:${p.id}:contributions`} items={p.contributions} ariaLabel="Project contributions" />
            </div>
          ))}
        </>
      );
    case "certifications":
      return (
        <div style={{ fontSize: spec.baseSize }}>
          {doc.certifications.map((c) => (
            <div key={c.id} className="rb-entry" style={{ marginBottom: "2.2mm" }}>
              <div className="rb-row" style={{ alignItems: "baseline" }}>
                <strong>
                  <EditableText path={`certifications:${c.id}:name`} value={c.name} placeholder="Certification name" ariaLabel="Certification" />
                </strong>
                <span style={{ fontSize: spec.baseSize - 0.5, color: spec.muted, whiteSpace: "nowrap" }}>
                  {[c.issueDate, c.expirationDate].filter(Boolean).join(" – ")}
                </span>
              </div>
              <div style={{ color: spec.muted, fontSize: spec.baseSize - 0.3, display: "flex", gap: "3mm", flexWrap: "wrap" }}>
                <EditableText path={`certifications:${c.id}:issuer`} value={c.issuer} placeholder="Issuing organization" ariaLabel="Issuer" />
                {c.credentialUrl && (
                  <a className="rb-link" href={c.credentialUrl} target="_blank" rel="noopener noreferrer" style={{ color: spec.accent }}>
                    Verify credential
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    default: {
      if (section.custom) return <CustomBlock section={section.custom} spec={spec} />;
      return null;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

export interface ResumeViewProps {
  doc: ResumeDoc;
  specId?: ResumeDoc["template"];
  className?: string;
  style?: CSSProperties;
}

export function ResumeView({ doc, specId, className, style }: ResumeViewProps) {
  const spec = getSpec(specId ?? doc.template);
  const allSections = getOrderedSections(doc).filter(
    (s) => s.visible && sectionHasContent(doc, s.key)
  );

  const isTwo = spec.layout === "twocol";
  const isBanner = spec.headerVariant === "banner";
  const isBand = spec.headerVariant === "band";
  const bleed = isTwo || isBanner || isBand;

  const sidebarSet = new Set(spec.sidebarKeys);
  const mainSections = isTwo ? allSections.filter((s) => !sidebarSet.has(s.key)) : allSections;
  const sideSections = isTwo ? allSections.filter((s) => sidebarSet.has(s.key)) : [];
  const indexOf = (s: (typeof allSections)[number]) => allSections.indexOf(s) + 1;

  const rootStyle: CSSProperties = {
    fontFamily: spec.fontBody,
    fontSize: spec.baseSize,
    lineHeight: spec.lineHeight,
    color: spec.text,
    padding: bleed ? 0 : `${spec.marginMm}mm`,
    ...(isTwo ? { display: "flex", flexDirection: "column" } : null),
    ...style,
  };

  const heading = (s: (typeof allSections)[number]) => (
    <SectionHeading
      label={s.label}
      spec={spec}
      index={indexOf(s)}
      editableTitlePath={s.custom ? `custom:${s.custom.id}:title` : undefined}
    />
  );

  const body = (
    <>
      {isTwo ? (
        <div style={{ padding: "5mm 16mm 4mm" }}>
          <ResumeHeader doc={doc} spec={spec} />
        </div>
      ) : (
        <ResumeHeader doc={doc} spec={spec} />
      )}
      {isTwo ? (
        <div style={{ display: "flex", flex: 1, alignItems: "stretch" }}>
          <aside
            style={{
              width: "34%",
              background: spec.tint ?? "#f4f4fd",
              padding: "6mm 5mm",
              color: spec.text,
            }}
          >
            {sideSections.map((s) => (
              <section key={s.key} className="rb-section" style={{ marginTop: 0 }}>
                {heading(s)}
                <SectionBody doc={doc} section={s} spec={spec} />
              </section>
            ))}
          </aside>
          <main style={{ flex: 1, padding: "6mm 8mm 8mm", minWidth: 0 }}>
            {mainSections.map((s) => (
              <section key={s.key} className="rb-section">
                {heading(s)}
                <SectionBody doc={doc} section={s} spec={spec} />
              </section>
            ))}
          </main>
        </div>
      ) : (
        <div style={bleed ? { padding: isBanner ? "0 16mm 12mm" : "6mm 16mm 10mm" } : undefined}>
          {mainSections.map((s) => (
            <section key={s.key} className="rb-section">
              {heading(s)}
              <SectionBody doc={doc} section={s} spec={spec} />
            </section>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className={`rb-page ${className ?? ""}`} style={rootStyle} data-resume-root data-template={spec.id}>
      {body}
    </div>
  );
}
