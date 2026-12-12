import type { UserRole } from "../api/auth";

export interface RolePermissions {
  readonly runReview: boolean;
  readonly uploadContract: boolean;
  readonly researchChat: boolean;
  readonly approveMemo: boolean;
  readonly rejectMemo: boolean;
  readonly editApproveMemo: boolean;
}

export function permissionsFor(role: UserRole | null | undefined): RolePermissions {
  const canDecide = role === "counsel";
  return {
    runReview: true,
    uploadContract: true,
    researchChat: true,
    approveMemo: canDecide,
    rejectMemo: canDecide,
    editApproveMemo: canDecide,
  };
}

export function canDecideMemo(role: UserRole | null | undefined): boolean {
  return role === "counsel";
}
