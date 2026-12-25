import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/reports/weekly(.*)", // cron — protected by CRON_SECRET, not Clerk
  "/api/health/keepalive", // cron — protected by CRON_SECRET, not Clerk
]);

// Routes only admins can access
const isAdminRoute = createRouteMatcher([
  "/finanzas(.*)",
  "/personal(.*)",
  "/configuracion/usuarios(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  // Let public routes through
  if (isPublicRoute(req)) return NextResponse.next();

  // Single auth() call — get userId and sessionClaims together
  const { userId, sessionClaims } = await auth();
  if (!userId) {
    return NextResponse.redirect(new URL("/sign-in", req.url));
  }

  // Redirect root to dashboard
  if (req.nextUrl.pathname === "/") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  // Enforce admin-only routes using Clerk publicMetadata (no DB call).
  // Only trust the role if it is a currently valid value; stale JWTs may still
  // carry "operario". If the role is unknown, skip the middleware check and let
  // the page-level auth fall back to Supabase.
  const rawRole = (sessionClaims?.publicMetadata as { role?: string } | null)?.role;
  const validRole = rawRole === "admin" || rawRole === "member" ? rawRole : undefined;
  if (isAdminRoute(req) && validRole === "member") {
    return NextResponse.redirect(new URL("/inventario", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
