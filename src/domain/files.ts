/** Rules for local demonstration files. Files stay in this browser and are never executed or rendered as HTML. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_FILES = 10;
export const ACCEPT = ".pdf,.png,.jpg,.jpeg,.txt,.csv";

const TYPES: Record<string, { mime: string; magic?: number[] }> = {
  pdf: { mime: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46] },
  png: { mime: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  jpg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  jpeg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  txt: { mime: "text/plain" },
  csv: { mime: "text/csv" },
};

export type FileError = "type" | "size" | "empty" | "content";

/** Drops paths, control and bidi-override characters, and anything outside a small safe set. */
export function safeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  const ext = dot > 0 ? base.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  const stem = (dot > 0 ? base.slice(0, dot) : base)
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N} _()-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${stem || "file"}${ext ? `.${ext}` : ""}`;
}

export async function checkFile(
  file: File,
): Promise<{ ok: true; name: string; type: string } | { ok: false; error: FileError }> {
  const name = safeFilename(file.name);
  const rule = TYPES[name.split(".").pop() ?? ""];
  if (!rule) return { ok: false, error: "type" };
  if (file.size === 0) return { ok: false, error: "empty" };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "size" };
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  // The extension is only a claim. Binary types must carry their signature, text types must not contain NUL.
  const matches = rule.magic ? rule.magic.every((b, i) => head[i] === b) : !head.includes(0);
  if (!matches) return { ok: false, error: "content" };
  // The type stored is ours, not the one the browser reported.
  return { ok: true, name, type: rule.mime };
}
