import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { and, eq, sql } from "drizzle-orm";
import { db, users, rolePermissions, permissions, auditLog, projectMembers, type DbOrTx } from "@/db";
import { DEFAULT_ROLE_MATRIX, isFinancialViewer, seesAllProjects, type RoleCode } from "./rbac";

export const SESSION_COOKIE_NAME = "smba_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error(
      "FATAL: AUTH_SECRET environment variable is missing or too short (min 16 chars)."
    );
  }
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: number;
  email: string;
  roleCode: RoleCode;
  /** Session version: bumping it on the user row invalidates every token already issued. */
  sv: number;
}

export interface AuthenticatedUser {
  id: number;
  email: string;
  fullNameAr: string;
  fullNameEn: string;
  roleCode: RoleCode;
  department: string | null;
  permissions: string[];
  assignedProjectIds: number[];
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.userId === "number" &&
      typeof payload.email === "string" &&
      typeof payload.roleCode === "string"
    ) {
      return {
        userId: payload.userId,
        email: payload.email,
        roleCode: payload.roleCode as RoleCode,
        sv: typeof payload.sv === "number" ? payload.sv : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Role permissions change only when an administrator edits the matrix, so they are held
 * for a short window instead of costing a database round trip on every single request.
 */
const PERMISSION_CACHE_TTL_MS = 60_000;
const permissionCache = new Map<string, { permissions: string[]; expiresAt: number }>();

export function invalidatePermissionCache(): void {
  permissionCache.clear();
}

export async function getRolePermissionsList(roleCode: RoleCode): Promise<string[]> {
  const cached = permissionCache.get(roleCode);
  if (cached && cached.expiresAt > Date.now()) return cached.permissions;
  try {
    const rows = await db
      .select({
        module: permissions.module,
        action: permissions.action,
        allowed: rolePermissions.allowed,
      })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(and(eq(rolePermissions.roleCode, roleCode), eq(rolePermissions.allowed, true)));

    if (rows.length > 0) {
      const permissions = rows.map((r) => `${r.module}:${r.action}`);
      permissionCache.set(roleCode, { permissions, expiresAt: Date.now() + PERMISSION_CACHE_TTL_MS });
      return permissions;
    }
  } catch {
    // Fallback to default matrix if DB permissions aren't seeded yet
  }
  const fallback = DEFAULT_ROLE_MATRIX[roleCode] ?? [];
  permissionCache.set(roleCode, { permissions: fallback, expiresAt: Date.now() + PERMISSION_CACHE_TTL_MS });
  return fallback;
}

export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  // The reads below are independent, so they share one round trip instead of two:
  // on a serverless function each database call costs a full HTTPS round trip.
  const [[user], memberships, permsByRole] = await Promise.all([
    db.select().from(users).where(eq(users.id, payload.userId)).limit(1),
    db
      .select({ projectId: projectMembers.projectId })
      .from(projectMembers)
      .where(eq(projectMembers.userId, payload.userId)),
    getRolePermissionsList(payload.roleCode),
  ]);

  if (!user || !user.isActive) return null;
  // A token issued before the last sign-out carries an older version and is refused here,
  // so a copied cookie stops working the moment the owner logs out.
  if ((payload.sv ?? 0) !== (user.sessionVersion ?? 0)) return null;

  const roleCode = user.roleCode as RoleCode;
  // The matrix may have changed since the token was issued; trust the row, not the token.
  const perms = roleCode === payload.roleCode ? permsByRole : await getRolePermissionsList(roleCode);

  return {
    id: user.id,
    email: user.email,
    fullNameAr: user.fullNameAr,
    fullNameEn: user.fullNameEn,
    roleCode,
    department: user.department,
    permissions: perms,
    assignedProjectIds: memberships.map((m) => m.projectId),
  };
}

/** Invalidates every token already issued for this user. */
export async function revokeSessions(userId: number): Promise<void> {
  await db
    .update(users)
    .set({ sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, userId));
}

export function hasPermission(user: AuthenticatedUser | null, module: string, action: string): boolean {
  if (!user) return false;
  if (user.roleCode === "GeneralManager") return true;
  return user.permissions.includes(`${module}:${action}`);
}

/**
 * Checks whether an authenticated user is allowed to access a specific project.
 * Roles with `seeAllProjects` access all projects; others are restricted to `assignedProjectIds`.
 */
export function canAccessProject(
  user: AuthenticatedUser | null,
  projectId: number | null | undefined
): boolean {
  if (!user) return false;
  if (seesAllProjects(user.roleCode)) return true;
  if (projectId == null || !Number.isInteger(projectId)) return false;
  return user.assignedProjectIds.includes(projectId);
}

/**
 * Checks whether an authenticated user may view financial/pricing/profit fields.
 */
export function canViewFinancialFields(user: AuthenticatedUser | null): boolean {
  if (!user) return false;
  return isFinancialViewer(user.roleCode) && hasPermission(user, "projects", "view_financials");
}

/**
 * Unified authorization check combining authentication, module/action permission, and project scope.
 */
export function authorizeProjectAction(
  user: AuthenticatedUser | null,
  module: string,
  action: string,
  projectId: number | null | undefined
): { allowed: true } | { allowed: false; status: 401 | 403; error: string } {
  if (!user) {
    return { allowed: false, status: 401, error: "Unauthorized" };
  }
  if (!hasPermission(user, module, action)) {
    return { allowed: false, status: 403, error: "غير مصرح لك بهذا الإجراء" };
  }
  if (!canAccessProject(user, projectId)) {
    return { allowed: false, status: 403, error: "غير مصرح لك بهذا المشروع" };
  }
  return { allowed: true };
}

/**
 * Strips sensitive financial fields from a project record for non-financial roles.
 */
export function sanitizeProjectRecord<T extends Record<string, unknown>>(
  project: T,
  financialsVisible: boolean
): T | (Omit<T, "contractValue" | "actualCost" | "expectedProfit" | "budget"> & { financialsHidden: true }) {
  if (financialsVisible) return project;
  const {
    contractValue: _cv,
    actualCost: _ac,
    expectedProfit: _ep,
    budget: _b,
    ...rest
  } = project;
  return { ...rest, financialsHidden: true };
}

export async function logAudit(
  entry: {
    userId?: number | null;
    userEmail?: string | null;
    action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "LOGOUT";
    entityType: string;
    entityId?: string | number | null;
    oldValues?: unknown;
    newValues?: unknown;
    ipAddress?: string | null;
  },
  executor: DbOrTx = db
) {
  try {
    let ip = entry.ipAddress ?? null;
    if (!ip) {
      try {
        const hdrs = await headers();
        const forwarded = hdrs.get("x-forwarded-for");
        ip = forwarded ? forwarded.split(",")[0].trim() : hdrs.get("x-real-ip");
      } catch {
        // Ignore if called outside request context
      }
    }
    await executor.insert(auditLog).values({
      userId: entry.userId ?? null,
      userEmail: entry.userEmail ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId != null ? String(entry.entityId) : null,
      oldValues: entry.oldValues ?? null,
      newValues: entry.newValues ?? null,
      ipAddress: ip,
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}
