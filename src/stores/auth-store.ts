import { defineStore, acceptHMRUpdate } from "pinia";
import { computed, ref } from "vue";
import {
  adminLogin,
  adminLogout,
  adminMe,
  developerLogin,
  developerLogout,
  developerMe,
  mapEngineAdminToUser,
  mapEngineDeveloperToUser
} from "@/services/engine";
import {
  featureKeysFromAccess,
  rolesFromAccess,
  staffRedirectTo,
  type AdminAuthPayload
} from "@/services/engine/adminAuth";
import { useCmsStore } from "@/stores/cms-store";
import type { EngineAdmin } from "@/services/engine/mappers";
import type { AdminRole, AdminUser } from "@/types/greyon";

export const roleLabels: Record<AdminRole, string> = {
  developer: "Developer",
  admin: "Admin",
  manager: "Manager",
  hotel_admin: "Hotel admin",
  customer: "Customer",
  org_admin: "Admin (legacy)",
  location_admin: "Manager (legacy)",
  super_admin: "Admin (legacy)",
  content_admin: "Admin (legacy)",
  booking_admin: "Hotel admin (legacy)"
};

const globalRoles: AdminRole[] = [
  "developer",
  "admin",
  "org_admin",
  "super_admin",
  "content_admin"
];

type EngineGuard = "admin" | "developer";

const ENGINE_GUARD_KEY = "greyon_engine_guard";
const ENGINE_ROLES_KEY = "greyon_engine_roles";
const ENGINE_FEATURES_KEY = "greyon_engine_features";

/** Ignore stale 401s for a few seconds after a successful login. */
let loginGraceUntil = 0;
/** Bumps on every persist/clear so in-flight /me calls can't wipe a new session. */
let sessionEpoch = 0;

function markLoginGrace(ms = 5000) {
  loginGraceUntil = Date.now() + ms;
}

function inLoginGrace() {
  return Date.now() < loginGraceUntil;
}

export const useAuthStore = defineStore("auth", () => {
  const user = ref<AdminUser | null>(null);
  const token = ref<string | null>(
    typeof localStorage !== "undefined"
      ? localStorage.getItem("greyon_admin_token")
      : null
  );
  const engineGuard = ref<EngineGuard | null>(
    typeof localStorage !== "undefined"
      ? (localStorage.getItem(ENGINE_GUARD_KEY) as EngineGuard | null)
      : null
  );
  const engineRoles = ref<AdminRole[]>([]);
  const engineFeatureKeys = ref<string[]>([]);

  const isAuthenticated = computed(() => Boolean(user.value && token.value));
  const demoUsers = computed(() => useCmsStore().users);

  const userPackages = computed(() => {
    if (!user.value) return [];
    return useCmsStore().getPackagesForUser(user.value.id);
  });

  const roles = computed(() =>
    engineGuard.value
      ? engineRoles.value
      : useCmsStore().getUserRoles(user.value)
  );
  const role = computed<AdminRole | null>(() => roles.value[0] ?? null);
  const featureKeys = computed(() =>
    engineGuard.value
      ? engineFeatureKeys.value
      : useCmsStore().getUserFeatureKeys(user.value)
  );

  const isDeveloper = computed(
    () => engineGuard.value === "developer" || roles.value.includes("developer")
  );

  function persistLocalSession(
    nextUser: AdminUser,
    nextToken: string,
    guard: EngineGuard | null,
    nextRoles: AdminRole[],
    nextFeatures: string[]
  ) {
    sessionEpoch += 1;
    user.value = nextUser;
    token.value = nextToken;
    engineGuard.value = guard;
    engineRoles.value = nextRoles;
    engineFeatureKeys.value = nextFeatures;
    localStorage.setItem("greyon_admin_token", nextToken);
    localStorage.setItem("greyon_admin_user", JSON.stringify(nextUser));
    if (guard) localStorage.setItem(ENGINE_GUARD_KEY, guard);
    else localStorage.removeItem(ENGINE_GUARD_KEY);
    localStorage.setItem(ENGINE_ROLES_KEY, JSON.stringify(nextRoles));
    localStorage.setItem(ENGINE_FEATURES_KEY, JSON.stringify(nextFeatures));
  }

  function clearLocalSession() {
    sessionEpoch += 1;
    user.value = null;
    token.value = null;
    engineGuard.value = null;
    engineRoles.value = [];
    engineFeatureKeys.value = [];
    localStorage.removeItem("greyon_admin_token");
    localStorage.removeItem("greyon_admin_user");
    localStorage.removeItem(ENGINE_GUARD_KEY);
    localStorage.removeItem(ENGINE_ROLES_KEY);
    localStorage.removeItem(ENGINE_FEATURES_KEY);
  }

  function hydrate() {
    // Already live in this tab — don't re-hit /me on every admin navigation.
    if (user.value && token.value) return;

    // Always restore the local session from storage first (including on
    // login URLs). Skipping that left token set but user null, so the
    // "already signed in → leave login" redirect never fired.
    if (!token.value) {
      token.value =
        typeof localStorage !== "undefined"
          ? localStorage.getItem("greyon_admin_token")
          : null;
    }
    const raw =
      typeof localStorage !== "undefined"
        ? localStorage.getItem("greyon_admin_user")
        : null;
    if (!raw || !token.value) return;

    try {
      user.value = JSON.parse(raw) as AdminUser;
      const guard = localStorage.getItem(
        ENGINE_GUARD_KEY
      ) as EngineGuard | null;
      if (guard === "admin" || guard === "developer") {
        engineGuard.value = guard;
      }
      engineRoles.value = JSON.parse(
        localStorage.getItem(ENGINE_ROLES_KEY) || "[]"
      ) as AdminRole[];
      engineFeatureKeys.value = JSON.parse(
        localStorage.getItem(ENGINE_FEATURES_KEY) || "[]"
      ) as string[];
    } catch {
      user.value = null;
      engineRoles.value = [];
      engineFeatureKeys.value = [];
      return;
    }

    // Never call /me while sitting on a login screen (stale 401s were
    // racing with a fresh login and clearing the new session).
    if (typeof window !== "undefined") {
      const path = window.location.pathname;
      if (
        path === "/admin/login" ||
        path.startsWith("/admin/login/") ||
        path === "/developer/login" ||
        path.startsWith("/developer/login/")
      ) {
        return;
      }
    }

    void refreshEngineSession();
  }

  async function refreshEngineSession() {
    if (!engineGuard.value) return;
    if (inLoginGrace()) return;
    const epoch = sessionEpoch;
    try {
      if (engineGuard.value === "developer") {
        const { developer } = await developerMe();
        if (epoch !== sessionEpoch) return;
        const mapped = mapEngineDeveloperToUser(developer);
        persistLocalSession(
          mapped.user,
          token.value || `engine.developer.${mapped.user.id}`,
          "developer",
          mapped.roles,
          mapped.featureKeys
        );
        void useCmsStore().syncCatalogFromEngine("developer");
        return;
      }
      const me = await adminMe();
      if (epoch !== sessionEpoch) return;
      applyAdminAuthPayload(me, { markGrace: false, syncCatalog: true });
    } catch (e) {
      if (epoch !== sessionEpoch || inLoginGrace()) return;
      const status =
        e && typeof e === "object" && "status" in e
          ? Number((e as { status: number }).status)
          : 0;
      if (status === 401 || status === 419) {
        clearLocalSession();
      }
    }
  }

  /**
   * Persist an admin auth payload (login, Google exchange, /me, People create).
   * Prefer `access.roles` / feature keys from the engine when present.
   */
  function applyAdminAuthPayload(
    payload: AdminAuthPayload,
    opts?: { markGrace?: boolean; syncCatalog?: boolean }
  ) {
    const mapped = mapEngineAdminToUser(payload.admin);
    const roles = rolesFromAccess(payload.access);
    const nextRoles = roles.length ? roles : mapped.roles;
    if (!nextRoles.length) return false;
    const featureKeys = featureKeysFromAccess(
      payload.access,
      mapped.featureKeys
    );
    if (opts?.markGrace !== false) markLoginGrace();
    persistLocalSession(
      mapped.user,
      token.value || `engine.admin.${mapped.user.id}`,
      "admin",
      nextRoles,
      featureKeys
    );
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem("greyon_login_guard", "admin");
    }
    if (opts?.syncCatalog !== false) {
      void useCmsStore().syncCatalogFromEngine("admin");
    }
    return true;
  }

  async function loginAdmin(email: string, password: string) {
    try {
      const payload = await adminLogin(email, password);
      if (!applyAdminAuthPayload(payload)) {
        return {
          ok: false as const,
          message: "This admin has no packages assigned."
        };
      }
      return {
        ok: true as const,
        redirectTo: staffRedirectTo(payload.redirectTo)
      };
    } catch (e) {
      return {
        ok: false as const,
        message: e instanceof Error ? e.message : "Invalid credentials."
      };
    }
  }

  async function loginDeveloper(email: string, password: string) {
    try {
      const { developer } = await developerLogin(email, password);
      const mapped = mapEngineDeveloperToUser(developer);
      markLoginGrace();
      persistLocalSession(
        mapped.user,
        `engine.developer.${mapped.user.id}`,
        "developer",
        mapped.roles,
        mapped.featureKeys
      );
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.setItem("greyon_login_guard", "developer");
      }
      void useCmsStore().syncCatalogFromEngine("developer");
      return { ok: true as const };
    } catch (e) {
      return {
        ok: false as const,
        message: e instanceof Error ? e.message : "Invalid credentials."
      };
    }
  }

  /** @deprecated Prefer loginAdmin / loginDeveloper — kept for callers expecting login(). */
  async function login(email: string, password: string) {
    return loginAdmin(email, password);
  }

  async function logout() {
    try {
      if (engineGuard.value === "developer") await developerLogout();
      else await adminLogout();
    } catch {
      // Session may already be gone — still clear local state.
    }
    clearLocalSession();
  }

  /**
   * Expired engine session (401). Clears local auth and sends the user
   * back to the matching login route (admin vs developer).
   */
  function handleUnauthorized() {
    if (inLoginGrace()) return;
    const wasDeveloper = engineGuard.value === "developer";
    clearLocalSession();
    if (typeof window === "undefined") return;
    const { pathname, search } = window.location;
    if (!pathname.startsWith("/admin") && !pathname.startsWith("/developer")) {
      return;
    }
    if (
      pathname === "/admin/login" ||
      pathname.startsWith("/admin/login/") ||
      pathname === "/developer/login" ||
      pathname.startsWith("/developer/login/")
    ) {
      return;
    }
    const redirect = pathname + search;
    const loginPath = wasDeveloper ? "/developer/login" : "/admin/login";
    window.location.assign(
      `${loginPath}?redirect=${encodeURIComponent(redirect)}`
    );
  }

  function featureEnabled(key: string) {
    if (isDeveloper.value) return true;
    const cms = useCmsStore();
    const feat = cms.features.find(f => f.key === key);

    // Portfolio stubs are coming-soon — stay off until explicitly enabled
    // in the site feature catalog (do not treat as live marketing routes).
    if (key === "portfolios") {
      return feat?.enabled === true;
    }

    // Guest-facing surfaces (news / booking / contact).
    // Greyon MVP ships these as live marketing routes (/booking-terms,
    // hotel "Book now" CTAs, footer links). Package-builder `enabled`
    // bits are seat grants — after Round 12 omitted public keys from
    // the Admin package, applyActivePackage left them enabled:false and
    // every guest BOOK / News / Contact CTA 404'd. Default these ON;
    // do not let stale package catalog state disable the public site.
    const isLivePublicProduct =
      feat?.category === "public" || key.endsWith("_public");

    if (isLivePublicProduct) {
      return true;
    }

    if (user.value) {
      // Exact key only — unchecking a package permission must take effect
      // for every assignee (matches AccessService::hasPermission / can).
      return featureKeys.value.includes(key);
    }

    if (!feat) return true;
    return feat.enabled;
  }

  /**
   * Module or fine-grained permission check.
   * Aligns with engine AccessService: package featureKeys + permissionKeys
   * are the gate (SPA merges both into session featureKeys at login).
   */
  function can(permission: string) {
    if (!user.value) return false;
    if (isDeveloper.value) return true;
    return featureEnabled(permission);
  }

  /** Create / update / delete — uses `{module}_create` style keys from the seat. */
  function canAction(
    module: string,
    action: "list" | "create" | "update" | "delete"
  ) {
    if (!user.value) return false;
    if (isDeveloper.value) return true;
    const crudKey = `${module}_${action}`;
    const keys = featureKeys.value;

    // A custom role can narrow a feature to some actions (Access → Roles);
    // never show a button the API would refuse.
    const roleAction =
      action === "list" ? "view" : action === "update" ? "edit" : action;
    if (
      keys.some(k => k.startsWith(`${module}.`)) &&
      !keys.includes(`${module}.${roleAction}`)
    ) {
      return false;
    }

    // Explicit CRUD permission always wins (engine PermissionSeeder).
    if (keys.includes(crudKey)) return true;

    // If this seat has any fine-grained `{module}_*` permissions (e.g.
    // locations_list without locations_create), require the specific key —
    // do NOT fall back to the parent module.
    if (keys.some(k => k.startsWith(`${module}_`))) return false;

    // list may use the parent module feature alone.
    if (action === "list") return featureEnabled(module);

    // create / update / delete: packages can grant the parent feature while
    // denying `{module}_create` (seeded Admin + Manager seats). Never treat
    // the parent feature as permission to mutate.
    return false;
  }

  /**
   * Per-feature action from Access → Roles (view / create / edit / delete).
   * Seats saved before actions existed carry every action. When the session
   * has no `feature.action` keys at all (older engine), fall back to the
   * feature itself.
   */
  function canDo(
    feature: string,
    action: "view" | "create" | "edit" | "delete"
  ) {
    if (!user.value) return false;
    if (isDeveloper.value) return true;
    const keys = featureKeys.value;
    if (keys.includes(`${feature}.${action}`)) return true;
    if (keys.some(k => k.startsWith(`${feature}.`))) return false;
    return keys.includes(feature);
  }

  /**
   * Signs in an admin from Google invite / exchange (or People create).
   * Pass the full auth payload when available so `access.roles` and
   * `redirectTo` drive the session and landing route.
   */
  function adoptAdminSession(
    adminOrPayload: EngineAdmin | AdminAuthPayload
  ): { ok: true; redirectTo: string } | { ok: false } {
    const payload: AdminAuthPayload =
      "admin" in adminOrPayload && "access" in adminOrPayload
        ? (adminOrPayload as AdminAuthPayload)
        : {
            admin: adminOrPayload as EngineAdmin,
            access: {
              isGlobal: false,
              roles: [],
              features: {},
              permissionKeys: []
            },
            redirectTo: "/admin"
          };
    if (!applyAdminAuthPayload(payload)) return { ok: false };
    return { ok: true, redirectTo: staffRedirectTo(payload.redirectTo) };
  }

  /**
   * Destination detail hub (`/admin/locations/:id`) — hotels & rooms under one city.
   * Prefers `locations_detail`; falls back to list/view or the parent module.
   */
  function canDestinationDetail() {
    if (!user.value) return false;
    if (isDeveloper.value) return true;
    const keys = featureKeys.value;
    if (keys.includes("locations_detail")) return true;
    const fine = keys.some(k => k.startsWith("locations_"));
    if (fine) {
      return keys.includes("locations_list") || keys.includes("locations");
    }
    return featureEnabled("locations");
  }

  function canAccessLocation(locationId: string) {
    const u = user.value;
    if (!u) return false;
    if (isDeveloper.value) return true;
    if (roles.value.some(r => globalRoles.includes(r))) return true;
    let ok = false;
    if (
      roles.value.includes("manager") ||
      roles.value.includes("location_admin")
    ) {
      ok = (u.locationIds ?? []).includes(locationId);
    }
    if (!ok && roles.value.includes("hotel_admin")) {
      const cms = useCmsStore();
      ok = cms.hotels.some(
        h => h.locationId === locationId && (u.hotelIds ?? []).includes(h.id)
      );
    }
    return ok;
  }

  function canAccessHotel(hotelId: string) {
    const u = user.value;
    if (!u) return false;
    if (isDeveloper.value) return true;
    if (roles.value.some(r => globalRoles.includes(r))) return true;
    let ok = false;
    if (
      roles.value.includes("hotel_admin") ||
      roles.value.includes("booking_admin")
    ) {
      ok = (u.hotelIds ?? []).includes(hotelId);
    }
    if (
      !ok &&
      (roles.value.includes("manager") ||
        roles.value.includes("location_admin"))
    ) {
      const cms = useCmsStore();
      const hotel = cms.getHotelById(hotelId);
      ok = Boolean(hotel && (u.locationIds ?? []).includes(hotel.locationId));
    }
    return ok;
  }

  const isGlobalScope = computed(
    () => isDeveloper.value || roles.value.some(r => globalRoles.includes(r))
  );

  const scopedHotels = computed(() =>
    useCmsStore().hotels.filter(h => canAccessHotel(h.id))
  );

  const scopedBookings = computed(() =>
    useCmsStore().bookings.filter(b => canAccessHotel(b.hotelId))
  );

  const scopedRoomTypes = computed(() =>
    useCmsStore().roomTypes.filter(r => canAccessHotel(r.hotelId))
  );

  const scopedRatePlans = computed(() => {
    const cms = useCmsStore();
    const roomIds = new Set(scopedRoomTypes.value.map(r => r.id));
    return cms.ratePlans.filter(p => roomIds.has(p.roomTypeId));
  });

  const scopedEnquiries = computed(() =>
    isGlobalScope.value ? useCmsStore().enquiries : []
  );

  hydrate();

  return {
    user,
    token,
    isAuthenticated,
    isDeveloper,
    isGlobalScope,
    demoUsers,
    userPackages,
    roles,
    role,
    featureKeys,
    scopedHotels,
    scopedBookings,
    scopedRoomTypes,
    scopedRatePlans,
    scopedEnquiries,
    login,
    loginAdmin,
    loginDeveloper,
    logout,
    handleUnauthorized,
    refreshEngineSession,
    can,
    canAction,
    canDo,
    adoptAdminSession,
    canDestinationDetail,
    featureEnabled,
    canAccessLocation,
    canAccessHotel,
    hydrate
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useAuthStore, import.meta.hot));
}
