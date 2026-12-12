import { Router } from "express";
import type { AppConfig } from "../../../infrastructure/config.js";

export interface HealthDeps {
  readonly config: AppConfig;
  readonly authDurable: boolean;
  readonly databasePath?: string;
}

export function healthRouter(deps: HealthDeps): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json({
      status: "ok",
      variant: "D1T1",
      locale: deps.config.defaultLocale,
      requireCounselApproval: deps.config.requireCounselApproval,
      llmProvider: deps.config.llmProvider,
      authDurable: deps.authDurable,
      persistence: deps.databasePath ? "sqlite" : "memory",
    });
  });

  return router;
}
