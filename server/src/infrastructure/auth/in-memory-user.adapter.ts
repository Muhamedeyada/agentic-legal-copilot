import { toPublicUser, type PublicUser, type User, type UserRole } from "../../domain/entities/user.js";
import type { UserRepositoryPort } from "../../domain/ports/user-repository.port.js";

export class InMemoryUserRepository implements UserRepositoryPort {
  private readonly byId = new Map<string, User>();
  private readonly byEmail = new Map<string, string>();

  async findByEmail(email: string): Promise<User | undefined> {
    const id = this.byEmail.get(email.toLowerCase());
    return id ? this.byId.get(id) : undefined;
  }

  async findById(id: string): Promise<User | undefined> {
    return this.byId.get(id);
  }

  async create(user: User): Promise<User> {
    const email = user.email.toLowerCase();
    if (this.byEmail.has(email)) {
      throw new Error("EMAIL_TAKEN");
    }
    const stored = { ...user, email };
    this.byId.set(stored.id, stored);
    this.byEmail.set(email, stored.id);
    return stored;
  }

  async updatePassword(userId: string, passwordHash: string): Promise<boolean> {
    const existing = this.byId.get(userId);
    if (!existing) {
      return false;
    }
    this.byId.set(userId, { ...existing, passwordHash });
    return true;
  }

  async updateRole(userId: string, role: UserRole): Promise<User | undefined> {
    const existing = this.byId.get(userId);
    if (!existing) {
      return undefined;
    }
    const updated: User = { ...existing, role };
    this.byId.set(userId, updated);
    return updated;
  }

  async list(): Promise<readonly PublicUser[]> {
    return Array.from(this.byId.values()).map(toPublicUser);
  }
}
