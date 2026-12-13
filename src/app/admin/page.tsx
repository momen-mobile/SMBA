"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, Users, Shield, History, UserPlus, Check } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { ROLES_CATALOG } from "@/lib/rbac";
import { IntegrityPanel } from "@/components/IntegrityPanel";

interface UserRow {
  id: number;
  email: string;
  fullNameAr: string;
  fullNameEn: string;
  roleCode: string;
  department: string | null;
  isActive: boolean;
  projectIds: number[];
}

interface ProjectOption {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
}

interface PermissionRow {
  id: number;
  module: string;
  action: string;
  labelAr: string;
  labelEn: string;
}

interface MatrixEntry {
  roleCode: string;
  permissionId: number;
  allowed: boolean;
}

interface AuditEntry {
  id: number;
  userEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  ipAddress: string | null;
  oldValues: unknown;
  newValues: unknown;
  createdAt: string;
}

export default function AdminPage() {
  const { locale, user, showToast } = useApp();
  const [tab, setTab] = useState<"users" | "matrix" | "audit">("users");
  const [usersList, setUsersList] = useState<UserRow[]>([]);
  const [projectsList, setProjectsList] = useState<ProjectOption[]>([]);
  const [perms, setPerms] = useState<PermissionRow[]>([]);
  const [matrix, setMatrix] = useState<MatrixEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoLogin, setDemoLogin] = useState<boolean | null>(null);
  const [demoSaving, setDemoSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDemoLogin(d ? Boolean(d.demoLoginEnabled) : false))
      .catch(() => setDemoLogin(false));
  }, []);

  async function toggleDemoLogin() {
    if (demoLogin === null) return;
    // Turning the quick sign-in on opens a door into the general manager account, so it
    // takes an explicit confirmation that names what it costs.
    if (!demoLogin) {
      const ok = window.confirm(
        locale === "ar"
          ? "فتح الدخول التجريبي السريع يعني أن أي شخص يملك رابط الموقع يستطيع الدخول كمدير عام بضغطة واحدة. لا تفتحه إلا في جهاز عرض خاضع لسيطرتك. هل تريد فتحه؟"
          : "Opening quick demo sign-in lets anyone holding the site link sign in as the general manager in one click. Only open it on a demo machine you control. Open it?"
      );
      if (!ok) return;
    }
    setDemoSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoLoginEnabled: !demoLogin }),
      });
      if (res.ok) {
        const d = await res.json();
        setDemoLogin(Boolean(d.demoLoginEnabled));
        showToast(
          d.demoLoginEnabled
            ? locale === "ar"
              ? "تم فتح الدخول التجريبي"
              : "Demo sign-in is now open"
            : locale === "ar"
            ? "تم إغلاق الدخول التجريبي"
            : "Demo sign-in is now closed"
        );
      } else {
        const json = await res.json().catch(() => ({}));
        showToast(json.error || (locale === "ar" ? "تعذر حفظ المفتاح" : "Could not save the switch"), "error");
      }
    } finally {
      setDemoSaving(false);
    }
  }

  async function setUserActive(target: UserRow, isActive: boolean) {
    if (!isActive) {
      const ok = window.confirm(
        locale === "ar"
          ? `تعطيل حساب ${target.email}؟ لن يستطيع الدخول، وتبقى سجلاته كما هي.`
          : `Disable ${target.email}? They will not be able to sign in and their records stay intact.`
      );
      if (!ok) return;
    }
    const res = await fetch(`/api/admin/users/${target.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      showToast(
        isActive
          ? locale === "ar"
            ? "تم تفعيل الحساب"
            : "Account enabled"
          : locale === "ar"
          ? "تم تعطيل الحساب"
          : "Account disabled"
      );
      loadAll();
    } else {
      showToast(json.error || (locale === "ar" ? "تعذر تغيير حالة الحساب" : "Could not change the account"), "error");
    }
  }

  async function deleteUser(target: UserRow) {
    const ok = window.confirm(
      locale === "ar"
        ? `حذف حساب ${target.email} نهائياً؟ لا يمكن التراجع. الحساب الذي عليه سجلات لا يُحذف، وسيُطلب منك تعطيله بدلاً من ذلك.`
        : `Delete ${target.email} permanently? This cannot be undone. An account that owns records is not deleted; you will be asked to disable it instead.`
    );
    if (!ok) return;
    const res = await fetch(`/api/admin/users/${target.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      showToast(locale === "ar" ? "تم حذف الحساب" : "Account deleted");
      loadAll();
    } else {
      showToast(json.error || (locale === "ar" ? "تعذر حذف الحساب" : "Could not delete the account"), "error");
    }
  }

  const [newUser, setNewUser] = useState<{
    email: string;
    password: string;
    fullNameAr: string;
    fullNameEn: string;
    roleCode: string;
    projectIds: number[];
  }>({
    email: "",
    password: "",
    fullNameAr: "",
    fullNameEn: "",
    roleCode: "SiteEngineer",
    projectIds: [],
  });

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [uRes, rRes, aRes] = await Promise.all([
        fetch("/api/admin/users"),
        fetch("/api/admin/roles"),
        fetch("/api/admin/audit-logs"),
      ]);
      if (uRes.status === 401 || uRes.status === 403) {
        setError(
          locale === "ar"
            ? "هذه الصفحة متاحة فقط للمدير العام أو من لديه صلاحية إدارة الأمان."
            : "Access restricted to General Manager or Admin role."
        );
        return;
      }
      const uJson = await uRes.json();
      const rJson = await rRes.json();
      const aJson = await aRes.json();
      setUsersList(uJson.users ?? []);
      setProjectsList(uJson.projects ?? []);
      setPerms(rJson.permissions ?? []);
      setMatrix(rJson.matrix ?? []);
      setAuditLogs(aJson.data ?? []);
    } catch {
      setError("Failed to load admin data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function togglePermission(roleCode: string, permissionId: number, current: boolean) {
    const res = await fetch("/api/admin/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleCode, permissionId, allowed: !current }),
    });
    if (res.ok) {
      setMatrix((prev) =>
        prev.map((m) =>
          m.roleCode === roleCode && m.permissionId === permissionId
            ? { ...m, allowed: !current }
            : m
        )
      );
    }
  }

  async function toggleProjectAssignment(targetUser: UserRow, projectId: number) {
    const has = targetUser.projectIds.includes(projectId);
    const updatedIds = has
      ? targetUser.projectIds.filter((id) => id !== projectId)
      : [...targetUser.projectIds, projectId];

    const res = await fetch(`/api/admin/users/${targetUser.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectIds: updatedIds }),
    });
    if (res.ok) {
      setUsersList((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, projectIds: updatedIds } : u))
      );
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (newUser.password.length < 8 || !/[A-Za-z]/.test(newUser.password) || !/[0-9]/.test(newUser.password)) {
      showToast(
        locale === "ar"
          ? "كلمة المرور يجب أن تكون 8 أحرف على الأقل وتحتوي على حرف ورقم"
          : "Password must be at least 8 chars with letter & number",
        "error"
      );
      return;
    }
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newUser),
    });
    const json = await res.json();
    if (res.ok) {
      showToast(locale === "ar" ? "تم إنشاء المستخدم بنجاح" : "User created successfully");
      setNewUser({
        email: "",
        password: "",
        fullNameAr: "",
        fullNameEn: "",
        roleCode: "SiteEngineer",
        projectIds: [],
      });
      loadAll();
    } else {
      showToast(json.error || "تعذر إنشاء المستخدم", "error");
    }
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <h1 className="text-lg font-bold">{error}</h1>
        {!user && (
          <Link
            href="/login"
            className="inline-flex px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
          >
            {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="rounded-2xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-bold">
            {locale === "ar" ? "دخول تجريبي سريع حسب الدور" : "Quick demo sign-in by role"}
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">
            {locale === "ar"
              ? "عند تشغيله يظهر في صفحة الدخول زر لكل دور، وكل زر يدخل بمستخدم حقيقي بصلاحيات دوره. أوقفه قبل تسليم الرابط لأي شخص خارج العرض."
              : "When on, the sign-in page shows one button per role, each signing in as a real user with that role's permissions. Turn it off before the link goes to anyone outside the demo."}
          </p>
        </div>
        <button
          onClick={toggleDemoLogin}
          disabled={demoSaving || demoLogin === null}
          className={`shrink-0 h-10 px-4 rounded-xl text-xs font-bold border transition-colors disabled:opacity-60 ${
            demoLogin ? "bg-emerald-600 text-white border-emerald-600" : "bg-card border-border"
          }`}
        >
          {demoLogin === null
            ? locale === "ar"
              ? "…"
              : "…"
            : demoSaving
            ? locale === "ar"
              ? "جارٍ الحفظ…"
              : "Saving…"
            : demoLogin
            ? locale === "ar"
              ? "مفعّل — إيقاف"
              : "On — turn off"
            : locale === "ar"
            ? "متوقف — تشغيل"
            : "Off — turn on"}
        </button>
      </div>

      <IntegrityPanel />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">
            {locale === "ar" ? "لوحة الصلاحيات والأمان (RBAC)" : "RBAC & Security Console"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "إدارة المستخدمين، صلاحيات المشاريع، مصفوفة الأدوار، وسجل التدقيق"
              : "Manage users, project assignments, role permissions matrix, and audit logs"}
          </p>
        </div>

        <div className="flex items-center gap-2 bg-card border border-border p-1 rounded-xl">
          <button
            onClick={() => setTab("users")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === "users" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>{locale === "ar" ? "المستخدمون" : "Users"}</span>
          </button>
          <button
            onClick={() => setTab("matrix")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === "matrix" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>{locale === "ar" ? "الصلاحيات" : "Permissions"}</span>
          </button>
          <button
            onClick={() => setTab("audit")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === "audit" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>{locale === "ar" ? "سجل التدقيق" : "Audit Log"}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <SmbaLoader messageAr="جاري تحميل الصلاحيات وسجل التدقيق..." messageEn="Loading RBAC & audit logs..." />
      ) : tab === "users" ? (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateUser}
            className="rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === "ar" ? "الاسم (عربي)" : "Name (AR)"}
              </label>
              <input
                required
                value={newUser.fullNameAr}
                onChange={(e) => setNewUser({ ...newUser, fullNameAr: e.target.value })}
                className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === "ar" ? "الاسم (إنجليزي)" : "Name (EN)"}
              </label>
              <input
                required
                dir="ltr"
                value={newUser.fullNameEn}
                onChange={(e) => setNewUser({ ...newUser, fullNameEn: e.target.value })}
                className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === "ar" ? "البريد" : "Email"}
              </label>
              <input
                type="email"
                required
                dir="ltr"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === "ar" ? "كلمة المرور (٨ أحرف على الأقل)" : "Password (8+ characters)"}
              </label>
              <input
                type="password"
                required
                minLength={8}
                dir="ltr"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === "ar" ? "الدور" : "Role"}
              </label>
              <select
                value={newUser.roleCode}
                onChange={(e) => setNewUser({ ...newUser, roleCode: e.target.value })}
                className="w-full h-9 px-2 rounded-lg border border-input bg-background text-sm"
              >
                {ROLES_CATALOG.map((r) => (
                  <option key={r.code} value={r.code}>
                    {locale === "ar" ? r.nameAr : r.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <UserPlus className="h-4 w-4" />
              <span>{locale === "ar" ? "إضافة مستخدم" : "Add User"}</span>
            </button>
            <div className="sm:col-span-2 lg:col-span-6 border-t border-border pt-3">
              <div className="text-xs font-semibold mb-1.5">
                {locale === "ar" ? "المشاريع المسندة (تُحفظ مع الإنشاء)" : "Assigned projects (saved with the user)"}
              </div>
              {ROLES_CATALOG.find((r) => r.code === newUser.roleCode)?.seeAllProjects ? (
                <p className="text-[11px] text-muted-foreground">
                  {locale === "ar"
                    ? "هذا الدور يرى جميع المشاريع تلقائياً، فلا يحتاج إسناداً."
                    : "This role sees every project automatically, so no assignment is needed."}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {projectsList.map((proj) => {
                    const picked = newUser.projectIds.includes(proj.id);
                    return (
                      <button
                        type="button"
                        key={proj.id}
                        onClick={() =>
                          setNewUser((prev) => ({
                            ...prev,
                            projectIds: picked
                              ? prev.projectIds.filter((id) => id !== proj.id)
                              : [...prev.projectIds, proj.id],
                          }))
                        }
                        className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                          picked
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted/50 text-muted-foreground border-border"
                        }`}
                      >
                        {proj.code}
                      </button>
                    );
                  })}
                  {newUser.projectIds.length === 0 && (
                    <span className="text-[11px] text-amber-600 font-semibold">
                      {locale === "ar"
                        ? "لم يُحدد مشروع: المستخدم سيُنشأ بلا مشاريع، ويمكن إسنادها له لاحقاً من الجدول."
                        : "No project picked: the user is created with none and can be assigned later from the table."}
                    </span>
                  )}
                </div>
              )}
            </div>
          </form>

          <div className="rounded-2xl border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 border-b border-border text-xs">
                <tr>
                  <th className="p-3 text-start">{locale === "ar" ? "المستخدم" : "User"}</th>
                  <th className="p-3 text-start">{locale === "ar" ? "البريد" : "Email"}</th>
                  <th className="p-3 text-start">{locale === "ar" ? "الدور" : "Role"}</th>
                  <th className="p-3 text-start">
                    {locale === "ar" ? "المشاريع المسندة" : "Assigned Projects"}
                  </th>
                  <th className="p-3 text-start">{locale === "ar" ? "الحالة" : "Status"}</th>
                  <th className="p-3 text-start">{locale === "ar" ? "إجراءات" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {usersList.map((u) => {
                  const r = ROLES_CATALOG.find((x) => x.code === u.roleCode);
                  return (
                    <tr key={u.id}>
                      <td className="p-3 font-medium">
                        {locale === "ar" ? u.fullNameAr : u.fullNameEn}
                      </td>
                      <td className="p-3 font-mono text-xs" dir="ltr">
                        {u.email}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground text-xs font-semibold">
                          {locale === "ar" ? r?.nameAr : r?.nameEn}
                        </span>
                      </td>
                      <td className="p-3">
                        {r?.seeAllProjects ? (
                          <span className="text-xs text-muted-foreground">
                            {locale === "ar" ? "جميع المشاريع (تلقائي)" : "All Projects (Global)"}
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {projectsList.map((proj) => {
                              const assigned = u.projectIds.includes(proj.id);
                              return (
                                <button
                                  key={proj.id}
                                  onClick={() => toggleProjectAssignment(u, proj.id)}
                                  className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                                    assigned
                                      ? "bg-primary text-primary-foreground border-primary"
                                      : "bg-muted/50 text-muted-foreground border-border"
                                  }`}
                                >
                                  {proj.code}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            u.isActive
                              ? "bg-emerald-500/15 text-emerald-700"
                              : "bg-red-500/15 text-red-700"
                          }`}
                        >
                          {u.isActive
                            ? locale === "ar"
                              ? "مفعّل"
                              : "Active"
                            : locale === "ar"
                            ? "معطّل"
                            : "Disabled"}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => setUserActive(u, !u.isActive)}
                            className="px-2 py-1 rounded-lg border border-border text-[11px] font-semibold hover:bg-muted"
                          >
                            {u.isActive
                              ? locale === "ar"
                                ? "تعطيل"
                                : "Disable"
                              : locale === "ar"
                              ? "تفعيل"
                              : "Enable"}
                          </button>
                          <button
                            onClick={() => deleteUser(u)}
                            disabled={u.email === user?.email}
                            title={
                              u.email === user?.email
                                ? locale === "ar"
                                  ? "لا يمكنك حذف حسابك الحالي"
                                  : "You cannot delete your own account"
                                : undefined
                            }
                            className="px-2 py-1 rounded-lg border border-red-500/40 text-red-600 text-[11px] font-semibold hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {locale === "ar" ? "حذف" : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "matrix" ? (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-secondary/60 border border-border text-xs font-semibold text-secondary-foreground">
            {locale === "ar"
              ? "ملاحظة: صلاحيات المدير العام ثابتة وشاملة ولا يمكن تعديلها."
              : "Note: General Manager permissions are locked and cannot be disabled."}
          </div>
          <div className="rounded-2xl border border-border bg-card overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/60 border-b border-border">
                <tr>
                  <th className="p-3 text-start">{locale === "ar" ? "الصلاحية" : "Permission"}</th>
                  {ROLES_CATALOG.map((r) => (
                    <th key={r.code} className="p-2 text-center whitespace-nowrap">
                      {locale === "ar" ? r.nameAr : r.nameEn}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {perms.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-medium">
                      {locale === "ar" ? p.labelAr : p.labelEn}
                    </td>
                    {ROLES_CATALOG.map((r) => {
                      const isGm = r.code === "GeneralManager";
                      const entry = matrix.find(
                        (m) => m.roleCode === r.code && m.permissionId === p.id
                      );
                      const allowed = isGm ? true : (entry?.allowed ?? false);
                      return (
                        <td key={r.code} className="p-2 text-center">
                          <button
                            disabled={isGm}
                            title={isGm ? (locale === "ar" ? "صلاحيات المدير العام ثابتة" : "Locked for GM") : undefined}
                            onClick={() => !isGm && togglePermission(r.code, p.id, allowed)}
                            className={`h-6 w-6 rounded-md inline-flex items-center justify-center border ${
                              isGm
                                ? "bg-primary/60 text-primary-foreground border-primary/50 cursor-not-allowed opacity-75"
                                : allowed
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-background border-border text-transparent"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/60 border-b border-border">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "الوقت" : "Timestamp"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المستخدم" : "User"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "عنوان IP" : "IP Address"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الإجراء" : "Action"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الكيان" : "Entity"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "التفاصيل" : "Changes"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="p-3 font-mono whitespace-nowrap" dir="ltr">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="p-3 font-mono" dir="ltr">
                    {log.userEmail ?? "-"}
                  </td>
                  <td className="p-3 font-mono text-muted-foreground" dir="ltr">
                    {log.ipAddress ?? "-"}
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground font-mono">
                      {log.action}
                    </span>
                  </td>
                  <td className="p-3 font-mono">
                    {log.entityType}#{log.entityId ?? ""}
                  </td>
                  <td className="p-3 font-mono text-[11px] max-w-xs truncate" dir="ltr">
                    {log.newValues ? JSON.stringify(log.newValues) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
