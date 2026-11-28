import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, verifyToken } from "@/lib/jwt";
import { DEFAULT_LANG, GUEST_COOKIE } from "@/lib/constants";
import { STAFF_PAGE_REGEX } from "@/lib/permissions";

const SIGNIN_PAGE = /^\/[a-z]{2}\/signin(\/|$)/;

/**
 * Staff pages need a valid staff token; the staff layout then checks the
 * exact permission for the page against the database (roles can change).
 */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isStaffPage = STAFF_PAGE_REGEX.test(pathname);
  const isSignin = SIGNIN_PAGE.test(pathname);

  if (isStaffPage || isSignin) {
    const user = await verifyToken(req.cookies.get(AUTH_COOKIE)?.value);

    if (isStaffPage && !user) {
      const url = new URL(`/${DEFAULT_LANG}/signin`, req.nextUrl);
      url.searchParams.set("callbackUrl", pathname + search);
      const res = NextResponse.redirect(url);
      // Drop an expired/invalid token so the browser doesn't keep sending it.
      if (req.cookies.get(AUTH_COOKIE)) res.cookies.delete(AUTH_COOKIE);
      return res;
    }
    if (isSignin && user) {
      return NextResponse.redirect(new URL(`/${DEFAULT_LANG}/dashboard`, req.nextUrl));
    }
  }

  // Let server components know which page is being rendered.
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", pathname);
  const res = NextResponse.next({ request: { headers: requestHeaders } });

  // Every visitor gets an anonymous guest id; it ties orders, push
  // subscriptions and real-time updates to one device.
  if (!req.cookies.get(GUEST_COOKIE)) {
    res.cookies.set(GUEST_COOKIE, `guest_${crypto.randomUUID()}`, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      secure: req.nextUrl.protocol === "https:",
    });
  }
  return res;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|sound/|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|wav)$).*)",
  ],
};
