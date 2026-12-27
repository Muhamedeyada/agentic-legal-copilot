import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadConfig } from "../../src/infrastructure/config.js";
import { createLegalServices, type LegalServices } from "../../src/infrastructure/composition.js";
import { createApp } from "../../src/presentation/http/app.js";

const INVITE_CODE = "test-counsel-invite-2026";

let server: Server;
let base: string;
let services: LegalServices;

function jsonReq(path: string, method: string, body: unknown, token?: string) {
  return fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

beforeAll(async () => {
  const config = {
    ...loadConfig(),
    openaiApiKey: "",
    rateLimitPerMinute: 1_000,
    jwtSecret: "test-jwt-secret",
    counselInviteCode: INVITE_CODE,
    persistence: "memory" as const,
  };
  services = createLegalServices(config);
  const app = createApp({ config, ...services });
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("user auth and authorization", () => {
  it("blocks counsel without invite code when invite code is enabled, and never allows self-admin", async () => {
    const blocked = await jsonReq("/api/auth/register", "POST", {
      email: `blocked-${Date.now()}@example.com`,
      password: "password123",
      displayName: "Blocked Counsel",
      role: "counsel",
    });
    expect(blocked.status).toBe(403);

    const email = `escalation-${Date.now()}@example.com`;
    const register = await jsonReq("/api/auth/register", "POST", {
      email,
      password: "password123",
      displayName: "Regular User",
      role: "admin",
    });
    expect(register.status).toBe(201);
    const created = (await register.json()) as {
      token: string;
      user: { id: string; email: string; role: string };
      permissions: { approveMemo: boolean; manageRoles: boolean };
    };
    expect(created.user.email).toBe(email);
    expect(created.user.role).toBe("analyst");
    expect(created.permissions.approveMemo).toBe(false);
    expect(created.permissions.manageRoles).toBe(false);

    const usersRes = await fetch(`${base}/api/auth/users`, {
      headers: { Authorization: `Bearer ${created.token}` },
    });
    expect(usersRes.status).toBe(403);

    const contracts = await fetch(`${base}/api/contracts`, {
      headers: { Authorization: `Bearer ${created.token}` },
    });
    expect(contracts.status).toBe(200);
  });

  it("saves selected analyst or counsel role when invite code is not required", async () => {
    const openConfig = {
      ...loadConfig(),
      openaiApiKey: "",
      rateLimitPerMinute: 1_000,
      jwtSecret: "open-jwt-secret",
      counselInviteCode: "",
      persistence: "memory" as const,
    };
    const openApp = createApp({ config: openConfig, ...createLegalServices(openConfig) });
    const openServer = openApp.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => openServer.once("listening", () => resolve()));
    const openBase = `http://127.0.0.1:${(openServer.address() as AddressInfo).port}`;
    try {
      const counselRes = await fetch(`${openBase}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: `open-counsel-${Date.now()}@example.com`,
          password: "password123",
          displayName: "Open Counsel",
          role: "counsel",
        }),
      });
      expect(counselRes.status).toBe(201);
      const counselData = (await counselRes.json()) as {
        user: { role: string };
        permissions: { approveMemo: boolean };
      };
      expect(counselData.user.role).toBe("counsel");
      expect(counselData.permissions.approveMemo).toBe(true);

      const adminAttempt = await fetch(`${openBase}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: `open-admin-${Date.now()}@example.com`,
          password: "password123",
          displayName: "No Admin",
          role: "admin",
        }),
      });
      expect(adminAttempt.status).toBe(201);
      expect(((await adminAttempt.json()) as { user: { role: string } }).user.role).toBe("analyst");
    } finally {
      await new Promise<void>((resolve) => openServer.close(() => resolve()));
    }
  });

  it("grants counsel only with a valid invite code", async () => {
    const email = `counsel-${Date.now()}@example.com`;

    const badSignup = await jsonReq("/api/auth/register", "POST", {
      email,
      password: "password123",
      displayName: "Test Counsel",
      counselInviteCode: "wrong-code",
    });
    expect(badSignup.status).toBe(403);

    const register = await jsonReq("/api/auth/register", "POST", {
      email,
      password: "password123",
      displayName: "Test Counsel",
      counselInviteCode: INVITE_CODE,
    });
    expect(register.status).toBe(201);
    const created = (await register.json()) as {
      token: string;
      user: { role: string };
      permissions: { approveMemo: boolean };
    };
    expect(created.user.role).toBe("counsel");
    expect(created.permissions.approveMemo).toBe(true);

    const login = await jsonReq("/api/auth/login", "POST", { email, password: "password123" });
    expect(login.status).toBe(200);
    const session = (await login.json()) as { token: string };

    const me = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(me.status).toBe(200);
    expect(((await me.json()) as { user: { role: string } }).user.role).toBe("counsel");
  });

  it("lets an existing analyst upgrade via redeem-counsel-code", async () => {
    const email = `upgrade-${Date.now()}@example.com`;
    const register = await jsonReq("/api/auth/register", "POST", {
      email,
      password: "password123",
      displayName: "Upgrading Analyst",
    });
    const created = (await register.json()) as { token: string; user: { role: string } };
    expect(created.user.role).toBe("analyst");

    const badRedeem = await jsonReq("/api/auth/redeem-counsel-code", "POST", { code: "nope" }, created.token);
    expect(badRedeem.status).toBe(403);

    const okRedeem = await jsonReq("/api/auth/redeem-counsel-code", "POST", { code: INVITE_CODE }, created.token);
    expect(okRedeem.status).toBe(200);
    const upgraded = (await okRedeem.json()) as {
      token?: string;
      user: { role: string };
      permissions: { approveMemo: boolean };
    };
    expect(upgraded.user.role).toBe("counsel");
    expect(upgraded.permissions.approveMemo).toBe(true);
    expect(upgraded.token).toBeTruthy();
  });

  it("restricts role management to admin accounts", async () => {
    const adminEmail = `admin-${Date.now()}@example.com`;
    const targetEmail = `target-${Date.now()}@example.com`;

    const adminReg = await jsonReq("/api/auth/register", "POST", {
      email: adminEmail,
      password: "password123",
      displayName: "Workspace Admin",
    });
    const adminCreated = (await adminReg.json()) as { user: { id: string } };
    await services.auth.setUserRole(adminCreated.user.id, "admin");

    const adminLogin = await jsonReq("/api/auth/login", "POST", {
      email: adminEmail,
      password: "password123",
    });
    const adminSession = (await adminLogin.json()) as {
      token: string;
      user: { role: string };
      permissions: { manageRoles: boolean; approveMemo: boolean };
    };
    expect(adminSession.user.role).toBe("admin");
    expect(adminSession.permissions.manageRoles).toBe(true);
    expect(adminSession.permissions.approveMemo).toBe(true);

    const targetReg = await jsonReq("/api/auth/register", "POST", {
      email: targetEmail,
      password: "password123",
      displayName: "Target User",
    });
    const targetCreated = (await targetReg.json()) as { user: { id: string; role: string } };
    expect(targetCreated.user.role).toBe("analyst");

    const listRes = await fetch(`${base}/api/auth/users`, {
      headers: { Authorization: `Bearer ${adminSession.token}` },
    });
    expect(listRes.status).toBe(200);
    const listed = (await listRes.json()) as { users: Array<{ id: string }> };
    expect(listed.users.some((u) => u.id === targetCreated.user.id)).toBe(true);

    const promoteRes = await jsonReq(
      `/api/auth/users/${targetCreated.user.id}/role`,
      "PATCH",
      { role: "counsel" },
      adminSession.token,
    );
    expect(promoteRes.status).toBe(200);
    expect(((await promoteRes.json()) as { user: { role: string } }).user.role).toBe("counsel");
  });

  it("rejects duplicate emails and bad passwords", async () => {
    const email = `analyst-${Date.now()}@example.com`;
    const body = { email, password: "password123", displayName: "Analyst" };

    expect((await jsonReq("/api/auth/register", "POST", body)).status).toBe(201);
    expect((await jsonReq("/api/auth/register", "POST", body)).status).toBe(409);
    expect((await jsonReq("/api/auth/login", "POST", { email, password: "wrong-password" })).status).toBe(401);
  });

  it("refreshes a valid session token via POST /api/auth/refresh", async () => {
    const email = `refresh-${Date.now()}@example.com`;
    const reg = await jsonReq("/api/auth/register", "POST", {
      email,
      password: "password123",
      displayName: "Refresh User",
    });
    expect(reg.status).toBe(201);
    const created = (await reg.json()) as { token: string; user: { id: string; email: string } };

    const refreshed = await jsonReq("/api/auth/refresh", "POST", {}, created.token);
    expect(refreshed.status).toBe(200);
    const body = (await refreshed.json()) as { token: string; user: { id: string; email: string } };
    expect(body.token.length).toBeGreaterThan(20);
    expect(body.user.id).toBe(created.user.id);

    const invalid = await jsonReq("/api/auth/refresh", "POST", {}, "invalid.jwt.token");
    expect(invalid.status).toBe(401);
  });

  it("rejects legacy demo tokens when disabled", async () => {
    const strictConfig = {
      ...loadConfig(),
      openaiApiKey: "",
      rateLimitPerMinute: 1_000,
      jwtSecret: "strict-jwt-secret",
      allowLegacyTokens: false,
      persistence: "memory" as const,
    };
    const strictApp = createApp({ config: strictConfig, ...createLegalServices(strictConfig) });
    const strictServer = strictApp.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => strictServer.once("listening", () => resolve()));
    const strictBase = `http://127.0.0.1:${(strictServer.address() as AddressInfo).port}`;
    try {
      const res = await fetch(`${strictBase}/api/contracts`, {
        headers: { Authorization: `Bearer ${strictConfig.counselToken}` },
      });
      expect(res.status).toBe(401);
    } finally {
      await new Promise<void>((resolve) => strictServer.close(() => resolve()));
    }
  });
});
