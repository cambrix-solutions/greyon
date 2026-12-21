import type { useAuthStore } from "@/stores/auth-store";
import { staffRedirectTo } from "@/services/engine/adminAuth";

type Auth = ReturnType<typeof useAuthStore>;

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
 * True when the signed-in user is a team member, not a hotel guest.
 *
 * Guests live in `customer-store`; this admin session is only created for
 * invited seats (Manager, Admin, Hotel admin, custom packages, developer).
 * Redirect must not key off Manager alone — any admin/staff seat counts.
 */
export function hasStaffRole(auth: Auth): boolean {
  return auth.isAuthenticated;
}

/**
 * After invite acceptance or admin login, send staff into the admin workspace.
 * Prefer the engine `redirectTo`; otherwise the first permitted admin route.
 * Applies to every invited seat — not Manager only.
 */
export function resolveAdminHome(
  auth: Auth,
  redirectTo?: string | null
): string {
  if (!auth.isAuthenticated) return "/admin/login";

  const fromEngine = staffRedirectTo(redirectTo, "");
  if (fromEngine) return fromEngine;

  for (const candidate of STAFF_HOME_CANDIDATES) {
    if (!candidate.perm || auth.can(candidate.perm)) return candidate.path;
  }
  return "/admin";
}
