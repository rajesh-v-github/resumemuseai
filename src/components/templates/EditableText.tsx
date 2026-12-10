"use client";

/**
 * Editor context + inline-editable text primitives for the live preview.
 * When `editable` is false (print, landing showcase, exports) everything
 * renders as plain, semantic text.
 */

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

export interface EditorActions {
  editable: boolean;
  setText: (path: string, value: string) => void;
  setListItem: (path: string, index: number, value: string) => void;
  removeListItem: (path: string, index: number) => void;
  addListItem: (path: string) => void;
  focusField: (path: string) => void;
}

const NOOP: EditorActions = {
  editable: false,
  setText: () => {},
  setListItem: () => {},
  removeListItem: () => {},
  addListItem: () => {},
  focusField: () => {},
};

const EditorCtx = createContext<EditorActions>(NOOP);

export function EditorProvider({
  actions,
  children,
}: {
  actions: EditorActions;
  children: ReactNode;
}) {
  return <EditorCtx.Provider value={actions}>{children}</EditorCtx.Provider>;
}

export function useEditor(): EditorActions {
  return useContext(EditorCtx);
}

/* ------------------------------------------------------------------ */

interface EditableTextProps {
  path: string;
  value: string;
  className?: string;
  style?: CSSProperties;
  placeholder?: string;
  multiline?: boolean;
  tag?: "span" | "div" | "h1" | "h2" | "h3" | "p" | "strong" | "em";
  ariaLabel?: string;
}

export function EditableText({
  path,
  value,
  className,
  style,
  placeholder,
  multiline = false,
  tag: Tag = "span",
  ariaLabel,
}: EditableTextProps) {
  const { editable, setText, focusField } = useEditor();
  const ref = useRef<HTMLElement | null>(null);

  // Sync external value changes unless the user is actively typing here.
  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.innerText !== (value ?? "")) {
      el.innerText = value ?? "";
    }
  }, [value]);

  if (!editable) {
    if (!value) return null;
    return (
      <Tag className={className} style={style} data-path={path}>
        {value}
      </Tag>
    );
  }

  return (
    <Tag
      ref={ref as never}
      className={cn("rb-editable", className)}
      style={style}
      data-path={path}
      data-placeholder={placeholder}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={ariaLabel ?? placeholder ?? "Editable text"}
      spellCheck
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          const el = e.currentTarget;
          el.innerText = value ?? "";
          el.blur();
        }
        if (e.key === "Enter" && !multiline) {
          e.preventDefault();
          e.currentTarget.blur();
        }
        if (e.key === "Enter" && multiline && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onFocus={() => focusField(path)}
      onBlur={(e) => {
        const next = e.currentTarget.innerText.replace(/\n+$/, "");
        if (next !== (value ?? "")) setText(path, next);
      }}
    />
  );
}

/* ------------------------------------------------------------------ */

interface EditableBulletsProps {
  /** Array path, e.g. "experience:x1:responsibilities" */
  path: string;
  items: string[];
  className?: string;
  ariaLabel?: string;
}

export function EditableBullets({ path, items, className, ariaLabel }: EditableBulletsProps) {
  const { editable, setListItem, removeListItem, addListItem } = useEditor();

  if (!items.length && !editable) return null;

  return (
    <ul className={cn("rb-bullets", className)} aria-label={ariaLabel}>
      {items.map((item, i) => (
        <li key={`${path}#${i}`}>
          <EditableText
            path={`${path}#${i}`}
            value={item}
            multiline
            placeholder="Describe this point…"
            ariaLabel={`${ariaLabel ?? "Bullet"} ${i + 1}`}
          />
          {editable && (
            <button
              type="button"
              className="rb-bullet-del"
              aria-label="Remove bullet"
              onClick={() => removeListItem(path, i)}
            >
              ×
            </button>
          )}
        </li>
      ))}
      {editable && (
        <li className="rb-bullet-add">
          <button type="button" className="rb-bullet-add-btn" onClick={() => addListItem(path)}>
            + add point
          </button>
        </li>
      )}
    </ul>
  );
}
