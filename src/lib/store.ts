"use client";

/**
 * Global resume session store — persists to localStorage only (privacy-first:
 * nothing leaves the browser except explicit AI requests). Supports multiple
 * resume versions plus session-scoped undo/redo with typing coalescence.
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  type ResumeDoc,
  cloneDoc,
  createEmptyDoc,
  migrateDoc,
  uid,
} from "./model";

const STORAGE_KEY = "resumemuseai:session:v1";
// One-time migration: copy any session saved under the pre-rebrand key so
// existing users keep their resumes after the rename. Runs before persist
// hydration (module top level, same module as the store creation below).
if (typeof window !== "undefined") {
  try {
    const OLD_STORAGE_KEY = "resumuse:session:v1";
    if (!localStorage.getItem(STORAGE_KEY) && localStorage.getItem(OLD_STORAGE_KEY)) {
      localStorage.setItem(STORAGE_KEY, localStorage.getItem(OLD_STORAGE_KEY)!);
    }
  } catch {
    /* storage unavailable (private mode) — persist handles its own errors */
  }
}
const HISTORY_LIMIT = 60;
const COALESCE_MS = 900;

interface ResumeState {
  docs: ResumeDoc[];
  activeId: string | null;
  past: ResumeDoc[];
  future: ResumeDoc[];
  lastPushAt: number;
  lastPushKey: string | null;
  hydrated: boolean;

  setHydrated: (v: boolean) => void;
  ensureDoc: () => string;
  createDoc: (name?: string) => string;
  duplicateDoc: (id: string, name?: string) => string | null;
  deleteDoc: (id: string) => void;
  switchDoc: (id: string) => void;
  renameDoc: (id: string, name: string) => void;
  /** Mutate the active doc (structured-clone based, history-aware). */
  mutate: (
    fn: (doc: ResumeDoc) => void,
    opts?: { history?: boolean; coalesceKey?: string },
  ) => void;
  /** Replace the active doc wholesale (AI patches, extraction import). */
  replaceDoc: (next: ResumeDoc, opts?: { history?: boolean; coalesceKey?: string }) => void;
  undo: () => void;
  redo: () => void;
  clearAll: () => void;
}

function activeIndex(state: ResumeState): number {
  if (!state.activeId) return -1;
  return state.docs.findIndex((d) => d.id === state.activeId);
}

export const useResumeStore = create<ResumeState>()(
  persist(
    (set, get) => {
      const pushHistory = (current: ResumeDoc, key?: string) => {
        const now = Date.now();
        const st = get();
        // Coalesce rapid edits into a single undo step — but only when they
        // belong to the same field (coalesceKey). A key-less edit (form
        // typing) coalesces with the previous key-less edit; an edit with a
        // key never merges into a key-less run and vice versa. This keeps
        // "undo" scoped to the field the user just changed.
        const prevKey = st.lastPushKey;
        const keysCompatible =
          key === undefined
            ? prevKey === null || prevKey === undefined
            : prevKey !== null && prevKey !== undefined && prevKey === key;
        const coalesce =
          now - st.lastPushAt < COALESCE_MS && st.past.length > 0 && keysCompatible;
        const past = coalesce
          ? st.past
          : [...st.past.slice(-(HISTORY_LIMIT - 1)), current];
        set({ past, future: [], lastPushAt: now, lastPushKey: key ?? null });
      };

      const writeDoc = (next: ResumeDoc) => {
        set((s) => ({
          docs: s.docs.map((d) => (d.id === next.id ? next : d)),
        }));
      };

      return {
        docs: [],
        activeId: null,
        past: [],
        future: [],
        lastPushAt: 0,
        lastPushKey: null,
        hydrated: false,

        setHydrated: (v) => set({ hydrated: v }),

        ensureDoc: () => {
          const st = get();
          if (st.activeId && st.docs.some((d) => d.id === st.activeId)) {
            return st.activeId;
          }
          const doc = createEmptyDoc();
          set({ docs: [...st.docs, doc], activeId: doc.id, past: [], future: [] });
          return doc.id;
        },

        createDoc: (name) => {
          const doc = createEmptyDoc(name);
          set((s) => ({
            docs: [...s.docs, doc],
            activeId: doc.id,
            past: [],
            future: [],
          }));
          return doc.id;
        },

        duplicateDoc: (id, name) => {
          const st = get();
          const src = st.docs.find((d) => d.id === id);
          if (!src) return null;
          const copy = cloneDoc(src);
          copy.id = uid("doc_");
          copy.name = name || `${src.name} (copy)`;
          copy.createdAt = Date.now();
          copy.updatedAt = Date.now();
          set({ docs: [...st.docs, copy], activeId: copy.id, past: [], future: [] });
          return copy.id;
        },

        deleteDoc: (id) => {
          set((s) => {
            const docs = s.docs.filter((d) => d.id !== id);
            const activeId =
              s.activeId === id ? (docs[0]?.id ?? null) : s.activeId;
            return { docs, activeId, past: [], future: [] };
          });
        },

        switchDoc: (id) => {
          if (get().activeId === id) return;
          set({ activeId: id, past: [], future: [] });
        },

        renameDoc: (id, name) => {
          set((s) => ({
            docs: s.docs.map((d) => (d.id === id ? { ...d, name } : d)),
          }));
        },

        mutate: (fn, opts) => {
          const st = get();
          const idx = activeIndex(st);
          if (idx < 0) return;
          const current = st.docs[idx];
          const next = cloneDoc(current);
          fn(next);
          next.updatedAt = Date.now();
          if (opts?.history !== false) pushHistory(current, opts?.coalesceKey);
          else set({ future: [] });
          writeDoc(next);
        },

        replaceDoc: (next, opts) => {
          const st = get();
          const idx = activeIndex(st);
          if (idx < 0) return;
          const current = st.docs[idx];
          const safe = { ...next, id: current.id, updatedAt: Date.now() };
          if (opts?.history !== false)
            pushHistory(current, opts?.coalesceKey ?? `replace:${Date.now()}:${Math.random()}`);
          writeDoc(safe);
        },

        undo: () => {
          const st = get();
          const idx = activeIndex(st);
          if (idx < 0 || !st.past.length) return;
          const prev = st.past[st.past.length - 1];
          const current = st.docs[idx];
          set({
            past: st.past.slice(0, -1),
            future: [current, ...st.future].slice(0, HISTORY_LIMIT),
            docs: st.docs.map((d, i) => (i === idx ? { ...prev } : d)),
            lastPushAt: 0,
            lastPushKey: null,
          });
        },

        redo: () => {
          const st = get();
          const idx = activeIndex(st);
          if (idx < 0 || !st.future.length) return;
          const next = st.future[0];
          const current = st.docs[idx];
          set({
            future: st.future.slice(1),
            past: [...st.past.slice(-(HISTORY_LIMIT - 1)), current],
            docs: st.docs.map((d, i) => (i === idx ? { ...next } : d)),
            lastPushAt: 0,
            lastPushKey: null,
          });
        },

        clearAll: () => {
          set({ docs: [], activeId: null, past: [], future: [], lastPushAt: 0, lastPushKey: null });
          try {
            localStorage.removeItem(STORAGE_KEY);
          } catch {
            /* ignore */
          }
        },
      };
    },
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ docs: s.docs, activeId: s.activeId }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ResumeState>;
        const docs = Array.isArray(p.docs) ? p.docs.map(migrateDoc) : [];
        const activeId =
          p.activeId && docs.some((d) => d.id === p.activeId)
            ? p.activeId
            : (docs[0]?.id ?? null);
        return { ...current, docs, activeId };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);

/* ------------------------ selectors / helpers ------------------------ */

export function useActiveDoc(): ResumeDoc | null {
  return useResumeStore((s) => s.docs.find((d) => d.id === s.activeId) ?? null);
}

/** True when there is any saved session content worth restoring. */
export function hasStoredSession(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { state?: { docs?: unknown[] } };
    return Array.isArray(parsed?.state?.docs) && parsed.state.docs.length > 0;
  } catch {
    return false;
  }
}
