import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { PasswordHasherPort } from "../../domain/ports/password-hasher.port.js";

const KEY_LEN = 64;
const N = 16384;
const R = 8;
const P = 1;

export class ScryptPasswordHasher implements PasswordHasherPort {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(16).toString("base64url");
    const derived = scryptSync(password, salt, KEY_LEN, { N, r: R, p: P });
    return `scrypt$${N}$${R}$${P}$${salt}$${derived.toString("base64url")}`;
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    const parts = passwordHash.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") {
      return false;
    }
    const n = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4] ?? "";
    const expected = parts[5] ?? "";
    if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p) || !salt || !expected) {
      return false;
    }
    const derived = scryptSync(password, salt, KEY_LEN, { N: n, r, p });
    const expectedBuf = Buffer.from(expected, "base64url");
    if (derived.length !== expectedBuf.length) {
      return false;
    }
    return timingSafeEqual(derived, expectedBuf);
  }
}
