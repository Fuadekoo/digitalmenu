import { NextResponse } from "next/server";
import { forbidden, parseJson, route, tooManyRequests, unauthorized } from "@/lib/api/http";
import { rateLimit, resetRateLimit } from "@/lib/api/rate-limit";
import { loadStaff, verifyCredentials } from "@/lib/auth";
import { AUTH_COOKIE, authCookieOptions, signToken } from "@/lib/jwt";
import { homePageFor } from "@/lib/permissions";
import { loginSchema } from "@/lib/zodSchema";

/**
 * POST /api/auth/login  { phone, password }
 * -> { data: { token, tokenType: "Bearer", expiresAt, user, homePage } }
 * Any active staff member can sign in; what they can do depends on their role.
 * The token is also set as an httpOnly cookie for browser clients.
 */
export const POST = route(async (req) => {
  const { phone, password } = await parseJson(req, loginSchema);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `login:${ip}:${phone}`;
  const limit = rateLimit(key, 5, 60_000);
  if (!limit.ok) throw tooManyRequests(limit.retryAfter);

  const user = await verifyCredentials(phone, password);
  if (!user) throw unauthorized("Incorrect phone number or password");
  resetRateLimit(key);

  const staff = await loadStaff(user.id);
  const homePage = staff && homePageFor(staff.permissions);
  if (!staff || !homePage) {
    throw forbidden("Your role doesn't have access to any page yet. Ask an administrator.");
  }

  const { token, expiresAt } = await signToken(user);
  const res = NextResponse.json({
    data: { token, tokenType: "Bearer", expiresAt: expiresAt.toISOString(), user: staff, homePage },
  });
  res.cookies.set(AUTH_COOKIE, token, authCookieOptions(req.nextUrl.protocol === "https:"));
  return res;
});
