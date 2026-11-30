import type { useAuthStore } from "@/stores/auth-store";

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
 * After invite acceptance or admin login, send staff (manager, hotel desk,
 * admin, custom seats, developer) into the admin workspace — never the
 * public account / home surfaces.
 */
export function resolveAdminHome(auth: Auth): string {
  if (!auth.isAuthenticated) return "/admin/login";
  for (const candidate of STAFF_HOME_CANDIDATES) {
    if (!candidate.perm || auth.can(candidate.perm)) return candidate.path;
  }
  return "/admin";
}
