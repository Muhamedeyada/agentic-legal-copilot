import { describe, expect, it } from "vitest";
import { permissionsFor } from "../../src/domain/auth/permissions.js";

describe("role permissions", () => {
  it("lets analysts run work but not release memos", () => {
    expect(permissionsFor("analyst")).toEqual({
      runReview: true,
      uploadContract: true,
      researchChat: true,
      approveMemo: false,
      rejectMemo: false,
      editApproveMemo: false,
    });
  });

  it("lets counsel decide on the memo gate", () => {
    expect(permissionsFor("counsel")).toEqual({
      runReview: true,
      uploadContract: true,
      researchChat: true,
      approveMemo: true,
      rejectMemo: true,
      editApproveMemo: true,
    });
  });
});
