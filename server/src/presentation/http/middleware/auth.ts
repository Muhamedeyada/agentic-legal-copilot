import { createHash, timingSafeEqual } from "node:crypto";
import type { Request, RequestHandler } from "express";
import type { UserRole } from "../../../domain/entities/user.js";
import type { AuthTokenPort } from "../../../domain/ports/auth-token.port.js";

export type { UserRole };

export interface AuthenticatedUser {
  readonly userId: string;
  readonly role: UserRole;
  readonly email?: string;
  readonly displayName?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export interface AuthTokens {
  readonly analystToken: string;
  readonly counselToken: string;
}

export interface AuthenticateOptions extends AuthTokens {
  readonly tokens: AuthTokenPort;
  readonly allowLegacyTokens?: boolean;
}

export const COUNSEL_FORBIDDEN = { error: "Forbidden: Requires Legal Counsel authorization" } as const;
export const ADMIN_FORBIDDEN = { error: "Forbidden: Requires Administrator authorization" } as const;

function tokenMatches(candidate: string, expected: string): boolean {
  if (!expected) {
    return false;
  }
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function bearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (typeof header === "string") {
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  const accept = req.headers.accept ?? "";
  if (req.method === "GET" && accept.includes("text/event-stream")) {
    const fromQuery = req.query.access_token;
    if (typeof fromQuery === "string" && fromQuery.length > 0) {
      return fromQuery;
    }
  }
  return undefined;
}

function roleForLegacyToken(token: string, tokens: AuthTokens): UserRole | undefined {
  if (tokenMatches(token, tokens.counselToken)) {
    return "counsel";
  }
  if (tokenMatches(token, tokens.analystToken)) {
    return "analyst";
  }
  return undefined;
}

function narrowRole(actual: UserRole, requested: unknown): UserRole {
  if ((actual === "counsel" || actual === "admin") && requested === "analyst") {
    return "analyst";
  }
  return actual;
}

export function authenticate(options: AuthenticateOptions): RequestHandler {
  return (req, res, next) => {
    void (async () => {
      const token = bearerToken(req);
      if (!token) {
        res.status(401).json({ error: "UNAUTHENTICATED", message: "Bearer token is required." });
        return;
      }

      const claims = await options.tokens.verify(token);
      if (claims) {
        const role = narrowRole(claims.role, req.headers["x-user-role"]);
        req.user = {
          userId: claims.userId,
          role,
          email: claims.email,
          displayName: claims.displayName,
        };
        next();
        return;
      }

      if (options.allowLegacyTokens !== false) {
        const legacyRole = roleForLegacyToken(token, options);
        if (legacyRole) {
          const role = narrowRole(legacyRole, req.headers["x-user-role"]);
          req.user = { userId: `demo-${role}`, role };
          next();
          return;
        }
      }

      res.status(401).json({ error: "UNAUTHENTICATED", message: "Invalid bearer token." });
    })().catch((err) => {
      next(err);
    });
  };
}

export function counselId(req: Request): string {
  if (req.user?.displayName && req.user?.email) {
    return `${req.user.displayName} <${req.user.email}>`;
  }
  return req.user?.displayName ?? req.user?.email ?? req.user?.userId ?? "anonymous";
}

export const requireCounsel: RequestHandler = (req, res, next) => {
  if (req.user?.role !== "counsel" && req.user?.role !== "admin") {
    res.status(403).json(COUNSEL_FORBIDDEN);
    return;
  }
  next();
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (req.user?.role !== "admin") {
    res.status(403).json(ADMIN_FORBIDDEN);
    return;
  }
  next();
};
