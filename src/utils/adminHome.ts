import type { useAuthStore } from "@/stores/auth-store";
import { staffRedirectTo } from "@/services/engine/adminAuth";

type Auth = ReturnType<typeof useAuthStore>;

/** Staff roles that must land in the admin workspace (not the guest site). */
const STAFF_ROLES = new Set([
  "admin",
  "manager",
  "hotel_admin",
  "developer",
  "org_admin",
  "location_admin",
  "super_admin",
  "content_admin",
  "booking_admin"
]);

/** First admin landing route the signed-in staff seat can open. */
const STAFF_HOME_CANDIDATES: { path: string; perm?: string }[] = [
  { path: "/admin", perm: "dashboard" },
  { path: "/admin/bookings", perm: "bookings" },
  { path: "/admin/hotels", perm: "hotels" },
  { path: "/admin/locations", perm: "locations" },
  { path: "/admin/rooms", perm: "rooms" },
  { path: "/admin/enquiries", perm: "enquiries" },
  { path: "/admin/news", perm: "news" },
  { path: "/admin/guests", perm: "guests" },
  { path: "/admin/reports", perm: "reports" },
  { path: "/admin/media", perm: "media" }
];

/**
 * After invite acceptance or admin login, send staff into the admin workspace.
 * Prefer the engine `redirectTo` (always `/admin` for staff auth responses);
 * fall back to the first permitted admin route from `access.roles` / can().
 */
export function resolveAdminHome(
  auth: Auth,
  redirectTo?: string | null
): string {
  if (!auth.isAuthenticated) return "/admin/login";

  const fromEngine = staffRedirectTo(redirectTo, "");
  if (fromEngine) return fromEngine;

  const roles = auth.roles ?? [];
  void roles.some((r: string) => STAFF_ROLES.has(r));

  for (const candidate of STAFF_HOME_CANDIDATES) {
    if (!candidate.perm || auth.can(candidate.perm)) return candidate.path;
  }
  return "/admin";
}
