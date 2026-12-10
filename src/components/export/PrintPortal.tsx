"use client";

/**
 * Print/PDF portal: renders the exact preview DOM into a body-level
 * `#print-root` and triggers the browser print dialog (Destination →
 * "Save as PDF" yields real selectable text + clickable links — never a
 * screenshot). The document title is swapped so Chrome suggests
 * "Name-Resume.pdf" as the filename.
 */

import { useEffect } from "react";
import { createPortal } from "react-dom";
import type { ResumeDoc } from "@/lib/model";
import { ResumeView } from "@/components/templates/ResumeView";
import { filenameSafe } from "@/lib/utils";

export function PrintPortal({
  doc,
  open,
  onDone,
}: {
  doc: ResumeDoc;
  open: boolean;
  onDone: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const prevTitle = document.title;
    const who = doc.basics.fullName.trim() || doc.name || "Resume";
    document.title = `${filenameSafe(who)}-Resume`;

    // Give the portal a frame to paint (fonts/layout) before printing.
    const t = window.setTimeout(() => {
      try {
        window.print();
      } finally {
        document.title = prevTitle;
        onDone();
      }
    }, 150);

    const afterPrint = () => {
      document.title = prevTitle;
    };
    window.addEventListener("afterprint", afterPrint);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("afterprint", afterPrint);
      document.title = prevTitle;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div id="print-root" aria-hidden>
      <ResumeView doc={doc} />
    </div>,
    document.body
  );
}
