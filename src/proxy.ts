import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/reports/weekly(.*)", // cron — protected by CRON_SECRET, not Clerk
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
    await auth.protect(); // redirects to /sign-in (throws internally)
    return NextResponse.next();
  }

  // Redirect root to dashboard
  if (req.nextUrl.pathname === "/") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  // Enforce admin-only routes using Clerk publicMetadata (no DB call)
  const role = (sessionClaims?.publicMetadata as { role?: string } | null)?.role;
  if (isAdminRoute(req) && role !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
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
