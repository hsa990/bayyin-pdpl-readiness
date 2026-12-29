import { QUESTIONS } from "./questions";
import {
  SCHEMA_VERSION,
  type Action,
  type AssessmentState,
  type Evidence,
  type Finding,
  type Response,
} from "./schema";
import { toDay } from "./status";
import type { Localized } from "./text";

/**
 * Everything here is invented: the company, its people, its documents and its findings.
 * Dates are relative to the day the demo is first opened, so overdue items stay meaningful.
 */
const L = (en: string, ar: string): Localized => ({ en, ar });

export const PEOPLE = {
  ops: L("Reem, Operations Director", "ريم، مديرة العمليات"),
  it: L("Faisal, IT Manager", "فيصل، مدير تقنية المعلومات"),
  cx: L("Lama, Customer Care Lead", "لمى، مسؤولة العناية بالعملاء"),
  marketing: L("Omar, Marketing Manager", "عمر، مدير التسويق"),
  legal: L("Huda, Contracts Officer", "هدى، مسؤولة العقود"),
} as const;

export function createSeed(now: Date): AssessmentState {
  const shift = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 10);
  const day = (days: number) => toDay(shift(days));
  const at = (days: number) => shift(days).toISOString();

  const doc = (
    e: Pick<Evidence, "id" | "title" | "description" | "owner" | "version" | "status" | "sections"> & {
      age: number;
    },
  ): Evidence => {
    const { age, ...rest } = e;
    return { ...rest, documentDate: day(-age), origin: "seed", file: null };
  };

  const evidence: Evidence[] = [
    doc({
      id: "EV-01",
      title: L("Privacy notice", "إشعار الخصوصية"),
      description: L("Published on the store and in the app, in Arabic and English.", "منشور في المتجر والتطبيق بالعربية والإنجليزية."),
      owner: PEOPLE.cx,
      version: "1.4",
      status: "accepted",
      age: 58,
      sections: [
        { heading: L("What we collect", "ما نجمعه"), body: L("Name, mobile number, delivery address, email, order history, and app activity when you are signed in.", "الاسم ورقم الجوال وعنوان التوصيل والبريد الإلكتروني وسجل الطلبات ونشاطكم في التطبيق عند تسجيل الدخول.") },
        { heading: L("Why we use it", "سبب استخدامها"), body: L("To deliver orders, handle returns, prevent fraud and, if you agree, send offers.", "لتوصيل الطلبات ومعالجة المرتجعات ومنع الاحتيال، وإرسال العروض عند موافقتكم.") },
        { heading: L("How long we keep it", "مدة الاحتفاظ"), body: L("As long as your account is active, then according to our retention schedule. Data is destroyed securely after that.", "ما دام الحساب نشطاً، ثم وفق جدول الاحتفاظ لدينا، وتُتلف البيانات بعد ذلك بطريقة آمنة.") },
        { heading: L("Your rights", "حقوقكم"), body: L("You can ask to see, copy, correct or delete your data from Account, then Privacy, or by contacting customer care.", "يمكنكم طلب الاطلاع على بياناتكم أو نسخها أو تصحيحها أو إتلافها من صفحة الحساب ثم الخصوصية، أو عبر خدمة العملاء.") },
      ],
    }),
    doc({
      id: "EV-02",
      title: L("Processing inventory", "سجل أنشطة المعالجة"),
      description: L("Spreadsheet of 14 processing activities across five departments.", "جدول يضم 14 نشاط معالجة في خمس إدارات."),
      owner: PEOPLE.ops,
      version: "0.9",
      status: "needs-update",
      age: 96,
      sections: [
        { heading: L("Order fulfilment", "تنفيذ الطلبات"), body: L("Purpose: deliver orders. Data: name, mobile, address. Recipients: courier, payment gateway. Legal basis: agreement with the customer. Retention: blank.", "الغرض: توصيل الطلبات. البيانات: الاسم والجوال والعنوان. الجهات المفصح لها: شركة التوصيل وبوابة الدفع. المسوغ: اتفاق مع العميل. مدة الاحتفاظ: فارغة.") },
        { heading: L("Marketing campaigns", "الحملات التسويقية"), body: L("Purpose: send offers. Data: mobile, email, order history. Recipients: messaging provider, email platform. Legal basis: blank. Transfer outside the Kingdom: to be confirmed.", "الغرض: إرسال العروض. البيانات: الجوال والبريد وسجل الطلبات. الجهات المفصح لها: مزود الرسائل ومنصة البريد. المسوغ: فارغ. النقل خارج المملكة: قيد التأكد.") },
        { heading: L("Employee records", "سجلات الموظفين"), body: L("Purpose: payroll and employment duties. Data: identity, bank details, attendance. Recipients: payroll provider. Legal basis: employment agreement.", "الغرض: الرواتب والالتزامات الوظيفية. البيانات: الهوية والحساب البنكي والحضور. الجهة المفصح لها: مزود الرواتب. المسوغ: عقد العمل.") },
      ],
    }),
    doc({
      id: "EV-03",
      title: L("Retention schedule (draft)", "جدول الاحتفاظ (مسودة)"),
      description: L("Draft covering order and support records. Not linked to any question yet.", "مسودة تشمل سجلات الطلبات والدعم، ولم تُربط بأي سؤال بعد."),
      owner: PEOPLE.ops,
      version: "0.3",
      status: "not-reviewed",
      age: 12,
      sections: [
        { heading: L("Order records", "سجلات الطلبات"), body: L("Proposed period to be confirmed against tax and commercial record-keeping rules before approval.", "المدة المقترحة تُراجع مقابل الأنظمة الضريبية والتجارية قبل الاعتماد.") },
        { heading: L("Support conversations", "محادثات الدعم"), body: L("Proposed: 12 months after the case closes, then destroyed.", "المقترح: 12 شهراً بعد إغلاق الحالة ثم الإتلاف.") },
        { heading: L("Backups", "النسخ الاحتياطية"), body: L("Not covered in this draft.", "غير مشمولة في هذه المسودة.") },
      ],
    }),
    doc({
      id: "EV-04",
      title: L("Rights-request procedure", "إجراء طلبات أصحاب البيانات"),
      description: L("Steps customer care follows when someone asks about their data.", "الخطوات التي تتبعها خدمة العملاء عند ورود طلب يتعلق بالبيانات."),
      owner: PEOPLE.cx,
      version: "1.0",
      status: "needs-update",
      age: 140,
      sections: [
        { heading: L("Receiving a request", "استقبال الطلب"), body: L("Log the request in the support desk and verify identity with a one-time code.", "يُسجل الطلب في نظام الدعم ويُتحقق من الهوية برمز لمرة واحدة.") },
        { heading: L("Time to respond", "مدة الاستجابة"), body: L("Answer within 45 days of receiving the request.", "الرد خلال 45 يوماً من استلام الطلب.") },
        { heading: L("Corrections", "التصحيح"), body: L("Update the store platform, record the change and tell the courier if the address changed.", "تُحدّث البيانات في منصة المتجر ويوثق التعديل وتُشعر شركة التوصيل عند تغيّر العنوان.") },
      ],
    }),
    doc({
      id: "EV-05",
      title: L("Vendor review record: courier", "سجل مراجعة المورد: شركة التوصيل"),
      description: L("Contract review of the main delivery partner.", "مراجعة عقد شريك التوصيل الرئيسي."),
      owner: PEOPLE.legal,
      version: "1.0",
      status: "accepted",
      age: 45,
      sections: [
        { heading: L("Terms found", "البنود الموجودة"), body: L("Purpose, categories of data and contract duration are stated.", "نص العقد على الغرض وفئات البيانات ومدة التعاقد.") },
        { heading: L("Terms not found", "البنود غير الموجودة"), body: L("No commitment to report personal data breaches. No list of subcontracted drivers or companies.", "لا يوجد التزام بالإشعار عن تسرب البيانات، ولا قائمة بالسائقين أو الشركات المتعاقد معها من الباطن.") },
      ],
    }),
    doc({
      id: "EV-06",
      title: L("Incident procedure", "إجراء الاستجابة للحوادث"),
      description: L("Covers detection, decision, notification and lessons learned.", "يشمل الاكتشاف واتخاذ القرار والإشعار والدروس المستفادة."),
      owner: PEOPLE.it,
      version: "2.0",
      status: "accepted",
      age: 20,
      sections: [
        { heading: L("First hour", "الساعة الأولى"), body: L("The IT Manager opens an incident record and notes when the company became aware.", "يفتح مدير تقنية المعلومات سجلاً للحادثة ويدوّن وقت علم الشركة بها.") },
        { heading: L("Notifying the authority", "إشعار الجهة المختصة"), body: L("If harm is possible, the Operations Director submits the notification within 72 hours of awareness and sends missing details later with reasons.", "إذا احتمل وقوع ضرر، تقدم مديرة العمليات الإشعار خلال 72 ساعة من العلم، وتُستكمل التفاصيل الناقصة لاحقاً مع بيان الأسباب.") },
        { heading: L("Telling customers", "إشعار العملاء"), body: L("Customer care sends a plain-language message with advice, without undue delay.", "ترسل خدمة العملاء رسالة بلغة واضحة تتضمن الإرشادات دون تأخير غير مبرر.") },
      ],
    }),
    doc({
      id: "EV-07",
      title: L("Loyalty consent log sample", "عينة من سجل موافقات برنامج الولاء"),
      description: L("Extract of 25 invented entries.", "مقتطف من 25 سجلاً مختلقاً."),
      owner: PEOPLE.marketing,
      version: "1.0",
      status: "accepted",
      age: 30,
      sections: [
        { heading: L("Fields recorded", "الحقول المسجلة"), body: L("Member number, purpose, wording shown, date and time, channel, and withdrawal date if any.", "رقم العضوية والغرض ونص الموافقة والتاريخ والوقت والقناة وتاريخ العدول إن وجد.") },
        { heading: L("Withdrawal", "العدول"), body: L("One tap in the app, on the same screen where consent was given.", "بضغطة واحدة في التطبيق من الشاشة نفسها التي مُنحت فيها الموافقة.") },
      ],
    }),
    doc({
      id: "EV-08",
      title: L("SMS campaign sample", "نموذج حملة رسائل نصية"),
      description: L("Template used for the last seasonal campaign.", "القالب المستخدم في الحملة الموسمية الأخيرة."),
      owner: PEOPLE.marketing,
      version: "1.0",
      status: "accepted",
      age: 33,
      sections: [
        { heading: L("Message", "نص الرسالة"), body: L("Namaa: 20% off home goods this week. Shop now in the app.", "نماء: خصم 20% على المستلزمات المنزلية هذا الأسبوع. تسوقوا الآن عبر التطبيق.") },
        { heading: L("Audience", "الجمهور"), body: L("All customers with an order in the past 24 months. No consent filter applied.", "جميع العملاء الذين طلبوا خلال آخر 24 شهراً، دون تصفية حسب الموافقة.") },
      ],
    }),
    doc({
      id: "EV-09",
      title: L("Quarterly access review", "المراجعة الربعية للصلاحيات"),
      description: L("Review of who can open customer data in the store platform and support desk.", "مراجعة من يمكنه الاطلاع على بيانات العملاء في منصة المتجر ونظام الدعم."),
      owner: PEOPLE.it,
      version: "Q4",
      status: "accepted",
      age: 25,
      sections: [
        { heading: L("Result", "النتيجة"), body: L("41 accounts reviewed. Three removed, two reduced to read-only. Multi-factor sign-in is on for all of them.", "روجع 41 حساباً، أُلغيت ثلاثة منها وقُصر اثنان على القراءة. والتحقق متعدد العوامل مفعّل للجميع.") },
      ],
    }),
  ];

  type SeedAnswer = Partial<Omit<Response, "questionId" | "history">>;
  const answers: Record<string, SeedAnswer> = {
    "GOV-01": {
      answer: "partial",
      notes: L("The inventory exists but several columns are still blank.", "السجل موجود لكن عدداً من أعمدته ما زال فارغاً."),
      evidenceIds: ["EV-02"],
      support: "partial",
      conclusion: "confirmed-gap",
      reviewNote: L("Retention periods and transfers are missing for most activities.", "مدد الاحتفاظ وعمليات النقل غير مدونة لمعظم الأنشطة."),
    },
    "GOV-02": {
      answer: "partial",
      notes: L("Reem leads privacy. We assumed an officer is not required.", "تتولى ريم ملف الخصوصية، وافترضنا أن تعيين مسؤول حماية غير لازم."),
      conclusion: "needs-clarification",
      reviewNote: L("The reasoning is not written down. App analytics may count as regular monitoring.", "لم يُوثق التحليل، وقد تُعد تحليلات التطبيق مراقبة منتظمة."),
    },
    "GOV-03": { answer: "unknown", notes: L("Nobody has looked into this yet.", "لم يُبحث هذا الموضوع بعد.") },
    "LAW-01": {
      answer: "partial",
      notes: L("Recorded for orders and employees, not for marketing.", "مدوّن للطلبات والموظفين دون التسويق."),
      evidenceIds: ["EV-02"],
      support: "partial",
    },
    "LAW-02": {
      answer: "yes",
      notes: L("Loyalty members opt in inside the app.", "ينضم أعضاء برنامج الولاء بموافقتهم داخل التطبيق."),
      evidenceIds: ["EV-07"],
      support: "supports",
      conclusion: "no-gap",
      reviewNote: L("Purpose, time and wording are recorded. Withdrawal was demonstrated on a test account.", "الغرض والوقت والنص موثقة، وعُرض العدول على حساب تجريبي."),
    },
    "LAW-03": {
      answer: "no",
      notes: L("Campaigns go to all recent customers.", "تُرسل الحملات إلى جميع العملاء الحديثين."),
      evidenceIds: ["EV-08"],
      support: "supports",
      conclusion: "confirmed-gap",
      reviewNote: L("The sample shows no consent filter and no way to stop messages.", "يُظهر النموذج عدم التصفية حسب الموافقة وعدم وجود وسيلة لإيقاف الرسائل."),
    },
    "TRN-01": {
      answer: "yes",
      notes: L("Published in both languages.", "منشورة باللغتين."),
      evidenceIds: ["EV-01"],
      support: "supports",
      conclusion: "no-gap",
      reviewNote: L("The required topics are present in the version reviewed.", "العناصر المطلوبة موجودة في النسخة التي روجعت."),
    },
    "TRN-02": {
      answer: "partial",
      notes: L("Checkout links to the notice. Forms do not mark optional fields.", "تتضمن صفحة الشراء رابطاً للإشعار، لكن النماذج لا تبيّن الحقول الاختيارية."),
      evidenceIds: ["EV-01"],
      support: "partial",
    },
    "DAT-01": {
      answer: "yes",
      notes: L("We removed date of birth from registration last year.", "حذفنا تاريخ الميلاد من نموذج التسجيل العام الماضي."),
    },
    "DAT-02": {
      answer: "yes",
      notes: L("There is a retention policy.", "توجد سياسة للاحتفاظ بالبيانات."),
      conclusion: "missing-evidence",
      reviewNote: L("No policy or destruction log was provided.", "لم تُقدَّم السياسة ولا سجل إتلاف."),
    },
    "DAT-03": {
      answer: "yes",
      notes: L("Customer care corrects details on request.", "تصحح خدمة العملاء البيانات عند الطلب."),
      evidenceIds: ["EV-04"],
      support: "supports",
    },
    "RGT-01": {
      answer: "yes",
      notes: L("Handled by customer care.", "تتولاها خدمة العملاء."),
      evidenceIds: ["EV-04"],
      support: "does-not-support",
      conclusion: "confirmed-gap",
      reviewNote: L("The procedure allows 45 days. The regulation sets 30.", "يسمح الإجراء بـ 45 يوماً، بينما حددت اللائحة 30 يوماً."),
    },
    "RGT-02": {
      answer: "unknown",
      notes: L("Not sure whether deletion reaches backups or the email platform.", "لا نعلم إن كان الإتلاف يشمل النسخ الاحتياطية ومنصة البريد."),
      conclusion: "needs-clarification",
      reviewNote: L("IT to demonstrate one deletion across all systems.", "على إدارة التقنية عرض عملية إتلاف واحدة على جميع الأنظمة."),
    },
    "VEN-01": {
      answer: "partial",
      notes: L("Contracts exist with all providers.", "توجد عقود مع جميع المزودين."),
      evidenceIds: ["EV-05"],
      support: "partial",
      conclusion: "confirmed-gap",
      reviewNote: L("The courier agreement has no breach notification term and does not name subcontractors.", "لا يتضمن عقد التوصيل بنداً للإشعار عن التسرب ولا يسمي المتعاقدين من الباطن."),
    },
    "VEN-02": { answer: "no", notes: L("Reviewed only when contracts are renewed.", "تتم المراجعة عند تجديد العقود فقط.") },
    "TRF-01": {
      answer: "unknown",
      notes: L("The email platform is a foreign service.", "منصة البريد خدمة أجنبية."),
      conclusion: "needs-clarification",
      reviewNote: L("Confirm hosting and support locations before deciding which transfer rules apply.", "يلزم تأكيد مواقع الاستضافة والدعم قبل تحديد أحكام النقل المنطبقة."),
    },
    "SEC-01": {
      answer: "yes",
      notes: L("Access is reviewed each quarter.", "تُراجع الصلاحيات كل ربع سنة."),
      evidenceIds: ["EV-09"],
      support: "supports",
      conclusion: "no-gap",
      reviewNote: L("Evidence of access control only. Other controls were not examined.", "الدليل يخص ضوابط الوصول فقط، ولم تُفحص الضوابط الأخرى."),
    },
    "SEC-02": {
      answer: "yes",
      notes: L("Procedure updated last month.", "حُدّث الإجراء الشهر الماضي."),
      evidenceIds: ["EV-06"],
      support: "supports",
      conclusion: "no-gap",
      reviewNote: L("Roles and the 72-hour step are defined.", "الأدوار وخطوة الـ 72 ساعة محددة."),
    },
    "SNS-01": {
      answer: "na",
      naReason: L("Namaa sells home goods and does not collect health data from customers or employees.", "تبيع نماء المستلزمات المنزلية ولا تجمع بيانات صحية من العملاء أو الموظفين."),
      conclusion: "not-applicable",
      reviewNote: L("Consistent with the processing inventory.", "يتوافق مع سجل أنشطة المعالجة."),
    },
  };

  const responses: Response[] = QUESTIONS.map((q, i) => {
    const a = answers[q.id] ?? {};
    const history: Response["history"] = [];
    if (a.answer) history.push({ at: at(-28 + (i % 6)), type: "answer", to: a.answer });
    for (const e of a.evidenceIds ?? []) history.push({ at: at(-20 + (i % 5)), type: "evidence-linked", to: e });
    if (a.support) history.push({ at: at(-14 + (i % 4)), type: "support", to: a.support });
    if (a.conclusion) history.push({ at: at(-9 + (i % 4)), type: "conclusion", to: a.conclusion });
    return {
      questionId: q.id,
      answer: a.answer ?? null,
      naReason: a.naReason ?? "",
      notes: a.notes ?? "",
      evidenceIds: a.evidenceIds ?? [],
      support: a.support ?? "not-reviewed",
      conclusion: a.conclusion ?? "pending",
      reviewNote: a.reviewNote ?? "",
      history,
    };
  });

  const finding = (f: Omit<Finding, "createdAt">, ago: number): Finding => ({ ...f, createdAt: at(-ago) });
  const findings: Finding[] = [
    finding({
      id: "F-01", questionId: "RGT-01", type: "confirmed-gap", priority: "high", status: "in-progress", owner: PEOPLE.cx,
      title: L("Rights procedure allows more time than the regulation", "إجراء الحقوق يتيح مدة أطول مما حددته اللائحة"),
      observation: L("The written procedure sets a 45-day target for answering requests. The Implementing Regulation sets 30 days, with one possible extension.", "يحدد الإجراء المكتوب 45 يوماً للرد على الطلبات، في حين حددت اللائحة التنفيذية 30 يوماً مع إمكانية تمديد واحد."),
      evidenceIds: ["EV-04"], evidenceNote: L("Procedure v1.0, Time to respond.", "الإجراء الإصدار 1.0، قسم مدة الاستجابة."),
      impact: L("Staff following the procedure correctly could still answer late.", "قد يتأخر الرد نظاماً حتى مع التزام الموظفين بالإجراء."),
      rationale: L("The limit is explicit and every request is affected.", "المدة صريحة ويتأثر بها كل طلب."),
      recommendation: L("Change the limit to 30 days, set a 20-day internal target and add the extension notice.", "تعديل المدة إلى 30 يوماً، واعتماد هدف داخلي مدته 20 يوماً، وإضافة إشعار التمديد."),
    }, 8),
    finding({
      id: "F-02", questionId: "LAW-03", type: "confirmed-gap", priority: "high", status: "open", owner: PEOPLE.marketing,
      title: L("Promotional SMS sent without a consent check or opt-out", "رسائل ترويجية دون تحقق من الموافقة أو وسيلة إيقاف"),
      observation: L("The last campaign went to all customers from the past 24 months. The message did not say how to stop receiving offers.", "أُرسلت الحملة الأخيرة إلى جميع عملاء آخر 24 شهراً، ولم توضح الرسالة كيفية إيقاف العروض."),
      evidenceIds: ["EV-08"], evidenceNote: L("Campaign template and audience definition.", "قالب الحملة وتعريف الجمهور المستهدف."),
      impact: L("Customers receive messages they did not agree to and cannot stop.", "يتلقى العملاء رسائل لم يوافقوا عليها ولا يمكنهم إيقافها."),
      rationale: L("Large audience, repeated use and direct effect on individuals.", "جمهور واسع واستخدام متكرر وأثر مباشر على الأفراد."),
      recommendation: L("Pause SMS campaigns until a consent filter and a free opt-out are in place.", "إيقاف حملات الرسائل مؤقتاً حتى تتوافر التصفية حسب الموافقة ووسيلة إيقاف مجانية."),
    }, 8),
    finding({
      id: "F-03", questionId: "VEN-01", type: "confirmed-gap", priority: "high", status: "in-progress", owner: PEOPLE.legal,
      title: L("Courier agreement lacks required privacy terms", "عقد التوصيل يفتقر إلى بنود خصوصية مطلوبة"),
      observation: L("The agreement does not require the courier to report personal data breaches and does not identify subcontractors.", "لا يلزم العقد شركة التوصيل بالإشعار عن تسرب البيانات ولا يحدد المتعاقدين من الباطن."),
      evidenceIds: ["EV-05"], evidenceNote: L("Vendor review record, Terms not found.", "سجل مراجعة المورد، البنود غير الموجودة."),
      impact: L("Namaa could learn of a breach too late to meet its own 72-hour duty.", "قد تعلم نماء بالتسرب متأخرة فلا تتمكن من الالتزام بمهلة 72 ساعة."),
      rationale: L("The courier handles names, numbers and addresses for every order.", "تتعامل شركة التوصيل مع أسماء العملاء وأرقامهم وعناوينهم في كل طلب."),
      recommendation: L("Agree a privacy annex covering breach notification and subcontractors.", "الاتفاق على ملحق خصوصية يشمل الإشعار عن التسرب والمتعاقدين من الباطن."),
    }, 7),
    finding({
      id: "F-04", questionId: "TRF-01", type: "needs-clarification", priority: "high", status: "open", owner: PEOPLE.it,
      title: L("Email platform location is not confirmed", "موقع منصة البريد الإلكتروني غير مؤكد"),
      observation: L("The organization does not know where the email platform stores or accesses customer data. Whether the transfer rules apply cannot be decided yet.", "لا تعلم المنشأة أين تحفظ منصة البريد بيانات العملاء أو من أين يتم الوصول إليها، لذا لا يمكن بعد تحديد انطباق أحكام النقل."),
      evidenceIds: ["EV-02"], evidenceNote: L("The inventory marks transfer as to be confirmed.", "يشير السجل إلى أن النقل قيد التأكد."),
      impact: L("If data leaves the Kingdom, safeguards and a risk assessment may be needed.", "إذا كانت البيانات تُنقل خارج المملكة فقد يلزم توفير ضمانات وإجراء تقويم للمخاطر."),
      rationale: L("High until the facts are known, because the platform holds the full customer list.", "مرتفعة حتى تتضح الوقائع، لأن المنصة تحتوي على قائمة العملاء كاملة."),
      recommendation: L("Get written confirmation of hosting and support locations, then reassess.", "الحصول على تأكيد مكتوب لمواقع الاستضافة والدعم ثم إعادة التقييم."),
    }, 7),
    finding({
      id: "F-05", questionId: "DAT-02", type: "missing-evidence", priority: "medium", status: "open", owner: PEOPLE.ops,
      title: L("Retention policy reported but not provided", "سياسة احتفاظ مُبلّغ عنها دون تقديمها"),
      observation: L("The organization reports a retention policy, but no supporting document has been provided.", "تفيد المنشأة بوجود سياسة للاحتفاظ بالبيانات، لكن لم يُقدَّم مستند يدعم ذلك."),
      evidenceIds: [], evidenceNote: L("None linked. A draft schedule in the library has not been reviewed.", "لا يوجد دليل مرتبط. توجد مسودة جدول في المكتبة لم تُراجع."),
      impact: L("It is not possible to tell whether old data is destroyed on time.", "لا يمكن التحقق من إتلاف البيانات القديمة في وقتها."),
      rationale: L("The practice may exist. The evidence does not yet show it.", "قد تكون الممارسة قائمة، لكن الأدلة لا تُظهرها بعد."),
      recommendation: L("Provide the approved schedule and one recent destruction log.", "تقديم الجدول المعتمد وسجل إتلاف حديث."),
    }, 6),
    finding({
      id: "F-06", questionId: "GOV-01", type: "confirmed-gap", priority: "medium", status: "in-progress", owner: PEOPLE.ops,
      title: L("Processing inventory is missing required details", "سجل المعالجة تنقصه تفاصيل مطلوبة"),
      observation: L("Retention periods and transfer details are blank for most of the 14 activities listed.", "مدد الاحتفاظ وتفاصيل النقل فارغة في معظم الأنشطة الأربعة عشر المدرجة."),
      evidenceIds: ["EV-02"], evidenceNote: L("Inventory v0.9.", "السجل الإصدار 0.9."),
      impact: L("Other obligations, such as notices and transfers, cannot be checked reliably.", "لا يمكن التحقق بشكل موثوق من التزامات أخرى كالإشعارات والنقل."),
      rationale: L("The record exists and can be completed quickly.", "السجل موجود ويمكن استكماله سريعاً."),
      recommendation: L("Complete the blank columns with each department owner.", "استكمال الأعمدة الفارغة مع مسؤولي الإدارات."),
    }, 6),
    finding({
      id: "F-07", questionId: "RGT-02", type: "needs-clarification", priority: "medium", status: "open", owner: PEOPLE.it,
      title: L("Reach of deletion across systems is unknown", "مدى شمول الإتلاف لجميع الأنظمة غير معروف"),
      observation: L("Staff could not say whether deletion requests reach backups and the email platform.", "لم يتمكن الموظفون من تأكيد ما إذا كانت طلبات الإتلاف تشمل النسخ الاحتياطية ومنصة البريد."),
      evidenceIds: [], evidenceNote: L("None. A demonstration has been requested.", "لا يوجد. طُلب إجراء عرض عملي."),
      impact: L("A customer could be told their data is gone while copies remain.", "قد يُبلّغ العميل بإتلاف بياناته مع بقاء نسخ منها."),
      rationale: L("Few requests so far, but the answer affects every one of them.", "عدد الطلبات قليل حتى الآن، لكن الإجابة تؤثر فيها جميعاً."),
      recommendation: L("Run one test deletion and record the result for each system.", "تنفيذ عملية إتلاف تجريبية وتوثيق نتيجتها لكل نظام."),
    }, 5),
    finding({
      id: "F-08", questionId: "GOV-02", type: "needs-clarification", priority: "low", status: "open", owner: PEOPLE.ops,
      title: L("Data protection officer decision is not documented", "قرار مسؤول حماية البيانات غير موثق"),
      observation: L("The organization believes an officer is not required but has not recorded why.", "ترى المنشأة أن تعيين مسؤول حماية غير لازم، لكنها لم توثق الأسباب."),
      evidenceIds: [], evidenceNote: L("None provided.", "لم يُقدَّم."),
      impact: L("The decision cannot be explained or revisited as the app grows.", "لا يمكن شرح القرار أو مراجعته مع توسع التطبيق."),
      rationale: L("A short memo would resolve it, and a privacy lead is already in place.", "تكفي مذكرة قصيرة لمعالجته، ويوجد مسؤول عن الخصوصية حالياً."),
      recommendation: L("Write a one-page analysis against the three cases in Article 32.", "إعداد تحليل من صفحة واحدة وفق الحالات الثلاث في المادة (32)."),
    }, 5),
    finding({
      id: "F-09", questionId: "SEC-02", type: "confirmed-gap", priority: "medium", status: "resolved", owner: PEOPLE.it,
      title: L("Incident procedure had no step for notifying the authority", "إجراء الحوادث خلا من خطوة إشعار الجهة المختصة"),
      observation: L("Version 1 covered technical recovery only. Version 2 adds roles and the 72-hour notification step.", "اقتصر الإصدار الأول على التعافي التقني، وأضاف الإصدار الثاني الأدوار وخطوة الإشعار خلال 72 ساعة."),
      evidenceIds: ["EV-06"], evidenceNote: L("Incident procedure v2.0.", "إجراء الحوادث الإصدار 2.0."),
      impact: L("A notification could have been missed or sent late.", "كان من الممكن إغفال الإشعار أو تأخره."),
      rationale: L("Limited to one document and quick to correct.", "يقتصر على مستند واحد وتصحيحه سريع."),
      recommendation: L("Add the notification step and name who decides.", "إضافة خطوة الإشعار وتحديد صاحب القرار."),
    }, 26),
    finding({
      id: "F-10", questionId: "SNS-01", type: "not-applicable", priority: "low", status: "resolved", owner: PEOPLE.ops,
      title: L("Health data controls recorded as not applicable", "ضوابط البيانات الصحية مسجلة على أنها غير منطبقة"),
      observation: L("No processing of health data was found in the inventory or described by the organization.", "لم يتبين من السجل أو من إفادة المنشأة وجود معالجة لبيانات صحية."),
      evidenceIds: ["EV-02"], evidenceNote: L("Inventory v0.9.", "السجل الإصدار 0.9."),
      impact: L("None at present.", "لا يوجد حالياً."),
      rationale: L("Kept on file so the decision can be revisited.", "محفوظة لتسهيل مراجعة القرار."),
      recommendation: L("Reassess before adding health or pharmacy products.", "إعادة التقييم قبل إضافة منتجات صحية أو صيدلانية."),
    }, 6),
  ];

  const action = (
    a: Partial<Action> & Pick<Action, "id" | "title" | "findingId" | "owner" | "priority" | "status">,
    due: number,
  ): Action => ({ closureNote: "", closureEvidenceIds: [], confirmedAt: null, ...a, dueDate: day(due) });
  const actions: Action[] = [
    action({ id: "A-01", findingId: "F-02", owner: PEOPLE.marketing, priority: "high", status: "todo", title: L("Add a free opt-out to every SMS template", "إضافة وسيلة إيقاف مجانية إلى جميع قوالب الرسائل") }, -6),
    action({ id: "A-02", findingId: "F-02", owner: PEOPLE.marketing, priority: "high", status: "doing", title: L("Filter campaign audiences by recorded consent", "تصفية جمهور الحملات حسب الموافقات المسجلة") }, 9),
    action({ id: "A-03", findingId: "F-01", owner: PEOPLE.cx, priority: "high", status: "review", title: L("Change the response limit to 30 days", "تعديل مدة الاستجابة إلى 30 يوماً"), closureNote: L("Procedure v1.1 drafted with a 30-day limit and an extension notice.", "أُعدت مسودة الإصدار 1.1 بمدة 30 يوماً وإشعار التمديد.") }, 4),
    action({ id: "A-04", findingId: "F-03", owner: PEOPLE.legal, priority: "high", status: "doing", title: L("Agree a privacy annex with the courier", "الاتفاق على ملحق خصوصية مع شركة التوصيل") }, 21),
    action({ id: "A-05", findingId: "F-04", owner: PEOPLE.it, priority: "high", status: "todo", title: L("Get written hosting locations from the email platform", "الحصول على بيان مكتوب بمواقع استضافة منصة البريد") }, 5),
    action({ id: "A-06", findingId: "F-05", owner: PEOPLE.ops, priority: "medium", status: "todo", title: L("Provide the approved retention schedule", "تقديم جدول الاحتفاظ المعتمد") }, -2),
    action({ id: "A-07", findingId: "F-06", owner: PEOPLE.ops, priority: "medium", status: "doing", title: L("Complete retention and transfer columns", "استكمال أعمدة الاحتفاظ والنقل") }, 16),
    action({ id: "A-08", findingId: "F-09", owner: PEOPLE.it, priority: "medium", status: "done", title: L("Add the 72-hour notification step", "إضافة خطوة الإشعار خلال 72 ساعة"), closureNote: L("Published as version 2.0.", "نُشر في الإصدار 2.0."), closureEvidenceIds: ["EV-06"], confirmedAt: at(-18) }, -17),
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    profile: {
      name: L("Namaa Commerce", "نماء للتجارة"),
      sector: L("E-commerce, home goods", "تجارة إلكترونية، مستلزمات منزلية"),
      employees: 50,
      assessmentDate: day(0),
      reviewer: L("Dana, Privacy Reviewer", "دانة، مراجِعة الخصوصية"),
      fields: {
        activities: L("Sells home goods online to customers in Saudi Arabia through a website and a mobile app. Runs a loyalty programme and seasonal campaigns from its Riyadh office.", "تبيع المستلزمات المنزلية عبر الإنترنت لعملاء في المملكة من خلال موقع وتطبيق، وتدير برنامج ولاء وحملات موسمية من مكتبها في الرياض."),
        dataCategories: L("Contact details, delivery addresses, order history, app activity, support conversations, and employee and applicant records. Card numbers go directly to the payment gateway.", "بيانات التواصل وعناوين التوصيل وسجل الطلبات ونشاط التطبيق ومحادثات الدعم وسجلات الموظفين والمتقدمين. وتُرسل أرقام البطاقات مباشرة إلى بوابة الدفع."),
        individuals: L("Customers, loyalty members, employees, job applicants and supplier contacts.", "العملاء وأعضاء برنامج الولاء والموظفون والمتقدمون للوظائف وممثلو الموردين."),
        purposes: L("Fulfil orders and returns, support customers, prevent fraud, recommend products, send marketing, and manage employment.", "تنفيذ الطلبات والمرتجعات وخدمة العملاء ومنع الاحتيال والتوصية بالمنتجات والتسويق وإدارة شؤون الموظفين."),
        systems: L("Store platform, mobile app, support desk, payment gateway, courier portal, SMS provider, email platform and payroll service.", "منصة المتجر والتطبيق ونظام الدعم وبوابة الدفع وبوابة شركة التوصيل ومزود الرسائل النصية ومنصة البريد وخدمة الرواتب."),
        storage: L("The store platform and support desk are hosted in the Kingdom. The email platform is a foreign service and its hosting region is not confirmed.", "منصة المتجر ونظام الدعم مستضافان داخل المملكة. أما منصة البريد فخدمة أجنبية لم يُؤكد موقع استضافتها."),
        responsibilities: L("Reem leads privacy and owns the inventory. Faisal owns security and incidents. Lama handles rights requests. Omar owns consent and campaigns. Huda manages provider contracts.", "تتولى ريم ملف الخصوصية وسجل المعالجة، وفيصل الأمن والحوادث، ولمى طلبات أصحاب البيانات، وعمر الموافقات والحملات، وهدى عقود المزودين."),
        scope: L("Customer, marketing and employee data handled by the Riyadh office and its providers.", "بيانات العملاء والتسويق والموظفين التي يعالجها مكتب الرياض ومزودو خدماته."),
        exclusions: L("Technical security testing, financial record-keeping rules, and the supplier marketplace planned for next year.", "الاختبارات الأمنية التقنية وأنظمة حفظ السجلات المالية ومنصة الموردين المخطط لها العام القادم."),
      },
    },
    responses,
    evidence,
    findings,
    actions,
    updatedAt: now.toISOString(),
  };
}
