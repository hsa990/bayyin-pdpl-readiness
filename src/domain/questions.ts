import type { SourceId, Verification } from "./sources";
import type { Localized } from "./text";

export type TopicId =
  | "governance"
  | "basis"
  | "transparency"
  | "data"
  | "rights"
  | "processors"
  | "transfers"
  | "security";

export const TOPICS: { id: TopicId; title: Localized }[] = [
  { id: "governance", title: { en: "Governance and records", ar: "الحوكمة والسجلات" } },
  { id: "basis", title: { en: "Legal basis and consent", ar: "المسوغ النظامي والموافقة" } },
  { id: "transparency", title: { en: "Transparency", ar: "الشفافية" } },
  { id: "data", title: { en: "Data quality and retention", ar: "جودة البيانات والاحتفاظ بها" } },
  { id: "rights", title: { en: "Individual rights", ar: "حقوق أصحاب البيانات" } },
  { id: "processors", title: { en: "Service providers", ar: "جهات المعالجة" } },
  { id: "transfers", title: { en: "Transfers abroad", ar: "النقل خارج المملكة" } },
  { id: "security", title: { en: "Security, breaches and risk", ar: "الأمن والتسرب والمخاطر" } },
];

export type LegalRef = {
  source: SourceId;
  article?: number;
  /** Paragraphs as numbered in the source, e.g. "1(b), 3". */
  paragraphs?: string;
};

/** A question and the single requirement it is mapped to. */
export type Question = {
  id: string;
  topic: TopicId;
  question: Localized;
  why: Localized;
  refs: LegalRef[];
  /** Our own concise paraphrase. Never a quotation. */
  paraphrase: Localized;
  applicability: Localized;
  verification: Verification;
  /** Project recommendation. Not a legal requirement and labelled as such wherever shown. */
  practice: Localized;
  evidenceHint: Localized;
};

export const QUESTIONS: Question[] = [
  {
    id: "GOV-01",
    topic: "governance",
    question: {
      en: "Do you keep a written, up-to-date record of every activity that uses personal data?",
      ar: "هل لديكم سجل مكتوب ومحدّث لجميع أنشطة معالجة البيانات الشخصية؟",
    },
    why: {
      en: "Every other answer depends on knowing what data you hold, why you hold it and who receives it.",
      ar: "تعتمد بقية الإجابات على معرفة البيانات التي تحتفظون بها، والغرض منها، ومن يطّلع عليها.",
    },
    refs: [
      { source: "pdpl", article: 31 },
      { source: "ir", article: 33, paragraphs: "1–5" },
    ],
    paraphrase: {
      en: "Controllers keep a written and accurate record of processing activities during the processing and for five years after it ends. The minimum contents include purposes, categories of data and people, retention periods where possible, recipients and transfers outside the Kingdom.",
      ar: "تحتفظ جهة التحكم بسجل مكتوب ودقيق لأنشطة المعالجة طوال مدة المعالجة ولخمس سنوات بعد انتهائها. ويشمل حده الأدنى الأغراض، وفئات البيانات وأصحابها، ومدد الاحتفاظ ما أمكن، والجهات المفصح لها، وعمليات النقل خارج المملكة.",
    },
    applicability: {
      en: "Applies to controllers. Namaa Commerce decides why and how customer, employee and supplier data is used, so it acts as a controller.",
      ar: "ينطبق على جهات التحكم. تحدد شركة نماء للتجارة أغراض استخدام بيانات العملاء والموظفين والموردين وكيفيته، فهي جهة تحكم.",
    },
    verification: "verified",
    practice: {
      en: "Give each record an owner and review it whenever a system or provider changes.",
      ar: "عيّنوا مسؤولًا لكل سجل، وراجعوه عند تغيّر أي نظام أو مزود خدمة.",
    },
    evidenceHint: {
      en: "Processing inventory or record of processing activities",
      ar: "سجل أنشطة المعالجة أو جرد عمليات المعالجة",
    },
  },
  {
    id: "GOV-02",
    topic: "governance",
    question: {
      en: "Have you documented whether you must appoint a data protection officer, and who is responsible for privacy day to day?",
      ar: "هل وثّقتم ما إذا كان تعيين مسؤول حماية البيانات الشخصية لازمًا، ومن يتولى مسؤولية الخصوصية في العمل اليومي؟",
    },
    why: {
      en: "The duty depends on what the organization does. An undocumented assumption is hard to defend later.",
      ar: "يتوقف الالتزام على طبيعة نشاط المنشأة، ويصعب لاحقًا تبرير افتراض غير موثق.",
    },
    refs: [
      { source: "pdpl", article: 30, paragraphs: "2" },
      { source: "ir", article: 32, paragraphs: "1, 3" },
    ],
    paraphrase: {
      en: "A data protection officer is required in three cases: a public entity processing personal data at scale, core activities that need regular and systematic monitoring of individuals, or core activities based on sensitive data.",
      ar: "يلزم تعيين مسؤول حماية البيانات الشخصية في ثلاث حالات: الجهة العامة التي تعالج بيانات على نطاق واسع، أو قيام الأنشطة الأساسية على مراقبة منتظمة وممنهجة لأصحاب البيانات، أو قيامها على معالجة بيانات حساسة.",
    },
    applicability: {
      en: "The analysis applies to every controller. Whether the appointment is mandatory for Namaa depends on how far its customer profiling amounts to regular and systematic monitoring.",
      ar: "يلزم إجراء هذا التحليل لكل جهة تحكم. أما وجوب التعيين على نماء فيتوقف على مدى اعتبار تحليلها لسلوك العملاء مراقبةً منتظمة وممنهجة.",
    },
    verification: "verified",
    practice: {
      en: "Record the reasoning in one page, name a privacy lead either way, and revisit it yearly.",
      ar: "دوّنوا التحليل في صفحة واحدة، وسمّوا مسؤولًا عن الخصوصية في كل الأحوال، وراجعوا القرار سنويًا.",
    },
    evidenceHint: {
      en: "Appointment letter, or a memo explaining why one is not required",
      ar: "قرار تعيين، أو مذكرة توضح أسباب عدم لزومه",
    },
  },
  {
    id: "GOV-03",
    topic: "governance",
    question: {
      en: "Have you determined whether you must register in the National Register of Controllers?",
      ar: "هل حددتم ما إذا كان التسجيل في السجل الوطني لجهات التحكم لازمًا عليكم؟",
    },
    why: {
      en: "Registration depends on criteria set in separate rules, so it needs its own decision.",
      ar: "يعتمد التسجيل على معايير واردة في قواعد مستقلة، لذا يحتاج إلى قرار خاص به.",
    },
    refs: [
      { source: "ir", article: 34 },
      { source: "register-rules" },
    ],
    paraphrase: {
      en: "The Implementing Regulation leaves registration, and who must register, to rules issued by the competent authority. The content of those rules has not been verified for this project.",
      ar: "تحيل اللائحة التنفيذية أحكام التسجيل وتحديد الملزمين به إلى قواعد تصدرها الجهة المختصة. ولم يُتحقق من مضمون تلك القواعد في هذا المشروع.",
    },
    applicability: {
      en: "Unresolved. A qualified reviewer should check the current register rules before any conclusion is drawn.",
      ar: "غير محسوم. ينبغي أن يراجع مختص قواعد السجل السارية قبل الوصول إلى أي نتيجة.",
    },
    verification: "needs-verification",
    practice: {
      en: "Ask counsel for a written view and keep it with the processing record.",
      ar: "اطلبوا رأيًا نظاميًا مكتوبًا واحفظوه مع سجل المعالجة.",
    },
    evidenceHint: { en: "Registration certificate or written legal view", ar: "شهادة تسجيل أو رأي نظامي مكتوب" },
  },
  {
    id: "LAW-01",
    topic: "basis",
    question: {
      en: "Is a legal basis recorded for each purpose you use personal data for?",
      ar: "هل دُوّن المسوغ النظامي لكل غرض من أغراض معالجة البيانات الشخصية؟",
    },
    why: {
      en: "Consent is the default. Relying on anything else means showing that a specific exception fits.",
      ar: "الأصل هو الموافقة، والاعتماد على غيرها يتطلب بيان انطباق استثناء محدد.",
    },
    refs: [
      { source: "pdpl", article: 5, paragraphs: "1" },
      { source: "pdpl", article: 6 },
      { source: "ir", article: 16, paragraphs: "1, 3" },
    ],
    paraphrase: {
      en: "Processing needs consent unless the law provides otherwise, for example to perform an agreement the individual is party to, or for a legitimate interest. Relying on legitimate interest requires a documented assessment first and excludes sensitive data.",
      ar: "تتطلب المعالجة موافقة صاحب البيانات ما لم ينص النظام على خلاف ذلك، كتنفيذ اتفاق يكون طرفًا فيه أو تحقيق مصلحة مشروعة. ويستلزم الاعتماد على المصلحة المشروعة تقويمًا موثقًا مسبقًا، ولا يشمل البيانات الحساسة.",
    },
    applicability: {
      en: "Applies to all processing in scope. Order fulfilment, marketing and fraud checks are likely to rest on different bases.",
      ar: "ينطبق على جميع عمليات المعالجة ضمن النطاق. وغالبًا ما تختلف مسوغات تنفيذ الطلبات والتسويق وكشف الاحتيال.",
    },
    verification: "verified",
    practice: {
      en: "Add a legal basis column to the processing record rather than keeping a separate list.",
      ar: "أضيفوا عمود المسوغ النظامي إلى سجل المعالجة بدلًا من قائمة منفصلة.",
    },
    evidenceHint: { en: "Processing record with legal basis per purpose", ar: "سجل معالجة يبين المسوغ لكل غرض" },
  },
  {
    id: "LAW-02",
    topic: "basis",
    question: {
      en: "Where you rely on consent, is it freely given for each purpose, documented, and as easy to withdraw as to give?",
      ar: "عند الاعتماد على الموافقة، هل تُمنح بإرادة حرة لكل غرض على حدة، وتوثَّق، ويسهل العدول عنها بقدر سهولة منحها؟",
    },
    why: {
      en: "Consent that cannot be proven or withdrawn does not do the job it was collected for.",
      ar: "الموافقة التي لا يمكن إثباتها أو العدول عنها لا تحقق الغرض من الحصول عليها.",
    },
    refs: [
      { source: "pdpl", article: 5, paragraphs: "2" },
      { source: "pdpl", article: 7 },
      { source: "ir", article: 11, paragraphs: "1" },
      { source: "ir", article: 12, paragraphs: "2–3" },
    ],
    paraphrase: {
      en: "Consent is given freely, separately for each purpose, and recorded so it can be verified later. Withdrawal must be possible at any time through steps no harder than giving consent, and processing then stops without undue delay.",
      ar: "تصدر الموافقة بإرادة حرة ومستقلة لكل غرض، وتوثَّق بما يتيح التحقق منها لاحقًا. ويحق العدول عنها في أي وقت بإجراءات لا تزيد صعوبة عن إجراءات منحها، وتتوقف المعالجة بعدها دون تأخير غير مبرر.",
    },
    applicability: {
      en: "Applies to the loyalty programme and other optional features where Namaa relies on consent.",
      ar: "ينطبق على برنامج الولاء والخدمات الاختيارية التي تعتمد فيها نماء على الموافقة.",
    },
    verification: "verified",
    practice: {
      en: "Test the withdrawal path every quarter using a test account.",
      ar: "اختبروا مسار العدول عن الموافقة كل ربع سنة بحساب تجريبي.",
    },
    evidenceHint: { en: "Consent log with purpose, time and method", ar: "سجل موافقات يبين الغرض والوقت والوسيلة" },
  },
  {
    id: "LAW-03",
    topic: "basis",
    question: {
      en: "Do marketing messages go only to people who agreed, with an easy and free way to stop them?",
      ar: "هل تُرسل الرسائل التسويقية لمن وافق عليها فقط، مع وسيلة سهلة ومجانية لإيقافها؟",
    },
    why: {
      en: "Marketing is where customers notice privacy practice first, and where complaints often start.",
      ar: "التسويق هو أول ما يلمس العميل من ممارسات الخصوصية، ومنه تبدأ كثير من الشكاوى.",
    },
    refs: [
      { source: "pdpl", article: 25 },
      { source: "pdpl", article: 26 },
      { source: "ir", article: 28, paragraphs: "2–3" },
      { source: "ir", article: 29 },
    ],
    paraphrase: {
      en: "Promotional messages sent through personal contact channels need the recipient's consent and a clear way to opt out. The sender must be identified, opting out must be free and at least as easy as opting in, and proof of consent is kept.",
      ar: "يتطلب إرسال المواد الدعائية عبر وسائل الاتصال الشخصية موافقة المتلقي وآلية واضحة للتوقف. ويجب بيان هوية المرسل، وأن يكون إيقاف الرسائل مجانيًا ولا يقل سهولة عن الموافقة، مع الاحتفاظ بما يثبتها.",
    },
    applicability: {
      en: "Applies. Namaa sends promotional SMS and email to past customers.",
      ar: "ينطبق. ترسل نماء رسائل ترويجية نصية وبريدية إلى عملائها السابقين.",
    },
    verification: "verified",
    practice: {
      en: "Keep one suppression list that every channel checks before sending.",
      ar: "احتفظوا بقائمة استبعاد موحدة تراجعها جميع القنوات قبل الإرسال.",
    },
    evidenceHint: { en: "Message samples and opt-out records", ar: "نماذج الرسائل وسجلات طلبات الإيقاف" },
  },
  {
    id: "TRN-01",
    topic: "transparency",
    question: {
      en: "Can people read a complete privacy policy when you collect their data?",
      ar: "هل يمكن لأصحاب البيانات الاطلاع على سياسة خصوصية مكتملة عند جمع بياناتهم؟",
    },
    why: {
      en: "The policy is the public description of what you do. It should match reality.",
      ar: "السياسة هي الوصف المعلن لما تقومون به، وينبغي أن تطابق الواقع.",
    },
    refs: [{ source: "pdpl", article: 12 }],
    paraphrase: {
      en: "Controllers adopt a privacy policy and make it available at the time of collection. It covers the purpose, the data collected, how it is collected, stored, processed and destroyed, and people's rights and how to use them.",
      ar: "تعتمد جهة التحكم سياسة للخصوصية وتتيحها عند جمع البيانات، على أن تشمل الغرض من الجمع، ومحتوى البيانات، وطريقة جمعها وحفظها ومعالجتها وإتلافها، وحقوق أصحابها وكيفية ممارستها.",
    },
    applicability: {
      en: "Applies to the online store, the mobile app and phone orders.",
      ar: "ينطبق على المتجر الإلكتروني والتطبيق والطلبات الهاتفية.",
    },
    verification: "verified",
    practice: {
      en: "Publish Arabic and English versions with a visible revision date.",
      ar: "انشروا نسختين عربية وإنجليزية مع تاريخ تحديث ظاهر.",
    },
    evidenceHint: { en: "Published privacy notice", ar: "إشعار الخصوصية المنشور" },
  },
  {
    id: "TRN-02",
    topic: "transparency",
    question: {
      en: "At the point of collection, do you explain the legal basis, purpose, recipients, and which details are optional?",
      ar: "هل توضحون عند الجمع المسوغ النظامي والغرض والجهات المفصح لها وما هو اختياري من البيانات؟",
    },
    why: {
      en: "A policy page alone does not tell someone why a form is asking for their date of birth.",
      ar: "صفحة السياسة وحدها لا تبيّن للعميل سبب طلب تاريخ ميلاده في نموذج معين.",
    },
    refs: [
      { source: "pdpl", article: 13 },
      { source: "ir", article: 4, paragraphs: "1" },
    ],
    paraphrase: {
      en: "When collecting data directly, controllers inform the person of the legal basis and purpose, whether each item is mandatory or optional, who collects it and who receives it, whether it will leave the Kingdom, the retention period or criteria, and their rights.",
      ar: "عند جمع البيانات من صاحبها مباشرة، تحيطه جهة التحكم علمًا بالمسوغ والغرض، وما إذا كان الجمع إلزاميًا أم اختياريًا، وهوية من يجمعها والجهات المفصح لها، وما إذا كانت ستنقل خارج المملكة، ومدة الحفظ أو معاييرها، وحقوقه.",
    },
    applicability: {
      en: "Applies to registration, checkout, job applications and customer support forms.",
      ar: "ينطبق على نماذج التسجيل وإتمام الشراء والتوظيف وخدمة العملاء.",
    },
    verification: "verified",
    practice: {
      en: "Put a one-line explanation beside each optional field.",
      ar: "ضعوا شرحًا من سطر واحد بجوار كل حقل اختياري.",
    },
    evidenceHint: { en: "Form captures or notice text at collection", ar: "لقطات للنماذج أو نص الإشعار عند الجمع" },
  },
  {
    id: "DAT-01",
    topic: "data",
    question: {
      en: "Do you collect only the personal data each purpose needs?",
      ar: "هل تقتصرون على جمع الحد الأدنى من البيانات اللازم لكل غرض؟",
    },
    why: {
      en: "Data you never collected cannot be breached, misused or requested.",
      ar: "البيانات التي لم تُجمع لا يمكن أن تتسرب أو يُساء استخدامها.",
    },
    refs: [
      { source: "pdpl", article: 11, paragraphs: "1, 3" },
      { source: "ir", article: 19 },
    ],
    paraphrase: {
      en: "Collection is limited to the minimum needed for the purpose. Necessity is determined by suitable means, such as a data map linking each item to a purpose.",
      ar: "يقتصر الجمع على الحد الأدنى اللازم لتحقيق الغرض، وتُحدد الضرورة بوسائل ملائمة، كخرائط بيانات تربط كل عنصر بالغرض منه.",
    },
    applicability: {
      en: "Applies to every form and import in scope.",
      ar: "ينطبق على جميع النماذج وعمليات الاستيراد ضمن النطاق.",
    },
    verification: "verified",
    practice: {
      en: "Remove one unnecessary field each time a form is redesigned.",
      ar: "احذفوا حقلًا غير ضروري عند كل إعادة تصميم لنموذج.",
    },
    evidenceHint: { en: "Data map or form field review", ar: "خريطة بيانات أو مراجعة لحقول النماذج" },
  },
  {
    id: "DAT-02",
    topic: "data",
    question: {
      en: "Do you have retention periods, and is data destroyed when they end, including in backups?",
      ar: "هل لديكم مدد احتفاظ محددة، وهل تُتلف البيانات عند انتهائها بما في ذلك النسخ الاحتياطية؟",
    },
    why: {
      en: "Old data keeps its risk long after it stops being useful.",
      ar: "تبقى مخاطر البيانات القديمة قائمة حتى بعد زوال فائدتها.",
    },
    refs: [
      { source: "pdpl", article: 18 },
      { source: "ir", article: 8, paragraphs: "1–2" },
    ],
    paraphrase: {
      en: "Personal data is destroyed without delay once its purpose ends, unless it is anonymized, a legal basis requires keeping it for a set period, or it relates closely to a pending court case. Destruction covers all copies, including backups.",
      ar: "تُتلف البيانات الشخصية دون تأخير بعد انتهاء الغرض منها، ما لم تُخفَ هوية أصحابها، أو يوجد مسوغ نظامي يوجب الاحتفاظ بها مدة محددة، أو تتصل بقضية منظورة. ويشمل الإتلاف جميع النسخ بما فيها الاحتياطية.",
    },
    applicability: {
      en: "Applies to all data in scope. Tax and commercial rules may set longer periods for some order records and need separate review.",
      ar: "ينطبق على جميع البيانات ضمن النطاق. وقد تفرض الأنظمة الضريبية والتجارية مددًا أطول لبعض سجلات الطلبات، وتحتاج إلى مراجعة مستقلة.",
    },
    verification: "verified",
    practice: {
      en: "Automate deletion where you can and keep a short log of each run.",
      ar: "استخدموا الإتلاف الآلي ما أمكن، واحتفظوا بسجل موجز لكل عملية.",
    },
    evidenceHint: { en: "Approved retention schedule and destruction log", ar: "جدول احتفاظ معتمد وسجل إتلاف" },
  },
  {
    id: "DAT-03",
    topic: "data",
    question: {
      en: "Do you check that personal data is accurate, complete and current before relying on it?",
      ar: "هل تتحققون من دقة البيانات واكتمالها وحداثتها قبل الاعتماد عليها؟",
    },
    why: {
      en: "Wrong addresses and mixed-up accounts expose one customer's data to another.",
      ar: "العناوين الخاطئة والحسابات المختلطة قد تكشف بيانات عميل لآخر.",
    },
    refs: [
      { source: "pdpl", article: 14 },
      { source: "ir", article: 22, paragraphs: "2–5" },
    ],
    paraphrase: {
      en: "Controllers take sufficient steps to verify accuracy, completeness and relevance before processing. They document corrections and tell parties who previously received the data.",
      ar: "تتخذ جهة التحكم خطوات كافية للتحقق من دقة البيانات واكتمالها وارتباطها بالغرض قبل معالجتها، وتوثق التصحيحات وتُشعر الجهات التي سبق الإفصاح لها.",
    },
    applicability: {
      en: "Applies to customer accounts, delivery details and employee records.",
      ar: "ينطبق على حسابات العملاء وبيانات التوصيل وسجلات الموظفين.",
    },
    verification: "verified",
    practice: {
      en: "Ask customers to confirm their details once a year at checkout.",
      ar: "اطلبوا من العملاء تأكيد بياناتهم مرة سنويًا عند الشراء.",
    },
    evidenceHint: { en: "Correction procedure or data quality checks", ar: "إجراء التصحيح أو فحوص جودة البيانات" },
  },
  {
    id: "RGT-01",
    topic: "rights",
    question: {
      en: "Do you verify, log and answer individuals' requests within 30 days?",
      ar: "هل تتحققون من هوية مقدم الطلب وتسجلون طلبات أصحاب البيانات وتستجيبون لها خلال 30 يومًا؟",
    },
    why: {
      en: "The time limit is specific, so a late or lost request is easy to demonstrate.",
      ar: "المدة محددة بوضوح، ولذلك يسهل إثبات التأخر في الطلب أو ضياعه.",
    },
    refs: [
      { source: "pdpl", article: 21 },
      { source: "ir", article: 3, paragraphs: "1–2" },
      { source: "ir", article: 10 },
    ],
    paraphrase: {
      en: "Requests are acted on without delay and within 30 days. One extension of up to 30 more days is possible in limited cases if the person is told in advance why. Identity is verified and every request is recorded, including oral ones.",
      ar: "تُنفذ الطلبات دون تأخير وخلال مدة لا تتجاوز 30 يومًا، ويجوز تمديدها بما لا يزيد على 30 يومًا إضافية في حالات محددة مع إشعار صاحب الطلب مسبقًا بالأسباب. ويُتحقق من الهوية وتوثق جميع الطلبات بما فيها الشفهية.",
    },
    applicability: {
      en: "Applies to requests from customers, applicants and employees.",
      ar: "ينطبق على طلبات العملاء والمتقدمين للوظائف والموظفين.",
    },
    verification: "verified",
    practice: {
      en: "Aim for 20 days internally so the legal limit is never the target.",
      ar: "اعتمدوا هدفًا داخليًا مدته 20 يومًا حتى لا يصبح الحد النظامي هو الهدف.",
    },
    evidenceHint: { en: "Rights-request procedure and request log", ar: "إجراء طلبات الحقوق وسجل الطلبات" },
  },
  {
    id: "RGT-02",
    topic: "rights",
    question: {
      en: "Can you give someone a copy of their data, correct it, and destroy it across every system that holds it?",
      ar: "هل يمكنكم تزويد صاحب البيانات بنسخة منها وتصحيحها وإتلافها في جميع الأنظمة التي تحفظها؟",
    },
    why: {
      en: "A procedure is only as good as the systems' ability to carry it out.",
      ar: "لا قيمة للإجراء ما لم تكن الأنظمة قادرة على تنفيذه.",
    },
    refs: [
      { source: "pdpl", article: 4 },
      { source: "ir", article: 6 },
      { source: "ir", article: 7 },
      { source: "ir", article: 8 },
    ],
    paraphrase: {
      en: "Individuals may access their data, obtain it in a clear and readable format, and ask for correction or for destruction of data that is no longer needed, subject to the limits in the law. Parties who received the data are told about corrections and destruction.",
      ar: "لصاحب البيانات الوصول إلى بياناته والحصول عليها بصيغة واضحة ومقروءة، وطلب تصحيحها أو إتلاف ما انتهت الحاجة إليه منها، ضمن الحدود المقررة نظامًا. وتُشعر الجهات التي أُفصح لها عن البيانات بالتصحيح والإتلاف.",
    },
    applicability: {
      en: "Applies to the store platform, the support desk, marketing tools and backups.",
      ar: "ينطبق على منصة المتجر ونظام الدعم وأدوات التسويق والنسخ الاحتياطية.",
    },
    verification: "verified",
    practice: {
      en: "Run one full request end to end each quarter with a test customer.",
      ar: "نفذوا طلبًا كاملًا كل ربع سنة باستخدام عميل تجريبي.",
    },
    evidenceHint: { en: "Completed test request, system by system", ar: "طلب تجريبي مكتمل على مستوى كل نظام" },
  },
  {
    id: "VEN-01",
    topic: "processors",
    question: {
      en: "Does every provider that processes personal data for you have an agreement with the required privacy terms?",
      ar: "هل يوجد مع كل جهة تعالج البيانات نيابةً عنكم اتفاق يتضمن أحكام الخصوصية المطلوبة؟",
    },
    why: {
      en: "Responsibility stays with you when a provider gets it wrong.",
      ar: "تبقى المسؤولية عليكم حتى عند وقوع الخطأ من مزود الخدمة.",
    },
    refs: [
      { source: "pdpl", article: 8 },
      { source: "ir", article: 17, paragraphs: "1–2, 5" },
    ],
    paraphrase: {
      en: "Controllers choose processors that offer sufficient guarantees. The agreement covers purpose, data categories, duration, breach notification without undue delay, exposure to foreign laws, and subcontractors.",
      ar: "تختار جهة التحكم جهات معالجة توفر ضمانات كافية، ويشمل الاتفاق الغرض وفئات البيانات والمدة والإشعار عن التسرب دون تأخير غير مبرر والخضوع لأنظمة دول أخرى والمتعاقدين من الباطن.",
    },
    applicability: {
      en: "Applies to the courier, payment gateway, cloud host and messaging provider.",
      ar: "ينطبق على شركة التوصيل وبوابة الدفع والاستضافة السحابية ومزود الرسائل.",
    },
    verification: "verified",
    practice: {
      en: "Use one standard privacy annex instead of negotiating each contract from scratch.",
      ar: "استخدموا ملحق خصوصية موحدًا بدلًا من التفاوض على كل عقد من البداية.",
    },
    evidenceHint: { en: "Signed agreements or vendor review record", ar: "اتفاقيات موقعة أو سجل مراجعة الموردين" },
  },
  {
    id: "VEN-02",
    topic: "processors",
    question: {
      en: "Do you periodically check that providers follow your instructions and the law?",
      ar: "هل تتحققون دوريًا من التزام مزودي الخدمة بتعليماتكم وبأحكام النظام؟",
    },
    why: {
      en: "A contract signed two years ago says little about what a provider does today.",
      ar: "العقد الموقع قبل عامين لا يكشف كثيرًا عن ممارسات المزود اليوم.",
    },
    refs: [
      { source: "pdpl", article: 8 },
      { source: "ir", article: 17, paragraphs: "3" },
    ],
    paraphrase: {
      en: "Controllers assess processors' compliance periodically and may appoint an independent third party to do so on their behalf.",
      ar: "تجري جهة التحكم تقويمًا دوريًا لالتزام جهات المعالجة، ولها أن تعيّن طرفًا ثالثًا مستقلًا للقيام بذلك نيابة عنها.",
    },
    applicability: {
      en: "Applies to the same providers as VEN-01. The regulation does not fix an interval.",
      ar: "ينطبق على الجهات المذكورة في VEN-01. ولم تحدد اللائحة فترة زمنية بعينها.",
    },
    verification: "verified",
    practice: {
      en: "Review high-volume providers yearly and others every two years.",
      ar: "راجعوا المزودين ذوي الحجم الكبير سنويًا وغيرهم كل سنتين.",
    },
    evidenceHint: { en: "Vendor review record with dates and results", ar: "سجل مراجعة موردين بتواريخ ونتائج" },
  },
  {
    id: "TRF-01",
    topic: "transfers",
    question: {
      en: "Do you know which personal data leaves the Kingdom, on what grounds, and with what safeguards?",
      ar: "هل تعرفون البيانات الشخصية التي تُنقل خارج المملكة، ومسوغ نقلها، والضمانات المطبقة عليها؟",
    },
    why: {
      en: "Cloud tools can move data abroad without anyone making a decision about it.",
      ar: "قد تنقل الأدوات السحابية البيانات إلى الخارج دون قرار واعٍ من أحد.",
    },
    refs: [
      { source: "pdpl", article: 29 },
      { source: "transfer", article: 2 },
      { source: "transfer", article: 4, paragraphs: "1–2" },
      { source: "transfer", article: 7 },
    ],
    paraphrase: {
      en: "Transfers are allowed for listed purposes if they do not harm national security or vital interests, protection abroad is adequate, and only the minimum is sent. In defined exemption cases, safeguards such as standard contractual clauses apply and a risk assessment comes first.",
      ar: "يجوز النقل لأغراض محددة بشرط ألا يمس الأمن الوطني أو المصالح الحيوية، وأن يتوافر مستوى حماية مناسب، وأن يقتصر على الحد الأدنى. وفي حالات الإعفاء المحددة تُستخدم ضمانات كالبنود التعاقدية القياسية ويسبق النقلَ تقويمٌ للمخاطر.",
    },
    applicability: {
      en: "May apply. The email platform's hosting region has not been confirmed.",
      ar: "قد ينطبق. لم يُؤكد موقع استضافة منصة البريد الإلكتروني.",
    },
    verification: "verified",
    practice: {
      en: "Ask each provider for hosting and support locations in writing.",
      ar: "اطلبوا من كل مزود بيانًا مكتوبًا بمواقع الاستضافة والدعم.",
    },
    evidenceHint: { en: "Transfer register and risk assessment", ar: "سجل عمليات النقل وتقويم المخاطر" },
  },
  {
    id: "SEC-01",
    topic: "security",
    question: {
      en: "Are organizational and technical measures in place to protect personal data?",
      ar: "هل تطبقون تدابير تنظيمية وتقنية لحماية البيانات الشخصية؟",
    },
    why: {
      en: "Privacy commitments fail quickly without access control, encryption and monitoring behind them.",
      ar: "لا تصمد التزامات الخصوصية دون ضوابط وصول وتشفير ومراقبة تدعمها.",
    },
    refs: [
      { source: "pdpl", article: 19 },
      { source: "ir", article: 23 },
    ],
    paraphrase: {
      en: "Controllers take the organizational, administrative and technical measures needed to secure personal data, following the National Cybersecurity Authority controls that apply to them, or recognized good practice where none do.",
      ar: "تتخذ جهة التحكم التدابير التنظيمية والإدارية والتقنية اللازمة لأمن البيانات، وتلتزم بضوابط الهيئة الوطنية للأمن السيبراني المنطبقة عليها، أو بأفضل الممارسات المتعارف عليها إن لم تكن ملزمة بها.",
    },
    applicability: {
      en: "Applies. This assessment does not test controls. It checks whether evidence of them exists.",
      ar: "ينطبق. لا يختبر هذا التقييم الضوابط نفسها، بل يتحقق من وجود ما يثبتها.",
    },
    verification: "verified",
    practice: {
      en: "Review access rights every quarter and remove leavers the same day.",
      ar: "راجعوا صلاحيات الوصول كل ربع سنة، وألغوا صلاحيات المغادرين في اليوم نفسه.",
    },
    evidenceHint: { en: "Access review, security policy or test results", ar: "مراجعة الصلاحيات أو سياسة الأمن أو نتائج الاختبار" },
  },
  {
    id: "SEC-02",
    topic: "security",
    question: {
      en: "Could you notify the authority within 72 hours of learning about a harmful breach, and tell affected people without undue delay?",
      ar: "هل يمكنكم إشعار الجهة المختصة خلال 72 ساعة من العلم بتسرب ضار، وإشعار المتضررين دون تأخير غير مبرر؟",
    },
    why: {
      en: "Three days is short if the first of them is spent finding out who decides.",
      ar: "ثلاثة أيام مدة قصيرة إذا ضاع أولها في معرفة صاحب القرار.",
    },
    refs: [
      { source: "pdpl", article: 20 },
      { source: "ir", article: 24, paragraphs: "1–3, 5" },
    ],
    paraphrase: {
      en: "Controllers notify the authority within 72 hours of becoming aware of a breach that could harm the data or the individual, or conflict with their rights or interests. Affected people are told without undue delay, in clear language. Reports and corrective measures are kept.",
      ar: "تُشعر جهة التحكم الجهة المختصة خلال 72 ساعة من علمها بحادثة من شأنها الإضرار بالبيانات أو بصاحبها أو التعارض مع حقوقه أو مصالحه، وتُشعر المتضررين دون تأخير غير مبرر وبلغة واضحة، وتحتفظ بالتقارير والتدابير التصحيحية.",
    },
    applicability: {
      en: "Applies to incidents at Namaa and at its providers.",
      ar: "ينطبق على الحوادث لدى نماء ولدى مزودي خدماتها.",
    },
    verification: "verified",
    practice: {
      en: "Rehearse the first three hours of an incident once a year.",
      ar: "تدربوا مرة سنويًا على الساعات الثلاث الأولى من الحادثة.",
    },
    evidenceHint: { en: "Incident procedure and exercise record", ar: "إجراء الحوادث وسجل التمارين" },
  },
  {
    id: "RSK-01",
    topic: "security",
    question: {
      en: "Do you complete a written impact assessment before higher-risk processing starts?",
      ar: "هل تعدّون تقويم أثر مكتوبًا قبل بدء المعالجة ذات المخاطر الأعلى؟",
    },
    why: {
      en: "It is far cheaper to change a design than to unwind a launched feature.",
      ar: "تعديل التصميم أقل كلفة بكثير من التراجع عن خدمة أُطلقت.",
    },
    refs: [
      { source: "pdpl", article: 22 },
      { source: "ir", article: 25, paragraphs: "1–2" },
    ],
    paraphrase: {
      en: "A written impact assessment is required in listed cases, including sensitive data, linking datasets from different sources, continuous monitoring, new technologies, automated decisions, and services likely to cause serious harm to privacy.",
      ar: "يلزم إعداد تقويم أثر مكتوب في حالات محددة، منها معالجة البيانات الحساسة، وربط مجموعات بيانات من مصادر مختلفة، والمراقبة المستمرة، والتقنيات الناشئة، والقرارات الآلية، والخدمات التي يحتمل أن تضر بالخصوصية ضررًا جسيمًا.",
    },
    applicability: {
      en: "Likely relevant. Namaa combines store, app and campaign data to recommend products.",
      ar: "يرجح انطباقه. تجمع نماء بيانات المتجر والتطبيق والحملات للتوصية بالمنتجات.",
    },
    verification: "verified",
    practice: {
      en: "Add a five-question screening step to every new project form.",
      ar: "أضيفوا خطوة فرز من خمسة أسئلة إلى نموذج كل مشروع جديد.",
    },
    evidenceHint: { en: "Completed impact assessment", ar: "تقويم أثر مكتمل" },
  },
  {
    id: "SNS-01",
    topic: "security",
    question: {
      en: "If you process health data, are the additional controls for it in place?",
      ar: "إذا كنتم تعالجون بيانات صحية، فهل تطبقون الضوابط الإضافية الخاصة بها؟",
    },
    why: {
      en: "Health data carries stricter access rules than ordinary customer data.",
      ar: "تخضع البيانات الصحية لقواعد وصول أشد من بيانات العملاء المعتادة.",
    },
    refs: [
      { source: "pdpl", article: 23 },
      { source: "ir", article: 26 },
    ],
    paraphrase: {
      en: "Access to health data is limited to the fewest people needed to provide the service. Duties are separated, each processing stage is documented, and processor agreements carry the same protections.",
      ar: "يقتصر الاطلاع على البيانات الصحية على أقل عدد من العاملين اللازمين لتقديم الخدمة، مع توزيع المهام وتوثيق مراحل المعالجة وتضمين الحماية نفسها في اتفاقيات جهات المعالجة.",
    },
    applicability: {
      en: "Applies only where health data is processed. An explanation is required to mark it not applicable.",
      ar: "ينطبق فقط عند معالجة بيانات صحية. ويلزم تقديم تبرير لاعتباره غير منطبق.",
    },
    verification: "verified",
    practice: {
      en: "Recheck this answer before adding wellness or pharmacy products.",
      ar: "أعيدوا النظر في هذه الإجابة قبل إضافة منتجات صحية أو صيدلانية.",
    },
    evidenceHint: { en: "Health data controls, if applicable", ar: "ضوابط البيانات الصحية إن انطبقت" },
  },
];

export const QUESTION_BY_ID: Record<string, Question> = Object.fromEntries(
  QUESTIONS.map((q) => [q.id, q]),
);
export const questionsOf = (topic: TopicId) => QUESTIONS.filter((q) => q.topic === topic);
