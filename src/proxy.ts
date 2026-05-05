import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/inventario(.*)",
  "/ventas(.*)",
  "/finanzas(.*)",
  "/personal(.*)",
  "/configuracion(.*)",
  "/api/(.*)",
]);

const isCronRoute = createRouteMatcher(["/api/reports/(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isCronRoute(req)) return; // cron routes use CRON_SECRET, not Clerk
  if (isProtectedRoute(req)) await auth.protect();
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
