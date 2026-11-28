import { NextResponse } from "next/server";
import { parseJson, route, tooManyRequests, unauthorized } from "@/lib/api/http";
import { rateLimit, resetRateLimit } from "@/lib/api/rate-limit";
import { verifyCredentials } from "@/lib/auth";
import { AUTH_COOKIE, authCookieOptions, signToken } from "@/lib/jwt";
import { loginSchema } from "@/lib/zodSchema";

/**
 * POST /api/auth/login  { phone, password }
 * -> { data: { token, tokenType: "Bearer", expiresAt, user } }
 * Also sets the token as an httpOnly cookie for browser clients.
 */
export const POST = route(async (req) => {
  const { phone, password } = await parseJson(req, loginSchema);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `login:${ip}:${phone}`;
  const limit = rateLimit(key, 5, 60_000);
  if (!limit.ok) throw tooManyRequests(limit.retryAfter);

  const user = await verifyCredentials(phone, password);
  if (!user) throw unauthorized("Incorrect phone number or password");
  if (user.role !== "admin") throw unauthorized("This account does not have admin access");
  resetRateLimit(key);

  const { token, expiresAt } = await signToken(user);
  const res = NextResponse.json({
    data: { token, tokenType: "Bearer", expiresAt: expiresAt.toISOString(), user },
  });
  res.cookies.set(AUTH_COOKIE, token, authCookieOptions(req.nextUrl.protocol === "https:"));
  return res;
});
