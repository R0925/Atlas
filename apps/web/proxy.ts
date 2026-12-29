import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE, localeFromPathname, preferredLocale } from "./lib/i18n/config";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/**
 * Makes the locale part of every URL: `/` redirects to `/en` or `/fa` (cookie first, then
 * Accept-Language), and unprefixed paths are sent to their localized equivalent so they
 * render the localized not-found page instead of a bare 404.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;
  const pathLocale = localeFromPathname(pathname);

  // Already localized: remember the language for the next visit to `/`.
  if (pathLocale) {
    const response = NextResponse.next();
    if (cookieLocale !== pathLocale) {
      response.cookies.set(LOCALE_COOKIE, pathLocale, {
        path: "/",
        maxAge: ONE_YEAR_IN_SECONDS,
        sameSite: "lax",
      });
    }
    return response;
  }

  const locale = preferredLocale(cookieLocale, request.headers.get("accept-language"));
  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip API traffic (/backend), Next internals, and real static files (known asset extensions).
  // Unknown paths with a dot (e.g. /foo.bar) still go through the proxy so they get a localized 404.
  matcher: [
    "/((?!backend|_next/|.*\\.(?:ico|svg|png|jpe?g|gif|webp|avif|css|js|mjs|map|txt|xml|json|webmanifest|woff2?|ttf|otf|eot)$).*)",
  ],
};
