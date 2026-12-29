"use client";

import { useState } from "react";
import { PROFILE_FIELDS, type Profile, type ProfileField } from "@/domain/schema";
import { isBlank } from "@/domain/status";
import { useLang } from "@/i18n/provider";
import { useStore } from "@/store/assessment";
import { Field } from "../ui/field";
import { useAssessment } from "./hooks";
import { Page, PageHead } from "./shell";

const PROCESSING: ProfileField[] = ["activities", "dataCategories", "individuals", "purposes", "systems", "storage"];

export function Organization() {
  const { t, tx } = useLang();
  const { profile } = useAssessment();
  const update = useStore((s) => s.updateProfile);
  // Numbers and dates can be mid-edit and invalid, so the raw input lives here and only valid values are stored.
  const [employees, setEmployees] = useState(String(profile.employees));
  const [date, setDate] = useState(profile.assessmentDate);
  const count = Number(employees);
  const validCount = Number.isInteger(count) && count >= 1 && count <= 1_000_000;

  const area = (key: ProfileField) => (
    <Field key={key} label={t.org.fields[key].label} hint={t.org.fields[key].hint}>
      {(p) => (
        <textarea
          {...p}
          dir="auto"
          className="field"
          maxLength={4000}
          value={tx(profile.fields[key])}
          onChange={(e) => update({ fields: { ...profile.fields, [key]: e.target.value } })}
        />
      )}
    </Field>
  );
  const line = (key: "name" | "sector" | "reviewer", label: string, error?: string) => (
    <Field label={label} error={error && isBlank(profile[key]) ? error : undefined}>
      {(p) => (
        <input
          {...p}
          dir="auto"
          className="field"
          maxLength={300}
          value={tx(profile[key])}
          onChange={(e) => update({ [key]: e.target.value } as Partial<Profile>)}
        />
      )}
    </Field>
  );

  return (
    <Page>
      <PageHead title={t.org.title} body={`${t.org.body} ${t.org.saved}`} />
      <form onSubmit={(e) => e.preventDefault()} className="max-w-5xl space-y-12">
        <section>
          <h2 className="heading border-b border-line-strong pb-2 text-xl">{t.org.basics}</h2>
          <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {line("name", t.org.name, t.org.nameError)}
            {line("sector", t.org.sector)}
            <Field label={t.org.employees} error={!validCount && t.org.employeesError}>
              {(p) => (
                <input
                  {...p}
                  className="field"
                  inputMode="numeric"
                  value={employees}
                  onChange={(e) => {
                    setEmployees(e.target.value);
                    const n = Number(e.target.value);
                    if (Number.isInteger(n) && n >= 1 && n <= 1_000_000) update({ employees: n });
                  }}
                />
              )}
            </Field>
            <Field label={t.org.date} error={!date && t.org.dateError}>
              {(p) => (
                <input
                  {...p}
                  type="date"
                  className="field"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) update({ assessmentDate: e.target.value });
                  }}
                />
              )}
            </Field>
            {line("reviewer", t.org.reviewer)}
          </div>
        </section>
        <section>
          <h2 className="heading border-b border-line-strong pb-2 text-xl">{t.org.processing}</h2>
          <div className="mt-5 grid gap-x-8 gap-y-7 md:grid-cols-2">{PROCESSING.map(area)}</div>
        </section>
        <section>
          <h2 className="heading border-b border-line-strong pb-2 text-xl">{t.org.boundaries}</h2>
          <div className="mt-5 grid gap-x-8 gap-y-7 md:grid-cols-2">
            {PROFILE_FIELDS.filter((f) => !PROCESSING.includes(f)).map(area)}
          </div>
        </section>
      </form>
    </Page>
  );
}
