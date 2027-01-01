import type { RouteRecordRaw } from "vue-router";
import { useAuthStore } from "@/stores/auth-store";
import { useCustomerStore } from "@/stores/customer-store";
import { hasStaffRole, resolveAdminHome } from "@/utils/adminHome";

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    component: () => import("@/layouts/MainLayout.vue"),
    children: [
      {
        path: "",
        name: "home",
        component: () => import("@/pages/HomePage.vue"),
        meta: { title: "Greyon | Hotels in Cambodia" }
      },
      {
        path: "news",
        name: "news",
        component: () => import("@/pages/NewsListPage.vue"),
        meta: { title: "News | Greyon", solidHeader: true }
      },
      {
        path: "news/:slug",
        name: "news-detail",
        component: () => import("@/pages/NewsDetailPage.vue"),
        meta: { title: "News | Greyon", solidHeader: true }
      },
      {
        path: "hotels",
        name: "hotels",
        component: () => import("@/pages/HotelsListPage.vue"),
        meta: { title: "Apartels | Greyon", solidHeader: true }
      },
      {
        path: "hotels/:slug",
        name: "hotel-detail",
        component: () => import("@/pages/HotelDetailPage.vue"),
        meta: { title: "Apartel | Greyon", solidHeader: true }
      },
      {
        path: "hotels/:hotelSlug/rooms/:roomSlug",
        name: "room-detail",
        component: () => import("@/pages/RoomDetailPage.vue"),
        meta: { title: "Room | Greyon", solidHeader: true }
      },
      {
        path: "apartments",
        name: "apartments",
        component: () => import("@/pages/ApartmentsListPage.vue"),
        meta: { title: "Serviced Apartments | Greyon", solidHeader: true }
      },
      {
        path: "services/:kind",
        name: "service-type",
        component: () => import("@/pages/ServiceTypeListPage.vue"),
        meta: { title: "Services | Greyon", solidHeader: true },
        beforeEnter(to) {
          const kind = String(to.params.kind || "");
          const allowed = [
            "serviced-apartment",
            "apartel",
            "boutique",
            "resort"
          ];
          if (!allowed.includes(kind)) {
            return { name: "service-type", params: { kind: "apartel" } };
          }
          return true;
        }
      },
      {
        path: "about",
        name: "about",
        component: () => import("@/pages/AboutPage.vue"),
        meta: { title: "About | Greyon", solidHeader: true }
      },
      {
        path: "portfolios/service-apartment",
        name: "portfolio-service-apartment",
        redirect: {
          name: "service-type",
          params: { kind: "serviced-apartment" }
        }
      },
      {
        path: "portfolios/boutique",
        name: "portfolio-boutique",
        redirect: { name: "service-type", params: { kind: "boutique" } }
      },
      {
        path: "portfolios/resort",
        name: "portfolio-resort",
        redirect: { name: "service-type", params: { kind: "resort" } }
      },
      {
        path: "locations",
        name: "locations",
        component: () => import("@/pages/LocationsListPage.vue"),
        meta: { title: "Destinations | Greyon", solidHeader: true }
      },
      {
        path: "map",
        name: "map",
        component: () => import("@/pages/MapPage.vue"),
        meta: { title: "Map | Greyon", solidHeader: true }
      },
      {
        path: "locations/:slug",
        name: "location-detail",
        component: () => import("@/pages/LocationDetailPage.vue"),
        meta: { title: "Destination | Greyon", solidHeader: true }
      },
      {
        path: "booking",
        name: "booking",
        component: () => import("@/pages/BookingPage.vue"),
        meta: { title: "Booking | Greyon", solidHeader: true }
      },
      {
        path: "contact",
        name: "contact",
        component: () => import("@/pages/ContactPage.vue"),
        meta: { title: "Contact | Greyon", solidHeader: true }
      },
      {
        path: "sign-in",
        name: "sign-in",
        component: () => import("@/pages/SignInPage.vue"),
        meta: { title: "Sign in | Greyon", solidHeader: true }
      },
      {
        path: "sign-up",
        name: "sign-up",
        component: () => import("@/pages/SignUpPage.vue"),
        meta: { title: "Sign up | Greyon", solidHeader: true }
      },
      {
        path: "auth/google/complete",
        name: "google-auth-complete",
        component: () => import("@/pages/GoogleAuthCompletePage.vue"),
        meta: { title: "Signing in | Greyon", solidHeader: true }
      },
      {
        path: "account",
        name: "account",
        component: () => import("@/pages/AccountPage.vue"),
        meta: {
          title: "My account | Greyon",
          solidHeader: true,
          requiresCustomer: true
        }
      },
      {
        path: "account/bookings/:reference",
        name: "account-booking",
        component: () => import("@/pages/AccountBookingPage.vue"),
        meta: {
          title: "Booking details | Greyon",
          solidHeader: true,
          requiresCustomer: true
        }
      },
      {
        path: "sitemap",
        name: "sitemap",
        component: () => import("@/pages/SitemapPage.vue"),
        meta: { title: "Sitemap | Greyon", solidHeader: true }
      },
      {
        path: "privacy",
        name: "privacy",
        component: () => import("@/pages/LegalPage.vue"),
        meta: {
          title: "Privacy Policy | Greyon",
          solidHeader: true,
          legalType: "privacy"
        }
      },
      {
        path: "terms",
        name: "terms",
        component: () => import("@/pages/LegalPage.vue"),
        meta: {
          title: "Terms | Greyon",
          solidHeader: true,
          legalType: "terms"
        }
      },
      {
        path: "booking-terms",
        name: "booking-terms",
        component: () => import("@/pages/LegalPage.vue"),
        meta: {
          title: "Booking Terms | Greyon",
          solidHeader: true,
          legalType: "booking"
        }
      },
      {
        path: "faq",
        name: "faq",
        component: () => import("@/pages/LegalPage.vue"),
        meta: {
          title: "FAQ | Greyon",
          solidHeader: true,
          legalType: "faq"
        }
      },
      {
        path: ":slug",
        name: "cms-page",
        component: () => import("@/pages/LegalPage.vue"),
        meta: { title: "Greyon", solidHeader: true }
      }
    ]
  },
  {
    path: "/admin/login",
    name: "admin-login",
    component: () => import("@/pages/admin/AdminLoginPage.vue"),
    meta: { title: "Admin Login | Greyon", publicAdmin: true }
  },
  {
    path: "/developer/login",
    name: "developer-login",
    component: () => import("@/pages/admin/DeveloperLoginPage.vue"),
    meta: { title: "Developer Login | Greyon", publicAdmin: true }
  },
  {
    // Google sign-in errors land here (engine GoogleInviteController).
    path: "/admin/sign-in",
    name: "admin-sign-in",
    component: () => import("@/pages/admin/AdminLoginPage.vue"),
    meta: { title: "Admin Login | Greyon", publicAdmin: true }
  },
  {
    path: "/admin/accept-invite",
    name: "admin-accept-invite",
    component: () => import("@/pages/admin/AdminAcceptInvitePage.vue"),
    meta: { title: "Accept invite | Greyon Admin", publicAdmin: true }
  },
  {
    path: "/admin/auth/google/complete",
    name: "admin-google-complete",
    component: () => import("@/pages/admin/AdminAcceptInvitePage.vue"),
    meta: { title: "Signing in | Greyon Admin", publicAdmin: true }
  },
  {
    path: "/admin",
    component: () => import("@/layouts/AdminLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "admin-dashboard",
        component: () => import("@/pages/admin/AdminDashboardPage.vue"),
        meta: { title: "Dashboard | Greyon Admin", perm: "dashboard" }
      },
      {
        path: "hotels",
        name: "admin-hotels",
        component: () => import("@/pages/admin/AdminHotelsPage.vue"),
        meta: { title: "Hotels | Greyon Admin", perm: "hotels" }
      },
      {
        path: "rooms",
        name: "admin-rooms",
        component: () => import("@/pages/admin/AdminRoomsPage.vue"),
        meta: { title: "Rooms | Greyon Admin", perm: "rooms" }
      },
      {
        path: "rates",
        name: "admin-rates",
        component: () => import("@/pages/admin/AdminRatesPage.vue"),
        meta: { title: "Prices & rooms | Greyon Admin", perm: "rates" }
      },
      {
        path: "bookings",
        name: "admin-bookings",
        component: () => import("@/pages/admin/AdminBookingsPage.vue"),
        meta: { title: "Reservations | Greyon Admin", perm: "bookings" }
      },
      {
        path: "locations",
        name: "admin-locations",
        component: () => import("@/pages/admin/AdminLocationsPage.vue"),
        meta: { title: "Destinations | Greyon Admin", perm: "locations" }
      },
      {
        path: "locations/:id",
        name: "admin-location-detail",
        component: () => import("@/pages/admin/AdminLocationDetailPage.vue"),
        meta: {
          title: "Destination | Greyon Admin",
          perm: "locations",
          destinationDetail: true
        }
      },
      {
        path: "news",
        name: "admin-news",
        component: () => import("@/pages/admin/AdminNewsPage.vue"),
        meta: { title: "News | Greyon Admin", perm: "news" }
      },
      {
        path: "enquiries",
        name: "admin-enquiries",
        component: () => import("@/pages/admin/AdminEnquiriesPage.vue"),
        meta: { title: "Enquiries | Greyon Admin", perm: "enquiries" }
      },
      {
        path: "media",
        name: "admin-media",
        component: () => import("@/pages/admin/AdminMediaPage.vue"),
        meta: { title: "Media | Greyon Admin", perm: "media" }
      },
      {
        path: "services",
        name: "admin-services",
        component: () => import("@/pages/admin/AdminServicesPage.vue"),
        meta: { title: "Services | Greyon Admin", perm: "services" }
      },
      {
        path: "products",
        name: "admin-products",
        component: () => import("@/pages/admin/AdminProductsPage.vue"),
        meta: { title: "Products | Greyon Admin", perm: "products" }
      },
      {
        path: "hero-slides",
        name: "admin-hero-slides",
        component: () => import("@/pages/admin/AdminHeroSlidesPage.vue"),
        meta: { title: "Hero slides | Greyon Admin", perm: "hero_slides" }
      },
      {
        path: "settings",
        name: "admin-settings",
        component: () => import("@/pages/admin/AdminSettingsPage.vue"),
        meta: { title: "Settings | Greyon Admin", perm: "settings" }
      },
      {
        path: "pages",
        name: "admin-pages",
        component: () => import("@/pages/admin/AdminPagesPage.vue"),
        meta: { title: "Pages | Greyon Admin", perm: "pages" }
      },
      {
        path: "reports",
        name: "admin-reports",
        component: () => import("@/pages/admin/AdminReportsPage.vue"),
        meta: { title: "Reports | Greyon Admin", perm: "reports" }
      },
      {
        path: "guests",
        name: "admin-guests",
        component: () => import("@/pages/admin/AdminGuestsPage.vue"),
        meta: { title: "Guests | Greyon Admin", perm: "guests" }
      },
      {
        path: "people",
        name: "admin-people",
        component: () => import("@/pages/admin/AdminPeoplePage.vue"),
        meta: { title: "People | Greyon Admin", perm: "users" }
      },
      {
        path: "roles",
        name: "admin-roles",
        component: () => import("@/pages/admin/AdminRolesPage.vue"),
        meta: { title: "Roles | Greyon Admin", perm: "roles" }
      },
      {
        path: "users",
        name: "admin-users",
        component: () => import("@/pages/admin/AdminUsersPage.vue"),
        meta: { title: "Users | Greyon Admin", perm: "users" }
      },
      {
        path: "features",
        name: "admin-features",
        component: () => import("@/pages/admin/AdminFeaturesPage.vue"),
        meta: { title: "Packages | Greyon Admin", perm: "features" }
      },
      {
        path: "access-catalog",
        name: "admin-access-catalog",
        component: () => import("@/pages/admin/AdminAccessCatalogPage.vue"),
        meta: {
          title: "Access catalog | Greyon Admin",
          perm: "features",
          developerOnly: true
        }
      }
    ]
  },
  {
    path: "/404",
    name: "access-denied",
    component: () => import("@/pages/ErrorAccessDenied.vue"),
    meta: { title: "404 | Greyon", publicAdmin: true }
  },
  {
    path: "/:catchAll(.*)*",
    name: "not-found",
    component: () => import("@/pages/ErrorAccessDenied.vue"),
    meta: { title: "404 | Greyon" }
  }
];

export function setupRouterGuards(
  router: ReturnType<typeof import("vue-router").createRouter>
) {
  router.beforeEach(to => {
    if (to.meta.title) {
      document.title = String(to.meta.title);
    }

    const auth = useAuthStore();

    // Already signed in as admin/developer → skip login screens.
    if (
      to.name === "admin-login" ||
      to.name === "admin-sign-in" ||
      to.name === "developer-login"
    ) {
      auth.hydrate();
      if (auth.isAuthenticated) {
        const raw = to.query.redirect;
        const redirect =
          typeof raw === "string" &&
          raw.startsWith("/") &&
          !raw.startsWith("//") &&
          (raw === "/admin" || raw.startsWith("/admin/")) &&
          raw !== "/admin/login" &&
          !raw.startsWith("/admin/login/") &&
          raw !== "/admin/sign-in" &&
          !raw.startsWith("/admin/sign-in/") &&
          raw !== "/developer/login" &&
          !raw.startsWith("/developer/login/")
            ? raw
            : resolveAdminHome(auth);
        return redirect;
      }
      return true;
    }

    // Access denied and other publicAdmin pages — never block
    if (to.name === "access-denied" || to.meta.publicAdmin) {
      return true;
    }

    const customer = useCustomerStore();
    customer.hydrate();
    auth.hydrate();

    // Any admin/staff seat (every invited role, not only Manager) belongs in
    // the admin workspace — never the guest "My account" area.
    if (
      auth.isAuthenticated &&
      hasStaffRole(auth) &&
      (to.meta.requiresCustomer ||
        to.name === "sign-in" ||
        to.name === "sign-up" ||
        to.name === "google-auth-complete")
    ) {
      return resolveAdminHome(auth);
    }

    if (to.meta.requiresCustomer && !customer.isAuthenticated) {
      return {
        name: "sign-in",
        query: { redirect: to.fullPath }
      };
    }

    // Public product gates → 404-style denied
    if (to.name === "booking" && !auth.featureEnabled("booking_public")) {
      return {
        name: "access-denied",
        query: { message: "Booking is not enabled on this site." }
      };
    }
    if (
      (to.name === "news" || to.name === "news-detail") &&
      !auth.featureEnabled("news_public")
    ) {
      return {
        name: "access-denied",
        query: { message: "News is not enabled on this site." }
      };
    }
    if (to.name === "contact" && !auth.featureEnabled("contact_public")) {
      return {
        name: "access-denied",
        query: { message: "Contact is not enabled on this site." }
      };
    }
    if (
      typeof to.name === "string" &&
      to.name.startsWith("portfolio-") &&
      !auth.featureEnabled("portfolios")
    ) {
      return {
        name: "access-denied",
        query: { message: "This portfolio page is not enabled." }
      };
    }

    if (to.meta.requiresAuth || to.path.startsWith("/admin")) {
      auth.hydrate();
      if (!auth.isAuthenticated) {
        const preferDeveloper =
          typeof sessionStorage !== "undefined" &&
          sessionStorage.getItem("greyon_login_guard") === "developer";
        return {
          name: preferDeveloper ? "developer-login" : "admin-login",
          query: { redirect: to.fullPath }
        };
      }
      // Every admin page: user_package features + roles first
      const perm = to.meta.perm as string | undefined;
      if (perm && !auth.can(perm)) {
        return {
          name: "access-denied",
          query: {
            message: `Your user package does not include “${perm}”.`
          }
        };
      }
      if (to.meta.destinationDetail && !auth.canDestinationDetail()) {
        return {
          name: "access-denied",
          query: {
            message:
              "Your seat does not include Destination detail (locations_detail)."
          }
        };
      }
      if (to.meta.developerOnly && !auth.isDeveloper) {
        return {
          name: "access-denied",
          query: {
            message:
              "Only the platform developer can manage the access catalog."
          }
        };
      }
    }
    return true;
  });
}

export default routes;
