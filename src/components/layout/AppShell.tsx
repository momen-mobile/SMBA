"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Briefcase,
  FileSpreadsheet,
  FileCheck2,
  ShieldCheck,
  HardHat,
  ClipboardList,
  Receipt,
  GitPullRequest,
  ShoppingCart,
  Users,
  FolderOpen,
  CheckSquare,
  BarChart3,
  Upload,
  Lock,
  Grid,
  Search,
  Bell,
  Moon,
  Sun,
  Globe,
  Menu,
  X,
  LogIn,
  LogOut,
  UserCheck,
  BookOpen,
  ArrowRight,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatDualDate } from "@/lib/dates";
import { ROLES_CATALOG } from "@/lib/rbac";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  labelKey: keyof Omit<ReturnType<typeof useApp>["t"], "navGroups" | "phase0" | "companyPage">;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  requiredPerm?: string;
}

/** The browser tab title for each screen, in the language the user picked. */
const NAV_TITLE_KEYS: Record<string, NavItem["labelKey"]> = {
  "/reports": "dashboard",
  "/company": "companyProfile",
  "/coverage": "coverageMatrix",
  "/guide": "guide",
  "/clients": "clients",
  "/tenders": "tenders",
  "/quotations": "quotations",
  "/contracts": "contracts",
  "/guarantees": "guarantees",
  "/projects": "projects",
  "/daily-reports": "dailyReports",
  "/ipcs": "ipcs",
  "/change-orders": "changeOrders",
  "/procurement": "procurement",
  "/hr": "hr",
  "/documents": "documents",
  "/approvals": "approvals",
  "/imports": "imports",
  "/admin": "admin",
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { locale, t, toggleLocale, theme, toggleTheme, user, authLoading, logout } = useApp();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [dualDate, setDualDate] = useState<{ hijri: string; gregorian: string } | null>(null);
  const router = useRouter();
  const [navQuery, setNavQuery] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const navInputRef = useRef<HTMLInputElement | null>(null);
  const [alerts, setAlerts] = useState<
    { id: number; channel: string; titleAr: string; titleEn: string; messageAr: string; linkUrl: string | null }[]
  >([]);

  useEffect(() => {
    setDualDate(formatDualDate(new Date(), locale));
  }, [locale]);

  // The browser tab follows the chosen language. React 19 hoists this <title> into the
  // document head and re-applies it on every render, which a plain document.title write
  // could not survive: the layout metadata kept putting the Arabic title back.
  const appName =
    locale === "ar"
      ? "نظام إدارة شركة صهيب الحافظ وشركاه للمقاولات"
      : "Souhaib Alhafez Contracting Management System";
  const pageKey = NAV_TITLE_KEYS[pathname] ?? null;
  const pageLabel = pageKey ? String(t[pageKey]) : null;
  const documentTitle = pageLabel ? `${pageLabel} — ${appName}` : appName;

  useEffect(() => {
    if (!user) {
      setAlerts([]);
      return;
    }
    let cancelled = false;
    fetch("/api/dashboards", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.notifications) setAlerts(json.notifications);
      })
      .catch(() => {
        if (!cancelled) setAlerts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        navInputRef.current?.focus();
        setNavOpen(true);
      }
      if (e.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const navGroups: { title: string; items: NavItem[] }[] = [
    {
      title: t.navGroups.overview,
      items: [
        { href: user ? "/reports" : "/", labelKey: "dashboard", icon: LayoutDashboard },
        { href: "/company", labelKey: "companyProfile", icon: Building2 },
        { href: "/coverage", labelKey: "coverageMatrix", icon: Grid },
        { href: "/guide", labelKey: "guide", icon: BookOpen },
      ],
    },
    {
      title: t.navGroups.commercial,
      items: [
        { href: "/clients", labelKey: "clients", icon: Users, requiredPerm: "tenders:view" },
        { href: "/tenders", labelKey: "tenders", icon: Briefcase, requiredPerm: "tenders:view" },
        { href: "/quotations", labelKey: "quotations", icon: FileSpreadsheet, requiredPerm: "quotations:view" },
        { href: "/contracts", labelKey: "contracts", icon: FileCheck2, requiredPerm: "contracts:view" },
        { href: "/guarantees", labelKey: "guarantees", icon: ShieldCheck, requiredPerm: "guarantees:view" },
      ],
    },
    {
      title: t.navGroups.execution,
      items: [
        { href: "/projects", labelKey: "projects", icon: HardHat, requiredPerm: "projects:view" },
        { href: "/daily-reports", labelKey: "dailyReports", icon: ClipboardList, requiredPerm: "daily_reports:create" },
      ],
    },
    {
      title: t.navGroups.finance,
      items: [
        { href: "/ipcs", labelKey: "ipcs", icon: Receipt, requiredPerm: "ipcs:view" },
        { href: "/change-orders", labelKey: "changeOrders", icon: GitPullRequest, requiredPerm: "contracts:view" },
        { href: "/procurement", labelKey: "procurement", icon: ShoppingCart, requiredPerm: "procurement:view" },
        { href: "/hr", labelKey: "hr", icon: Users, requiredPerm: "hr:view" },
      ],
    },
    {
      title: t.navGroups.governance,
      items: [
        { href: "/documents", labelKey: "documents", icon: FolderOpen, requiredPerm: "documents:view" },
        { href: "/approvals", labelKey: "approvals", icon: CheckSquare, requiredPerm: "approvals:view" },
        { href: "/imports", labelKey: "imports", icon: Upload, requiredPerm: "admin:manage" },
        { href: "/admin", labelKey: "admin", icon: Lock, requiredPerm: "admin:manage" },
      ],
    },
  ];

  const canReach = (item: NavItem) => {
    if (!item.requiredPerm) return true;
    if (!user) return false;
    if (user.roleCode === "GeneralManager") return true;
    return user.permissions.includes(item.requiredPerm);
  };

  const searchableItems = navGroups.flatMap((group) =>
    group.items
      .filter(canReach)
      .map((item) => ({
        href: item.href,
        label: String(t[item.labelKey]),
        group: group.title,
        icon: item.icon,
      }))
  );

  const navTerm = navQuery.trim().toLowerCase();
  const navMatches = navTerm
    ? searchableItems.filter(
        (item) =>
          item.label.toLowerCase().includes(navTerm) ||
          item.href.toLowerCase().includes(navTerm) ||
          item.group.toLowerCase().includes(navTerm)
      )
    : searchableItems;

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const roleDef = user ? ROLES_CATALOG.find((r) => r.code === user.roleCode) : null;

  return (
    <div className="h-screen overflow-hidden flex bg-background text-foreground print:h-auto print:overflow-visible">
      <title>{documentTitle}</title>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          "no-print fixed inset-y-0 start-0 z-50 w-72 h-full bg-card border-e border-border flex flex-col shrink-0 transition-transform duration-200 lg:static lg:translate-x-0",
          sidebarOpen
            ? "translate-x-0"
            : locale === "ar"
            ? "translate-x-full lg:translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="p-4 border-b border-border flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <img
              src="/brand/logo.png"
              alt="SMBA Logo"
              className="h-11 w-11 rounded-lg object-contain bg-white p-0.5 border border-border shrink-0"
            />
            <div className="min-w-0">
              <div className="font-bold text-sm truncate text-foreground">
                {t.companyShort}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                {t.appName}
              </div>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-md hover:bg-muted"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-3 py-2 bg-secondary/50 border-b border-border">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            {t.demoBadge}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-5">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((item) => {
              if (!item.requiredPerm) return true;
              if (authLoading || !user) return false;
              if (user.roleCode === "GeneralManager") return true;
              return user.permissions.includes(item.requiredPerm);
            });
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title}>
                <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.title}
                </div>
                <ul className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setSidebarOpen(false)}
                          className={cn(
                            "flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors",
                            active
                              ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                              : "text-foreground/80 hover:bg-muted hover:text-foreground"
                          )}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{String(t[item.labelKey])}</span>
                          </span>
                          {item.badge && (
                            <span
                              className={cn(
                                "text-[10px] px-1.5 py-0.5 rounded font-mono",
                                active
                                  ? "bg-primary-foreground/20 text-primary-foreground"
                                  : "bg-muted text-muted-foreground"
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border space-y-2">
          {user ? (
            <div className="space-y-2">
              <div className="p-2.5 rounded-xl bg-muted/70 border border-border flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">
                    {locale === "ar" ? user.fullNameAr : user.fullNameEn}
                  </div>
                  <div className="text-[11px] text-accent font-medium truncate">
                    {locale === "ar" ? roleDef?.nameAr : roleDef?.nameEn}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <Link
                  href="/login"
                  className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 text-xs font-medium"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{locale === "ar" ? "الدخول بحساب آخر" : "Switch account"}</span>
                </Link>
                <Link
                  href="/account/password"
                  className="col-span-2 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-border hover:bg-muted text-xs font-medium"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{locale === "ar" ? "تغيير كلمة المرور" : "Change password"}</span>
                </Link>
                <button
                  onClick={logout}
                  className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-border hover:bg-muted text-xs font-medium text-red-600 dark:text-red-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{t.logout}</span>
                </button>
              </div>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-sm font-medium transition-opacity"
            >
              <LogIn className="h-4 w-4" />
              <span>{t.login}</span>
            </Link>
          )}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden print:h-auto print:overflow-visible">
        <header className="no-print shrink-0 z-30 h-16 bg-card border-b border-border px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-muted"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative max-w-md w-full hidden sm:block">
              <Search className="h-4 w-4 absolute top-1/2 -translate-y-1/2 start-3 text-muted-foreground" />
              <input
                ref={navInputRef}
                type="search"
                value={navQuery}
                onChange={(e) => {
                  setNavQuery(e.target.value);
                  setNavOpen(true);
                }}
                onFocus={() => setNavOpen(true)}
                onBlur={() => setTimeout(() => setNavOpen(false), 150)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && navMatches[0]) {
                    router.push(navMatches[0].href);
                    setNavOpen(false);
                    setNavQuery("");
                  }
                }}
                placeholder={t.searchPages}
                aria-label={t.searchPages}
                className="w-full h-9 ps-9 pe-16 rounded-lg bg-muted/60 border border-border text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <kbd className="hidden lg:block absolute top-1/2 -translate-y-1/2 end-2 text-[10px] font-mono px-1.5 py-0.5 rounded border border-border bg-card text-muted-foreground">
                ⌘K
              </kbd>

              {navOpen && navTerm.length > 0 && (
                <div className="absolute start-0 end-0 mt-2 rounded-xl bg-card border border-border shadow-lg p-1.5 z-50 max-h-80 overflow-y-auto">
                  {navMatches.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-muted-foreground space-y-2">
                      <div>{t.noSearchResults}</div>
                      <Link
                        href={`/guide?q=${encodeURIComponent(navQuery.trim())}`}
                        onClick={() => {
                          setNavOpen(false);
                          setNavQuery("");
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        {locale === "ar" ? "ابحث داخل دليل الاستخدام" : "Search the user guide instead"}
                      </Link>
                    </div>
                  ) : (
                    navMatches.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => {
                            setNavOpen(false);
                            setNavQuery("");
                          }}
                          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-muted text-sm"
                        >
                          <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span className="flex-1 truncate">{item.label}</span>
                          <span className="text-[10px] text-muted-foreground shrink-0">{item.group}</span>
                        </Link>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {dualDate && (
              <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted/70 border border-border text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{dualDate.hijri}</span>
                <span>|</span>
                <span>{dualDate.gregorian}</span>
              </div>
            )}

            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="p-2 rounded-lg hover:bg-muted border border-transparent hover:border-border transition-colors relative"
                aria-label={t.notifications}
                aria-expanded={notifOpen}
              >
                <Bell className="h-4 w-4" />
                {alerts.length > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-4 h-4 px-1 rounded-full bg-accent text-accent-foreground text-[10px] font-bold flex items-center justify-center">
                    {alerts.length > 9 ? "9+" : alerts.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 rounded-xl bg-card border border-border shadow-lg z-50 overflow-hidden">
                  <div className="font-semibold text-sm px-3 py-2.5 border-b border-border flex items-center justify-between">
                    <span>{t.notifications}</span>
                    <span className="text-[11px] font-normal text-muted-foreground">{alerts.length}</span>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {alerts.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        {t.noNotifications}
                      </div>
                    ) : (
                      alerts.map((n) => (
                        <Link
                          key={n.id}
                          href={n.linkUrl ?? "/reports"}
                          onClick={() => setNotifOpen(false)}
                          className="block px-3 py-2.5 border-b border-border last:border-0 hover:bg-muted text-xs"
                        >
                          <div className="font-bold text-foreground mb-0.5">
                            {locale === "ar" ? n.titleAr : n.titleEn}
                          </div>
                          <div className="text-muted-foreground leading-relaxed">{n.messageAr}</div>
                        </Link>
                      ))
                    )}
                  </div>
                  <Link
                    href="/reports"
                    onClick={() => setNotifOpen(false)}
                    className="flex items-center justify-center gap-1 px-3 py-2 text-[11px] font-semibold text-primary hover:bg-muted"
                  >
                    {locale === "ar" ? "كل التنبيهات" : "All alerts"}
                    <ArrowRight className="h-3 w-3 rtl:rotate-180" />
                  </Link>
                </div>
              )}
            </div>

            <button
              onClick={toggleLocale}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border hover:bg-muted text-xs font-medium transition-colors"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{t.language}</span>
            </button>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-border hover:bg-muted transition-colors"
              aria-label={theme === "light" ? t.darkMode : t.lightMode}
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6 print:overflow-visible">{children}</main>
      </div>
    </div>
  );
}
