<template>
  <section
    v-if="image && destinations.length"
    id="home-amenities"
    class="band home-motion"
    aria-labelledby="home-amenities-title"
  >
    <div ref="frame" class="band__frame">
      <img class="band__img" :src="image" alt="" :style="imageStyle" />
    </div>
    <div class="band__veil" aria-hidden="true" />
    <div class="band__content">
      <p class="eyebrow">Greyon</p>
      <h2 id="home-amenities-title" class="band__title">
        {{ $t("home.amenities") }}
      </h2>
      <div
        class="dest-switch"
        role="tablist"
        :aria-label="$t('home.amenities')"
      >
        <button
          v-for="loc in destinations"
          :key="loc.id"
          type="button"
          class="dest-switch__btn"
          :class="{ 'is-active': loc.slug === selectedSlug }"
          role="tab"
          :aria-selected="loc.slug === selectedSlug"
          @click="selectDestination(loc.slug)"
        >
          {{ loc.name }}
        </button>
      </div>

      <ul
        v-if="amenities.length"
        class="amenity-list"
        :aria-label="
          selectedLocation
            ? `${$t('home.amenities')} — ${selectedLocation.name}`
            : $t('home.amenities')
        "
      >
        <li v-for="item in amenities" :key="item" class="chip">
          <span class="chip__icon" aria-hidden="true">
            <q-icon :name="iconFor(item)" size="20px" />
          </span>
          <span class="chip__label">{{ item }}</span>
        </li>
      </ul>
      <p v-else class="amenity-empty" role="status">
        {{ $t("home.amenitiesComingSoon") }}
      </p>

      <div v-if="words.length" class="places">
        <router-link
          v-for="word in words"
          :key="word.key"
          :to="`/locations/${word.slug}`"
          class="places__link"
        >
          {{ word.label }}
        </router-link>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useParallax } from "@/components/home/useParallax";
import { useBookingStore } from "@/stores/booking-store";
import { useCmsStore } from "@/stores/cms-store";
import type { Location } from "@/types/greyon";

const cms = useCmsStore();
const booking = useBookingStore();
const frame = ref<HTMLElement | null>(null);
const offset = useParallax(frame, 180);

const imageStyle = computed(() => ({
  transform: `translate3d(0, ${offset.value}px, 0) scale(1.15)`
}));

/** Client-supplied drone photo of the Greyon building (replaces the 3D render). */
const image = "/images/greyon-building.webp";

const destinations = computed(() => cms.publishedLocations);
const overrideSlug = ref("");

function defaultSlug(): string {
  const fromBooking = booking.search.locationSlug.trim();
  if (
    fromBooking &&
    destinations.value.some((loc: Location) => loc.slug === fromBooking)
  ) {
    return fromBooking;
  }
  return (
    destinations.value.find((loc: Location) => loc.slug === "phnom-penh")
      ?.slug ??
    destinations.value[0]?.slug ??
    ""
  );
}

const selectedSlug = computed(() => {
  if (
    overrideSlug.value &&
    destinations.value.some((loc: Location) => loc.slug === overrideSlug.value)
  ) {
    return overrideSlug.value;
  }
  return defaultSlug();
});

function selectDestination(slug: string) {
  overrideSlug.value = slug;
}

const selectedLocation = computed(() =>
  destinations.value.find((loc: Location) => loc.slug === selectedSlug.value)
);

/** Nearby places for the active destination only (location.highlights). */
const words = computed(() => {
  const loc = selectedLocation.value;
  if (!loc) return [];
  return loc.highlights
    .map((label: string) => label.trim())
    .filter(Boolean)
    .map((label: string) => ({
      key: `${loc.id}-${label}`,
      label,
      slug: loc.slug
    }));
});

const amenities = computed(() =>
  (selectedLocation.value?.amenities ?? [])
    .map((label: string) => label.trim())
    .filter(Boolean)
);

function iconFor(label: string) {
  const key = label.toLowerCase();
  const word = (re: RegExp) => re.test(key);
  if (key.includes("wifi") || key.includes("wi-fi") || key.includes("wi‑fi"))
    return "wifi";
  if (key.includes("pool")) return "pool";
  if (key.includes("gym") || key.includes("fitness")) return "fitness_center";
  if (key.includes("park")) return "local_parking";
  if (word(/\bspa\b/)) return "spa";
  if (key.includes("playground") || word(/\bkids?\b|children/)) return "toys";
  if (key.includes("tennis")) return "sports_tennis";
  if (key.includes("billiard")) return "sports";
  if (key.includes("bbq") || key.includes("grill") || key.includes("kitchen"))
    return "outdoor_grill";
  if (key.includes("security") || key.includes("24/7")) return "security";
  if (key.includes("rooftop") || key.includes("roof")) return "roofing";
  if (key.includes("elevator") || key.includes("lift")) return "elevator";
  if (key.includes("fire")) return "local_fire_department";
  return "check";
}
</script>

<style scoped>
.band {
  position: relative;
  display: flex;
  align-items: flex-end;
  min-height: 100vh;
  /* Sit flush on destinations (same dark family) — no elliptical lid. */
  margin-top: -1px;
  overflow: hidden;
  color: #fff;
  background: #0c0e0d;
}

.band__frame {
  position: absolute;
  inset: 0;
}

.band__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  /* Keep the rooftop GREYON sign in frame. */
  object-position: 58% 34%;
  will-change: transform;
}

.band__veil {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      to top,
      rgba(8, 9, 8, 0.92) 0%,
      rgba(8, 9, 8, 0.72) 28%,
      rgba(8, 9, 8, 0.38) 52%,
      rgba(8, 9, 8, 0.55) 100%
    ),
    radial-gradient(
      640px 280px at 18% 78%,
      rgba(196, 163, 90, 0.2),
      transparent 72%
    );
}

.band__content {
  position: relative;
  z-index: 1;
  width: 100%;
  padding: clamp(4.5rem, 10vh, 7rem) 0 clamp(3.5rem, 7vh, 5rem);
}

.eyebrow {
  margin: 0 0 0.7rem;
  padding-inline: clamp(1.25rem, 6vw, 5rem);
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: var(--gy-gold);
  text-shadow:
    0 1px 2px rgba(8, 9, 8, 0.55),
    0 0 18px rgba(8, 9, 8, 0.35);
}

.eyebrow::after {
  content: "";
  display: block;
  width: 2.75rem;
  height: 1px;
  margin-top: 0.75rem;
  background: linear-gradient(90deg, var(--gy-gold), transparent);
}

.band__title {
  margin: 0 0 1.35rem;
  padding-inline: clamp(1.25rem, 6vw, 5rem);
  font-family: var(--font-display);
  font-size: var(--gy-text-4xl);
  font-weight: 700;
  letter-spacing: normal;
  line-height: 1;
  color: #f6f1e7;
  text-shadow: 0 2px 18px rgba(8, 9, 8, 0.35);
}

.dest-switch {
  display: flex;
  flex-wrap: nowrap;
  gap: 0.45rem;
  margin: 0 0 1.5rem;
  padding-inline: clamp(1.25rem, 6vw, 5rem);
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

.dest-switch::-webkit-scrollbar {
  display: none;
}

.dest-switch__btn {
  appearance: none;
  flex: 0 0 auto;
  margin: 0;
  padding: 0.5rem 1rem;
  border: 1px solid rgba(246, 241, 231, 0.28);
  border-radius: 0;
  background: rgba(16, 18, 16, 0.28);
  color: rgba(246, 241, 231, 0.82);
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  cursor: pointer;
  transition:
    color 0.22s ease,
    border-color 0.22s ease,
    background 0.22s ease;
}

.dest-switch__btn:hover,
.dest-switch__btn:focus-visible {
  color: #f6f1e7;
  border-color: rgba(246, 241, 231, 0.5);
  background: rgba(16, 18, 16, 0.42);
}

.dest-switch__btn:focus-visible {
  outline: 2px solid var(--gy-gold);
  outline-offset: 3px;
}

.dest-switch__btn.is-active {
  color: var(--gy-gold);
  border-color: rgba(196, 163, 90, 0.85);
  background: rgba(16, 18, 16, 0.55);
  box-shadow: inset 0 -2px 0 var(--gy-gold);
}

.amenity-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 22rem));
  gap: 0.75rem 1.15rem;
  margin: 0;
  padding: 0 clamp(1.25rem, 6vw, 5rem);
  list-style: none;
}

.chip {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 3rem;
  padding: 0.75rem 1.1rem;
  border: 1px solid rgba(246, 241, 231, 0.22);
  border-radius: 0;
  background: rgba(12, 14, 13, 0.52);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: inset 0 1px 0 rgba(246, 241, 231, 0.06);
}

.chip__icon {
  display: inline-flex;
  flex: 0 0 1.5rem;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  color: var(--gy-gold);
}

.chip__label {
  font-family: var(--font-display);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  line-height: 1.3;
  color: #f6f1e7;
}

.amenity-empty {
  margin: 0;
  padding: 1.15rem 1.25rem;
  margin-inline: clamp(1.25rem, 6vw, 5rem);
  max-width: 28rem;
  border: 1px solid rgba(196, 163, 90, 0.35);
  background: rgba(12, 14, 13, 0.48);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  font-family: var(--font-body);
  font-size: var(--gy-text-base);
  font-weight: 400;
  line-height: 1.55;
  color: rgba(246, 241, 231, 0.88);
  letter-spacing: 0.02em;
}

.places {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.5rem;
  margin-top: clamp(1.35rem, 3.5vw, 2.25rem);
  padding-inline: clamp(1.25rem, 6vw, 5rem);
}

.places__link {
  font-family: var(--font-display);
  font-size: var(--gy-text-2xl);
  font-weight: 600;
  letter-spacing: normal;
  line-height: 1.1;
  color: var(--gy-gold);
  text-shadow: 0 1px 10px rgba(8, 9, 8, 0.35);
  transition: color 0.22s ease;
}

.places__link:hover,
.places__link:focus-visible {
  color: #e4d5a8;
}

.places__link:focus-visible {
  outline: 2px solid var(--gy-gold);
  outline-offset: 4px;
}

@media (max-width: 900px) {
  .amenity-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .band__img {
    object-position: 60% 38%;
  }

  .amenity-list {
    grid-template-columns: 1fr;
    gap: 0.6rem;
  }

  .chip {
    min-height: 2.85rem;
    padding: 0.7rem 1rem;
  }

  .chip__label {
    letter-spacing: 0.1em;
  }

  .dest-switch {
    flex-wrap: nowrap;
    margin-bottom: 1.25rem;
  }

  .dest-switch__btn {
    padding: 0.45rem 0.85rem;
    letter-spacing: 0.14em;
  }
}

@media (min-width: 601px) and (max-width: 900px) {
  .dest-switch {
    flex-wrap: wrap;
  }
}

@media (prefers-reduced-motion: reduce) {
  .band__img {
    transform: none !important;
  }

  .dest-switch__btn,
  .places__link {
    transition: none;
  }
}
</style>
