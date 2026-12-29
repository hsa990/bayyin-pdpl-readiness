"use client";

import { X } from "lucide-react";
import { Dialog as Radix } from "radix-ui";
import { useRef, type ReactNode } from "react";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { Button } from "./button";

/** Dialogs here open from state, not from a Radix trigger, so the element to return focus to is remembered by hand. */
function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      opener.current = document.activeElement as HTMLElement | null;
    },
    onCloseAutoFocus: (e: Event) => {
      e.preventDefault();
      if (opener.current?.isConnected) opener.current.focus();
    },
  };
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  side = false,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** Opens from the inline end, for reading a record without losing the list behind it. */
  side?: boolean;
}) {
  const { t } = useLang();
  const focus = useReturnFocus();
  return (
    <Radix.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className="fade fixed inset-0 z-40 bg-ink/45" />
        <Radix.Content
          {...focus}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn(
            "fixed z-50 flex flex-col bg-sheet shadow-2xl",
            side
              ? "slide inset-y-0 end-0 w-full max-w-2xl"
              : "rise inset-x-0 bottom-0 mx-auto max-h-[92dvh] w-full max-w-2xl rounded-t-lg sm:bottom-auto sm:top-[6dvh] sm:max-h-[88dvh] sm:rounded-lg",
          )}
        >
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-7">
            <div>
              <Radix.Title className="heading text-xl">{title}</Radix.Title>
              {description && (
                <Radix.Description className="mt-1.5 text-sm text-slate">{description}</Radix.Description>
              )}
            </div>
            <Radix.Close
              aria-label={t.common.close}
              className="-me-2 grid size-11 shrink-0 place-items-center rounded-md hover:bg-wash"
            >
              <X size={20} aria-hidden />
            </Radix.Close>
          </header>
          {children && <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">{children}</div>}
          {footer && (
            <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-5 py-4 sm:px-7">
              {footer}
            </footer>
          )}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body: string;
  confirm: string;
}) {
  const { t } = useLang();
  const focus = useReturnFocus();
  return (
    <Radix.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className="fade fixed inset-0 z-40 bg-ink/45" />
        <Radix.Content
          {...focus}
          role="alertdialog"
          className="rise fixed inset-x-4 top-[20dvh] z-50 mx-auto max-w-md rounded-lg bg-sheet p-6 shadow-2xl"
        >
          <Radix.Title className="heading text-xl">{title}</Radix.Title>
          <Radix.Description className="mt-2 text-slate">{body}</Radix.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="secondary" onClick={onClose}>
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                onConfirm();
                onClose();
              }}
            >
              {confirm}
            </Button>
          </div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
