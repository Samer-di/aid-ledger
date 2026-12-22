import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/*
 * Optimistic check for staff pages: if there is no session cookie at all,
 * go straight to /login (remembering where the user was heading). This only
 * looks at the cookie — the real check (valid session, active account, role)
 * happens in each page via requireStaffPage() and in every API route.
 */
export default function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/staff", "/staff/:path*"],
};
