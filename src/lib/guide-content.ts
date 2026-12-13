export interface Bi {
  ar: string;
  en: string;
}

export interface GuideModule {
  id: string;
  route: string;
  group: "commercial" | "execution" | "finance" | "governance";
  icon: string;
  name: Bi;
  tagline: Bi;
  roles: Bi;
  capabilities: Bi[];
  tip?: Bi;
}

export interface GuideRole {
  code: string;
  name: Bi;
  scope: Bi;
  canSee: Bi[];
  cannot: Bi[];
}

export interface GuideFaq {
  q: Bi;
  a: Bi;
}

export interface GuideTerm {
  term: Bi;
  def: Bi;
}

export const LIFECYCLE: Bi[] = [
  { ar: "مناقصة", en: "Tender" },
  { ar: "عرض سعر", en: "Quotation" },
  { ar: "عقد", en: "Contract" },
  { ar: "تنفيذ", en: "Execution" },
  { ar: "مستخلص", en: "IPC" },
  { ar: "تحصيل", en: "Collection" },
  { ar: "استلام ابتدائي", en: "Initial Handover" },
  { ar: "استلام نهائي", en: "Final Handover" },
];

export const DEMO_ACCOUNTS: { email: string; role: Bi; note: Bi }[] = [
  {
    email: "gm@demo.sa",
    role: { ar: "المدير العام", en: "General Manager" },
    note: { ar: "كل شيء + المالية + الاعتماد النهائي + الأمان", en: "Everything, financials, final approval, security" },
  },
  {
    email: "pmo@demo.sa",
    role: { ar: "إدارة المشاريع", en: "Projects Management" },
    note: { ar: "المحفظة كاملة، الاعتماد الأول للمستخلصات", en: "Full portfolio, first approval step" },
  },
  {
    email: "pm@demo.sa",
    role: { ar: "مدير المشروع", en: "Project Manager" },
    note: { ar: "المشاريع المسندة فقط + الاعتماد الثاني", en: "Assigned projects only, second approval step" },
  },
  {
    email: "eng@demo.sa",
    role: { ar: "مهندس موقع", en: "Site Engineer" },
    note: { ar: "مشاريعه فقط، بدون أي أسعار أو أرباح", en: "Own projects, no prices or profit at all" },
  },
  {
    email: "proc@demo.sa",
    role: { ar: "المشتريات", en: "Procurement" },
    note: { ar: "الموردون ومقاولو الباطن وطلبات التسعير", en: "Suppliers, subcontractors and RFQs" },
  },
  {
    email: "fin@demo.sa",
    role: { ar: "المالية والمستخلصات", en: "Finance & IPC" },
    note: { ar: "المستخلصات والتحصيل والضمانات", en: "IPCs, collections and guarantees" },
  },
  {
    email: "hr@demo.sa",
    role: { ar: "الموارد البشرية", en: "HR" },
    note: { ar: "ملفات الموظفين وتنبيهات الإقامات", en: "Employee files and iqama alerts" },
  },
  {
    email: "client@demo.sa",
    role: { ar: "عميل (عرض فقط)", en: "Client (read only)" },
    note: { ar: "مشروعه ووثائقه فقط، بدون تعديل", en: "Own project and documents, no edits" },
  },
];

export const ROLE_GUIDE: GuideRole[] = [
  {
    code: "GeneralManager",
    name: { ar: "المدير العام", en: "General Manager" },
    scope: { ar: "كل المشاريع وكل الوحدات، وصلاحياته ثابتة وشاملة ولا يمكن تعديلها من مصفوفة الأدوار.", en: "Every project and module. His rights are fixed and full; the permission matrix cannot reduce them." },
    canSee: [
      { ar: "الأرباح والأسعار والمستخلصات والتحصيل", en: "Profits, prices, IPCs and collections" },
      { ar: "الاعتماد النهائي لأي مسار موافقات", en: "Final approval on any workflow" },
      { ar: "إدارة المستخدمين ومصفوفة الصلاحيات وسجل التدقيق", en: "Users, permission matrix and audit log" },
    ],
    cannot: [{ ar: "لا يوجد قيد عليه داخل النظام", en: "Nothing is restricted for this role" }],
  },
  {
    code: "ProjectsManagement",
    name: { ar: "إدارة المشاريع (PMO)", en: "Projects Management (PMO)" },
    scope: { ar: "إشراف على المحفظة كاملة بلا حصر بمشاريع مسندة.", en: "Portfolio-wide oversight, not limited to assigned projects." },
    canSee: [
      { ar: "المناقصات وعروض الأسعار والعقود والضمانات", en: "Tenders, quotations, contracts and guarantees" },
      { ar: "الخطوة الأولى في اعتماد المستخلصات وأوامر التغيير", en: "First step of IPC and change-order approvals" },
    ],
    cannot: [{ ar: "إدارة الصلاحيات والأمان", en: "Security and permission administration" }],
  },
  {
    code: "ProjectManager",
    name: { ar: "مدير المشروع", en: "Project Manager" },
    scope: { ar: "المشاريع المسندة إليه فقط، والتصفية تحدث على الخادم لا في الواجهة.", en: "Only the projects assigned to him; the filter runs on the server, not in the browser." },
    canSee: [
      { ar: "الأسعار والأرباح والضمانات لمشاريعه", en: "Prices, profit and guarantees for his projects" },
      { ar: "الخطوة الثانية في الاعتماد + المستخلصات", en: "Second approval step, plus IPCs" },
    ],
    cannot: [
      { ar: "مشاريع الآخرين", en: "Other people's projects" },
      { ar: "إدارة الصلاحيات", en: "Permission administration" },
    ],
  },
  {
    code: "SiteEngineer",
    name: { ar: "مهندس موقع", en: "Site Engineer" },
    scope: { ar: "مشاريعه فقط، وكل حقل مالي يُحجب من استجابة الخادم قبل وصوله للمتصفح.", en: "His projects only, and every financial field is stripped from the server response before it reaches the browser." },
    canSee: [
      { ar: "التقدم وحالة RAG والوثائق", en: "Progress, RAG status and documents" },
      { ar: "إنشاء التقرير اليومي للموقع", en: "Creating the daily site report" },
    ],
    cannot: [
      { ar: "أي سعر أو ربح أو مستخلص", en: "Any price, profit or IPC" },
      { ar: "العملاء والمناقصات والمشتريات", en: "Clients, tenders and procurement" },
    ],
  },
  {
    code: "Procurement",
    name: { ar: "المشتريات", en: "Procurement" },
    scope: { ar: "المحفظة كاملة للقراءة التشغيلية، بدون أي بيانات مالية للأرباح.", en: "Full portfolio for operational reading, with no profit data." },
    canSee: [
      { ar: "الموردون ومقاولو الباطن", en: "Suppliers and subcontractors" },
      { ar: "طلبات التسعير ومقارنة العروض والترسية", en: "RFQs, quote comparison and award" },
    ],
    cannot: [
      { ar: "الأرباح وقيمة العقود", en: "Profits and contract values" },
      { ar: "المستخلصات والتحصيل", en: "IPCs and collections" },
    ],
  },
  {
    code: "Finance",
    name: { ar: "المالية والمستخلصات", en: "Finance & IPC" },
    scope: { ar: "كل المشاريع للجانب المالي، بدون تعديل على المناقصات أو المشتريات.", en: "All projects for financial work, with no edits to tenders or procurement." },
    canSee: [
      { ar: "المستخلصات والتحصيل والضمانات", en: "IPCs, collections and guarantees" },
      { ar: "التقارير المالية وتكاليف المشاريع", en: "Financial reports and project costing" },
    ],
    cannot: [{ ar: "إدارة الصلاحيات والموارد البشرية", en: "Permissions and HR" }],
  },
  {
    code: "HR",
    name: { ar: "الموارد البشرية", en: "HR" },
    scope: { ar: "ملفات الموظفين كاملة بكل الحقول الحساسة (الإقامة والتأمين والراتب).", en: "Full employee files including sensitive fields (iqama, insurance, salary)." },
    canSee: [
      { ar: "إضافة الموظفين وأرشفتهم", en: "Adding and archiving employees" },
      { ar: "تنبيهات انتهاء الإقامة خلال 30 يوماً", en: "Iqama expiry alerts within 30 days" },
    ],
    cannot: [
      { ar: "الأسعار والأرباح والمستخلصات", en: "Prices, profits and IPCs" },
      { ar: "المناقصات والمشتريات", en: "Tenders and procurement" },
    ],
  },
  {
    code: "ClientViewer",
    name: { ar: "عميل (عرض فقط)", en: "Client (read only)" },
    scope: { ar: "مشروعه المسند فقط، وبقراءة فقط: لا إنشاء ولا تعديل ولا أرشفة.", en: "His assigned project only, read only: no create, edit or archive." },
    canSee: [
      { ar: "التقدم والوثائق والمراسلات المصرح بها", en: "Progress and the documents and letters shared with him" },
      { ar: "المستخلصات المعتمدة بعد اكتمال الاعتماد", en: "IPCs once their approval chain is complete" },
    ],
    cannot: [
      { ar: "أي إنشاء أو تعديل", en: "Any create or edit" },
      { ar: "الأرباح أو تكاليف الشركة", en: "Profits or company costs" },
    ],
  },
];

export const MODULES: GuideModule[] = [
  {
    id: "mod-dashboard",
    route: "/reports",
    group: "governance",
    icon: "BarChart3",
    name: { ar: "لوحة المؤشرات والتقارير", en: "Dashboards & Reports" },
    tagline: {
      ar: "أول شاشة بعد الدخول: التحصيل والمحتجز، الضمانات وتواريخ انتهائها، المناقصات ومواعيد تقديمها، تركّز العملاء، تأخر الجدول وأوامر التغيير، ومنحنى التقدم.",
      en: "The first screen after sign-in: collection and retention, bonds and their expiry, tenders and their deadlines, client concentration, schedule slippage and change orders, plus the progress chart.",
    },
    roles: { ar: "كل الأدوار المسجلة (الأرقام المالية تظهر لمن يملك صلاحيتها فقط)", en: "Every signed-in role (financial figures only for those allowed)" },
    capabilities: [
      { ar: "بطاقات مؤشرات: المشاريع النشطة، قيمة العقود، المستخلصات، المحصل، غير المحصل، المحتجز، الضمانات القريبة من الانتهاء، الموافقات المعلقة", en: "KPI cards: active projects, contract value, billed, collected, outstanding, retention, bonds nearing expiry, pending approvals" },
      { ar: "كل رقم في اللوحة رابط: الضغط عليه يفتح الشاشة التي تحمل السجلات خلفه (المستخلصات، العقود، الضمانات، الموافقات، المناقصات، العملاء، المشاريع، أوامر التغيير)", en: "Every figure is a link: clicking it opens the screen holding the records behind it (IPCs, contracts, bonds, approvals, tenders, clients, projects, change orders)" },
      { ar: "بطاقة التحصيل والمحتجز: المستخلص، المحصل، غير المحصل، المحتجز، نسبة التحصيل، وجدول بكل مشروع", en: "Collection and retention card: billed, collected, outstanding, retention, collection rate, and a per-project table" },
      { ar: "بطاقة جدول الدفعات: مراحل مستحقة ولم تُسدّد، وما يستحق خلال 30 يوماً، وإجمالي الجدول", en: "Payment milestones card: due and unsettled, due within 30 days, and the schedule total" },
      { ar: "بطاقة الالتزام النظامي: الضمانات السارية، والضمانات التي تنتهي خلال 60 يوماً بعدد أيام كل واحد، والأرقام الضريبية الناقصة، والإقامات التي تنتهي خلال 30 يوماً", en: "Statutory standing card: active bonds, bonds expiring within 60 days with the days left for each, missing VAT numbers, and iqamas expiring within 30 days" },
      { ar: "بطاقة المناقصات: القيمة قيد الدراسة والتقديم، نسبة الفوز، توزيع الحالات بالقيمة، وأقرب مواعيد تقديم", en: "Tenders card: value under study and submitted, win rate, status split by value, and the nearest submission deadlines" },
      { ar: "بطاقة تركّز العملاء: أعلى خمسة عملاء بنسبة كل واحد من إجمالي قيمة العقود، وتنبيه عند تجاوز عميل 30%", en: "Client concentration card: the top five clients with each one's share of total contract value, flagged when a client passes 30%" },
      { ar: "بطاقة الجدول الزمني: المشاريع المتأخرة عن المخطط بنسبة الفارق، وأوامر التغيير المعلقة والمعتمدة بالقيمة", en: "Schedule card: projects behind plan with the gap percentage, and pending and approved change orders by value" },
      { ar: "مخطط المخطط مقابل الفعلي لكل مشروع، وجدول المستخلصات حسب الحالة", en: "Planned versus actual progress per project, and IPCs by status" },
      { ar: "جدول تكاليف المشاريع والربح المتوقع (Job Costing & WIP) مع تنبيه أن التكلفة مُدخلة يدوياً وليست مجموع قيود مصروفات", en: "Job costing and expected profit table (WIP), with a note that cost is entered by hand rather than summed from expense entries" },
      { ar: "قائمة صريحة أسفل اللوحة بما لا تعرضه ولماذا: التكلفة الحقيقية، التدفق النقدي، السعودة وحماية الأجور، السلامة، ورمز QR الضريبي", en: "An explicit list at the bottom of what the dashboard does not show and why: true cost, cash flow, Saudization and wage protection, safety, and the ZATCA QR code" },
      { ar: "تصدير CSV وطباعة PDF بالترويسة الرسمية", en: "CSV export and print-to-PDF with the official header" },
      { ar: "مركز التنبيهات: الاعتمادات المعلقة تُبنى مباشرة من المسارات الحقيقية", en: "Alert centre: pending approvals are generated live from real workflows" },
    ],
    tip: { ar: "الأرقام كلها محسوبة على الخادم من بياناتك الفعلية، وليست أرقام عرض ثابتة.", en: "Every number is computed server-side from your live data, not hardcoded for the demo." },
  },
  {
    id: "mod-company",
    route: "/company",
    group: "governance",
    icon: "Building2",
    name: { ar: "ملف الشركة والهوية", en: "Company Profile & Identity" },
    tagline: {
      ar: "البيانات الرسمية التي تظهر في الترويسة وكل مستند مطبوع، مع الهيكل التنظيمي.",
      en: "The official data used on every printed document header, plus the organisation chart.",
    },
    roles: { ar: "عرض للجميع، والتعديل للمدير العام ومن يملك صلاحية تعديل ملف الشركة", en: "Visible to all; editable by the GM and anyone holding the company-edit permission" },
    capabilities: [
      { ar: "الاسم العربي والإنجليزي، النبذة، التخصص، المقر", en: "Arabic and English name, about, specialisation, headquarters" },
      { ar: "السجل التجاري والرقم الضريبي وسنة التأسيس", en: "CR number, VAT number and founding year" },
      { ar: "الهيكل التنظيمي: الإدارة، PMO، مديرو المشاريع، المالية، المشتريات، الموارد البشرية", en: "Organisation chart: management, PMO, project managers, finance, procurement, HR" },
    ],
  },
  {
    id: "mod-clients",
    route: "/clients",
    group: "commercial",
    icon: "Users",
    name: { ar: "العملاء", en: "Clients" },
    tagline: { ar: "سجل موحد للعملاء بالقطاع الخاص والحكومي وشبه الحكومي، هو مصدر كل عرض سعر.", en: "One registry for private, government and semi-government clients; the source for every quotation." },
    roles: { ar: "إدارة المشاريع ومدير المشروع (بصلاحية عرض المناقصات)", en: "PMO and project managers (tenders-view permission)" },
    capabilities: [
      { ar: "تعديل بيانات العميل من زر «تعديل» في صفه، مع تسجيل القيم القديمة والجديدة في سجل التدقيق", en: "Edit a client from its row Edit button; the old and new values go to the audit log" },
      { ar: "الرقم الضريبي للعميل بصيغة 15 رقماً يبدأ وينتهي بـ 3، ويظهر في الفاتورة الضريبية كمشتري", en: "Client VAT number in 15 digits starting and ending with 3; it appears as the buyer VAT on the tax invoice" },
      { ar: "زر «الأرشيف» يعرض العملاء المؤرشفين، ومنه زر استرجاع يعيد العميل إلى القائمة النشطة، وزر «عرض النشط» يرجعك للقائمة", en: "The Archive toggle lists archived clients, Restore returns one to the active list, and Show active brings you back" },
      { ar: "إضافة عميل بكود فريد وتحقق من الحقول", en: "Add a client with a unique code and field validation" },
      { ar: "أرشفة العميل بدل الحذف النهائي", en: "Archive a client instead of hard delete" },
      { ar: "بحث وتصفية بالقطاع والمدينة", en: "Search and filter by sector and city" },
    ],
  },
  {
    id: "mod-tenders",
    route: "/tenders",
    group: "commercial",
    icon: "Briefcase",
    name: { ar: "المناقصات", en: "Tenders" },
    tagline: { ar: "خط أنابيب المناقصات من الدراسة حتى الترسية أو الخسارة.", en: "The tender pipeline from study through award or loss." },
    roles: { ar: "من يملك صلاحية عرض المناقصات، وتغيير الحالة لمن يملك صلاحية الاعتماد", en: "Anyone with tenders-view; status changes need approval rights" },
    capabilities: [
      { ar: "أرشفة المناقصة من زر الأرشفة، وعرض المؤرشف بزر «الأرشيف» ثم الرجوع بزر «عرض النشط»، والاسترجاع من داخل القائمة المؤرشفة", en: "Archive a tender, list the archived ones with the Archive toggle, return with Show active, and restore from inside the archived list" },
      { ar: "إلغاء المناقصة من قائمة الحالة يفتح نافذة بسبب إلزامي، ويُحفظ السبب في ملاحظات المناقصة ويبقى سجلها كاملاً", en: "Cancelling a tender from its status list opens a dialog that requires a reason; the reason is saved in the tender's notes and the record stays complete" },
      { ar: "خمس حالات: قيد الدراسة، مقدّمة، فائزة، خاسرة، ملغاة", en: "Five statuses: under study, submitted, won, lost, cancelled" },
      { ar: "تاريخ آخر موعد للتقديم والقيمة التقديرية", en: "Submission deadline and estimated value" },
      { ar: "ربط المناقصة بعميل من السجل", en: "Link the tender to a client from the registry" },
    ],
  },
  {
    id: "mod-quotations",
    route: "/quotations",
    group: "commercial",
    icon: "FileSpreadsheet",
    name: { ar: "عروض الأسعار وجداول الكميات", en: "Quotations & BOQ" },
    tagline: { ar: "قلب العمل التجاري: جدول كميات هرمي، تسعير من التكلفة، ثم تحويل العرض الفائز إلى عقد ومشروع.", en: "The commercial core: a hierarchical BOQ, cost-driven pricing, then one-click conversion to contract and project." },
    roles: { ar: "المدير العام وإدارة المشاريع ومدير المشروع", en: "GM, PMO and project managers" },
    capabilities: [
      { ar: "أقسام وبنود بترتيب هرمي داخل الجدول", en: "Sections and items in a hierarchical BOQ" },
      { ar: "تحليل تكلفة البند: مواد، عمالة، معدات، مقاول باطن، مصاريف", en: "Item cost breakdown: materials, labour, equipment, subcontractor, expenses" },
      { ar: "المصاريف الإدارية والربح والاحتياطي ثم ضريبة 15%", en: "Overhead, profit, contingency, then 15% VAT" },
      { ar: "طباعة عرض السعر بقالب الشركة", en: "Print the quotation on the company template" },
      { ar: "تحويل العرض إلى عقد + مشروع مع نقل بنود الكميات", en: "Convert to contract + project, carrying the BOQ items across" },
    ],
    tip: { ar: "التحويل مقفول ضد التكرار: لو ضغطت مرتين يرجّع لك نفس المشروع والعقد بدل ما يعمل نسخة ثانية.", en: "Conversion is locked against duplicates: a second click returns the same project and contract instead of creating another copy." },
  },
  {
    id: "mod-contracts",
    route: "/contracts",
    group: "commercial",
    icon: "FileCheck2",
    name: { ar: "العقود", en: "Contracts" },
    tagline: { ar: "سجل العقود بأنواعها ونسب الدفعة المقدمة والمحجوز، وهو المرجع الذي تُحسب منه المستخلصات.", en: "The contract registry with types, advance and retention percentages; the reference every IPC is calculated from." },
    roles: { ar: "عرض لمن يملك صلاحية العقود، والإنشاء والأرشفة للمدير العام وإدارة المشاريع ومدير المشروع", en: "View for contracts permission holders; create and archive for GM, PMO and project managers" },
    capabilities: [
      { ar: "تعديل العقد من زر تعديل: العنوان والقيمة والمدة ونسب المقدمة والمحجوز والحالة، مع تحذير أن المستخلصات المعتمدة لا تتغير", en: "Edit a contract from its Edit button: title, value, duration, advance and retention percentages and status, with a warning that approved IPCs do not change" },
      { ar: "أرشفة العقد واسترجاعه في أي وقت من الشاشة نفسها دون فقدان أي سجل", en: "Archive and restore a contract from the same screen at any time without losing any record" },
      { ar: "أربعة أنواع: مقطوعية، أسعار وحدات، تكلفة + نسبة، تسليم مفتاح", en: "Four types: lump sum, unit price, cost-plus, turnkey" },
      { ar: "نسب الدفعة المقدمة والمحجوز وحدود غرامات التأخير", en: "Advance, retention and delay-penalty caps" },
      { ar: "منع ربط عقد نشط ثانٍ بنفس المشروع", en: "Blocks a second active contract on the same project" },
      { ar: "جدول الدفعات يظهر داخل نافذة تعديل العقد: كل مرحلة بنسبتها ومبلغها وتاريخ استحقاقها وحالتها، وسطر إجمالي يقابل قيمة العقد", en: "The payment schedule shows inside the contract edit dialog: each milestone with its percentage, amount, due date and status, plus a total line against the contract value" },
    ],
  },
  {
    id: "mod-guarantees",
    route: "/guarantees",
    group: "commercial",
    icon: "ShieldCheck",
    name: { ar: "الضمانات والتأمينات", en: "Guarantees & Insurance" },
    tagline: { ar: "الضمانات البنكية وبوالص التأمين مع تنبيهات انتهاء على 30 و60 و90 يوماً.", en: "Bank guarantees and insurance policies with 30, 60 and 90 day expiry alerts." },
    roles: { ar: "المدير العام وإدارة المشاريع ومدير المشروع والمالية", en: "GM, PMO, project managers and finance" },
    capabilities: [
      { ar: "تعديل الضمان: البنك المصدر والمبلغ وتاريخ الانتهاء والحالة والملاحظات، مع سجل تدقيق لكل تغيير", en: "Edit a guarantee: issuer bank, amount, expiry date, status and notes, with an audit entry for every change" },
      { ar: "خمسة أنواع: ابتدائي، حسن تنفيذ، دفعة مقدمة، صيانة، بوليصة تأمين", en: "Five types: bid bond, performance, advance payment, maintenance, insurance" },
      { ar: "حساب الأيام المتبقية وتصنيفها إلى 30/60/90", en: "Days remaining computed and bucketed into 30/60/90" },
      { ar: "ربط الضمان بالعقد ورقم المرجع والبنك المُصدر", en: "Link to the contract with reference number and issuing bank" },
    ],
  },
  {
    id: "mod-projects",
    route: "/projects",
    group: "execution",
    icon: "HardHat",
    name: { ar: "المشاريع", en: "Projects" },
    tagline: { ar: "قائمة المشاريع بحالة RAG ونسبة التقدم، ومصدرها العقد أو الإنشاء المباشر.", en: "The project list with RAG status and progress, sourced from contracts or created directly." },
    roles: { ar: "من يملك صلاحية عرض المشاريع، ومحدود بالمشاريع المسندة لغير أصحاب الصلاحية الشاملة", en: "Anyone with projects-view, limited to assigned projects unless they see the whole portfolio" },
    capabilities: [
      { ar: "زر مشروع جديد في رأس الشاشة: يقترح رمز المشروع التالي تلقائياً ويسمح بتعديله، ويرفض الرمز المكرر برسالة واضحة", en: "A New Project button on the header: it suggests the next free project code, lets you edit it, and rejects a duplicate with a clear message" },
      { ar: "من المشروع الجديد يمكن إنشاء عقد مرتبط به مباشرة، وهو المسار المعتاد عند توقيع عقد جديد", en: "A new project can carry a new contract straight away, the usual path when a contract is signed" },
      { ar: "تعديل المشروع من زر تعديل: الاسم والعميل والقطاع والمنطقة والتصنيف والحالة والتواريخ والميزانية", en: "Edit a project from its Edit button: name, client, sector, region, category, status, dates and budget" },
      { ar: "زر «الأرشيف» يعرض المشاريع المؤرشفة، ومنه زر استرجاع يعيد أي مشروع إلى قائمة العمل، وزر «عرض النشط» يرجعك للقائمة", en: "The Archive toggle lists archived projects, Restore returns any of them to the working list, and Show active brings you back" },
      { ar: "حالة RAG (أخضر/أصفر/أحمر) ونسبة التقدم مقابل المخطط", en: "RAG status (green/amber/red) and actual versus planned progress" },
      { ar: "إخفاء تام للأرباح والأسعار لأي دور غير مالي", en: "Prices and profit fully stripped for any non-financial role" },
      { ar: "أرشفة المشروع مع منع الأرشفة لو عليه عقد أو مستخلص نشط", en: "Archive a project, blocked while it has an active contract or IPC" },
    ],
  },
  {
    id: "mod-project-file",
    route: "/projects/1",
    group: "execution",
    icon: "ClipboardList",
    name: { ar: "ملف المشروع (WBS ومنحنى S)", en: "Project File (WBS & S-Curve)" },
    tagline: { ar: "الشاشة التنفيذية للمشروع: هيكل تجزئة العمل، الجدول الزمني، منحنى S، المخاطر، والاستلام.", en: "The execution screen for one project: WBS, timeline, S-curve, risks and handover." },
    roles: { ar: "المشروع المسند فقط، أو كل المشاريع لأصحاب الصلاحية الشاملة", en: "Assigned project only, or all projects for full-scope roles" },
    capabilities: [
      { ar: "هيكل تجزئة العمل مع نسب الإنجاز لكل مهمة", en: "Work breakdown structure with completion per task" },
      { ar: "مخطط زمني ومنحنى S (المخطط مقابل الفعلي)", en: "Timeline and S-curve (planned versus actual)" },
      { ar: "تحذير تأخير مبكر عند تجاوز الانحراف الحد المسموح", en: "Early delay warning when the variance passes the threshold" },
      { ar: "سجل المخاطر والقضايا وخطط المعالجة", en: "Risks and issues register with mitigation plans" },
      { ar: "محاضر الاستلام وقائمة الملاحظات (Punch List)", en: "Handover minutes and punch list" },
    ],
  },
  {
    id: "mod-daily",
    route: "/daily-reports",
    group: "execution",
    icon: "ClipboardList",
    name: { ar: "التقارير اليومية", en: "Daily Site Reports" },
    tagline: { ar: "تقرير الموقع اليومي من الموبايل: الطقس، العمالة، المعدات، الأعمال، وتوقيع مرسوم بالإصبع.", en: "The daily site report from a phone: weather, labour, equipment, work done, and a finger-drawn signature." },
    roles: { ar: "مهندس الموقع ومدير المشروع وإدارة المشاريع", en: "Site engineer, project manager and PMO" },
    capabilities: [
      { ar: "ترقيم تلقائي لكل تقرير داخل المشروع", en: "Automatic numbering per project" },
      { ar: "توقيع إلكتروني مرسوم يُحفظ مع التقرير", en: "A drawn e-signature stored with the report" },
      { ar: "تجميع العمالة والمعدات أسبوعياً وشهرياً", en: "Weekly and monthly labour and equipment roll-ups" },
      { ar: "طباعة التقرير بترويسة الشركة", en: "Print with the company header" },
    ],
  },
  {
    id: "mod-ipcs",
    route: "/ipcs",
    group: "finance",
    icon: "Receipt",
    name: { ar: "المستخلصات والتحصيل", en: "IPCs & Collections" },
    tagline: { ar: "حساب المستخلص آلياً من نسب العقد، ثم مسار اعتماد ثلاثي، ثم تسجيل التحصيل الفعلي.", en: "The IPC is computed from the contract percentages, approved in three steps, then collected against." },
    roles: { ar: "المدير العام وإدارة المشاريع ومدير المشروع والمالية", en: "GM, PMO, project managers and finance" },
    capabilities: [
      { ar: "الفاتورة الضريبية لكل مستخلص بزر فاتورة ضريبية: أرقام البائع والمشتري الضريبية، السجل التجاري، تفصيل الخصومات، ورمز QR وفق لائحة زاتكا", en: "A tax invoice per IPC from its Tax Invoice button: seller and buyer VAT numbers, CR number, deduction breakdown and a ZATCA QR code" },
      { ar: "المحصّل يُحسب من سجل التحصيلات: كل تحصيل صف بتاريخه ومرجعه وطريقة دفعه، والمحصّل على المستخلص مجموعها", en: "Collected amounts are derived from the collection log: every collection is a row with date, reference and method, and the IPC collected figure is their sum" },
      { ar: "شارة تحذير على أي مستخلص يكون محصّله مختلفاً عن مجموع تحصيلاته، فلا يمر تعارض مالي بصمت", en: "A warning badge on any IPC whose collected amount differs from its collection log, so a money conflict never passes silently" },
      { ar: "خصم الدفعة المقدمة والمحجوز آلياً من نسب العقد", en: "Advance and retention deducted automatically from the contract percentages" },
      { ar: "ضريبة 15% وصافي المستحق لكل مستخلص", en: "15% VAT and net payable per IPC" },
      { ar: "مسار اعتماد ثلاثي يُنشأ تلقائياً مع كل مستخلص", en: "A three-step approval workflow created with every IPC" },
      { ar: "تحصيل جزئي متعدد مع منع تجاوز صافي المستحق", en: "Multiple partial collections with an over-collection guard" },
      { ar: "منع التحصيل قبل الاعتماد ومنع تغيير الحالة يدوياً", en: "No collection before approval, and no manual status overrides" },
    ],
    tip: { ar: "حالة المستخلص تُحسب من الاعتماد والتحصيل فقط، لا تُكتب يدوياً.", en: "IPC status is derived from approvals and collections only; it is never typed in by hand." },
  },
  {
    id: "mod-change-orders",
    route: "/change-orders",
    group: "finance",
    icon: "GitPullRequest",
    name: { ar: "أوامر التغيير", en: "Change Orders" },
    tagline: { ar: "أعمال إضافية أو مطالبات تمديد زمني (EOT) تُعتمد قبل أن تدخل في المستخلص.", en: "Extra works or time-extension claims (EOT) that must be approved before they reach an IPC." },
    roles: { ar: "الإنشاء للمدير العام وإدارة المشاريع ومدير المشروع والمالية، والاعتماد لمن يملك صلاحية الاعتماد", en: "Raised by GM, PMO, project managers and finance; approved by approval-permission holders" },
    capabilities: [
      { ar: "قيمة مالية أو أيام تمديد أو الاثنان", en: "A monetary value, extension days, or both" },
      { ar: "ترقيم مسلسل تلقائي (CO-YYYY-001)", en: "Automatic serial numbering (CO-YYYY-001)" },
      { ar: "حالة معلق ثم معتمد أو مرفوض", en: "Pending, then approved or rejected" },
      { ar: "مسار اعتماد من ثلاث خطوات يُنشأ تلقائياً مع أمر التغيير، ويظهر في محرك الموافقات ومركز التنبيهات حتى يُعتمد أو يُرفض، ويُغلق تلقائياً بعد البت فيه", en: "A three-step approval workflow is created automatically with the change order, appears in the approvals engine and the alert centre until it is decided, and is closed automatically once decided" },
    ],
  },
  {
    id: "mod-procurement",
    route: "/procurement",
    group: "finance",
    icon: "ShoppingCart",
    name: { ar: "المشتريات والموردون", en: "Procurement & Suppliers" },
    tagline: { ar: "سجل الموردين ومقاولي الباطن، وطلبات التسعير مع مقارنة العروض والترسية.", en: "Supplier and subcontractor registry, plus RFQs with quote comparison and award." },
    roles: { ar: "المشتريات وإدارة المشاريع والمدير العام", en: "Procurement, PMO and the GM" },
    capabilities: [
      { ar: "تعديل المورد ومقاول الباطن من زر تعديل في صف كل منهما", en: "Edit a supplier or subcontractor from the Edit button on its row" },
      { ar: "الرقم الضريبي للمورد ومقاول الباطن مطلوب لفاتورة الشراء المتوافقة مع زاتكا، ويُدقق بصيغة 15 رقماً", en: "A supplier and subcontractor VAT number is required for a ZATCA-compliant purchase invoice, validated at 15 digits" },
      { ar: "أرشفة المورد أو مقاول الباطن من زر الأرشفة، واسترجاعه من قائمة «الأرشيف»", en: "Archive a supplier or subcontractor from its Archive button and restore it from the Archive list" },
      { ar: "عرض السعر: تغيير الحالة بين قيد المقارنة والترسية والإغلاق والإلغاء، وتحديد تاريخ الاستحقاق", en: "RFQ: move the status between comparing, awarded, closed and cancelled, and set the due date" },
      { ar: "تصنيف المورد وتقييمه من 1 إلى 5", en: "Supplier category and a 1 to 5 rating" },
      { ar: "طلب تسعير بعدة عروض ثم مقارنة", en: "An RFQ with several quotes, then comparison" },
      { ar: "ترسية العرض الفائز مع تسجيل القرار", en: "Award the winning quote with the decision logged" },
    ],
  },
  {
    id: "mod-hr",
    route: "/hr",
    group: "finance",
    icon: "Users",
    name: { ar: "الموارد البشرية والعمالة", en: "HR & Labour" },
    tagline: { ar: "ملفات الموظفين وتوزيعهم على المشاريع وتنبيهات انتهاء الإقامة والتأمين.", en: "Employee files, project allocation, and iqama and insurance expiry alerts." },
    roles: { ar: "الموارد البشرية وإدارة المشاريع والمدير العام (الحقول الحساسة لهذه الأدوار فقط)", en: "HR, PMO and the GM (sensitive fields for these roles only)" },
    capabilities: [
      { ar: "تعديل بيانات الموظف: الاسم والمسمى والقسم والمشروع المسند وتاريخ انتهاء الإقامة", en: "Edit an employee: name, job title, department, assigned project and iqama expiry" },
      { ar: "أرشفة الموظف من زر الأرشفة، واسترجاعه من قائمة «الأرشيف» ثم «عرض النشط» للرجوع", en: "Archive an employee from its Archive button, restore from the Archive list, then Show active to return" },
      { ar: "رقم وظيفي فريد وملف كامل لكل موظف", en: "A unique employee number and a full file per employee" },
      { ar: "توزيع الموظف على مشروع", en: "Allocation of an employee to a project" },
      { ar: "أيام متبقية للإقامة وتنبيه خلال 30 يوماً", en: "Days left on the iqama, with an alert inside 30 days" },
      { ar: "إخفاء الراتب ورقم الإقامة عن غير المصرح لهم", en: "Salary and iqama number hidden from everyone else" },
    ],
  },
  {
    id: "mod-documents",
    route: "/documents",
    group: "governance",
    icon: "FolderOpen",
    name: { ar: "الوثائق والمراسلات", en: "Documents & Correspondence" },
    tagline: { ar: "مستودع موحد لكل مشروع، وترقيم مسلسل للخطابات الصادرة والواردة، وروابط Google Drive.", en: "One archive per project, serial-numbered outgoing and incoming letters, and Google Drive links." },
    roles: { ar: "كل الأدوار ما عدا العميل في التعديل (العميل يرى المصرح له فقط)", en: "Every role except the client for edits (the client sees only what is shared)" },
    capabilities: [
      { ar: "تعديل موضوع الخطاب وجهته من زر تعديل داخل تبويب المراسلات المسلسلة؛ الرقم المسلسل والاتجاه والتاريخ لا تتغير بعد الإصدار", en: "Edit a letter subject and party from its Edit button inside the serial correspondence tab; the serial, direction and date never change after issue" },
      { ar: "ترقيم موحد بأربع خانات يكمل بعد أعلى رقم قائم في السجل، فلا يتكرر رقم ولا يعود العد للخلف", en: "Uniform four-digit numbering that continues after the highest number in the register, so no number repeats and the counter never goes back" },
      { ar: "تبويبان: الوثائق والمخططات، والمراسلات المسلسلة، وزر «تعديل خطاب» في تبويب الوثائق ينقلك مباشرة إلى المراسلات", en: "Two tabs: documents and drawings, and serial correspondence, plus an Edit-letter button in the documents tab that takes you straight to the correspondence" },
      { ar: "رقم مسلسل تلقائي: SMBA-OUT / SMBA-IN / DOC", en: "Automatic serial: SMBA-OUT, SMBA-IN and DOC" },
      { ar: "تصنيف الوثيقة وإصدارها ووسومها", en: "Category, revision and tags per document" },
      { ar: "تتبع عدد مرات الفتح وآخر فتح", en: "Open count and last opened time" },
      { ar: "بحث وتصفية بالتصنيف", en: "Search and category filter" },
    ],
  },
  {
    id: "mod-approvals",
    route: "/approvals",
    group: "governance",
    icon: "CheckSquare",
    name: { ar: "الموافقات (DOA)", en: "Approvals (DOA)" },
    tagline: { ar: "محرك اعتماد ثلاثي: إدارة المشاريع ثم مدير المشروع ثم المدير العام.", en: "A three-step approval engine: PMO, then project manager, then the general manager." },
    roles: { ar: "كل من يملك صلاحية عرض أو اعتماد الموافقات، وكل خطوة تُنفَّذ بدورها", en: "Anyone with approvals view or approve; each step must be taken by its own role" },
    capabilities: [
      { ar: "كل مسار يعرض خطواته وأدوارها والقرار في كل خطوة، والاعتماد يتقدم خطوة خطوة حتى الإغلاق", en: "Every workflow shows its steps, roles and each step decision; approving advances one step at a time to closure" },
      { ar: "إلغاء مسار اعتماد معلّق من الشاشة نفسها مع سبب، ويبقى السجل في سجل التدقيق", en: "Cancel a pending approval workflow from the same screen with a reason, and the record stays in the audit log" },
      { ar: "مسار يُنشأ تلقائياً مع كل مستخلص", en: "A workflow created automatically with every IPC" },
      { ar: "رفض أو اعتماد مع تعليق إلزامي اختياري", en: "Approve or reject with an optional comment" },
      { ar: "مزامنة القرار النهائي مع المستخلص أو أمر التغيير", en: "The final decision syncs back to the IPC or change order" },
      { ar: "المدير العام يستطيع اعتماد أي خطوة", en: "The GM can act on any step" },
    ],
  },
  {
    id: "mod-admin",
    route: "/admin",
    group: "governance",
    icon: "Lock",
    name: { ar: "الصلاحيات والأمان", en: "RBAC & Security" },
    tagline: { ar: "إدارة المستخدمين، إسناد المشاريع، مصفوفة الصلاحيات، وسجل التدقيق الكامل.", en: "User management, project assignment, the permission matrix and the full audit log." },
    roles: { ar: "المدير العام ومن يملك صلاحية إدارة الأمان", en: "The GM and anyone with security administration" },
    capabilities: [
      { ar: "ثمانية مستخدمين تجريبيين، واحد لكل دور: gm@pmo@pm@eng@proc@fin@hr@client، وكل واحد بصلاحيات دوره لا بصلاحيات المدير العام", en: "Eight demo users, one per role: gm@pmo@pm@eng@proc@fin@hr@client, each with that role's permissions rather than the GM's" },
      { ar: "مفتاح «دخول تجريبي سريع حسب الدور»: عند تشغيله تظهر في صفحة الدخول ثمانية أزرار، زر لكل دور، وكل زر يدخل بمستخدم حقيقي بصلاحيات دوره؛ وإيقافه يخفيها فوراً بلا نشر جديد", en: "A Quick demo sign-in switch: when on, the sign-in page shows eight buttons, one per role, each signing in a real user with that role's permissions; turning it off hides them immediately without a redeploy" },
      { ar: "صلاحيات كتابة صريحة إلى جانب العرض: إنشاء وأرشفة العقود، رفع أوامر التغيير، وتسجيل الاستلام الابتدائي؛ فلا يكفي امتلاك صلاحية العرض لإنشاء سجل مالي", en: "Explicit write permissions beside view ones: create and archive contracts, raise change orders, record handovers, so a view permission alone never creates a financial record" },
      { ar: "تغيير أي صلاحية من المصفوفة يسري على المستخدم في طلبه التالي مباشرة، ويُقيَّد في سجل التدقيق بالقيمة القديمة والجديدة", en: "A matrix change takes effect on the user's next request and is written to the audit log with the old and new value" },
      { ar: "لوحة فحص تكامل البيانات: تقرأ من قاعدة البيانات مباشرة وتعرض كل تعارض بدرجته وعدده ونموذج منه ورابط للشاشة المعنية", en: "Data integrity panel: reads the database directly and shows every conflict with its severity, count, a sample and a link to the screen" },
      { ar: "أي شاشة تفقد جلستها تحوّلك إلى تسجيل الدخول بدل أن تنتظر بلا نهاية", en: "A screen that loses its session sends you to sign-in instead of waiting forever" },
      { ar: "إنشاء مستخدم بدور وكلمة مرور تحقق الشرط", en: "Create a user with a role and a password that meets the rule" },
      { ar: "إسناد المشاريع لكل مستخدم", en: "Assign projects to each user" },
      { ar: "تفعيل أو تعطيل أي صلاحية لكل دور", en: "Toggle any permission for any role" },
      { ar: "سجل تدقيق: من، ماذا، متى، من أي IP، والقيم قبل وبعد", en: "Audit log: who, what, when, from which IP, with before and after values" },
    ],
    tip: { ar: "صلاحيات المدير العام ثابتة ولا يمكن تقليصها من المصفوفة.", en: "The GM's rights are fixed and cannot be reduced from the matrix." },
  },
  {
    id: "mod-imports",
    route: "/imports",
    group: "governance",
    icon: "Upload",
    name: { ar: "استيراد البيانات", en: "Data Import" },
    tagline: { ar: "استيراد CSV للعملاء والموردين والمشاريع والعقود مع معاينة قبل الحفظ.", en: "CSV import for clients, suppliers, projects and contracts, with a preview before saving." },
    roles: { ar: "من يملك صلاحية إدارة الأمان", en: "Security administration holders" },
    capabilities: [
      { ar: "أربع وجهات استيراد جاهزة بقوالب", en: "Four import targets with templates" },
      { ar: "معاينة الصفوف قبل التنفيذ", en: "Preview rows before committing" },
      { ar: "كشف الصفوف المكررة وتقرير أخطاء لكل صف", en: "Duplicate detection and a per-row error report" },
      { ar: "سجل عمليات استيراد سابقة", en: "History of past imports" },
    ],
  },
  {
    id: "mod-coverage",
    route: "/coverage",
    group: "governance",
    icon: "Grid",
    name: { ar: "مصفوفة التغطية", en: "Coverage Matrix" },
    tagline: { ar: "كل ميزة في النظام مربوطة بالشاشة التي تنفذها وحالتها الحقيقية.", en: "Every feature mapped to the screen that delivers it, with its real status." },
    roles: { ar: "الجميع", en: "Everyone" },
    capabilities: [
      { ar: "تصفية بالوحدة أو بالحالة", en: "Filter by module or status" },
      { ar: "ثلاث حالات: تعمل بالكامل، نموذج تفاعلي، مخطط لها", en: "Three states: working, interactive prototype, planned" },
      { ar: "رابط مباشر من كل ميزة إلى شاشتها", en: "A direct link from each feature to its screen" },
    ],
  },
];

export const MODULE_GROUPS: { key: GuideModule["group"]; title: Bi; hint: Bi }[] = [
  { key: "commercial", title: { ar: "الدورة التجارية", en: "Commercial cycle" }, hint: { ar: "من العميل إلى العقد الموقّع", en: "From client to signed contract" } },
  { key: "execution", title: { ar: "التنفيذ والموقع", en: "Execution & site" }, hint: { ar: "ما يحدث على الأرض يومياً", en: "What happens on site every day" } },
  { key: "finance", title: { ar: "المالية والمشتريات", en: "Finance & procurement" }, hint: { ar: "المستخلصات والتحصيل والموردون", en: "IPCs, collections and suppliers" } },
  { key: "governance", title: { ar: "الحوكمة والتقارير", en: "Governance & reporting" }, hint: { ar: "الوثائق والاعتمادات والأمان", en: "Documents, approvals and security" } },
];

export const FAQ: GuideFaq[] = [
  {
    q: { ar: "ما الذي يحدث عند فتح صفحة محمية بدون تسجيل دخول؟", en: "What happens if I open a protected page while signed out?" },
    a: {
      ar: "يعيد النظام توجيهك إلى صفحة تسجيل الدخول ويحفظ المسار المطلوب، ثم يعيدك إليه بعد نجاح الدخول بدلاً من نقلك إلى صفحة أخرى.",
      en: "The app redirects you to the sign-in page, keeps the requested path, and returns you to it after a successful sign-in instead of taking you somewhere else.",
    },
  },
  {
    q: { ar: "لماذا لا تظهر صفحة معينة في القائمة الجانبية؟", en: "Why is a page missing from the sidebar?" },
    a: {
      ar: "القائمة تُبنى من صلاحيات دورك على الخادم، فلا تظهر الصفحة إلا إذا كان دورك يملك صلاحيتها. وإذا كنت تحتاجها، يفعّلها المدير العام من صفحة الصلاحيات والأمان.",
      en: "The sidebar is built from your role's server-side permissions, so a page appears only if your role holds its permission. If you need it, the GM enables it from the RBAC page.",
    },
  },
  {
    q: { ar: "ليه الأرقام المالية ظاهرة لبعض المستخدمين ومخفية عن غيرهم؟", en: "Why do financial figures appear for some users and not others?" },
    a: {
      ar: "الحجب يحدث على الخادم قبل إرسال البيانات للمتصفح: الحقول المالية تُحذف من الاستجابة نفسها لأي دور غير مالي، فلا يمكن الوصول لها حتى بفتح أدوات المطوّر.",
      en: "Masking happens on the server before the response leaves: financial fields are removed from the payload itself for non-financial roles, so they are not reachable even through browser dev tools.",
    },
  },
  {
    q: { ar: "ليه التحصيل مرفوض رغم إن المستخلص موجود؟", en: "Why is a collection refused even though the IPC exists?" },
    a: {
      ar: "التحصيل مسموح فقط بعد اعتماد المستخلص، وبحد أقصى صافي المستحق. لو المبلغ أكبر من المتبقي يظهر لك المتبقي بالضبط في رسالة الخطأ.",
      en: "Collection is allowed only after the IPC is approved, and never above the remaining net payable. If the amount is too large, the error message states the exact remaining balance.",
    },
  },
  {
    q: { ar: "لماذا لا أستطيع إضافة عقد على مشروع؟", en: "Why can't I add a contract to a project?" },
    a: {
      ar: "كل مشروع يقبل عقداً نشطاً واحداً فقط. إذا كان على المشروع عقد نشط فأرشف العقد القديم أو اختر مشروعاً آخر، وإذا كان المشروع جديداً فأنشئه أولاً من زر مشروع جديد في شاشة المشاريع ثم أنشئ العقد عليه.",
      en: "A project accepts only one active contract. If it already has one, archive the old contract or pick another project from the available list.",
    },
  },
  {
    q: { ar: "كيف أتأكد أن بيانات النظام سليمة قبل أي عرض؟", en: "How do I confirm the data is sound before a demo?" },
    a: {
      ar: "افتح شاشة الصلاحيات والأمان، وفي أعلاها لوحة فحص تكامل البيانات. تقرأ من قاعدة البيانات مباشرة وتعرض كل تعارض بدرجته وعدده ونموذج منه ورابط للشاشة المعنية: صف بلا والد، مال معلّق على سجل مؤرشف، محصّل لا يطابق سجل التحصيلات، عقود بلا جدول دفعات، وأرقام ضريبية ناقصة. اضغط إعادة الفحص بعد أي معالجة، والهدف أن تبقى البنود العالية والمتوسطة صفراً.",
      en: "Open Security & Permissions: the data integrity panel sits at the top. It reads the database directly and lists every conflict with its severity, count, a sample and a link to the screen: rows with a missing parent, money on an archived record, a collected amount that disagrees with the collection log, contracts without a payment schedule, and missing VAT numbers. Press Re-check after any fix; the high and medium lines should stay at zero.",
    },
  },
  {
    q: { ar: "لماذا يبدأ رقم الخطاب الجديد من رقم أعلى من آخر خطاب رأيته؟", en: "Why does a new letter start from a higher number than the last one I saw?" },
    a: {
      ar: "الترقيم لا يعتمد على العدّاد الداخلي فقط، بل يأخذ أعلى رقم موجود فعلاً في سجل الخطابات ثم يزيد واحداً. هذا يمنع تكرار رقم صادر حتى لو كانت هناك خطابات قديمة بأرقام أكبر، والأرقام القديمة لا تتغير.",
      en: "Numbering is not taken from an internal counter alone: it reads the highest number actually present in the letter register and adds one. That prevents a duplicate outgoing number even when older letters carry larger numbers, and existing numbers never change.",
    },
  },
  {
    q: { ar: "هل الأرشفة تحذف البيانات نهائياً؟", en: "Does archiving delete data permanently?" },
    a: {
      ar: "لا. الأرشفة تخفي السجل من القوائم والتقارير، ويبقى الصف وعلاقاته في قاعدة البيانات، ولكل شاشة زر أرشيف يعرض المؤرشف ومنه زر استرجاع يعيد السجل كما كان. ولا تظهر المشاريع المؤرشفة في قوائم اختيار المشاريع في التقارير اليومية أو إسناد المستخدمين.",
      en: "No. Archiving hides the record from lists and reports, but the row and its relations stay in the database and can be recovered directly.",
    },
  },
  {
    q: { ar: "ماذا يحدث إذا نُفّذ تحويل عرض السعر مرتين؟", en: "What happens if I convert a quotation twice?" },
    a: {
      ar: "التحويل مقفول بقفل على مستوى قاعدة البيانات: المحاولة الثانية تُعيد نفس المشروع والعقد الموجودين بدلاً من إنشاء نسخة جديدة.",
      en: "Conversion is guarded by a database-level lock: the second attempt returns the existing project and contract instead of creating a duplicate.",
    },
  },
  {
    q: { ar: "من أين يأتي التاريخ الهجري؟", en: "Where does the Hijri date come from?" },
    a: {
      ar: "يُحسب تلقائياً بتقويم أم القرى ويظهر في الترويسة العليا بجانب الميلادي، ويُطبع على المستندات الرسمية.",
      en: "It is computed with the Umm al-Qura calendar and shown in the header next to the Gregorian date, and printed on official documents.",
    },
  },
  {
    q: { ar: "أقدر أشتغل من الموبايل؟", en: "Can I work from a phone?" },
    a: {
      ar: "نعم. القائمة الجانبية تتحول إلى قائمة منسدلة، والجداول قابلة للتمرير أفقياً، والتقرير اليومي والتوقيع مصممان للموبايل أولاً.",
      en: "Yes. The sidebar becomes a drawer, tables scroll horizontally, and the daily report and signature are designed mobile-first.",
    },
  },
];

export const GLOSSARY: GuideTerm[] = [
  { term: { ar: "BOQ", en: "BOQ" }, def: { ar: "جدول الكميات: أقسام وبنود بأوصافها ووحداتها وكمياتها وأسعارها.", en: "Bill of quantities: sections and items with descriptions, units, quantities and prices." } },
  { term: { ar: "IPC", en: "IPC" }, def: { ar: "المستخلص: مطالبة دورية بقيمة أعمال منفذة بعد خصم الدفعة المقدمة والمحجوز ثم إضافة الضريبة.", en: "Interim payment certificate: a periodic claim for work done, net of advance and retention, plus VAT." } },
  { term: { ar: "DOA", en: "DOA" }, def: { ar: "مصفوفة الصلاحيات: من يعتمد ماذا وبأي ترتيب.", en: "Delegation of authority: who approves what, in which order." } },
  { term: { ar: "WIP", en: "WIP" }, def: { ar: "تكلفة العمل تحت التنفيذ ومقارنتها بقيمة العقد لاستخراج الربح المتوقع.", en: "Work in progress cost compared with contract value to derive expected profit." } },
  { term: { ar: "EOT", en: "EOT" }, def: { ar: "مطالبة تمديد مدة العقد بسبب ظرف خارج السيطرة.", en: "Extension of time claim for a circumstance beyond control." } },
  { term: { ar: "RAG", en: "RAG" }, def: { ar: "تصنيف صحة المشروع: أخضر سليم، أصفر يحتاج متابعة، أحمر متأخر.", en: "Project health: green on track, amber needs attention, red delayed." } },
  { term: { ar: "الدفعة المقدمة", en: "Advance" }, def: { ar: "مبلغ يُدفع مقدماً ويُسترد بخصم نسبة من كل مستخلص.", en: "Money paid up front and recovered by deducting a percentage from each IPC." } },
  { term: { ar: "المحجوز", en: "Retention" }, def: { ar: "نسبة تُحجز من كل مستخلص كضمان وتُصرف بعد الاستلام.", en: "A percentage held back from each IPC as security and released after handover." } },
  { term: { ar: "Punch List", en: "Punch list" }, def: { ar: "قائمة الملاحظات الناقصة قبل الاستلام الابتدائي.", en: "The list of outstanding defects before initial handover." } },
  { term: { ar: "الإقامة", en: "Iqama" }, def: { ar: "تصريح إقامة العامل، وانتهاؤه يوقف العمل قانوناً لذا يُنبّه قبل 30 يوماً.", en: "A worker's residence permit; its expiry legally stops work, hence the 30-day alert." } },
];

export const SHORTCUTS: { keys: string; action: Bi }[] = [
  { keys: "/", action: { ar: "الانتقال إلى البحث داخل الدليل", en: "Jump to the guide search" } },
  { keys: "Esc", action: { ar: "إغلاق البحث أو القائمة", en: "Close the search or the menu" } },
  { keys: "Ctrl / ⌘ + P", action: { ar: "طباعة الدليل أو حفظه PDF", en: "Print the guide or save it as PDF" } },
];

export const CALC_EXAMPLE = {
  quotation: {
    direct: 100,
    qty: 10,
    overhead: 8,
    profit: 12,
    contingency: 3,
    vat: 15,
  },
  ipc: {
    contractValue: 1000000,
    advancePct: 10,
    retentionPct: 10,
    currentAmount: 200000,
    changeOrders: 0,
  },
};
