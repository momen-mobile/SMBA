import test from "node:test";
import assert from "node:assert/strict";
import {
  ROLES_CATALOG,
  DEFAULT_ROLE_MATRIX,
  isFinancialViewer,
  seesAllProjects,
  canOverrideApprovalStep,
  type RoleCode,
} from "../src/lib/rbac.ts";

interface TestUser {
  id: number;
  email: string;
  roleCode: RoleCode;
  permissions: string[];
  assignedProjectIds: number[];
}

function makeUser(roleCode: RoleCode, assignedProjectIds: number[]): TestUser {
  return {
    id: 1,
    email: `${roleCode.toLowerCase()}@smba.local`,
    roleCode,
    permissions: DEFAULT_ROLE_MATRIX[roleCode],
    assignedProjectIds,
  };
}

function canAccessProject(user: TestUser, projectId: number): boolean {
  if (seesAllProjects(user.roleCode)) return true;
  return user.assignedProjectIds.includes(projectId);
}

function canViewFinancials(user: TestUser): boolean {
  return (
    isFinancialViewer(user.roleCode) &&
    (user.roleCode === "GeneralManager" || user.permissions.includes("projects:view_financials"))
  );
}

const ASSIGNED_PROJECT_ID = 101;
const UNASSIGNED_PROJECT_ID = 202;

test("All 8 approved roles enforce assigned vs unassigned project scope", () => {
  const expectedSeeAll: Record<RoleCode, boolean> = {
    GeneralManager: true,
    ProjectsManagement: true,
    ProjectManager: false,
    SiteEngineer: false,
    Procurement: true,
    Finance: true,
    HR: true,
    ClientViewer: false,
  };

  for (const role of ROLES_CATALOG) {
    const user = makeUser(role.code, [ASSIGNED_PROJECT_ID]);
    assert.equal(seesAllProjects(role.code), expectedSeeAll[role.code], `${role.code} seesAllProjects`);
    assert.equal(canAccessProject(user, ASSIGNED_PROJECT_ID), true, `${role.code} assigned project`);
    assert.equal(
      canAccessProject(user, UNASSIGNED_PROJECT_ID),
      expectedSeeAll[role.code],
      `${role.code} unassigned project`
    );
  }
});

test("Financial visibility is restricted to authorized financial roles", () => {
  const expectedFin: Record<RoleCode, boolean> = {
    GeneralManager: true,
    ProjectsManagement: true,
    ProjectManager: true,
    SiteEngineer: false,
    Procurement: false,
    Finance: true,
    HR: false,
    ClientViewer: false,
  };

  for (const role of ROLES_CATALOG) {
    const user = makeUser(role.code, [ASSIGNED_PROJECT_ID]);
    assert.equal(canViewFinancials(user), expectedFin[role.code], `${role.code} financials`);
  }
});

test("Only GeneralManager can override approval step roles", () => {
  for (const role of ROLES_CATALOG) {
    assert.equal(
      canOverrideApprovalStep(role.code),
      role.code === "GeneralManager",
      `${role.code} override`
    );
  }
});
