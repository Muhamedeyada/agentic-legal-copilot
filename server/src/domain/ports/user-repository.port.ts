import type { PublicUser, User, UserRole } from "../entities/user.js";

export interface UserRepositoryPort {
  findByEmail(email: string): Promise<User | undefined>;
  findById(id: string): Promise<User | undefined>;
  create(user: User): Promise<User>;
  updatePassword(userId: string, passwordHash: string): Promise<boolean>;
  updateRole(userId: string, role: UserRole): Promise<User | undefined>;
  list(): Promise<readonly PublicUser[]>;
}
