import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import authConfig from "@/lib/auth.config";
import { DEFAULT_LANG, GUEST_COOKIE } from "@/lib/constants";

const { auth } = NextAuth(authConfig);

const ADMIN_PAGES =
  /^\/[a-z]{2}\/(dashboard|category|products|tables|waiters|orders|settings)(\/|$)/;
const SIGNIN_PAGE = /^\/[a-z]{2}\/signin(\/|$)/;

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const isAdmin = req.auth?.user?.role === "admin";

  if (ADMIN_PAGES.test(pathname) && !isAdmin) {
    const url = new URL(`/${DEFAULT_LANG}/signin`, req.nextUrl);
    url.searchParams.set("callbackUrl", pathname + search);
    return NextResponse.redirect(url);
  }

  if (SIGNIN_PAGE.test(pathname) && isAdmin) {
    return NextResponse.redirect(new URL(`/${DEFAULT_LANG}/dashboard`, req.nextUrl));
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
});

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|sound/|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|wav)$).*)",
  ],
};
