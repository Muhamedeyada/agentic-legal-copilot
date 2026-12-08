import type { AuthSession } from "./register-user.js";
import { AuthValidationError } from "./register-user.js";
import { toPublicUser } from "../../domain/entities/user.js";
import type { AuthTokenPort } from "../../domain/ports/auth-token.port.js";
import type { PasswordHasherPort } from "../../domain/ports/password-hasher.port.js";
import type { UserRepositoryPort } from "../../domain/ports/user-repository.port.js";

export class AuthCredentialsError extends Error {
  readonly code = "INVALID_CREDENTIALS" as const;
  constructor(message = "Invalid email or password.") {
    super(message);
    this.name = "AuthCredentialsError";
  }
}

export interface LoginUserInput {
  readonly email: string;
  readonly password: string;
}

export class LoginUserUseCase {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly passwords: PasswordHasherPort,
    private readonly tokens: AuthTokenPort,
  ) {}

  async execute(input: LoginUserInput): Promise<AuthSession> {
    const email = input.email.trim().toLowerCase();
    if (!email || input.password.length === 0) {
      throw new AuthValidationError("Email and password are required.");
    }
    const user = await this.users.findByEmail(email);
    if (!user || !(await this.passwords.verify(input.password, user.passwordHash))) {
      throw new AuthCredentialsError();
    }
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
