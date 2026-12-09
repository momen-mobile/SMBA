"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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

export function AppShell({ children }: { children: React.ReactNode }) {
  const { locale, t, toggleLocale, theme, toggleTheme, user, authLoading, logout } = useApp();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [dualDate, setDualDate] = useState<{ hijri: string; gregorian: string } | null>(null);

  useEffect(() => {
    setDualDate(formatDualDate(new Date(), locale));
  }, [locale]);

  const navGroups: { title: string; items: NavItem[] }[] = [
    {
      title: t.navGroups.overview,
      items: [
        { href: user ? "/reports" : "/", labelKey: "dashboard", icon: LayoutDashboard },
        { href: "/company", labelKey: "companyProfile", icon: Building2 },
        { href: "/coverage", labelKey: "coverageMatrix", icon: Grid },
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
        { href: "/reports", labelKey: "reports", icon: BarChart3 },
        { href: "/imports", labelKey: "imports", icon: Upload, requiredPerm: "admin:manage" },
        { href: "/admin", labelKey: "admin", icon: Lock, requiredPerm: "admin:manage" },
      ],
    },
  ];

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const roleDef = user ? ROLES_CATALOG.find((r) => r.code === user.roleCode) : null;

  return (
    <div className="h-screen overflow-hidden flex bg-background text-foreground print:h-auto print:overflow-visible">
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
                  <span>{locale === "ar" ? "تبديل الدور" : "Switch"}</span>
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
                type="search"
                placeholder={t.searchPlaceholder}
                className="w-full h-9 ps-9 pe-3 rounded-lg bg-muted/60 border border-border text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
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
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 end-1.5 h-2 w-2 rounded-full bg-accent" />
              </button>
              {notifOpen && (
                <div className="absolute end-0 mt-2 w-72 rounded-xl bg-card border border-border shadow-lg p-3 z-50">
                  <div className="font-semibold text-sm pb-2 border-b border-border">
                    {t.notifications}
                  </div>
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    {t.noNotifications}
                  </div>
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
