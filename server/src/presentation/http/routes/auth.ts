import { Router } from "express";
import type { AuthServices } from "../../../infrastructure/composition.js";
import {
  AuthConflictError,
  AuthValidationError,
} from "../../../application/auth/register-user.js";
import { AuthCredentialsError } from "../../../application/auth/login-user.js";
import { authenticate } from "../middleware/auth.js";
import type { UserRole } from "../../../domain/entities/user.js";
import { toPublicUser } from "../../../domain/entities/user.js";

function isRole(value: unknown): value is UserRole {
  return value === "analyst" || value === "counsel";
}

export function authRouter(auth: AuthServices, legacyTokens: {
  readonly analystToken: string;
  readonly counselToken: string;
}): Router {
  const router = Router();

  router.post("/register", async (req, res) => {
    try {
      const body = req.body as {
        email?: unknown;
        password?: unknown;
        displayName?: unknown;
        role?: unknown;
      };
      const session = await auth.register.execute({
        email: typeof body.email === "string" ? body.email : "",
        password: typeof body.password === "string" ? body.password : "",
        displayName: typeof body.displayName === "string" ? body.displayName : "",
        role: isRole(body.role) ? body.role : "analyst",
      });
      res.status(201).json(session);
    } catch (err) {
      if (err instanceof AuthValidationError) {
        res.status(400).json({ error: err.code, message: err.message });
        return;
      }
      if (err instanceof AuthConflictError) {
        res.status(409).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  });

  router.post("/login", async (req, res) => {
    try {
      const body = req.body as { email?: unknown; password?: unknown };
      const session = await auth.login.execute({
        email: typeof body.email === "string" ? body.email : "",
        password: typeof body.password === "string" ? body.password : "",
      });
      res.status(200).json(session);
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

  router.get(
    "/me",
    authenticate({ ...legacyTokens, tokens: auth.tokens }),
    async (req, res) => {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: "UNAUTHENTICATED", message: "Bearer token is required." });
        return;
      }
      if (userId.startsWith("demo-")) {
        res.status(200).json({
          user: {
            id: userId,
            email: `${req.user?.role}@demo.local`,
            displayName: req.user?.role === "counsel" ? "Demo Counsel" : "Demo Analyst",
            role: req.user?.role,
          },
        });
        return;
      }
      const stored = await auth.users.findById(userId);
      if (!stored) {
        res.status(401).json({ error: "UNAUTHENTICATED", message: "User no longer exists." });
        return;
      }
      res.status(200).json({ user: toPublicUser(stored) });
    },
  );

  return router;
}
