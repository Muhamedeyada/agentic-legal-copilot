import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadConfig } from "../../src/infrastructure/config.js";
import { createLegalServices } from "../../src/infrastructure/composition.js";
import { createApp } from "../../src/presentation/http/app.js";

let server: Server;
let base: string;

beforeAll(async () => {
  const config = {
    ...loadConfig(),
    openaiApiKey: "",
    rateLimitPerMinute: 1_000,
    jwtSecret: "test-jwt-secret",
    persistence: "memory" as const,
  };
  const services = createLegalServices(config);
  const app = createApp({ config, ...services });
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("user auth", () => {
  it("registers, logs in, and uses the JWT on protected routes", async () => {
    const email = `counsel-${Date.now()}@example.com`;
    const register = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: "password123",
        displayName: "Test Counsel",
        role: "counsel",
      }),
    });
    expect(register.status).toBe(201);
    const created = (await register.json()) as {
      token: string;
      user: { email: string; role: string; displayName: string };
    };
    expect(created.user.email).toBe(email);
    expect(created.user.role).toBe("counsel");
    expect(created.token.length).toBeGreaterThan(20);
    expect(
      (created as { permissions?: { approveMemo?: boolean } }).permissions?.approveMemo,
    ).toBe(true);

    const login = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "password123" }),
    });
    expect(login.status).toBe(200);
    const session = (await login.json()) as { token: string };

    const me = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(me.status).toBe(200);
    expect(((await me.json()) as { user: { email: string } }).user.email).toBe(email);

    const contracts = await fetch(`${base}/api/contracts`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(contracts.status).toBe(200);
  });

  it("rejects duplicate emails and bad passwords", async () => {
    const email = `analyst-${Date.now()}@example.com`;
    const body = {
      email,
      password: "password123",
      displayName: "Analyst",
      role: "analyst",
    };
    expect(
      (
        await fetch(`${base}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      ).status,
    ).toBe(201);
    expect(
      (
        await fetch(`${base}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await fetch(`${base}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password: "wrong-password" }),
        })
      ).status,
    ).toBe(401);
  });
});
