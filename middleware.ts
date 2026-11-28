import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, verifyToken } from "@/lib/jwt";
import { DEFAULT_LANG, GUEST_COOKIE } from "@/lib/constants";

const ADMIN_PAGES =
  /^\/[a-z]{2}\/(dashboard|category|products|tables|waiters|orders|settings)(\/|$)/;
const SIGNIN_PAGE = /^\/[a-z]{2}\/signin(\/|$)/;

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isAdminPage = ADMIN_PAGES.test(pathname);
  const isSignin = SIGNIN_PAGE.test(pathname);

  if (isAdminPage || isSignin) {
    const user = await verifyToken(req.cookies.get(AUTH_COOKIE)?.value);
    const isAdmin = user?.role === "admin";

    if (isAdminPage && !isAdmin) {
      const url = new URL(`/${DEFAULT_LANG}/signin`, req.nextUrl);
      url.searchParams.set("callbackUrl", pathname + search);
      const res = NextResponse.redirect(url);
      // Drop an expired/invalid token so the browser doesn't keep sending it.
      if (req.cookies.get(AUTH_COOKIE)) res.cookies.delete(AUTH_COOKIE);
      return res;
    }
    if (isSignin && isAdmin) {
      return NextResponse.redirect(new URL(`/${DEFAULT_LANG}/dashboard`, req.nextUrl));
    }
  }

  const res = NextResponse.next();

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
