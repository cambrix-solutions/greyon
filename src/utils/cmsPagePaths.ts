/** Public paths for Publishing → Pages CMS content. */

const SYSTEM_PAGE_PATHS: Record<string, string> = {
  privacy: "/privacy",
  terms: "/terms",
  "booking-terms": "/booking-terms",
  faq: "/faq"
};

/** Absolute path guests use for a CMS page slug (system or custom). */
export function cmsPagePublicPath(slug: string): string {
  const key = slug.trim().toLowerCase();
  if (!key) return "";
  return SYSTEM_PAGE_PATHS[key] ?? `/${key}`;
}
