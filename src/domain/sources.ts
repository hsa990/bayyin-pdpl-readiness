import type { Localized } from "./text";

/** Law and regulation bind. Guidance and drafts never do, and the app never treats them as if they did. */
export type SourceKind = "law" | "regulation" | "rules" | "guidance" | "draft";
export type Verification = "verified" | "needs-verification";

export type Source = {
  id: SourceId;
  kind: SourceKind;
  title: Localized;
  short: Localized;
  issuer: Localized;
  url: string;
  urlLabel: string;
  version: Localized;
  published: string | null;
  checked: string;
  verification: Verification;
  note: Localized;
  translationUrl?: string;
};

export type SourceId =
  | "pdpl"
  | "ir"
  | "transfer"
  | "draft-ir-2026"
  | "dpo-rules"
  | "register-rules"
  | "breach-guide";

export const DATE_CHECKED = "2026-12-29";

export const SOURCES: Record<SourceId, Source> = {
  pdpl: {
    id: "pdpl",
    kind: "law",
    title: { en: "Personal Data Protection Law", ar: "نظام حماية البيانات الشخصية" },
    short: { en: "PDPL", ar: "النظام" },
    issuer: {
      en: "Bureau of Experts at the Council of Ministers",
      ar: "هيئة الخبراء بمجلس الوزراء",
    },
    url: "https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/b7cfae89-828e-4994-b167-adaa00e37188/1",
    urlLabel: "laws.boe.gov.sa",
    version: {
      en: "Royal Decree M/19 (9/2/1443H), as amended by Royal Decree M/148 (5/9/1444H)",
      ar: "المرسوم الملكي رقم (م/19) وتاريخ 9/2/1443هـ، المعدل بالمرسوم الملكي رقم (م/148) وتاريخ 5/9/1444هـ",
    },
    published: "2021-09-24",
    checked: DATE_CHECKED,
    verification: "verified",
    note: {
      en: "The Arabic text was read article by article, including the amendments shown beneath each amended article. The amended wording is what the mappings follow.",
      ar: "قُرئ النص العربي مادةً مادة، بما في ذلك التعديلات الواردة أسفل كل مادة معدّلة، والربط هنا مبني على النص بعد التعديل.",
    },
  },
  ir: {
    id: "ir",
    kind: "regulation",
    title: {
      en: "Implementing Regulation of the Personal Data Protection Law",
      ar: "اللائحة التنفيذية لنظام حماية البيانات الشخصية",
    },
    short: { en: "Implementing Regulation", ar: "اللائحة التنفيذية" },
    issuer: {
      en: "Saudi Data and AI Authority (SDAIA), in the Official Gazette",
      ar: "الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا)، جريدة أم القرى",
    },
    url: "https://www.uqn.gov.sa/details?p=23595",
    urlLabel: "uqn.gov.sa",
    version: {
      en: "Administrative Decision 1516 (19/2/1445H)",
      ar: "القرار الإداري رقم (1516) وتاريخ 19/2/1445هـ",
    },
    published: "2023-09-07",
    checked: DATE_CHECKED,
    verification: "verified",
    translationUrl:
      "https://cmsgosi.gosi.gov.sa/sites/en/StatisticsAndData/Documents/PersonalDataSDAIAEN.pdf",
    note: {
      en: "The Arabic Gazette text controls. The English translation hosted by GOSI was used to check wording. Its second part, on transfers, predates the 2024 transfer regulation and was not used.",
      ar: "النص العربي المنشور في الجريدة الرسمية هو المعتمد. استُعين بالترجمة الإنجليزية المنشورة لدى التأمينات الاجتماعية لمراجعة الصياغة، ولم يُستخدم جزؤها الثاني المتعلق بالنقل لأنه سابق للائحة النقل الصادرة عام 2024.",
    },
  },
  transfer: {
    id: "transfer",
    kind: "regulation",
    title: {
      en: "Regulation on Personal Data Transfer outside the Kingdom",
      ar: "لائحة نقل البيانات الشخصية إلى خارج المملكة",
    },
    short: { en: "Transfer Regulation", ar: "لائحة النقل" },
    issuer: {
      en: "Saudi Data and AI Authority (SDAIA), in the Official Gazette",
      ar: "الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا)، جريدة أم القرى",
    },
    url: "https://www.uqn.gov.sa/details?p=25412",
    urlLabel: "uqn.gov.sa",
    version: { en: "Decision 1840 (27/2/1446H)", ar: "القرار رقم (1840) وتاريخ 27/2/1446هـ" },
    published: "2024-09-01",
    checked: DATE_CHECKED,
    verification: "verified",
    note: {
      en: "This is the 2024 text. Article numbers differ from the 2023 version that still circulates in some translations.",
      ar: "هذا هو نص عام 2024. تختلف أرقام مواده عن نسخة 2023 التي ما زالت متداولة في بعض الترجمات.",
    },
  },
  "draft-ir-2026": {
    id: "draft-ir-2026",
    kind: "draft",
    title: {
      en: "Draft amendments to the Implementing Regulation (second draft)",
      ar: "مشروع تعديلات اللائحة التنفيذية (المسودة الثانية)",
    },
    short: { en: "2026 draft", ar: "مسودة 2026" },
    issuer: { en: "SDAIA, on the Istitlaa consultation platform", ar: "سدايا، منصة استطلاع" },
    url: "https://istitlaa.scbc.gov.sa/ar/Transportation/NDMO/IRofPDPLAmendments2/Pages/default.aspx",
    urlLabel: "istitlaa.scbc.gov.sa",
    version: { en: "Consultation draft, 2026", ar: "مسودة استطلاع، 2026" },
    published: null,
    checked: DATE_CHECKED,
    verification: "verified",
    note: {
      en: "Not in force and not used in any mapping. No adoption notice was found on the date checked. If adopted, it would take effect 60 days after Gazette publication and would change several mapped articles, including breach notification, storage within the Kingdom and registration.",
      ar: "غير نافذ ولم يُستخدم في أي ربط. لم يُعثر على ما يفيد باعتماده حتى تاريخ التحقق. وإذا اعتُمد فسيُعمل به بعد 60 يوماً من نشره في الجريدة الرسمية، وسيغيّر عدداً من المواد المرتبطة هنا، ومنها الإشعار عن التسرب والتخزين داخل المملكة والتسجيل.",
    },
  },
  "dpo-rules": {
    id: "dpo-rules",
    kind: "rules",
    title: {
      en: "Rules for Appointing a Personal Data Protection Officer",
      ar: "قواعد تعيين مسؤول حماية البيانات الشخصية",
    },
    short: { en: "DPO rules", ar: "قواعد التعيين" },
    issuer: { en: "SDAIA", ar: "سدايا" },
    url: "https://sdaia.gov.sa/en/SDAIA/about/Documents/RulesforAppointingPersonalDataProtectionOfficer.pdf",
    urlLabel: "sdaia.gov.sa",
    version: { en: "Not confirmed", ar: "غير مؤكد" },
    published: null,
    checked: DATE_CHECKED,
    verification: "needs-verification",
    note: {
      en: "The official file could not be opened for this review, so nothing here relies on it. DPO questions rest on Article 32 of the Implementing Regulation only.",
      ar: "تعذّر فتح الملف الرسمي أثناء هذه المراجعة، لذا لا يعتمد عليه أي محتوى هنا. وتستند أسئلة مسؤول الحماية إلى المادة (32) من اللائحة التنفيذية فقط.",
    },
  },
  "register-rules": {
    id: "register-rules",
    kind: "rules",
    title: {
      en: "Rules Governing the National Register of Controllers",
      ar: "القواعد المنظمة للسجل الوطني لجهات التحكم",
    },
    short: { en: "Register rules", ar: "قواعد السجل" },
    issuer: { en: "SDAIA", ar: "سدايا" },
    url: "https://dgp.sdaia.gov.sa/",
    urlLabel: "dgp.sdaia.gov.sa",
    version: { en: "Not confirmed", ar: "غير مؤكد" },
    published: null,
    checked: DATE_CHECKED,
    verification: "needs-verification",
    note: {
      en: "The rules that decide who must register were not read in an official copy. The related question is marked Needs legal verification and cannot reach a supported result.",
      ar: "لم تُقرأ القواعد التي تحدد الملزمين بالتسجيل من نسخة رسمية، لذا وُسم السؤال المرتبط بها بأنه بحاجة إلى تحقق نظامي ولا يمكن أن يصل إلى نتيجة مدعومة.",
    },
  },
  "breach-guide": {
    id: "breach-guide",
    kind: "guidance",
    title: {
      en: "Personal Data Breach Incidents procedural guide",
      ar: "الدليل الإجرائي لحوادث تسرب البيانات الشخصية",
    },
    short: { en: "Breach guide", ar: "دليل التسرب" },
    issuer: { en: "SDAIA", ar: "سدايا" },
    url: "https://sdaia.gov.sa/en/SDAIA/about/Documents/PersonalDataBreachIncidents.pdf",
    urlLabel: "sdaia.gov.sa",
    version: { en: "Not confirmed", ar: "غير مؤكد" },
    published: null,
    checked: DATE_CHECKED,
    verification: "needs-verification",
    note: {
      en: "Guidance, not legislation. Listed so readers can find it. The official file could not be opened for this review and no mapping relies on it.",
      ar: "دليل إرشادي وليس نصاً نظامياً، وأُدرج ليسهل الوصول إليه. تعذّر فتح الملف الرسمي أثناء هذه المراجعة ولا يعتمد عليه أي ربط.",
    },
  },
};

export const SOURCE_LIST = Object.values(SOURCES);
