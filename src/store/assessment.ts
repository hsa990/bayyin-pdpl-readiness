import { create } from "zustand";
import { checkFile, MAX_FILES, type FileError } from "@/domain/files";
import { parseImport, type ImportResult } from "@/domain/io";
import type {
  Action, ActionStatus, Answer, AssessmentState, Conclusion, DocStatus, Evidence, Finding, HistoryType, Profile,
  Response, Support,
} from "@/domain/schema";
import { createSeed } from "@/domain/seed";
import { allowedConclusions, canConfirm, toDay } from "@/domain/status";
import type { Text } from "@/domain/text";
import {
  IndexedDbFileRepository, LocalAssessmentRepository, type AssessmentRepository, type FileRepository,
} from "./repository";

const repository: AssessmentRepository = new LocalAssessmentRepository();
export const files: FileRepository = new IndexedDbFileRepository();

export type Notice = "unreadable" | "save-failed" | null;

const nextId = (prefix: string, ids: string[]) => {
  const max = ids.reduce((m, id) => {
    const n = id.startsWith(`${prefix}-`) ? Number(id.slice(prefix.length + 1)) : NaN;
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);
  return `${prefix}-${String(max + 1).padStart(2, "0")}`;
};

const log = (r: Response, type: HistoryType, from?: string, to?: string): Response => ({
  ...r,
  history: [
    ...r.history.slice(-199),
    { at: new Date().toISOString(), type, ...(from ? { from } : {}), ...(to ? { to } : {}) },
  ],
});

/** A review describes one answer and one set of evidence. When either changes, it no longer applies. */
const invalidateReview = (r: Response): Response =>
  r.conclusion === "pending" && r.support === "not-reviewed"
    ? r
    : log({ ...r, support: "not-reviewed", conclusion: "pending" }, "review-reset");

type Store = {
  state: AssessmentState | null;
  notice: Notice;
  hydrate: () => Promise<void>;
  dismissNotice: () => void;
  reset: () => Promise<void>;
  importJson: (raw: string) => Promise<ImportResult>;
  updateProfile: (patch: Partial<Profile>) => void;
  setAnswer: (questionId: string, answer: Answer) => void;
  setText: (questionId: string, field: "notes" | "naReason" | "reviewNote", value: string) => void;
  linkEvidence: (questionId: string, evidenceId: string) => void;
  unlinkEvidence: (questionId: string, evidenceId: string) => void;
  setSupport: (questionId: string, support: Support) => void;
  setConclusion: (questionId: string, conclusion: Conclusion) => void;
  addFile: (file: File) => Promise<{ ok: true; id: string } | { ok: false; error: FileError | "limit" | "storage" }>;
  removeFile: (id: string) => Promise<void>;
  setDocStatus: (id: string, status: DocStatus) => void;
  updateEvidence: (id: string, patch: { title?: Text; description?: Text }) => void;
  saveFinding: (finding: Omit<Finding, "id" | "createdAt"> & { id?: string }) => string;
  deleteFinding: (id: string) => void;
  saveAction: (action: Omit<Action, "id" | "confirmedAt" | "status"> & { id?: string }) => string;
  setActionStatus: (id: string, status: Exclude<ActionStatus, "done">) => void;
  confirmAction: (id: string) => boolean;
  deleteAction: (id: string) => void;
};

export const useStore = create<Store>()((set, get) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let bound = false;

  const flush = async () => {
    clearTimeout(timer);
    timer = undefined;
    const { state } = get();
    if (!state) return;
    try {
      await repository.save(state);
      if (get().notice === "save-failed") set({ notice: null });
    } catch {
      set({ notice: "save-failed" });
    }
  };

  const commit = (change: (s: AssessmentState) => AssessmentState) => {
    const current = get().state;
    if (!current) return;
    const next = change(current);
    if (next === current) return;
    set({ state: { ...next, updatedAt: new Date().toISOString() } });
    clearTimeout(timer);
    timer = setTimeout(flush, 200);
  };

  const editResponse = (questionId: string, change: (r: Response) => Response) =>
    commit((s) => ({ ...s, responses: s.responses.map((r) => (r.questionId === questionId ? change(r) : r)) }));

  const replace = async (state: AssessmentState) => {
    set({ state, notice: null });
    await flush();
  };

  return {
    state: null,
    notice: null,

    async hydrate() {
      if (!bound) {
        bound = true;
        // Typing is saved after a short pause, so save at once if the page is about to go away.
        const saveNow = () => timer && void flush();
        window.addEventListener("pagehide", saveNow);
        document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && saveNow());
        repository.subscribe(async () => {
          const r = await repository.load();
          if (r.status === "loaded") set({ state: r.state });
        });
      }
      if (get().state) return;
      const result = await repository.load().catch(() => ({ status: "unreadable" as const }));
      if (result.status === "loaded") return set({ state: result.state });
      set({
        state: createSeed(new Date()),
        notice: result.status === "unreadable" ? "unreadable" : null,
      });
      await flush();
    },
    dismissNotice: () => set({ notice: null }),

    async reset() {
      await files.clear().catch(() => undefined);
      await replace(createSeed(new Date()));
    },
    async importJson(raw) {
      const result = parseImport(raw);
      if (result.ok) await replace(result.state);
      return result;
    },

    updateProfile: (patch) => commit((s) => ({ ...s, profile: { ...s.profile, ...patch } })),

    setAnswer: (questionId, answer) =>
      editResponse(questionId, (r) =>
        r.answer === answer ? r : invalidateReview(log({ ...r, answer }, "answer", r.answer ?? undefined, answer)),
      ),
    setText: (questionId, field, value) => editResponse(questionId, (r) => ({ ...r, [field]: value })),
    linkEvidence: (questionId, evidenceId) =>
      editResponse(questionId, (r) =>
        r.evidenceIds.includes(evidenceId)
          ? r
          : invalidateReview(
              log({ ...r, evidenceIds: [...r.evidenceIds, evidenceId] }, "evidence-linked", undefined, evidenceId),
            ),
      ),
    unlinkEvidence: (questionId, evidenceId) =>
      editResponse(questionId, (r) =>
        invalidateReview(
          log({ ...r, evidenceIds: r.evidenceIds.filter((e) => e !== evidenceId) }, "evidence-unlinked", evidenceId),
        ),
      ),
    setSupport: (questionId, support) =>
      editResponse(questionId, (r) => {
        if (r.support === support) return r;
        const next = log({ ...r, support }, "support", r.support, support);
        return allowedConclusions(next).includes(next.conclusion)
          ? next
          : log({ ...next, conclusion: "pending" }, "review-reset");
      }),
    setConclusion: (questionId, conclusion) =>
      editResponse(questionId, (r) =>
        r.conclusion === conclusion || !allowedConclusions(r).includes(conclusion)
          ? r
          : log({ ...r, conclusion }, "conclusion", r.conclusion, conclusion),
      ),

    async addFile(file) {
      const s = get().state;
      if (!s) return { ok: false, error: "storage" };
      if (s.evidence.filter((e) => e.origin === "upload").length >= MAX_FILES) return { ok: false, error: "limit" };
      const check = await checkFile(file);
      if (!check.ok) return check;
      const id = nextId("UP", s.evidence.map((e) => e.id));
      try {
        await files.put(id, new Blob([file], { type: check.type }));
      } catch {
        return { ok: false, error: "storage" };
      }
      const entry: Evidence = {
        id,
        title: check.name,
        description: "",
        owner: "",
        version: "1.0",
        documentDate: toDay(new Date()),
        status: "not-reviewed",
        origin: "upload",
        sections: [],
        file: { name: check.name, type: check.type, size: file.size },
      };
      commit((st) => ({ ...st, evidence: [...st.evidence, entry] }));
      return { ok: true, id };
    },
    async removeFile(id) {
      await files.remove(id).catch(() => undefined);
      const without = (ids: string[]) => ids.filter((e) => e !== id);
      commit((s) => ({
        ...s,
        evidence: s.evidence.filter((e) => e.id !== id || e.origin !== "upload"),
        responses: s.responses.map((r) =>
          r.evidenceIds.includes(id)
            ? invalidateReview(log({ ...r, evidenceIds: without(r.evidenceIds) }, "evidence-unlinked", id))
            : r,
        ),
        findings: s.findings.map((f) => ({ ...f, evidenceIds: without(f.evidenceIds) })),
        actions: s.actions.map((a) => ({ ...a, closureEvidenceIds: without(a.closureEvidenceIds) })),
      }));
    },
    setDocStatus: (id, status) =>
      commit((s) => ({ ...s, evidence: s.evidence.map((e) => (e.id === id ? { ...e, status } : e)) })),
    updateEvidence: (id, patch) =>
      commit((s) => ({ ...s, evidence: s.evidence.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),

    saveFinding(finding) {
      const s = get().state;
      const id = finding.id ?? nextId("F", s?.findings.map((f) => f.id) ?? []);
      commit((st) => {
        const existing = st.findings.find((f) => f.id === id);
        const saved: Finding = { ...finding, id, createdAt: existing?.createdAt ?? new Date().toISOString() };
        return {
          ...st,
          findings: existing ? st.findings.map((f) => (f.id === id ? saved : f)) : [...st.findings, saved],
        };
      });
      return id;
    },
    deleteFinding: (id) =>
      commit((s) => ({
        ...s,
        findings: s.findings.filter((f) => f.id !== id),
        actions: s.actions.filter((a) => a.findingId !== id),
      })),

    saveAction(action) {
      const s = get().state;
      const id = action.id ?? nextId("A", s?.actions.map((a) => a.id) ?? []);
      commit((st) => {
        const existing = st.actions.find((a) => a.id === id);
        const saved: Action = {
          ...action,
          id,
          status: existing?.status ?? "todo",
          confirmedAt: existing?.confirmedAt ?? null,
        };
        return { ...st, actions: existing ? st.actions.map((a) => (a.id === id ? saved : a)) : [...st.actions, saved] };
      });
      return id;
    },
    setActionStatus: (id, status) =>
      commit((s) => ({
        ...s,
        actions: s.actions.map((a) => (a.id === id ? { ...a, status, confirmedAt: null } : a)),
      })),
    confirmAction(id) {
      const action = get().state?.actions.find((a) => a.id === id);
      if (!action || !canConfirm(action)) return false;
      commit((s) => ({
        ...s,
        actions: s.actions.map((a) =>
          a.id === id ? { ...a, status: "done" as const, confirmedAt: new Date().toISOString() } : a,
        ),
      }));
      return true;
    },
    deleteAction: (id) => commit((s) => ({ ...s, actions: s.actions.filter((a) => a.id !== id) })),
  };
});
