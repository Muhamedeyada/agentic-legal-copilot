import { Router } from "express";
import type { AuthServices } from "../../../infrastructure/composition.js";
import {
  AuthConflictError,
  AuthInviteCodeError,
  AuthValidationError,
  type AuthSession,
  type SignupRole,
} from "../../../application/auth/register-user.js";
import { AuthCredentialsError } from "../../../application/auth/login-user.js";
import { RoleManagementUnavailableError } from "../../../infrastructure/auth/supabase-auth.adapter.js";
import { authenticate, bearerToken, requireAdmin } from "../middleware/auth.js";
import type { UserRole } from "../../../domain/entities/user.js";
import { permissionsFor } from "../../../domain/auth/permissions.js";

function isRole(value: unknown): value is UserRole {
  return value === "analyst" || value === "counsel" || value === "admin";
}

function sessionBody(session: AuthSession & { refreshToken?: string; expiresAt?: number }) {
  return {
    token: session.token,
    ...(session.refreshToken ? { refreshToken: session.refreshToken } : {}),
    ...(typeof session.expiresAt === "number" ? { expiresAt: session.expiresAt } : {}),
    user: session.user,
    permissions: permissionsFor(session.user.role),
  };
}

export function authRouter(
  auth: AuthServices,
  legacyTokens: {
    readonly analystToken: string;
    readonly counselToken: string;
    readonly allowLegacyTokens?: boolean;
  },
): Router {
  const router = Router();
  const requireAuth = authenticate({
    analystToken: legacyTokens.analystToken,
    counselToken: legacyTokens.counselToken,
    ...(legacyTokens.allowLegacyTokens !== undefined
      ? { allowLegacyTokens: legacyTokens.allowLegacyTokens }
      : {}),
    tokens: auth.tokens,
  });

  router.post("/register", async (req, res) => {
    const body = req.body as {
      email?: unknown;
      password?: unknown;
      displayName?: unknown;
      role?: unknown;
      counselInviteCode?: unknown;
    };
    const signupRole: SignupRole | undefined =
      body.role === "counsel" ? "counsel" : body.role === "analyst" ? "analyst" : undefined;
    const input = {
      email: typeof body.email === "string" ? body.email : "",
      password: typeof body.password === "string" ? body.password : "",
      displayName: typeof body.displayName === "string" ? body.displayName : "",
      ...(signupRole ? { role: signupRole } : {}),
      ...(typeof body.counselInviteCode === "string"
        ? { counselInviteCode: body.counselInviteCode }
        : {}),
    };

    try {
      if (auth.provider === "supabase") {
        if (!auth.canMutateRoles || !auth.registerSupabaseUser) {
          res.status(503).json({
            error: "SUPABASE_SERVICE_ROLE_KEY_MISSING",
            message: "Server is missing SUPABASE_SERVICE_ROLE_KEY in environment variables.",
          });
          return;
        }
        const created = await auth.registerSupabaseUser(input);
        res.status(201).json({
          ...(created.token ? { token: created.token } : {}),
          ...(created.refreshToken ? { refreshToken: created.refreshToken } : {}),
          ...(typeof created.expiresAt === "number" ? { expiresAt: created.expiresAt } : {}),
          user: created.user,
          permissions: permissionsFor(created.user.role),
        });
        return;
      }

      const session = await auth.register.execute(input);
      res.status(201).json(sessionBody(session));
    } catch (err) {
      if (err instanceof AuthValidationError) {
        res.status(400).json({ error: err.code, message: err.message });
        return;
      }
      if (err instanceof AuthInviteCodeError) {
        res.status(403).json({ error: err.code, message: err.message });
        return;
      }
      if (err instanceof AuthConflictError) {
        res.status(409).json({ error: err.code, message: err.message });
        return;
      }
      if (err instanceof RoleManagementUnavailableError) {
        res.status(503).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  });

  router.post("/login", async (req, res) => {
    try {
      const body = req.body as { email?: unknown; password?: unknown };
      const email = typeof body.email === "string" ? body.email : "";
      const password = typeof body.password === "string" ? body.password : "";

      if (auth.provider === "supabase" && auth.loginSupabaseUser) {
        const session = await auth.loginSupabaseUser(email, password);
        res.status(200).json(sessionBody(session));
        return;
      }

      const session = await auth.login.execute({ email, password });
      res.status(200).json(sessionBody(session));
    } catch (err) {
      if (err instanceof AuthValidationError) {
        res.status(400).json({ error: err.code, message: err.message });
        return;
      }
      if (err instanceof AuthCredentialsError) {
        res.status(401).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  });

  router.post("/refresh", async (req, res) => {
    const body = req.body as { refreshToken?: unknown; token?: unknown };
    if (auth.provider === "supabase" && auth.refreshSupabaseSession) {
      const refreshToken = typeof body.refreshToken === "string" ? body.refreshToken.trim() : "";
      if (!refreshToken) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: "Refresh token is required." });
        return;
      }
      const refreshed = await auth.refreshSupabaseSession(refreshToken);
      if (!refreshed) {
        res.status(401).json({ error: "UNAUTHENTICATED", message: "Session expired. Please sign in again." });
        return;
      }
      res.status(200).json(sessionBody(refreshed));
      return;
    }

    if (auth.refreshLocalSession) {
      const current = bearerToken(req) ?? (typeof body.token === "string" ? body.token.trim() : "");
      if (!current) {
        res.status(401).json({ error: "UNAUTHENTICATED", message: "Bearer token is required." });
        return;
      }
      const refreshed = await auth.refreshLocalSession(current);
      if (!refreshed) {
        res.status(401).json({ error: "UNAUTHENTICATED", message: "Session expired. Please sign in again." });
        return;
      }
      res.status(200).json(sessionBody(refreshed));
      return;
    }

    res.status(400).json({ error: "REFRESH_UNSUPPORTED", message: "Session refresh is not configured." });
  });

  router.get("/me", requireAuth, async (req, res) => {
    const userId = req.user?.userId;
    if (!userId) {
      res.status(401).json({ error: "UNAUTHENTICATED", message: "Bearer token is required." });
      return;
    }
    if (userId.startsWith("demo-")) {
      const role: UserRole =
        req.user?.role === "counsel" || req.user?.role === "admin" ? req.user.role : "analyst";
      const user = {
        id: userId,
        email: `${role}@demo.local`,
        displayName: role === "counsel" ? "Demo Counsel" : "Demo Analyst",
        role,
      };
      res.status(200).json({ user, permissions: permissionsFor(role) });
      return;
    }
    const profile = await auth.getProfile(userId, bearerToken(req));
    if (!profile) {
      if (auth.provider === "supabase" && req.user) {
        const fallback = {
          id: req.user.userId,
          email: req.user.email ?? "",
          displayName: req.user.displayName ?? "User",
          role: req.user.role,
        };
        res.status(200).json({ user: fallback, permissions: permissionsFor(fallback.role) });
        return;
      }
      res.status(401).json({ error: "UNAUTHENTICATED", message: "User no longer exists." });
      return;
    }
    res.status(200).json({ user: profile, permissions: permissionsFor(profile.role) });
  });

  router.post("/redeem-counsel-code", requireAuth, async (req, res) => {
    const userId = req.user?.userId;
    if (!userId || userId.startsWith("demo-")) {
      res.status(401).json({ error: "UNAUTHENTICATED", message: "Sign in with a real account first." });
      return;
    }
    const body = req.body as { code?: unknown };
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!code) {
      res.status(400).json({ error: "VALIDATION_ERROR", message: "Counsel invite code is required." });
      return;
    }
    try {
      const result = await auth.redeemCounselCode(userId, code, bearerToken(req));
      res.status(200).json({
        user: result.user,
        permissions: permissionsFor(result.user.role),
        ...(result.token ? { token: result.token } : {}),
      });
    } catch (err) {
      if (err instanceof AuthInviteCodeError) {
        res.status(403).json({ error: err.code, message: err.message });
        return;
      }
      if (err instanceof RoleManagementUnavailableError) {
        res.status(503).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  });

  router.get("/users", requireAuth, requireAdmin, async (_req, res) => {
    try {
      const users = await auth.listUsers();
      res.status(200).json({ users });
    } catch (err) {
      if (err instanceof RoleManagementUnavailableError) {
        res.status(503).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  });

  router.patch("/users/:userId/role", requireAuth, requireAdmin, async (req, res) => {
    const targetId = req.params.userId?.trim() ?? "";
    const role = (req.body as { role?: unknown })?.role;
    if (!targetId || !isRole(role)) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Valid userId and role ('analyst', 'counsel', or 'admin') are required.",
      });
      return;
    }
    try {
      const updated = await auth.setUserRole(targetId, role);
      if (!updated) {
        res.status(404).json({ error: "NOT_FOUND", message: "User not found." });
        return;
      }
      res.status(200).json({ user: updated, permissions: permissionsFor(updated.role) });
    } catch (err) {
      if (err instanceof RoleManagementUnavailableError) {
        res.status(503).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  });

  return router;
}
