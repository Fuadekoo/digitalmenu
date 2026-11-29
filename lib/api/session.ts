import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { forbidden } from "./http";
import { loadStaff } from "@/lib/auth";
import { AUTH_COOKIE, authCookieOptions, signToken, type AuthUser } from "@/lib/jwt";
import { homePageFor } from "@/lib/permissions";

/**
 * Issue a JWT for a verified user: returned in the body (for API clients) and
 * set as an httpOnly cookie (for browsers).
 */
export async function startSession(req: NextRequest, user: AuthUser) {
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
}
