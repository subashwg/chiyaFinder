import "server-only";
import { NextResponse } from "next/server";
import { checkRateLimit, clientIp } from "./rate-limit";

export function jsonOk<T>(data: T, maxAgeSeconds = 60): NextResponse {
  return NextResponse.json(data, {
    // Results depend on where the person is, so they must not sit in a shared cache.
    headers: { "Cache-Control": `private, max-age=${maxAgeSeconds}` },
  });
}

export function jsonError(status: number, code: string, message: string, headers?: HeadersInit): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/** Returns a 429 response when the caller is over the limit, otherwise null. */
export function rateLimitGuard(req: Request): NextResponse | null {
  const limit = Number(process.env.RATE_LIMIT_PER_MINUTE) || 60;
  const result = checkRateLimit(`${new URL(req.url).pathname}:${clientIp(req)}`, limit);
  if (result.allowed) return null;
  return jsonError(429, "RATE_LIMITED", "Too many requests. Try again in a moment.", {
    "Retry-After": String(result.retryAfterSeconds),
  });
}

export function badRequest(message: string): NextResponse {
  return jsonError(400, "BAD_REQUEST", message);
}

/** Maps anything thrown by the service layer to a safe response. Upstream details stay in the server log. */
export function handleRouteError(error: unknown): NextResponse {
  console.error("[places] unexpected error", error);
  return jsonError(500, "INTERNAL", "Could not load tea shops right now.");
}
