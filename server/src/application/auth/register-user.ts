import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import type { PublicUser, UserRole } from "../../domain/entities/user.js";
import { toPublicUser } from "../../domain/entities/user.js";
import type { AuthTokenPort } from "../../domain/ports/auth-token.port.js";
import type { PasswordHasherPort } from "../../domain/ports/password-hasher.port.js";
import type { UserRepositoryPort } from "../../domain/ports/user-repository.port.js";

export class AuthConflictError extends Error {
  readonly code = "EMAIL_TAKEN" as const;
  constructor(message = "An account with this email already exists.") {
    super(message);
    this.name = "AuthConflictError";
  }
}

export class AuthValidationError extends Error {
  readonly code = "VALIDATION_ERROR" as const;
  constructor(message: string) {
    super(message);
    this.name = "AuthValidationError";
  }
}

export class AuthInviteCodeError extends Error {
  readonly code = "INVALID_INVITE_CODE" as const;
  constructor(message = "Invalid counsel invite code.") {
    super(message);
    this.name = "AuthInviteCodeError";
  }
}

export type SignupRole = "analyst" | "counsel";

export interface RegisterUserInput {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly role?: SignupRole;
  readonly counselInviteCode?: string;
}

export interface AuthSession {
  readonly token: string;
  readonly user: PublicUser;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function secretMatches(candidate: string, expected: string): boolean {
  if (!expected || !candidate) {
    return false;
  }
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function resolveSignupRole(
  requestedRole: SignupRole | undefined,
  providedCode: string | undefined,
  requiredInviteCode: string,
): UserRole {
  const expected = requiredInviteCode.trim();
  const code = providedCode?.trim() ?? "";

  if (code.length > 0) {
    if (!secretMatches(code, expected)) {
      throw new AuthInviteCodeError();
    }
    return "counsel";
  }

  if (requestedRole === "counsel") {
    if (expected.length > 0) {
      throw new AuthInviteCodeError();
    }
    return "counsel";
  }

  return "analyst";
}

export class RegisterUserUseCase {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly passwords: PasswordHasherPort,
    private readonly tokens: AuthTokenPort,
    private readonly counselInviteCode = "",
  ) {}

  async execute(input: RegisterUserInput): Promise<AuthSession> {
    const email = normalizeEmail(input.email);
    const displayName = input.displayName.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AuthValidationError("Enter a valid email address.");
    }
    if (displayName.length < 2 || displayName.length > 80) {
      throw new AuthValidationError("Display name must be between 2 and 80 characters.");
    }
    if (input.password.length < 8) {
      throw new AuthValidationError("Password must be at least 8 characters.");
    }

    const role = resolveSignupRole(input.role, input.counselInviteCode, this.counselInviteCode);

    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new AuthConflictError();
    }
    const user = await this.users.create({
      id: randomUUID(),
      email,
      displayName,
      role,
      passwordHash: await this.passwords.hash(input.password),
      createdAt: new Date().toISOString(),
    });
    const publicUser = toPublicUser(user);
    return {
      token: this.tokens.issue({
        userId: publicUser.id,
        email: publicUser.email,
        displayName: publicUser.displayName,
        role: publicUser.role,
      }),
      user: publicUser,
    };
  }
}
