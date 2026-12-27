import type { UserRole } from "../entities/user.js";

export interface AuthTokenClaims {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: UserRole;
}

export interface AuthTokenPort {
  issue(claims: AuthTokenClaims, expiresInSeconds?: number): string;
  verify(token: string): AuthTokenClaims | null | Promise<AuthTokenClaims | null>;
}
