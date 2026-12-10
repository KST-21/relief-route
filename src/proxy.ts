import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic check only: sends visitors without a session cookie to the
 * sign-in page before anything renders. Pages, server actions and route
 * handlers still verify the session and role themselves (src/lib/auth).
 */
const PUBLIC_PATHS = new Set(["/login", "/register"]);

export const proxy = (request: NextRequest) => {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname) || request.cookies.has("rr_session")) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
};

export const config = {
  // Skip API routes (they answer 401 themselves), Next internals and static files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};
