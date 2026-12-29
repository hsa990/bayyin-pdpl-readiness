"use client";

import { useState } from "react";
import type { AssessmentState } from "@/domain/schema";
import { toDay } from "@/domain/status";
import { tx, type Lang, type Text } from "@/domain/text";
import { useStore } from "@/store/assessment";

/** Only used under <Gate>, which renders nothing until the state exists. */
export function useAssessment(): AssessmentState {
  const state = useStore((s) => s.state);
  if (!state) throw new Error("useAssessment must be used inside Gate");
  return state;
}

export const useToday = () => useState(() => toDay(new Date()))[0];

/** Keeps both translations of seeded text when the visitor saved a form without changing that field. */
export const keep = (original: Text | undefined, value: string, lang: Lang): Text =>
  original !== undefined && tx(original, lang) === value ? original : value.trim();
