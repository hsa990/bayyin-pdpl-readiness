import { validateState } from "@/domain/io";
import type { AssessmentState } from "@/domain/schema";

/**
 * The only two places the app reads or writes visitor data.
 * An authenticated backend can replace either one without touching the store or the interface.
 */
export type LoadResult =
  | { status: "empty" }
  | { status: "loaded"; state: AssessmentState }
  | { status: "unreadable" };

export interface AssessmentRepository {
  load(): Promise<LoadResult>;
  save(state: AssessmentState): Promise<void>;
  clear(): Promise<void>;
  /** Calls back when the stored copy changes elsewhere, for example in another tab. */
  subscribe(onChange: () => void): () => void;
}

export interface FileRepository {
  put(id: string, blob: Blob): Promise<void>;
  get(id: string): Promise<Blob | null>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
}

const KEY = "bayyin:assessment";

export class LocalAssessmentRepository implements AssessmentRepository {
  async load(): Promise<LoadResult> {
    const raw = window.localStorage.getItem(KEY);
    if (raw === null) return { status: "empty" };
    try {
      const result = validateState(JSON.parse(raw));
      return result.ok ? { status: "loaded", state: result.state } : { status: "unreadable" };
    } catch {
      return { status: "unreadable" };
    }
  }
  async save(state: AssessmentState) {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  }
  async clear() {
    window.localStorage.removeItem(KEY);
  }
  subscribe(onChange: () => void) {
    const listener = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) onChange();
    };
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }
}

const DB = "bayyin-files";
const STORE = "files";

export class IndexedDbFileRepository implements FileRepository {
  private async run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = work(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(request.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }
  async put(id: string, blob: Blob) {
    await this.run("readwrite", (s) => s.put(blob, id));
  }
  async get(id: string) {
    return (await this.run<Blob | undefined>("readonly", (s) => s.get(id))) ?? null;
  }
  async remove(id: string) {
    await this.run("readwrite", (s) => s.delete(id));
  }
  async clear() {
    await this.run("readwrite", (s) => s.clear());
  }
}
