"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ACTION_STATUSES, type Action, type ActionStatus } from "@/domain/schema";
import { canConfirm, isOverdue } from "@/domain/status";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { useStore } from "@/store/assessment";
import { Badge, PRIORITY_TONE } from "../ui/badge";
import { Button } from "../ui/button";
import { ConfirmDialog } from "../ui/dialog";
import { Choice } from "../ui/field";
import { toast } from "../ui/toast";
import { ActionForm } from "./action-form";
import { useAssessment, useToday } from "./hooks";
import { Page, PageHead } from "./shell";

type Handlers = { onConfirm: (a: Action) => void; onEdit: (a: Action) => void; onDelete: (a: Action) => void };

function StatusControl({ action, onConfirm }: { action: Action; onConfirm: Handlers["onConfirm"] }) {
  const { lang, t, tx } = useLang();
  const setStatus = useStore((s) => s.setActionStatus);
  if (action.status === "done")
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex flex-col items-start gap-1">
          <Badge tone="good">{t.actionStatus.done}</Badge>
          <span className="text-sm text-slate">{t.remediation.confirmed} {formatDate(action.confirmedAt!, lang)}</span>
        </span>
        <Button variant="quiet" small aria-label={`${t.remediation.reopen} ${action.id}`} onClick={() => setStatus(action.id, "doing")}>
          {t.remediation.reopen}
        </Button>
      </div>
    );
  return (
    <div className="flex flex-col items-start gap-2">
      <select
        aria-label={`${t.remediation.f.status}: ${tx(action.title)}`}
        className="field min-h-10 py-1.5"
        value={action.status}
        onChange={(e) => setStatus(action.id, e.target.value as Exclude<ActionStatus, "done">)}
      >
        {ACTION_STATUSES.filter((s) => s !== "done").map((s) => <option key={s} value={s}>{t.actionStatus[s]}</option>)}
      </select>
      {action.status === "review" && (
        <Button small aria-label={`${t.remediation.confirm} ${action.id}`} onClick={() => onConfirm(action)}>{t.remediation.confirm}</Button>
      )}
    </div>
  );
}

function Due({ action, today }: { action: Action; today: string }) {
  const { lang, t } = useLang();
  const late = isOverdue(action, today);
  return (
    <span className={cn(late && "font-medium text-red")}>
      {formatDate(action.dueDate, lang)}
      {late && <span className="block text-sm">{t.remediation.overdue}</span>}
    </span>
  );
}

function RowActions({ action, onEdit, onDelete }: { action: Action } & Pick<Handlers, "onEdit" | "onDelete">) {
  const { t } = useLang();
  return (
    <span className="flex gap-3">
      <Button variant="quiet" small aria-label={`${t.common.edit} ${action.id}`} onClick={() => onEdit(action)}>{t.common.edit}</Button>
      <Button variant="quiet" small className="text-red" aria-label={`${t.common.delete} ${action.id}`} onClick={() => onDelete(action)}>{t.common.delete}</Button>
    </span>
  );
}

export function Remediation() {
  const { lang, t, tx } = useLang();
  const state = useAssessment();
  const today = useToday();
  const requested = useSearchParams().get("a");
  const confirm = useStore((s) => s.confirmAction);
  const remove = useStore((s) => s.deleteAction);
  const [view, setView] = useState<"list" | "board">("list");
  const [late, setLate] = useState(false);
  const [form, setForm] = useState<{ initial: Partial<Action>; confirming?: boolean } | null>(null);
  const [deleting, setDeleting] = useState<Action | null>(null);

  useEffect(() => {
    if (requested) document.getElementById(requested)?.scrollIntoView({ block: "center" });
  }, [requested]);

  const actions = state.actions
    .filter((a) => !late || isOverdue(a, today))
    .sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || a.dueDate.localeCompare(b.dueDate));

  const handlers: Handlers = {
    onConfirm: (a) => {
      if (!canConfirm(a)) return setForm({ initial: a, confirming: true });
      if (confirm(a.id)) toast(t.remediation.confirmToast);
    },
    onEdit: (a) => setForm({ initial: a }),
    onDelete: setDeleting,
  };
  const finding = (a: Action) => state.findings.find((f) => f.id === a.findingId);
  const closure = (a: Action) => {
    const docs = a.closureEvidenceIds.flatMap((id) => state.evidence.find((e) => e.id === id) ?? []);
    return [tx(a.closureNote), ...docs.map((d) => tx(d.title))].filter(Boolean).join(lang === "ar" ? "؛ " : "; ");
  };
  const link = "underline decoration-line-strong underline-offset-4 hover:decoration-ink";

  return (
    <Page>
      <PageHead
        title={t.remediation.title}
        body={t.remediation.body}
        action={
          <Button disabled={state.findings.length === 0} onClick={() => setForm({ initial: {} })}>
            <Plus size={18} aria-hidden />
            {t.remediation.new}
          </Button>
        }
      />
      {state.findings.length === 0 && <p className="mb-6 text-slate">{t.remediation.noFindings}</p>}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Choice
          legend={t.remediation.view}
          hideLegend
          name="view"
          value={view}
          options={[{ value: "list", label: t.remediation.list }, { value: "board", label: t.remediation.board }]}
          onChange={setView}
        />
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
          <input type="checkbox" className="size-4.5 accent-emerald" checked={late} onChange={(e) => setLate(e.target.checked)} />
          {t.remediation.onlyOverdue}
        </label>
      </div>

      {actions.length === 0 && <p className="text-slate">{late ? t.dashboard.attentionEmpty : t.remediation.empty}</p>}

      {view === "list" && actions.length > 0 && (
        <table className="block w-full md:table">
          <thead className="sr-only md:not-sr-only md:table-header-group">
            <tr className="text-sm text-slate">
              {[t.remediation.f.title, t.remediation.f.owner, t.remediation.f.due, t.remediation.f.priority, t.remediation.f.status].map((h) => (
                <th key={h} scope="col" className="border-b border-line-strong py-2 pe-6 text-start font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="block md:table-row-group">
            {actions.map((a) => (
              <tr
                key={a.id}
                id={a.id}
                className={cn("block scroll-mt-24 space-y-2 border-b border-line py-4 align-top md:table-row [&>*]:md:py-4 [&>*]:md:pe-6", a.id === requested && "bg-emerald-soft")}
              >
                <th scope="row" className="block text-start font-normal md:table-cell md:w-[42%]">
                  <span dir="auto" className="font-medium">{tx(a.title)}</span>
                  <Link href={`/${lang}/demo/findings?f=${a.findingId}`} className={cn("mt-1 block text-sm text-slate", link)}>
                    <bdi>{a.findingId}</bdi> {finding(a) && <span dir="auto">{tx(finding(a)!.title)}</span>}
                  </Link>
                  {closure(a) && (
                    <span className="mt-1.5 block text-sm">
                      <span className="text-slate">{t.remediation.f.closure}: </span>
                      <span dir="auto">{closure(a)}</span>
                    </span>
                  )}
                  <span className="mt-1 block"><RowActions action={a} {...handlers} /></span>
                </th>
                <td dir="auto" className="block text-[0.9375rem] md:table-cell">{tx(a.owner)}</td>
                <td className="block whitespace-nowrap text-[0.9375rem] md:table-cell"><Due action={a} today={today} /></td>
                <td className="block md:table-cell"><Badge tone={PRIORITY_TONE[a.priority]}>{t.priority[a.priority]}</Badge></td>
                <td className="block md:table-cell md:w-52"><StatusControl action={a} onConfirm={handlers.onConfirm} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {view === "board" && actions.length > 0 && (
        <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 xl:grid-cols-4">
          {ACTION_STATUSES.map((s) => {
            const items = actions.filter((a) => a.status === s);
            return (
              <section key={s}>
                <h2 className="flex items-baseline justify-between border-b border-line-strong pb-2 font-medium">
                  {t.actionStatus[s]}
                  <span className="text-slate">{items.length}</span>
                </h2>
                {items.length === 0 && <p className="py-4 text-sm text-slate">{t.remediation.emptyColumn}</p>}
                <ul className="mt-3 space-y-3">
                  {items.map((a) => (
                    <li key={a.id} className="space-y-3 rounded-md border border-line bg-white p-4 text-[0.9375rem]">
                      <h3 dir="auto" className="font-medium">{tx(a.title)}</h3>
                      <p dir="auto" className="text-sm text-slate">{tx(a.owner)}</p>
                      <div className="flex items-start justify-between gap-3">
                        <Due action={a} today={today} />
                        <Badge tone={PRIORITY_TONE[a.priority]}>{t.priority[a.priority]}</Badge>
                      </div>
                      <StatusControl action={a} onConfirm={handlers.onConfirm} />
                      <RowActions action={a} {...handlers} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {form && <ActionForm {...form} onClose={() => setForm(null)} />}
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t.remediation.deleteTitle(deleting?.id ?? "")}
        body={t.remediation.deleteBody}
        confirm={t.common.delete}
        onConfirm={() => {
          if (deleting) remove(deleting.id);
          toast(t.remediation.deleted);
        }}
      />
    </Page>
  );
}
