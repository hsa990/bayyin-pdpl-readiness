/* eslint-disable react-hooks/static-components -- this tree is rendered once to a file, so there is no component state to lose */
import { Document, Font, Link, Page, pdf, StyleSheet, Svg, Circle, Path, Text as PdfText, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { PROFILE_FIELDS } from "@/domain/schema";
import type { ReportModel } from "@/domain/report";
import type { Source } from "@/domain/sources";
import { tx as resolve, type Lang, type Text } from "@/domain/text";
import { getDictionary } from "@/i18n";
import { citation, formatDate } from "@/lib/format";
import { BRAND } from "@/lib/site";
import { summaryNumbers } from "./summary";

const C = {
  ink: "#0e1a1f", slate: "#4c5b61", line: "#dcdad0", paper: "#f6f5f1", emerald: "#0b7a5b", mint: "#8fd9be",
  amber: "#8f5206", amberSoft: "#fbedd3", red: "#b3261e", fog: "#b4c2c4",
};

let registered = false;
function registerFonts() {
  if (registered) return;
  registered = true;
  Font.register({
    family: "Plex",
    fonts: [
      { src: "/fonts/IBMPlexSansArabic-Regular.ttf", fontWeight: 400 },
      { src: "/fonts/IBMPlexSansArabic-SemiBold.ttf", fontWeight: 600 },
    ],
  });
  // Never split words: hyphenation would break the joining of Arabic letters.
  Font.registerHyphenationCallback((word) => [word]);
}

const styles = (rtl: boolean) => {
  const align = rtl ? ("right" as const) : ("left" as const);
  const row = rtl ? ("row-reverse" as const) : ("row" as const);
  return StyleSheet.create({
    page: { fontFamily: "Plex", fontSize: 9.5, lineHeight: 1.55, color: C.ink, paddingTop: 44, paddingBottom: 56, paddingHorizontal: 48 },
    cover: { fontFamily: "Plex", backgroundColor: C.ink, color: C.paper, padding: 48, lineHeight: 1.5 },
    text: { textAlign: align, direction: rtl ? "rtl" : "ltr" },
    row: { flexDirection: row },
    h2: { fontSize: 16, fontWeight: 600, marginTop: 20, marginBottom: 8, lineHeight: 1.4 },
    h3: { fontSize: 10.5, fontWeight: 600, marginTop: 8 },
    muted: { color: C.slate, fontSize: 8.5 },
    p: { marginBottom: 5 },
    item: { borderTopWidth: 0.75, borderTopColor: C.line, paddingVertical: 7 },
    footer: { position: "absolute", top: 802, left: 48, right: 48, color: C.slate, fontSize: 7.5 },
    cell: { paddingHorizontal: 4 },
  });
};

function ReportPdf({ model, lang, today }: { model: ReportModel; lang: Lang; today: string }) {
  const t = getDictionary(lang);
  const rtl = lang === "ar";
  const s = styles(rtl);
  const { profile } = model.state;
  // Short vowel marks are placed imprecisely by the PDF engine and are optional in Arabic, so they are left out.
  const clean = (v: string) => (rtl ? v.replace(/[\u064B-\u0652]/g, "") : v);
  const tx = (v: Text) => clean(resolve(v, lang));
  const sep = rtl ? "، " : ", ";

  const T = ({ children, style }: { children: string | number; style?: object | object[] }) => (
    <PdfText style={[s.text, ...(Array.isArray(style) ? style : style ? [style] : [])]}>{clean(String(children))}</PdfText>
  );
  const H2 = ({ children }: { children: string }) => <View minPresenceAhead={70}><T style={s.h2}>{children}</T></View>;
  const Pair = ({ label, children }: { label: string; children: string }) => (
    <View style={{ marginTop: 5 }} wrap={false}>
      <T style={s.muted}>{label}</T>
      <T>{children || t.common.none}</T>
    </View>
  );
  const Row = ({ cells, widths, head }: { cells: ReactNode[]; widths: number[]; head?: boolean }) => (
    <View
      wrap={false}
      style={[s.row, { borderTopWidth: head ? 0 : 0.75, borderTopColor: C.line, borderBottomWidth: head ? 1 : 0, borderBottomColor: C.slate, paddingVertical: 5, marginHorizontal: -4 }]}
    >
      {cells.map((cell, i) => (
        <View key={i} style={[s.cell, { width: `${widths[i]}%` }]}>
          {typeof cell === "string" ? <T style={head ? s.muted : undefined}>{cell}</T> : cell}
        </View>
      ))}
    </View>
  );
  const SourceItem = ({ source }: { source: Source }) => (
    <View style={s.item} wrap={false}>
      <T style={{ fontWeight: 600 }}>{tx(source.title)}</T>
      <T>{tx(source.version)}</T>
      <T style={s.muted}>
        {[
          t.sourceKind[source.kind],
          source.published ? `${t.report.published}: ${formatDate(source.published, lang)}` : "",
          `${t.report.checked}: ${formatDate(source.checked, lang)}`,
        ].filter(Boolean).join(rtl ? "؛ " : "; ")}
      </T>
      <Link src={source.url} style={{ color: C.emerald, fontSize: 8, textAlign: rtl ? "right" : "left" }}>{source.url}</Link>
    </View>
  );

  const w5 = [8, 36, 24, 18, 14];
  return (
    <Document title={`${t.report.docTitle} - ${tx(profile.name)}`} author={BRAND[lang]} language={lang} subject={t.report.disclosure}>
      <Page size="A4" style={s.cover}>
        <View style={{ flexGrow: 1, alignItems: rtl ? "flex-end" : "flex-start" }}>
          <Svg viewBox="0 0 28 20" style={{ width: 54, height: 38 }}>
            <Path d={rtl ? "M24 16 14 10 4 4" : "M4 16 14 10 24 4"} stroke={C.mint} strokeWidth={1.4} />
            <Circle cx={rtl ? 24 : 4} cy={16} r={2.5} fill={C.mint} />
            <Circle cx={14} cy={10} r={2.5} fill={C.mint} />
            <Circle cx={rtl ? 4 : 24} cy={4} r={3.3} fill={C.paper} />
          </Svg>
          <T style={{ fontSize: 13, marginTop: 10 }}>{BRAND[lang]}</T>
          <View style={{ marginTop: 150, width: "100%" }}>
            <T style={{ fontSize: 32, lineHeight: 1.3 }}>{t.report.docTitle}</T>
            <T style={{ fontSize: 16, marginTop: 14, color: C.mint }}>{tx(profile.name)}</T>
          </View>
          <View style={{ marginTop: 40, width: "100%" }}>
            {[
              [t.report.assessmentDate, formatDate(profile.assessmentDate, lang)],
              [t.report.reviewer, tx(profile.reviewer)],
              [t.report.generated, formatDate(today, lang)],
            ].map(([k, v]) => (
              <View key={k} style={{ marginBottom: 8 }}>
                <T style={{ color: C.fog, fontSize: 9 }}>{k!}</T>
                <T style={{ fontSize: 11 }}>{v!}</T>
              </View>
            ))}
          </View>
        </View>
        <T style={{ fontSize: 10, borderTopWidth: 1, borderTopColor: C.slate, paddingTop: 12 }}>{t.report.disclosure}</T>
        <T style={{ fontSize: 9, color: C.fog, marginTop: 5 }}>{t.report.limitationsText[0]!}</T>
      </Page>

      <Page size="A4" style={s.page}>
        <PdfText fixed style={[s.text, s.footer, { textAlign: rtl ? "right" : "left" }]}>{clean(`${t.common.synthetic}${sep}${tx(profile.name)}`)}</PdfText>
        <PdfText
          fixed
          style={[s.text, s.footer, { textAlign: rtl ? "left" : "right" }]}
          render={({ pageNumber, totalPages }) => t.report.page(pageNumber, totalPages)}
        />
        <T style={[s.h2, { marginTop: 0 }]}>{t.report.s.summary}</T>
        <T style={s.p}>{t.report.summaryText(summaryNumbers(model))}</T>
        <T style={s.muted}>{t.report.summaryNote}</T>

        <H2>{t.report.s.scope}</H2>
        <T>{[tx(profile.sector), `${t.org.employees}: ${profile.employees}`].filter(Boolean).join(sep)}</T>
        {PROFILE_FIELDS.map((f) => <Pair key={f} label={t.org.fields[f].label}>{tx(profile.fields[f])}</Pair>)}

        <H2>{t.report.s.methodology}</H2>
        {t.report.methodologyText.map((x) => <T key={x} style={s.p}>{x}</T>)}

        {model.findings.length === 0 && <H2>{t.report.s.findings}</H2>}
        {model.findings.length === 0 && <T>{t.report.noFindings}</T>}
        {model.findings.map(({ finding: f, question: q }, i) => (
          <View key={f.id} style={{ paddingBottom: 10 }}>
            {/* Title, requirement and observation stay together so no page ends on a bare heading. */}
            <View wrap={false}>
              {i === 0 && <T style={s.h2}>{t.report.s.findings}</T>}
              <View style={{ borderTopWidth: 0.75, borderTopColor: C.line, marginBottom: 9 }} />
              <T style={{ fontSize: 11.5, fontWeight: 600 }}>{`${f.id}  ${tx(f.title)}`}</T>
              <T style={{ fontSize: 8.5, color: f.priority === "high" ? C.red : C.amber }}>
                {`${t.findings.types[f.type]}${sep}${t.findings.f.priority}: ${t.priority[f.priority]}${sep}${t.findingStatus[f.status]}`}
              </T>
              <Pair label={t.report.requirement}>{`${q.id}: ${q.refs.map((r) => citation(r, lang)).join(rtl ? "؛ " : "; ")}`}</Pair>
            <Pair label={t.findings.f.observation}>{tx(f.observation)}</Pair>
            </View>
            {tx(f.evidenceNote) !== "" && <Pair label={t.findings.f.evidenceNote}>{tx(f.evidenceNote)}</Pair>}
            {tx(f.impact) !== "" && <Pair label={t.findings.f.impact}>{tx(f.impact)}</Pair>}
            <Pair label={t.findings.f.rationale}>{tx(f.rationale)}</Pair>
            <Pair label={t.report.recommendation}>{tx(f.recommendation)}</Pair>
            <Pair label={t.findings.f.owner}>{tx(f.owner)}</Pair>
          </View>
        ))}
        {model.closedFindings.length > 0 && <T style={s.h3}>{t.report.closed}</T>}
        {model.closedFindings.map((f) => <T key={f.id}>{`${f.id}  ${tx(f.title)}`}</T>)}

        <H2>{t.report.s.plan}</H2>
        {model.plan.length === 0 && <T>{t.report.noPlan}</T>}
        {model.plan.length > 0 && (
          <Row head widths={w5} cells={[t.report.cols.id, t.report.cols.action, t.report.cols.owner, t.report.cols.due, t.report.cols.status]} />
        )}
        {model.plan.map(({ action: a, overdue }) => (
          <Row
            key={a.id}
            widths={w5}
            cells={[
              a.id,
              <View key="a">
                <T>{tx(a.title)}</T>
                <T style={s.muted}>{`${a.findingId}${sep}${t.report.cols.priority}: ${t.priority[a.priority]}`}</T>
              </View>,
              tx(a.owner),
              <View key="d">
                <T style={overdue ? { color: C.red } : undefined}>{formatDate(a.dueDate, lang)}</T>
                {overdue ? <T style={{ color: C.red, fontSize: 8.5 }}>{t.remediation.overdue}</T> : null}
              </View>,
              t.actionStatus[a.status],
            ]}
          />
        ))}

        <H2>{t.report.s.unresolved}</H2>
        {model.unresolved.length === 0 && <T>{t.report.noUnresolved}</T>}
        {model.unresolved.map(({ question: q, status }) => (
          <Row key={q.id} widths={[12, 62, 26]} cells={[q.id, tx(q.question), t.status[status]]} />
        ))}

        <H2>{t.report.s.evidence}</H2>
        {model.evidence.length === 0 && <T>{t.report.noEvidence}</T>}
        {model.evidence.length > 0 && (
          <Row head widths={[32, 24, 22, 22]} cells={[t.report.cols.document, t.evidence.date, t.report.cols.questions, t.report.cols.status]} />
        )}
        {model.evidence.map(({ doc, questions }) => (
          <Row
            key={doc.id}
            widths={[32, 24, 22, 22]}
            cells={[
              tx(doc.title),
              <View key="d">
                <T>{formatDate(doc.documentDate, lang)}</T>
                <T style={s.muted}>{`${t.evidence.version} ${doc.version}`}</T>
              </View>,
              questions.join(sep) || t.common.none,
              t.docStatus[doc.status],
            ]}
          />
        ))}

        <H2>{t.report.s.sources}</H2>
        {model.sources.used.map((x) => <SourceItem key={x.id} source={x} />)}
        <T style={s.h3}>{t.report.otherSources}</T>
        {model.sources.listed.map((x) => <SourceItem key={x.id} source={x} />)}

        <H2>{t.report.s.limitations}</H2>
        {t.report.limitationsText.map((x) => <T key={x} style={s.p}>{x}</T>)}

      </Page>
    </Document>
  );
}

export async function renderReport(model: ReportModel, lang: Lang, today: string): Promise<Blob> {
  registerFonts();
  return pdf(<ReportPdf model={model} lang={lang} today={today} />).toBlob();
}
