import type { User } from "../../domain/entities/user.js";
import type { UserRepositoryPort } from "../../domain/ports/user-repository.port.js";
import { checkpointDatabase, type SqliteDatabase } from "../sqlite/database.js";

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  role: "analyst" | "counsel";
  password_hash: string;
  created_at: string;
}

function mapRow(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
  };
}

export class SqliteUserRepository implements UserRepositoryPort {
  constructor(private readonly db: SqliteDatabase) {}

  async findByEmail(email: string): Promise<User | undefined> {
    const row = this.db
      .prepare(
        `SELECT id, email, display_name, role, password_hash, created_at
         FROM users WHERE email = ?`,
      )
      .get(email.toLowerCase()) as UserRow | undefined;
    return row ? mapRow(row) : undefined;
  }

  async findById(id: string): Promise<User | undefined> {
    const row = this.db
      .prepare(
        `SELECT id, email, display_name, role, password_hash, created_at
         FROM users WHERE id = ?`,
      )
      .get(id) as UserRow | undefined;
    return row ? mapRow(row) : undefined;
  }

  async create(user: User): Promise<User> {
    this.db
      .prepare(
        `INSERT INTO users (id, email, display_name, role, password_hash, created_at)
         VALUES (@id, @email, @display_name, @role, @password_hash, @created_at)`,
      )
      .run({
        id: user.id,
        email: user.email.toLowerCase(),
        display_name: user.displayName,
        role: user.role,
        password_hash: user.passwordHash,
        created_at: user.createdAt,
      });
    checkpointDatabase(this.db);
    return user;
  }

  async updatePassword(userId: string, passwordHash: string): Promise<boolean> {
    const result = this.db
      .prepare(`UPDATE users SET password_hash = ? WHERE id = ?`)
      .run(passwordHash, userId);
    if (result.changes > 0) {
      checkpointDatabase(this.db);
    }
    return result.changes > 0;
  }
}
