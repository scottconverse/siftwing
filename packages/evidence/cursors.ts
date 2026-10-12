import { createHmac, timingSafeEqual } from "node:crypto";
// Adapted from Wagalo; explicit per-store secret replaces global state.
// Wagalo Copyright (C) 2026. SPDX-License-Identifier: AGPL-3.0-or-later

type Payload = { id: string; offset: number; exp: number; tool: string };

export function signCursor(id: string, offset: number, tool = "web_search", secret: string, ttlMs = 30 * 60_000): string {
  const payload: Payload = { id, offset, exp: Date.now() + ttlMs, tool };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verifyCursor(token: string, secret: string, expectedTool?: string): Payload | { ok: false; code: string; message: string } {
  const [body, mac] = token.split(".");
  if (!body || !mac || token.split(".").length !== 2) return { ok: false, code: "CURSOR_MALFORMED", message: "Cursor is not signed" };
  const expect = createHmac("sha256", secret).update(body).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(expect);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, code: "CURSOR_FORGED", message: "Cursor HMAC mismatch" };
  }
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
    if (!Number.isFinite(payload.exp) || payload.exp < Date.now()) return { ok: false, code: "CURSOR_EXPIRED", message: "Cursor expired" };
    if (!payload.id || !Number.isSafeInteger(payload.offset) || payload.offset < 0 || typeof payload.tool !== "string") {
      return { ok: false, code: "CURSOR_MALFORMED", message: "Cursor payload incomplete" };
    }
    if (expectedTool && payload.tool && payload.tool !== expectedTool) {
      return { ok: false, code: "CURSOR_WRONG_TOOL", message: `Cursor belongs to ${payload.tool}` };
    }
    return payload;
  } catch {
    return { ok: false, code: "CURSOR_MALFORMED", message: "Cursor payload is not JSON" };
  }
}
