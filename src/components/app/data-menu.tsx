"use client";

import { Database, Download, RotateCcw, Upload } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { MAX_IMPORT_BYTES, serialize, type ImportError } from "@/domain/io";
import { toDay } from "@/domain/status";
import { useLang } from "@/i18n/provider";
import { download } from "@/lib/download";
import { useStore } from "@/store/assessment";
import { ConfirmDialog, Dialog } from "../ui/dialog";
import { toast } from "../ui/toast";

function Row({ icon, title, body, onClick }: { icon: ReactNode; title: string; body: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-4 rounded-md border border-line bg-white p-4 text-start transition-colors hover:border-ink"
    >
      <span className="mt-0.5 text-emerald">{icon}</span>
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-slate">{body}</span>
      </span>
    </button>
  );
}

export function DataMenu() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<{ code: ImportError; detail?: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const reset = useStore((s) => s.reset);
  const importJson = useStore((s) => s.importJson);

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) return setError({ code: "too-large" });
    const result = await importJson(await file.text());
    if (!result.ok) return setError({ code: result.error, detail: result.detail });
    setOpen(false);
    toast(t.app.importDone);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-[0.9375rem] hover:bg-wash sm:px-3"
      >
        <Database size={17} aria-hidden />
        <span className="max-sm:sr-only">{t.app.data}</span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t.app.storage} description={t.app.storageBody}>
        <div className="space-y-3">
          <Row
            icon={<Download size={19} aria-hidden />}
            title={t.app.export}
            body={t.app.exportBody}
            onClick={() => {
              const state = useStore.getState().state;
              if (state)
                download(new Blob([serialize(state)], { type: "application/json" }), `bayyin-assessment-${toDay(new Date())}.json`);
            }}
          />
          <Row
            icon={<Upload size={19} aria-hidden />}
            title={t.app.import}
            body={t.app.importBody}
            onClick={() => input.current?.click()}
          />
          <input
            ref={input}
            type="file"
            accept="application/json,.json"
            aria-label={t.app.import}
            className="hidden"
            onChange={(e) => {
              void onImport(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div role="alert">
            {error && (
              <p className="rounded-md bg-red-soft px-4 py-3 text-sm text-red">
                {t.app.importErrors[error.code]}
                {error.detail && (
                  <>
                    {" "}
                    {t.app.importAt} <bdi className="font-medium">{error.detail}</bdi>
                  </>
                )}
              </p>
            )}
          </div>
          <Row
            icon={<RotateCcw size={19} aria-hidden />}
            title={t.app.reset}
            body={t.app.resetBody}
            onClick={() => {
              setOpen(false);
              setConfirming(true);
            }}
          />
        </div>
      </Dialog>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t.app.resetTitle}
        body={t.app.resetBody}
        confirm={t.app.resetConfirm}
        onConfirm={async () => {
          await reset();
          toast(t.app.resetDone);
        }}
      />
    </>
  );
}
