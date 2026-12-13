"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Search,
  Printer,
  Link2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Rocket,
  ShieldCheck,
  LayoutGrid,
  Calculator,
  Receipt,
  CheckSquare,
  HelpCircle,
  BookMarked,
  Keyboard,
  Sparkles,
  Info,
  ArrowUp,
  Building2,
  Users,
  Briefcase,
  FileSpreadsheet,
  FileCheck2,
  ShieldCheck as ShieldIcon,
  HardHat,
  ClipboardList,
  GitPullRequest,
  ShoppingCart,
  FolderOpen,
  Lock,
  Upload,
  Grid,
  BarChart3,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatNumber, formatSAR } from "@/lib/dates";
import {
  CALC_EXAMPLE,
  DEMO_ACCOUNTS,
  FAQ,
  GLOSSARY,
  LIFECYCLE,
  MODULES,
  MODULE_GROUPS,
  ROLE_GUIDE,
  SHORTCUTS,
  type Bi,
  type GuideModule,
} from "@/lib/guide-content";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  BarChart3,
  Building2,
  Users,
  Briefcase,
  FileSpreadsheet,
  FileCheck2,
  ShieldCheck: ShieldIcon,
  HardHat,
  ClipboardList,
  Receipt,
  GitPullRequest,
  ShoppingCart,
  FolderOpen,
  CheckSquare,
  Lock,
  Upload,
  Grid,
};

const SECTIONS: { id: string; title: Bi; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", title: { ar: "نظرة عامة", en: "Overview" }, icon: Compass },
  { id: "start", title: { ar: "البدء السريع", en: "Getting started" }, icon: Rocket },
  { id: "roles", title: { ar: "الأدوار والصلاحيات", en: "Roles & permissions" }, icon: ShieldCheck },
  { id: "modules", title: { ar: "شاشات النظام", en: "System screens" }, icon: LayoutGrid },
  { id: "commercial", title: { ar: "حساب عرض السعر", en: "Quotation maths" }, icon: Calculator },
  { id: "ipc", title: { ar: "المستخلص والتحصيل", en: "IPC & collection" }, icon: Receipt },
  { id: "governance", title: { ar: "الاعتماد والوثائق", en: "Approvals & documents" }, icon: CheckSquare },
  { id: "security", title: { ar: "الأمان والتدقيق", en: "Security & audit" }, icon: ShieldCheck },
  { id: "search", title: { ar: "البحث والاختصارات", en: "Search & shortcuts" }, icon: Keyboard },
  { id: "faq", title: { ar: "أسئلة شائعة", en: "FAQ" }, icon: HelpCircle },
  { id: "glossary", title: { ar: "المصطلحات", en: "Glossary" }, icon: BookMarked },
];

function tr(value: Bi, locale: "ar" | "en") {
  return locale === "ar" ? value.ar : value.en;
}

export default function GuidePage() {
  const { locale, showToast } = useApp();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("overview");
  const [tocOpen, setTocOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const q = query.trim().toLowerCase();

  const modules = useMemo(() => {
    if (!q) return MODULES;
    return MODULES.filter((m) => {
      const hay = [
        m.name.ar,
        m.name.en,
        m.tagline.ar,
        m.tagline.en,
        m.route,
        ...m.capabilities.flatMap((c) => [c.ar, c.en]),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [q]);

  const faq = useMemo(() => {
    if (!q) return FAQ;
    return FAQ.filter((f) =>
      `${f.q.ar} ${f.q.en} ${f.a.ar} ${f.a.en}`.toLowerCase().includes(q)
    );
  }, [q]);

  const terms = useMemo(() => {
    if (!q) return GLOSSARY;
    return GLOSSARY.filter((t) =>
      `${t.term.ar} ${t.term.en} ${t.def.ar} ${t.def.en}`.toLowerCase().includes(q)
    );
  }, [q]);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q");
    if (initial) setQuery(initial);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape") {
        setTocOpen(false);
        searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -60% 0px", threshold: [0, 0.2, 1] }
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  async function copyAnchor(id: string) {
    const url = `${window.location.origin}/guide#${id}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(locale === "ar" ? "تم نسخ رابط القسم" : "Section link copied");
    } catch {
      showToast(locale === "ar" ? "تعذر نسخ الرابط" : "Could not copy the link", "error");
    }
  }

  const quote = CALC_EXAMPLE.quotation;
  const markupPct = quote.overhead + quote.profit + quote.contingency;
  const unitPrice = quote.direct * (1 + markupPct / 100);
  const lineTotal = unitPrice * quote.qty;
  const quoteVat = lineTotal * (quote.vat / 100);
  const quoteGrand = lineTotal + quoteVat;

  const ipc = CALC_EXAMPLE.ipc;
  const advanceDeduction = Math.min(
    ipc.currentAmount * (ipc.advancePct / 100),
    ipc.contractValue * (ipc.advancePct / 100)
  );
  const retentionDeduction = ipc.currentAmount * (ipc.retentionPct / 100);
  const netBeforeVat =
    ipc.currentAmount + ipc.changeOrders - advanceDeduction - retentionDeduction;
  const ipcVat = netBeforeVat * 0.15;
  const netPayable = netBeforeVat + ipcVat;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-10">
      {/* ================= HERO ================= */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-accent to-primary" />
        <div className="p-6 lg:p-8 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-semibold">
                <BookOpen className="h-3.5 w-3.5" />
                {locale === "ar" ? "دليل الاستخدام الكامل" : "Complete user guide"}
              </div>
              <h1 className="text-2xl lg:text-3xl font-extrabold text-foreground leading-tight">
                {locale === "ar"
                  ? "كل شاشة في النظام: وظيفتها وطريقة استخدامها الصحيحة"
                  : "Every screen in the system: what it does and how to use it right"}
              </h1>
              <p className="text-sm lg:text-base text-muted-foreground leading-relaxed">
                {locale === "ar"
                  ? "دليل واحد يغطي الدورة الكاملة من المناقصة حتى الاستلام النهائي: الأدوار والصلاحيات، وحسابات عرض السعر والمستخلص بالأرقام، ومسار الاعتماد، والوثائق، والأمان. مكتوب من الكود الفعلي لا من وصف نظري."
                  : "One guide covering the full lifecycle from tender to final handover: roles and permissions, quotation and IPC maths with real numbers, the approval chain, documents and security. Written from the actual code, not from a pitch deck."}
              </p>
            </div>

            <div className="shrink-0 grid grid-cols-3 lg:grid-cols-1 gap-2 lg:w-40">
              {[
                { v: formatNumber(MODULES.length + 2, locale), l: { ar: "شاشة", en: "screens" } },
                { v: formatNumber(ROLE_GUIDE.length, locale), l: { ar: "دور", en: "roles" } },
                { v: formatNumber(FAQ.length, locale), l: { ar: "سؤال شائع", en: "FAQs" } },
              ].map((s, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-center"
                >
                  <div className="text-lg font-extrabold text-foreground">{s.v}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {locale === "ar" ? s.l.ar : s.l.en}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 absolute top-1/2 -translate-y-1/2 start-3 text-muted-foreground" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  locale === "ar"
                    ? "ابحث في الدليل: مستخلص، ضمان، صلاحيات، طباعة..."
                    : "Search the guide: IPC, guarantee, permissions, print..."
                }
                className="w-full h-11 ps-10 pe-24 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                aria-label={locale === "ar" ? "بحث في الدليل" : "Search the guide"}
              />
              <div className="absolute top-1/2 -translate-y-1/2 end-3 flex items-center gap-1.5">
                {query ? (
                  <button
                    onClick={() => setQuery("")}
                    className="text-[11px] font-semibold px-2 py-1 rounded-md border border-border hover:bg-muted"
                  >
                    {locale === "ar" ? "مسح" : "Clear"}
                  </button>
                ) : (
                  <kbd className="text-[11px] font-mono px-2 py-0.5 rounded border border-border bg-muted text-muted-foreground">
                    /
                  </kbd>
                )}
              </div>
            </div>

            <button
              onClick={() => window.print()}
              className="no-print inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-border bg-card hover:bg-muted text-sm font-semibold"
            >
              <Printer className="h-4 w-4" />
              <span>{locale === "ar" ? "طباعة / PDF" : "Print / PDF"}</span>
            </button>
          </div>

          {q && (
            <div className="text-xs text-muted-foreground">
              {locale === "ar"
                ? `${formatNumber(modules.length, locale)} شاشة، ${formatNumber(faq.length, locale)} سؤال، و${formatNumber(terms.length, locale)} مصطلح مطابق لـ "${query}"`
                : `${modules.length} screens, ${faq.length} FAQs and ${terms.length} terms match "${query}"`}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)] gap-6 items-start">
        {/* ================= TOC ================= */}
        <aside className="no-print lg:sticky lg:top-4 space-y-2">
          <button
            onClick={() => setTocOpen((v) => !v)}
            className="lg:hidden w-full flex items-center justify-between px-4 py-3 rounded-xl border border-border bg-card text-sm font-semibold"
            aria-expanded={tocOpen}
          >
            <span className="flex items-center gap-2">
              <LayoutGrid className="h-4 w-4 text-primary" />
              {locale === "ar" ? "محتويات الدليل" : "Guide contents"}
            </span>
            <span className="text-xs text-muted-foreground">
              {SECTIONS.find((s) => s.id === active) && tr(SECTIONS.find((s) => s.id === active)!.title, locale)}
            </span>
          </button>

          <nav
            className={`${
              tocOpen ? "block" : "hidden"
            } lg:block rounded-xl border border-border bg-card p-2 space-y-0.5`}
          >
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const isActive = active === s.id;
              return (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  onClick={() => setTocOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground/75 hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tr(s.title, locale)}</span>
                </a>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-1.5 px-2 text-[11px] text-muted-foreground">
            <Info className="h-3.5 w-3.5 text-accent shrink-0" />
            <span>
              {locale === "ar" ? "أيقونة الرابط تنسخ رابط القسم" : "The link icon copies a section link"}
            </span>
          </div>
        </aside>

        {/* ================= CONTENT ================= */}
        <main className="space-y-6 min-w-0">
          {/* ---------- OVERVIEW ---------- */}
          <Section id="overview" title={SECTIONS[0].title} icon={Compass} locale={locale} onCopy={copyAnchor}>
            <p className="text-sm leading-relaxed text-foreground/85">
              {locale === "ar"
                ? "يغطي النظام دورة حياة المشروع كاملة في منصة واحدة، وكل مرحلة تنقل بياناتها إلى المرحلة التالية بدلاً من إعادة كتابتها: المناقصة تتحول إلى عرض سعر، والعرض الفائز يتحول إلى عقد ومشروع بضغطة واحدة، ويستقبل المشروع تقارير يومية ومستخلصات، ويخصم المستخلص الدفعة المقدمة والمحجوز من نسب العقد نفسها."
                : "The system covers the full project lifecycle in one place, and each stage carries its data forward instead of being retyped: a tender becomes a quotation, the winning quotation converts into a contract and a project in one click, the project receives daily reports and IPCs, and each IPC deducts advance and retention straight from the contract percentages."}
            </p>

            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <div className="text-xs font-bold mb-3 text-foreground">
                {locale === "ar" ? "دورة حياة المشروع المعتمدة" : "The approved project lifecycle"}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {LIFECYCLE.map((step, i) => (
                  <div key={i} className="rounded-lg border border-border bg-card p-2.5 text-center">
                    <div className="mx-auto mb-1 h-6 w-6 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center">
                      {i + 1}
                    </div>
                    <div className="text-[11px] font-semibold">{tr(step, locale)}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  t: { ar: "بيانات واحدة لكل شيء", en: "One source of truth" },
                  d: {
                    ar: "العقد هو مصدر نسب المستخلص، والعميل هو مصدر بيانات العروض، والوثيقة مربوطة بمشروعها.",
                    en: "The contract drives IPC percentages, the client record feeds quotations, and every document is bound to its project.",
                  },
                },
                {
                  t: { ar: "صلاحيات على الخادم", en: "Server-side permissions" },
                  d: {
                    ar: "الحجب والتصفية يحدثان قبل إرسال البيانات، فالشاشة لا تعرض ما لا يُسمح لك به أصلاً.",
                    en: "Masking and filtering happen before the response is sent, so the screen cannot show what you are not allowed to see.",
                  },
                },
                {
                  t: { ar: "كل حركة مسجلة", en: "Everything is logged" },
                  d: {
                    ar: "كل إنشاء أو تعديل أو أرشفة أو دخول يُكتب في سجل التدقيق مع المستخدم والوقت وعنوان IP والقيم قبل وبعد.",
                    en: "Every create, update, archive and sign-in is written to the audit log with user, time, IP and before/after values.",
                  },
                },
                {
                  t: { ar: "عربي أولاً", en: "Arabic first" },
                  d: {
                    ar: "واجهة RTL كاملة بالعربي مع تبديل للإنجليزي، وتواريخ هجرية وميلادية، وطباعة رسمية بترويسة الشركة.",
                    en: "A full RTL Arabic interface with an English toggle, Hijri and Gregorian dates, and official print headers.",
                  },
                },
              ].map((c, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-4">
                  <div className="text-sm font-bold mb-1">{tr(c.t, locale)}</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">{tr(c.d, locale)}</div>
                </div>
              ))}
            </div>
          </Section>

          {/* ---------- GETTING STARTED ---------- */}
          <Section id="start" title={SECTIONS[1].title} icon={Rocket} locale={locale} onCopy={copyAnchor}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  n: 1,
                  t: { ar: "ادخل بحساب الدور", en: "Sign in with a role account" },
                  d: {
                    ar: "من صفحة الدخول تقدر تدخل بالإيميل وكلمة المرور، أو تضغط أي حساب من قائمة الدخول السريع في وضع العرض.",
                    en: "Sign in with email and password, or pick any account from the quick sign-in list in demo mode.",
                  },
                },
                {
                  n: 2,
                  t: { ar: "اضبط اللغة والمظهر", en: "Set language and theme" },
                  d: {
                    ar: "زر اللغة في الترويسة يبدّل عربي/إنجليزي فوراً مع اتجاه الصفحة، وزر القمر/الشمس يبدّل الوضع الداكن.",
                    en: "The language button flips Arabic and English with the page direction, and the moon/sun button toggles dark mode.",
                  },
                },
                {
                  n: 3,
                  t: { ar: "ابدأ من لوحة المؤشرات", en: "Start from the dashboard" },
                  d: {
                    ar: "بعد الدخول تفتح لوحة المؤشرات. جرّب تبديل الدور من القائمة الجانبية لمشاهدة الفرق في الصلاحيات.",
                    en: "After sign-in the dashboard opens. Switch roles from the sidebar to see the difference in permissions.",
                  },
                },
              ].map((s) => (
                <div key={s.n} className="rounded-xl border border-border bg-card p-4">
                  <div className="h-7 w-7 rounded-full bg-accent/15 text-accent text-xs font-bold flex items-center justify-center mb-2">
                    {formatNumber(s.n, locale)}
                  </div>
                  <div className="text-sm font-bold mb-1">{tr(s.t, locale)}</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">{tr(s.d, locale)}</div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-3 bg-muted/50 border-b border-border flex items-center justify-between gap-3">
                <div className="text-sm font-bold">
                  {locale === "ar" ? "حسابات العرض التجريبية" : "Demo accounts"}
                </div>
                <div className="text-[11px] text-muted-foreground font-mono">
                  {locale === "ar" ? "كلمة المرور موحدة" : "shared password"}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/30 border-b border-border">
                    <tr>
                      <th className="p-2.5 text-start">{locale === "ar" ? "الدور" : "Role"}</th>
                      <th className="p-2.5 text-start">Email</th>
                      <th className="p-2.5 text-start">{locale === "ar" ? "أهم ما يميزه" : "What stands out"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {DEMO_ACCOUNTS.map((a) => (
                      <tr key={a.email} className="hover:bg-muted/30">
                        <td className="p-2.5 font-semibold">{tr(a.role, locale)}</td>
                        <td className="p-2.5 font-mono text-[11px]" dir="ltr">{a.email}</td>
                        <td className="p-2.5 text-muted-foreground">{tr(a.note, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Section>

          {/* ---------- ROLES ---------- */}
          <Section id="roles" title={SECTIONS[2].title} icon={ShieldCheck} locale={locale} onCopy={copyAnchor}>
            <p className="text-sm leading-relaxed text-foreground/85">
              {locale === "ar"
                ? "ثمانية أدوار، وكل دور له نطاق مشاريع وصلاحيات وحدات. القائمة الجانبية تُبنى من صلاحيات دورك، والخادم يرفض أي طلب خارجها حتى لو وصل من خارج الواجهة."
                : "Eight roles, each with a project scope and module permissions. The sidebar is built from your role's permissions, and the server rejects any request outside them even if it never came from the UI."}
            </p>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {ROLE_GUIDE.map((r) => (
                <div key={r.code} className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-bold">{tr(r.name, locale)}</div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                      {r.code}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{tr(r.scope, locale)}</p>
                  <div className="space-y-1">
                    {r.canSee.map((c, i) => (
                      <div key={`y${i}`} className="flex items-start gap-1.5 text-[11px]">
                        <span className="text-emerald-600 mt-0.5">✔</span>
                        <span>{tr(c, locale)}</span>
                      </div>
                    ))}
                    {r.cannot.map((c, i) => (
                      <div key={`n${i}`} className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                        <span className="text-red-500 mt-0.5">✕</span>
                        <span>{tr(c, locale)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* ---------- MODULES ---------- */}
          <Section id="modules" title={SECTIONS[3].title} icon={LayoutGrid} locale={locale} onCopy={copyAnchor}>
            <p className="text-sm leading-relaxed text-foreground/85">
              {locale === "ar"
                ? "كل شاشة تحت بندها في القائمة الجانبية: الغرض منها، وما يمكنك تنفيذه فيها، ومن له حق الوصول إليها. اضغط على اسم الشاشة للانتقال إليها مباشرة."
                : "Every screen under its sidebar group: what it is for, what you can do there, and who can reach it. Click a screen name to jump straight to it."}
            </p>

            {MODULE_GROUPS.map((group) => {
              const items = modules.filter((m) => m.group === group.key);
              if (items.length === 0) return null;
              return (
                <div key={group.key} className="space-y-2">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-sm font-extrabold text-foreground">{tr(group.title, locale)}</h3>
                    <span className="text-[11px] text-muted-foreground">{tr(group.hint, locale)}</span>
                  </div>
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                    {items.map((m) => (
                      <ModuleCard key={m.id} m={m} locale={locale} />
                    ))}
                  </div>
                </div>
              );
            })}

            {modules.length === 0 && (
              <EmptyState locale={locale} text={{ ar: "لا توجد شاشة مطابقة لبحثك.", en: "No screen matches your search." }} />
            )}
          </Section>

          {/* ---------- QUOTATION MATHS ---------- */}
          <Section id="commercial" title={SECTIONS[4].title} icon={Calculator} locale={locale} onCopy={copyAnchor}>
            <p className="text-sm leading-relaxed text-foreground/85">
              {locale === "ar"
                ? "سعر البند ليس رقماً تكتبه، بل ناتج تحليل تكلفة: مواد + عمالة + معدات + مقاول باطن + مصاريف، ثم تُضاف نسب المصاريف الإدارية والربح والاحتياطي، ثم الضريبة على إجمالي العرض."
                : "An item price is not a number you type; it is the result of a cost build-up: materials + labour + equipment + subcontractor + expenses, then overhead, profit and contingency percentages, then VAT on the whole quotation."}
            </p>

            <div className="rounded-xl border border-accent/30 bg-accent/5 p-4 space-y-3">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                {locale === "ar" ? "مثال محسوب بنفس معادلة النظام" : "A worked example using the system's own formula"}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                {[
                  { l: { ar: "تكلفة الوحدة المباشرة", en: "Direct unit cost" }, v: formatNumber(quote.direct, locale) },
                  { l: { ar: "الكمية", en: "Quantity" }, v: formatNumber(quote.qty, locale) },
                  { l: { ar: "مصاريف إدارية", en: "Overhead" }, v: `${formatNumber(quote.overhead, locale)}%` },
                  { l: { ar: "ربح", en: "Profit" }, v: `${formatNumber(quote.profit, locale)}%` },
                  { l: { ar: "احتياطي", en: "Contingency" }, v: `${formatNumber(quote.contingency, locale)}%` },
                  { l: { ar: "إجمالي النسب", en: "Total mark-up" }, v: `${formatNumber(markupPct, locale)}%` },
                  { l: { ar: "سعر الوحدة", en: "Unit price" }, v: formatSAR(unitPrice, locale) },
                  { l: { ar: "إجمالي البند", en: "Line total" }, v: formatSAR(lineTotal, locale) },
                  { l: { ar: "الضريبة", en: "VAT" }, v: `${formatNumber(quote.vat, locale)}%` },
                  { l: { ar: "قيمة الضريبة", en: "VAT amount" }, v: formatSAR(quoteVat, locale) },
                  { l: { ar: "الإجمالي النهائي", en: "Grand total" }, v: formatSAR(quoteGrand, locale) },
                ].map((c, i) => (
                  <div key={i} className="rounded-lg border border-border bg-card px-2.5 py-2">
                    <div className="text-muted-foreground">{tr(c.l, locale)}</div>
                    <div className="font-bold text-foreground mt-0.5">{c.v}</div>
                  </div>
                ))}
              </div>
              <div className="text-[11px] font-mono text-muted-foreground bg-card rounded-lg border border-border p-2.5 leading-relaxed" dir="ltr">
                unit = {quote.direct} × (1 + ({quote.overhead} + {quote.profit} + {quote.contingency}) / 100) = {unitPrice.toFixed(2)}
                <br />
                line = {unitPrice.toFixed(2)} × {quote.qty} = {lineTotal.toFixed(2)} → +{quote.vat}% VAT = {quoteGrand.toFixed(2)}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  t: { ar: "بعد الطباعة والترسية", en: "After printing and award" },
                  d: {
                    ar: "العرض يُطبع بقالب الشركة ويُقدّم للعميل. لما يكسب، زر التحويل ينشئ مشروعاً وعقداً، وينقل بنود الكميات للمشروع، ويقفل العرض ضد التحويل مرة تانية.",
                    en: "The quotation prints on the company template and goes to the client. When it wins, the convert button creates a project and a contract, moves the BOQ items onto the project, and locks the quotation against a second conversion.",
                  },
                },
                {
                  t: { ar: "الربح المتوقع عند التحويل", en: "Expected profit at conversion" },
                  d: {
                    ar: "الربح المتوقع = إجمالي العرض قبل الضريبة − (التكلفة × (1 + المصاريف الإدارية + الاحتياطي))، أي الربح الصافي فقط بعد استبعاد المصاريف والاحتياطي.",
                    en: "Expected profit = quotation total before VAT minus (cost × (1 + overhead + contingency)); that is net profit only, after excluding overhead and contingency.",
                  },
                },
                {
                  t: { ar: "أنواع العقود الأربعة", en: "The four contract types" },
                  d: {
                    ar: "مقطوعية، أسعار وحدات، تكلفة + نسبة، تسليم مفتاح. كل نوع يحدد كيفية قراءة قيمة العقد عند حساب المستخلص.",
                    en: "Lump sum, unit price, cost-plus and turnkey. The type frames how the contract value is read when an IPC is calculated.",
                  },
                },
                {
                  t: { ar: "قاعدة العقد الواحد", en: "One active contract rule" },
                  d: {
                    ar: "المشروع لا يقبل عقداً نشطاً ثانياً؛ النظام يرفض الطلب ويطلب أرشفة العقد القديم أو اختيار مشروع آخر.",
                    en: "A project cannot carry a second active contract; the system rejects the request and asks you to archive the old contract or pick another project.",
                  },
                },
              ].map((c, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-4">
                  <div className="text-sm font-bold mb-1">{tr(c.t, locale)}</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">{tr(c.d, locale)}</div>
                </div>
              ))}
            </div>
          </Section>

          {/* ---------- IPC ---------- */}
          <Section id="ipc" title={SECTIONS[5].title} icon={Receipt} locale={locale} onCopy={copyAnchor}>
            <p className="text-sm leading-relaxed text-foreground/85">
              {locale === "ar"
                ? "المستخلص هو المطالبة الدورية بقيمة الأعمال. يحسبه النظام من نسب العقد لا بإدخال يدوي: خصم الدفعة المقدمة بنسبتها مع سقف إجمالي، وخصم المحجوز بنسبته، وإضافة أوامر التغيير، ثم ضريبة 15% على الصافي. وتعرض قائمة المستخلصات لكل مستخلص الدفعة المقدمة والمحجوز وصافي ما قبل الضريبة وقيمة الضريبة وصافي المستحق."
                : "An IPC is the periodic claim for work done. The system derives it from the contract percentages rather than manual entry: advance deducted at its rate with a total cap, retention at its rate, change orders added, then 15% VAT on the net."}
            </p>

            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="text-xs font-bold">
                {locale === "ar" ? "مثال: عقد بمليون ريال، دفعة مقدمة 10%، محجوز 10%" : "Example: a 1,000,000 SAR contract, 10% advance, 10% retention"}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                {[
                  { l: { ar: "قيمة العقد", en: "Contract value" }, v: formatSAR(ipc.contractValue, locale) },
                  { l: { ar: "أعمال هذا المستخلص", en: "Work this IPC" }, v: formatSAR(ipc.currentAmount, locale) },
                  { l: { ar: "خصم الدفعة المقدمة", en: "Advance deduction" }, v: `- ${formatSAR(advanceDeduction, locale)}` },
                  { l: { ar: "خصم المحجوز", en: "Retention deduction" }, v: `- ${formatSAR(retentionDeduction, locale)}` },
                  { l: { ar: "الصافي قبل الضريبة", en: "Net before VAT" }, v: formatSAR(netBeforeVat, locale) },
                  { l: { ar: "الضريبة 15%", en: "VAT 15%" }, v: formatSAR(ipcVat, locale) },
                ].map((c, i) => (
                  <div key={i} className="rounded-lg border border-border bg-muted/30 px-2.5 py-2">
                    <div className="text-muted-foreground">{tr(c.l, locale)}</div>
                    <div className="font-bold text-foreground mt-0.5 font-mono">{c.v}</div>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5">
                <span className="text-xs font-bold text-foreground">
                  {locale === "ar" ? "صافي المستحق للتحصيل" : "Net payable"}
                </span>
                <span className="text-sm font-extrabold text-primary font-mono">
                  {formatSAR(netPayable, locale)}
                </span>
              </div>
              <div className="text-[11px] font-mono text-muted-foreground bg-muted/30 rounded-lg border border-border p-2.5 leading-relaxed" dir="ltr">
                advance = min({ipc.currentAmount} × {ipc.advancePct}%, {ipc.contractValue} × {ipc.advancePct}% ) = {advanceDeduction.toFixed(2)}
                <br />
                net = {ipc.currentAmount} + {ipc.changeOrders} − {advanceDeduction.toFixed(2)} − {retentionDeduction.toFixed(2)} = {netBeforeVat.toFixed(2)}
                <br />
                payable = {netBeforeVat.toFixed(2)} + 15% VAT = {netPayable.toFixed(2)}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  t: { ar: "قواعد التحصيل", en: "Collection rules" },
                  d: {
                    ar: "لا تحصيل قبل الاعتماد، ولا تحصيل أكبر من المتبقي، والحالة تتحول إلى مدفوع فقط لما الصافي يكتمل. الدفعات الجزئية مسموحة ومتراكمة.",
                    en: "No collection before approval, never above the remaining balance, and the status becomes paid only when the net is fully covered. Partial payments are allowed and accumulate.",
                  },
                },
                {
                  t: { ar: "سقف الدفعة المقدمة", en: "Advance cap" },
                  d: {
                    ar: "إجمالي ما يُسترد من الدفعة المقدمة لا يتجاوز نسبتها من قيمة العقد، مهما تعددت المستخلصات، لأن النظام يقرأ ما استُرد سابقاً قبل الحساب.",
                    en: "Total advance recovery never exceeds its percentage of the contract value, however many IPCs there are, because the system reads what was already recovered before calculating.",
                  },
                },
                {
                  t: { ar: "حالة المستخلص", en: "IPC status" },
                  d: {
                    ar: "الحالة محسوبة: مسودة، مقدّم، معتمد، مدفوع، متأخر السداد. لا يمكن تغييرها يدوياً من الشاشة، فقط عبر الاعتماد والتحصيل.",
                    en: "Status is derived: draft, submitted, approved, paid, overdue. It cannot be changed by hand from the screen, only through approvals and collections.",
                  },
                },
                {
                  t: { ar: "الترقيم والتأخير", en: "Numbering and overdue" },
                  d: {
                    ar: "كل مستخلص له رقم مسلسل داخل السنة (IPC-YYYY-001)، والمستخلص المتأخر عن تاريخ الاستحقاق يظهر بتنبيه في القائمة.",
                    en: "Each IPC gets a yearly serial (IPC-YYYY-001), and one past its due date is flagged in the list.",
                  },
                },
              ].map((c, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-4">
                  <div className="text-sm font-bold mb-1">{tr(c.t, locale)}</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">{tr(c.d, locale)}</div>
                </div>
              ))}
            </div>
          </Section>

          {/* ---------- GOVERNANCE ---------- */}
          <Section id="governance" title={SECTIONS[6].title} icon={CheckSquare} locale={locale} onCopy={copyAnchor}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  t: { ar: "مسار الاعتماد الثلاثي", en: "The three-step approval chain" },
                  d: {
                    ar: "إدارة المشاريع ← مدير المشروع ← المدير العام. كل خطوة تُنفَّذ بدورها فقط، والمدير العام يقدر يعتمد أي خطوة. الرفض في أي خطوة يغلق المسار ويعكس الحالة على المستخلص أو أمر التغيير.",
                    en: "PMO, then project manager, then the general manager. Each step must be taken by its own role, and the GM can act on any step. A rejection closes the workflow and reflects on the IPC or change order.",
                  },
                },
                {
                  t: { ar: "مسار تلقائي لكل مستخلص", en: "An automatic workflow per IPC" },
                  d: {
                    ar: "بمجرد إنشاء المستخلص يُنشأ مسار الاعتماد تلقائياً ويظهر في صفحة الموافقات وفي مركز التنبيهات بلوحة المؤشرات.",
                    en: "As soon as an IPC is created its approval workflow is generated and appears on the approvals page and in the dashboard alert centre.",
                  },
                },
                {
                  t: { ar: "ترقيم المراسلات", en: "Letter numbering" },
                  d: {
                    ar: "الخطابات الصادرة والواردة تُرقّم تلقائياً (SMBA-OUT / SMBA-IN) مع السنة والمسلسل، والوثائق تُرقّم بـ DOC، والخطأ في الترقيم مستحيل لأن الرقم يُسحب من عدّاد مركزي.",
                    en: "Outgoing and incoming letters are numbered automatically (SMBA-OUT / SMBA-IN) with year and sequence, documents use DOC, and duplicate numbers are impossible because the number comes from a central counter.",
                  },
                },
                {
                  t: { ar: "تتبع فتح الوثائق", en: "Document open tracking" },
                  d: {
                    ar: "كل مرة تفتح وثيقة من داخل النظام يزيد عدّاد الفتح ويُسجل آخر وقت فتح، فتعرف أي مستندات اتحضرت فعلاً.",
                    en: "Every time a document is opened inside the system its open count increments and the last-opened time is stored, so you can see which documents were actually reviewed.",
                  },
                },
                {
                  t: { ar: "الضمانات والتأمينات", en: "Guarantees and insurance" },
                  d: {
                    ar: "كل ضمان له تاريخ انتهاء، والنظام يصنفه إلى 30 أو 60 أو 90 يوماً، ويظهر عدد القريب من الانتهاء في لوحة المؤشرات.",
                    en: "Each guarantee has an expiry date, bucketed into 30, 60 or 90 days, with the count of near-expiry bonds shown on the dashboard.",
                  },
                },
                {
                  t: { ar: "الاستيراد والتصدير", en: "Import and export" },
                  d: {
                    ar: "استيراد CSV للعملاء والموردين والمشاريع والعقود بمعاينة قبل الحفظ وكشف مكرر، وتصدير تقارير CSV وطباعة PDF.",
                    en: "CSV import for clients, suppliers, projects and contracts with preview, duplicate detection, plus CSV export and print-to-PDF.",
                  },
                },
              ].map((c, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-4">
                  <div className="text-sm font-bold mb-1">{tr(c.t, locale)}</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">{tr(c.d, locale)}</div>
                </div>
              ))}
            </div>
          </Section>

          {/* ---------- SECURITY ---------- */}
          <Section id="security" title={SECTIONS[7].title} icon={ShieldCheck} locale={locale} onCopy={copyAnchor}>
            <div className="space-y-2">
              {[
                {
                  t: { ar: "جلسة موقعة بكوكي غير قابل للقراءة", en: "A signed session in an unreadable cookie" },
                  d: {
                    ar: "الجلسة JWT موقعة بمفتاح سري في كوكي HttpOnly لمدة 7 أيام، فلا يمكن قراءتها أو تعديلها من المتصفح.",
                    en: "The session is a JWT signed with a server secret, stored in an HttpOnly cookie for 7 days, so it cannot be read or altered from the browser.",
                  },
                },
                {
                  t: { ar: "قفل بعد المحاولات الفاشلة", en: "Lockout after failed attempts" },
                  d: {
                    ar: "بعد 5 محاولات دخول فاشلة يُقفل الحساب 15 دقيقة ويُسجل كل محاولة في سجل التدقيق مع عنوان IP.",
                    en: "After 5 failed sign-ins the account locks for 15 minutes, and every attempt is written to the audit log with its IP address.",
                  },
                },
                {
                  t: { ar: "عزل المشاريع", en: "Project isolation" },
                  d: {
                    ar: "أي طلب لبيانات مشروع غير مسند لك يُرفض على الخادم، حتى لو عدّلت رقم المشروع في الرابط.",
                    en: "Any request for a project that is not assigned to you is refused on the server, even if you edit the project id in the URL.",
                  },
                },
                {
                  t: { ar: "حجب الحقول المالية", en: "Financial field masking" },
                  d: {
                    ar: "الأدوار غير المالية تستلم المشروع بدون قيمة العقد أو التكلفة أو الربح نهائياً، لا مجرد إخفاء بصري.",
                    en: "Non-financial roles receive the project without contract value, cost or profit at all, not merely hidden visually.",
                  },
                },
                {
                  t: { ar: "أرشفة بدل الحذف", en: "Archive instead of delete" },
                  d: {
                    ar: "لا يوجد حذف نهائي من الواجهة: السجلات تُؤرشف وتختفي من القوائم والتقارير مع بقاء بياناتها وعلاقاتها.",
                    en: "There is no hard delete in the UI: records are archived, disappear from lists and reports, and keep their data and relations.",
                  },
                },
                {
                  t: { ar: "سجل تدقيق كامل", en: "A complete audit trail" },
                  d: {
                    ar: "كل عملية تُسجل بنوعها ونوع الكيان ورقمه والقيم قبل وبعد والمستخدم والوقت وعنوان IP، ويُعرض في صفحة الصلاحيات والأمان.",
                    en: "Each operation records its type, entity, entity id, before and after values, user, time and IP, and is shown on the RBAC and security page.",
                  },
                },
              ].map((c, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-4 flex gap-3">
                  <ShieldIcon className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-bold mb-0.5">{tr(c.t, locale)}</div>
                    <div className="text-xs text-muted-foreground leading-relaxed">{tr(c.d, locale)}</div>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* ---------- SEARCH & SHORTCUTS ---------- */}
          <Section id="search" title={SECTIONS[8].title} icon={Keyboard} locale={locale} onCopy={copyAnchor}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-sm font-bold mb-2">
                  {locale === "ar" ? "البحث في هذا الدليل" : "Searching this guide"}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {locale === "ar"
                    ? "مربع البحث أعلى الصفحة يفلتر الشاشات والأسئلة والمصطلحات فوراً أثناء الكتابة، ويقبل العربي والإنجليزي. اكتب اسم الوحدة مثل «مستخلص» أو رقم مسار مثل «ipcs»."
                    : "The search box at the top filters screens, FAQs and glossary terms as you type, in Arabic or English. Type a module name such as \"IPC\" or a route fragment such as \"ipcs\"."}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-sm font-bold mb-2">
                  {locale === "ar" ? "البحث في القائمة العلوية" : "The top-bar search"}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {locale === "ar"
                    ? "مربع البحث في الترويسة يفتح قائمة تنقّل سريعة لكل الشاشات المتاحة لدورك مع الرابط المباشر، ويقبل الاختصار Ctrl/⌘ + K."
                    : "The header search opens a quick navigator over every screen your role can reach, with direct links. Keyboard shortcut: Ctrl/⌘ + K."}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-2.5 bg-muted/50 border-b border-border text-sm font-bold">
                {locale === "ar" ? "اختصارات لوحة المفاتيح" : "Keyboard shortcuts"}
              </div>
              <div className="divide-y divide-border">
                {SHORTCUTS.map((s) => (
                  <div key={s.keys} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="text-xs text-foreground/80">{tr(s.action, locale)}</span>
                    <kbd className="text-[11px] font-mono px-2 py-0.5 rounded border border-border bg-muted text-muted-foreground whitespace-nowrap">
                      {s.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          </Section>

          {/* ---------- FAQ ---------- */}
          <Section id="faq" title={SECTIONS[9].title} icon={HelpCircle} locale={locale} onCopy={copyAnchor}>
            <div className="space-y-2">
              {faq.map((f, i) => {
                const open = openFaq === i;
                return (
                  <div key={i} className="rounded-xl border border-border bg-card overflow-hidden">
                    <button
                      onClick={() => setOpenFaq(open ? null : i)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3 text-start hover:bg-muted/40"
                      aria-expanded={open}
                    >
                      <span className="text-sm font-bold">{tr(f.q, locale)}</span>
                      {open ? (
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground rotate-90" />
                      ) : (
                        <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground rtl:rotate-0 ltr:rotate-180" />
                      )}
                    </button>
                    {open && (
                      <div className="px-4 pb-4 text-xs text-muted-foreground leading-relaxed border-t border-border pt-3">
                        {tr(f.a, locale)}
                      </div>
                    )}
                  </div>
                );
              })}
              {faq.length === 0 && (
                <EmptyState locale={locale} text={{ ar: "لا يوجد سؤال مطابق لبحثك.", en: "No FAQ matches your search." }} />
              )}
            </div>
          </Section>

          {/* ---------- GLOSSARY ---------- */}
          <Section id="glossary" title={SECTIONS[10].title} icon={BookMarked} locale={locale} onCopy={copyAnchor}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {terms.map((t, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-3">
                  <div className="text-xs font-bold text-foreground mb-0.5">{tr(t.term, locale)}</div>
                  <div className="text-[11px] text-muted-foreground leading-relaxed">{tr(t.def, locale)}</div>
                </div>
              ))}
              {terms.length === 0 && (
                <EmptyState locale={locale} text={{ ar: "لا يوجد مصطلح مطابق لبحثك.", en: "No term matches your search." }} />
              )}
            </div>
          </Section>

          <div className="no-print flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
            <div className="text-xs text-muted-foreground">
              {locale === "ar"
                ? "الدليل يُحدَّث مع كل إصدار من النظام. لو لقيت خطوة ناقصة، ده مكانها."
                : "This guide is updated with each release. If a step is missing, this is where it belongs."}
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/coverage"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs font-semibold hover:bg-muted"
              >
                <Grid className="h-3.5 w-3.5" />
                {locale === "ar" ? "مصفوفة التغطية" : "Coverage matrix"}
              </Link>
              <button
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
              >
                <ArrowUp className="h-3.5 w-3.5" />
                {locale === "ar" ? "لأعلى" : "Top"}
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function Section({
  id,
  title,
  icon: Icon,
  locale,
  onCopy,
  children,
}: {
  id: string;
  title: Bi;
  icon: React.ComponentType<{ className?: string }>;
  locale: "ar" | "en";
  onCopy: (id: string) => void;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3 print:break-inside-avoid">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-2">
        <h2 className="text-lg font-extrabold flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-secondary text-primary">
            <Icon className="h-4 w-4" />
          </span>
          <span>{tr(title, locale)}</span>
        </h2>
        <button
          onClick={() => onCopy(id)}
          className="no-print p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={locale === "ar" ? "نسخ رابط القسم" : "Copy section link"}
          title={locale === "ar" ? "نسخ رابط القسم" : "Copy section link"}
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function ModuleCard({ m, locale }: { m: GuideModule; locale: "ar" | "en" }) {
  const Icon = ICONS[m.icon] ?? LayoutGrid;
  return (
    <div
      id={m.id}
      className="scroll-mt-24 rounded-xl border border-border bg-card p-4 space-y-2 hover:border-primary/40 transition-colors print:break-inside-avoid"
    >
      <div className="flex items-start justify-between gap-2">
        <Link href={m.route} className="flex items-center gap-2 min-w-0 group">
          <span className="p-1.5 rounded-lg bg-secondary text-primary shrink-0">
            <Icon className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold group-hover:text-primary truncate">
            {tr(m.name, locale)}
          </span>
        </Link>
        <code className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0" dir="ltr">
          {m.route}
        </code>
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">{tr(m.tagline, locale)}</p>
      <ul className="space-y-1 pt-1">
        {m.capabilities.map((c, i) => (
          <li key={i} className="flex items-start gap-1.5 text-[11px] text-foreground/80">
            <span className="text-accent mt-0.5">•</span>
            <span>{tr(c, locale)}</span>
          </li>
        ))}
      </ul>
      <div className="pt-1.5 border-t border-border text-[11px] text-muted-foreground">
        <span className="font-semibold text-foreground/70">
          {locale === "ar" ? "من يستطيع الوصول: " : "Who can reach it: "}
        </span>
        {tr(m.roles, locale)}
      </div>
      {m.tip && (
        <div className="rounded-lg bg-accent/10 border border-accent/25 px-2.5 py-2 text-[11px] text-foreground/80 flex gap-1.5">
          <Info className="h-3.5 w-3.5 text-accent shrink-0 mt-0.5" />
          <span>{tr(m.tip, locale)}</span>
        </div>
      )}
    </div>
  );
}

function EmptyState({ locale, text }: { locale: "ar" | "en"; text: Bi }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-xs text-muted-foreground">
      <Search className="h-5 w-5 mx-auto mb-2 text-muted-foreground" />
      {tr(text, locale)}
    </div>
  );
}
