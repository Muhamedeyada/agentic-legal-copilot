import { createHmac, timingSafeEqual } from "node:crypto";
import type { AuthTokenClaims, AuthTokenPort } from "../../domain/ports/auth-token.port.js";
import type { UserRole } from "../../domain/entities/user.js";

const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 30;

function b64url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function b64urlJson(value: unknown): string {
  return b64url(JSON.stringify(value));
}

function parseB64urlJson<T>(value: string): T | null {
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
    return JSON.parse(Buffer.from(padded + pad, "base64").toString("utf8")) as T;
  } catch {
    return null;
  }
}

interface JwtPayload extends AuthTokenClaims {
  readonly iat: number;
  readonly exp: number;
}

export class Hs256JwtAdapter implements AuthTokenPort {
  constructor(
    private readonly secret: string,
    private readonly defaultTtlSeconds = DEFAULT_TTL_SECONDS,
  ) {}

  issue(claims: AuthTokenClaims, expiresInSeconds = this.defaultTtlSeconds): string {
    const now = Math.floor(Date.now() / 1000);
    const header = b64urlJson({ alg: "HS256", typ: "JWT" });
    const payload = b64urlJson({
      userId: claims.userId,
      email: claims.email,
      displayName: claims.displayName,
      role: claims.role,
      iat: now,
      exp: now + expiresInSeconds,
    } satisfies JwtPayload);
    const body = `${header}.${payload}`;
    const sig = createHmac("sha256", this.secret).update(body).digest();
    return `${body}.${b64url(sig)}`;
  }

  verify(token: string): AuthTokenClaims | null {
    const parts = token.split(".");
    if (parts.length !== 3) {
      return null;
    }
    const [header, payload, signature] = parts;
    if (!header || !payload || !signature) {
      return null;
    }
    const body = `${header}.${payload}`;
    const expected = createHmac("sha256", this.secret).update(body).digest();
    let actual: Buffer;
    try {
      const padded = signature.replace(/-/g, "+").replace(/_/g, "/");
      const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
      actual = Buffer.from(padded + pad, "base64");
    } catch {
      return null;
    }
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return null;
    }
    const parsed = parseB64urlJson<JwtPayload>(payload);
    if (!parsed) {
      return null;
    }
    const now = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp !== "number" || parsed.exp < now) {
      return null;
    }
    if (!isRole(parsed.role) || !parsed.userId || !parsed.email || !parsed.displayName) {
      return null;
    }
    return {
      userId: parsed.userId,
      email: parsed.email,
      displayName: parsed.displayName,
      role: parsed.role,
    };
  }
}

function isRole(value: unknown): value is UserRole {
  return value === "analyst" || value === "counsel" || value === "admin";
}
