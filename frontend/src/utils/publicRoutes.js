// Pages that guests can visit without an authenticated session.
export const PUBLIC_ROUTES = [
  "/",
  "/login",
  "/about",
  "/help",
  "/support",
  "/hr/register",
  "/hr/reset-password",
  "/admin/reset-password",
  "/employee/reset-password",
  "/forgot-password",
  "/reset-password",
  "/email-support",
  "/report-bug",
  "/privacy-policy",
  "/terms-of-service",
  "/guidelines",
];

export const isPublicRoute = (path = "/") =>
  PUBLIC_ROUTES.some((route) => path === route || path.startsWith(`${route}/`));
