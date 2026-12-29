"use client";

import { createContext, useContext, type ReactNode } from "react";
import { Direction } from "radix-ui";
import { tx, type Lang, type Text } from "@/domain/text";
import { dirOf } from "@/lib/site";
import { getDictionary } from ".";

const LangContext = createContext<Lang>("en");

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <LangContext value={lang}>
      <Direction.Provider dir={dirOf(lang)}>{children}</Direction.Provider>
    </LangContext>
  );
}

export function useLang() {
  const lang = useContext(LangContext);
  return { lang, t: getDictionary(lang), tx: (value: Text) => tx(value, lang) };
}
