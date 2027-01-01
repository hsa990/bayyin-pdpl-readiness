"use client";

import { useEffect, useRef } from "react";
import type { RecordFace, StormData } from "./film/storm-data";

/** Where no live scene runs, the three pages are drawn again with the visitor's change, by the code that draws them for the scene. */
export function RecordPages({ data, face }: { data: StormData; face: RecordFace }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false;
    void import("./film/storm-papers").then(({ claimPage, procedurePage, slipPage, whole }) => {
      if (gone || !host.current) return;
      const css = getComputedStyle(document.body);
      const fonts = { display: css.getPropertyValue("--font-readex").trim(), text: css.getPropertyValue("--font-plex").trim() };
      const lead = { lang: data.lang, large: host.current.firstElementChild!.clientWidth < 230 };
      const pages = [claimPage(face, lead, fonts), procedurePage(face, data, lead, fonts), slipPage(face, lead, fonts)];
      [...host.current.children].forEach((place, i) => place.replaceChildren(whole(pages[i]!)));
    }).catch(() => {});
    return () => {
      gone = true;
    };
  }, [data, face]);
  return <div ref={host} aria-hidden className="record-pages record-grid" data-kind={face.kind}><i /><i /><i /></div>;
}
