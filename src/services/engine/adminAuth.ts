import type { EngineAdmin } from "@/services/engine/mappers";
import type { AdminRole } from "@/types/greyon";

/** Shape returned by login, Google exchange, /me, and People create. */
export interface AdminAccessPayload {
  isGlobal: boolean;
  roles: string[];
  /** Feature key → actions (view/create/edit/delete). */
  features: Record<string, string[]>;
  permissionKeys: string[];
}

export interface AdminAuthPayload {
  admin: EngineAdmin;
  access: AdminAccessPayload;
  redirectTo: string;
}

const knownRoles = new Set<string>([
  "developer",
  "admin",
  "manager",
  "hotel_admin",
  "customer",
  "org_admin",
  "location_admin",
  "super_admin",
  "content_admin",
  "booking_admin"
]);

export function rolesFromAccess(
  access?: AdminAccessPayload | null
): AdminRole[] {
  if (!access?.roles?.length) return [];
  return access.roles.filter((r): r is AdminRole => knownRoles.has(r));
}

/** Merge package-mapped keys with the engine `access` block when present. */
export function featureKeysFromAccess(
  access: AdminAccessPayload | null | undefined,
  fallback: string[]
): string[] {
  if (!access) return fallback;
  const keys = new Set<string>(fallback);
  for (const [feature, actions] of Object.entries(access.features ?? {})) {
    keys.add(feature);
    for (const action of actions ?? []) keys.add(`${feature}.${action}`);
  }
  for (const key of access.permissionKeys ?? []) keys.add(key);
  return [...keys];
}

export function staffRedirectTo(
  redirectTo?: string | null,
  fallback = "/admin"
): string {
  if (
    typeof redirectTo === "string" &&
    redirectTo.startsWith("/") &&
    !redirectTo.startsWith("//") &&
    (redirectTo === "/admin" || redirectTo.startsWith("/admin/"))
  ) {
    return redirectTo;
  }
  return fallback;
}
