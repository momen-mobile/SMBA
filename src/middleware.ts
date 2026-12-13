import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "smba_session";

const PUBLIC_PATHS = ["/login"];

/**
 * Gate only on the presence of the session cookie.
 *
 * The cookie's signature and the user's state are enforced where they can be
 * checked reliably: every API route calls getSessionUser() and returns 401, and
 * each page renders its own unauthenticated state from that 401. Verifying the
 * JWT here was tried and rejected: the edge runtime rejected tokens that the
 * API accepted, which locked signed-in users out of the whole app.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  if (request.cookies.get(SESSION_COOKIE_NAME)?.value) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const target = `${pathname}${search}`;
  if (target && target !== "/") url.searchParams.set("next", target);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpe?g|svg|ico|webp|gif|css|js|map|woff2?|ttf)$).*)",
  ],
};
