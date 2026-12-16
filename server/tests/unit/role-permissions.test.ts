import { describe, expect, it } from "vitest";
import { permissionsFor } from "../../src/domain/auth/permissions.js";

describe("role permissions", () => {
  it("lets analysts run work but not release memos or manage roles", () => {
    expect(permissionsFor("analyst")).toEqual({
      runReview: true,
      uploadContract: true,
      researchChat: true,
      approveMemo: false,
      rejectMemo: false,
      editApproveMemo: false,
      manageRoles: false,
    });
  });

  it("lets counsel decide on the memo gate but not manage roles", () => {
    expect(permissionsFor("counsel")).toEqual({
      runReview: true,
      uploadContract: true,
      researchChat: true,
      approveMemo: true,
      rejectMemo: true,
      editApproveMemo: true,
      manageRoles: false,
    });
  });

  it("lets admins decide on memos and manage roles", () => {
    expect(permissionsFor("admin")).toEqual({
      runReview: true,
      uploadContract: true,
      researchChat: true,
      approveMemo: true,
      rejectMemo: true,
      editApproveMemo: true,
      manageRoles: true,
    });
  });
});
