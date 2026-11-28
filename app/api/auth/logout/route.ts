import { NextResponse } from "next/server";
import { route } from "@/lib/api/http";
import { AUTH_COOKIE } from "@/lib/jwt";

/** POST /api/auth/logout — clears the auth cookie. (Bearer clients just discard their token.) */
export const POST = route(async () => {
  const res = NextResponse.json({ data: { signedOut: true } });
  res.cookies.set(AUTH_COOKIE, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax" });
  return res;
});
