<template>
  <section
    v-if="showcaseHotels.length"
    id="home-featured"
    class="featured home-motion"
    aria-labelledby="home-featured-title"
  >
    <article
      v-for="(hotel, hotelIndex) in showcaseHotels"
      :key="hotel.id"
      class="property"
    >
      <div
        class="property__media"
        @touchstart.passive="onTouchStart"
        @touchend.passive="onTouchEnd($event, hotel.id)"
      >
        <img
          v-if="photoFor(hotel)"
          :key="photoFor(hotel)"
          class="property__img"
          :src="photoFor(hotel)"
          :alt="hotel.name"
        />
        <div class="property__veil" />
        <template v-if="photosFor(hotel).length > 1">
          <button
            type="button"
            class="shot-nav shot-nav--prev"
            aria-label="Previous photo"
            @click="stepPhoto(hotel.id, -1, photosFor(hotel).length)"
          >
            <q-icon name="chevron_left" size="22px" />
          </button>
          <button
            type="button"
            class="shot-nav shot-nav--next"
            aria-label="Next photo"
            @click="stepPhoto(hotel.id, 1, photosFor(hotel).length)"
          >
            <q-icon name="chevron_right" size="22px" />
          </button>
          <div class="shot-ui">
            <p class="shot-count" aria-live="polite">
              <span>{{ pad(indexFor(hotel.id) + 1) }}</span>
              <span class="shot-count__sep" aria-hidden="true">/</span>
              <span>{{ pad(photosFor(hotel).length) }}</span>
            </p>
            <div class="shot-dots" role="tablist" aria-label="Photos">
              <button
                v-for="(_, photoIdx) in photosFor(hotel)"
                :key="`${hotel.id}-dot-${photoIdx}`"
                type="button"
                class="shot-dot"
                role="tab"
                :class="{ 'is-on': photoIdx === indexFor(hotel.id) }"
                :aria-selected="photoIdx === indexFor(hotel.id)"
                :aria-label="`Photo ${Number(photoIdx) + 1}`"
                @click="goPhoto(hotel.id, photoIdx)"
              />
            </div>
          </div>
        </template>
      </div>

      <div class="property__float">
        <div class="property__card">
          <div class="property__head">
            <p v-if="metaLine(hotel)" class="property__meta">
              {{ metaLine(hotel) }}
            </p>
            <p
              v-if="starCount(hotel)"
              class="property__stars"
              :aria-label="starLabel(hotel)"
            >
              <span class="property__star-row" aria-hidden="true">
                <span
                  v-for="n in 5"
                  :key="n"
                  :class="{ 'is-on': n <= (starCount(hotel) ?? 0) }"
                  >★</span
                >
              </span>
              <span>{{ starLabel(hotel) }}</span>
            </p>
          </div>
          <h2
            :id="hotelIndex === 0 ? 'home-featured-title' : undefined"
            class="property__name"
          >
            <router-link :to="hotelPath(hotel)">{{ hotel.name }}</router-link>
          </h2>
          <p v-if="hotel.shortDescription" class="property__lead">
            {{ hotel.shortDescription }}
          </p>
          <FeatureChips
            v-if="hotel.amenities.length"
            :items="hotel.amenities"
            :limit="4"
            size="sm"
            on-dark
            sheet-title="Amenities"
          />
          <div class="property__foot">
            <div class="property__notes">
              <p v-if="hasTimes(hotel)" class="property__times">
                <span v-if="hotel.checkInTime">
                  {{ $t("home.checkIn") }} {{ formatTime(hotel.checkInTime) }}
                </span>
                <span
                  v-if="hotel.checkInTime && hotel.checkOutTime"
                  aria-hidden="true"
                  >·</span
                >
                <span v-if="hotel.checkOutTime">
                  {{ $t("home.checkOut") }}
                  {{ formatTime(hotel.checkOutTime) }}
                </span>
              </p>
              <p v-if="priceLabel(hotel)" class="property__price">
                <span>From</span>
                <strong>${{ priceLabel(hotel) }}</strong>
                <span>/ night</span>
              </p>
            </div>
            <router-link
              class="gy-btn gy-btn--light gy-btn--sm property__cta"
              :to="hotelPath(hotel)"
            >
              View hotel
            </router-link>
          </div>
        </div>
      </div>
    </article>

    <div
      v-if="rooms.length"
      id="home-rooms"
      class="rooms"
      aria-roledescription="carousel"
      :aria-label="$t('home.rooms')"
    >
      <div class="rooms__head">
        <p class="eyebrow">{{ $t("home.featured") }}</p>
        <h2 id="home-rooms-title" class="rooms__title">{{
          $t("home.rooms")
        }}</h2>
      </div>
      <div class="rooms__slider">
        <button
          type="button"
          class="rooms-nav rooms-nav--prev"
          aria-label="Previous rooms"
          :disabled="!canPrev"
          @click="scrollRooms(-1)"
        >
          <q-icon name="chevron_left" size="26px" />
        </button>
        <div
          ref="roomTrack"
          class="rooms__track"
          tabindex="0"
          @scroll.passive="syncNav"
        >
          <router-link
            v-for="room in rooms"
            :key="room.id"
            :to="roomLink(room)"
            class="room"
          >
            <span class="room__media">
              <img
                v-if="roomImage(room)"
                :src="roomImage(room)"
                :alt="room.name"
                loading="lazy"
              />
            </span>
            <span class="room__shade">
              <span v-if="hotelForRoom(room)?.name" class="room__hotel">{{
                hotelForRoom(room)?.name
              }}</span>
              <span class="room__name">{{ room.name }}</span>
              <span v-if="showBed(room)" class="room__beds">{{
                bedroomLabel(room)
              }}</span>
            </span>
          </router-link>
        </div>
        <button
          type="button"
          class="rooms-nav rooms-nav--next"
          aria-label="Next rooms"
          :disabled="!canNext"
          @click="scrollRooms(1)"
        >
          <q-icon name="chevron_right" size="26px" />
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import FeatureChips from "@/components/FeatureChips.vue";
import { useDragScroll } from "@/components/home/useDragScroll";
import { useCmsStore } from "@/stores/cms-store";
import type { Hotel, RoomType } from "@/types/greyon";
import { formatTime } from "@/utils/datetime";
import { hostedImage } from "@/utils/hostedImage";
import { bedLabelAddsDetail } from "@/utils/roomLabel";
import { roomDetailPath } from "@/utils/roomPath";

const SWIPE_PX = 48;

const cms = useCmsStore();
const { t } = useI18n();
const photoIndex = ref<Record<string, number>>({});
const roomTrack = ref<HTMLElement | null>(null);
const canPrev = ref(false);
const canNext = ref(false);
let touchX: number | null = null;

useDragScroll(roomTrack, { momentum: true });

/** One property block: the first published hotel in catalog order. */
const showcaseHotels = computed(() => cms.publishedHotels.slice(0, 1));

const featuredHotels = computed(() =>
  cms.publishedHotels.filter(hotel => hotel.featured)
);

const rooms = computed(() => {
  const ids = new Set(featuredHotels.value.map(hotel => hotel.id));
  return cms.roomTypes.filter(
    room =>
      ids.has(room.hotelId) &&
      room.status === "published" &&
      Boolean(roomImage(room))
  );
});

function syncNav() {
  const node = roomTrack.value;
  if (!node) {
    canPrev.value = false;
    canNext.value = false;
    return;
  }
  const max = node.scrollWidth - node.clientWidth;
  canPrev.value = node.scrollLeft > 4;
  canNext.value = node.scrollLeft < max - 4;
}

function scrollRooms(dir: -1 | 1) {
  const node = roomTrack.value;
  if (!node) return;
  const card = node.querySelector(".room") as HTMLElement | null;
  const step = card
    ? card.offsetWidth + 16
    : Math.round(node.clientWidth * 0.8);
  node.scrollBy({ left: dir * step, behavior: "smooth" });
}

watch(rooms, async () => {
  await nextTick();
  syncNav();
});

onMounted(() => {
  syncNav();
  window.addEventListener("resize", syncNav);
});

onUnmounted(() => {
  window.removeEventListener("resize", syncNav);
});

function photosFor(hotel: Hotel) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [hotel.heroImage, ...hotel.gallery]) {
    const src = raw?.trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    out.push(src);
  }
  return out;
}

function indexFor(id: string) {
  return photoIndex.value[id] ?? 0;
}

function photoFor(hotel: Hotel) {
  const photos = photosFor(hotel);
  return photos[indexFor(hotel.id)] ?? "";
}

function stepPhoto(id: string, dir: -1 | 1, total: number) {
  if (total < 2) return;
  const next = (indexFor(id) + dir + total) % total;
  photoIndex.value = { ...photoIndex.value, [id]: next };
}

function goPhoto(id: string, index: number) {
  photoIndex.value = { ...photoIndex.value, [id]: index };
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function onTouchStart(event: TouchEvent) {
  touchX = event.changedTouches[0]?.clientX ?? null;
}

function onTouchEnd(event: TouchEvent, id: string) {
  if (touchX === null) return;
  const endX = event.changedTouches[0]?.clientX ?? touchX;
  const delta = endX - touchX;
  touchX = null;
  const hotel = showcaseHotels.value.find(item => item.id === id);
  if (!hotel || Math.abs(delta) < SWIPE_PX) return;
  stepPhoto(id, delta < 0 ? 1 : -1, photosFor(hotel).length);
}

function locationName(hotel: Hotel) {
  return cms.getLocationById(hotel.locationId)?.name ?? "";
}

function metaLine(hotel: Hotel) {
  const parts: string[] = [];
  const place = locationName(hotel);
  if (place) parts.push(place);
  if (hotel.propertyType?.trim()) parts.push(hotel.propertyType.trim());
  if (hotel.area?.trim()) parts.push(hotel.area.trim());
  return parts.join("  ·  ");
}

/** 1–5 when the hotel has a real star rating; otherwise hidden. */
function starCount(hotel: Hotel) {
  const n = hotel.starRating;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  const stars = Math.round(n);
  if (stars < 1 || stars > 5) return null;
  return stars;
}

function starLabel(hotel: Hotel) {
  const stars = starCount(hotel);
  return stars ? t("home.starClass", { n: stars }) : "";
}

/**
 * Lowest published nightly base price for this hotel's rooms.
 * Omitted when the catalog has no positive rate — nothing is invented.
 */
function priceLabel(hotel: Hotel) {
  const rooms = cms.getRoomTypesByHotelId(hotel.id);
  let lowest: number | null = null;
  for (const room of rooms) {
    const plan = cms.getRatePlanByRoomTypeId(room.id);
    if (!plan || !(plan.basePrice > 0)) continue;
    if (lowest === null || plan.basePrice < lowest) lowest = plan.basePrice;
  }
  if (lowest === null) return "";
  return Number.isInteger(lowest) ? String(lowest) : lowest.toFixed(2);
}

function hasTimes(hotel: Hotel) {
  return Boolean(hotel.checkInTime?.trim() || hotel.checkOutTime?.trim());
}

function hotelPath(hotel: Hotel) {
  return `/hotels/${hotel.slug}`;
}

function hotelForRoom(room: RoomType) {
  return (
    cms.getHotelById(room.hotelId) ??
    featuredHotels.value.find(hotel => hotel.id === room.hotelId)
  );
}

function roomLink(room: RoomType) {
  const hotel = hotelForRoom(room);
  return hotel ? roomDetailPath(hotel, room) : "/hotels";
}

function roomImage(room: RoomType) {
  for (const src of room.images) {
    const real = hostedImage(src);
    if (real) return real;
  }
  return "";
}

/** Bedroom count / bed label from room.bedType (e.g. "1 bedroom"). */
function bedroomLabel(room: RoomType) {
  return room.bedType?.trim() ?? "";
}

function showBed(room: RoomType) {
  return bedLabelAddsDetail(room.name, room.bedType);
}
</script>

<style scoped>
.featured {
  /* Pull 1px into the cream story above so no page-bg hairline shows. */
  margin-top: -1px;
  max-width: 100%;
  min-width: 0;
  overflow-x: clip;
  background: #121413;
  color: #f6f1e7;
}

.property__media {
  position: relative;
  height: min(82vh, 780px);
  min-height: 480px;
  overflow: hidden;
  background: #1a1c1b;
}

.property__img {
  position: absolute;
  inset: -8%;
  width: 116%;
  height: 116%;
  object-fit: cover;
  animation: ken 18s ease-in-out infinite alternate;
}

.property {
  position: relative;
}

.property__veil {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      180deg,
      rgba(12, 12, 11, 0.28) 0%,
      rgba(12, 12, 11, 0.05) 36%,
      rgba(12, 12, 11, 0.42) 100%
    ),
    linear-gradient(90deg, rgba(12, 12, 11, 0.38), transparent 46%);
}

.shot-nav {
  position: absolute;
  z-index: 3;
  top: 34%;
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border: 1px solid rgba(255, 255, 255, 0.38);
  border-radius: 0;
  background: rgba(18, 22, 20, 0.42);
  color: #fff;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.22);
  cursor: pointer;
  transform: translateY(-50%);
  transition:
    border-color 0.28s ease,
    color 0.28s ease,
    background 0.28s ease,
    transform 0.28s ease;
}

.shot-nav--prev {
  left: max(0.75rem, var(--gy-page-gutter));
}

.shot-nav--next {
  right: max(0.75rem, var(--gy-page-gutter));
}

.shot-nav:focus-visible {
  outline: 2px solid var(--gy-gold);
  outline-offset: 3px;
}

.shot-ui {
  position: absolute;
  z-index: 3;
  top: 6.15rem;
  left: 50%;
  display: grid;
  justify-items: center;
  gap: 0.45rem;
  max-width: min(18rem, calc(100% - 7rem));
  transform: translateX(-50%);
}

.shot-count {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0;
  padding: 0.28rem 0.65rem;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(18, 22, 20, 0.45);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  font-family: var(--font-display);
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  color: #fff;
}

.shot-count__sep {
  color: var(--gy-gold);
}

.shot-dots {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.32rem;
  max-width: 100%;
}

.shot-dot {
  width: 7px;
  height: 7px;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: rgba(255, 255, 255, 0.38);
  cursor: pointer;
  transition:
    background 0.25s ease,
    transform 0.25s ease,
    width 0.25s ease;
}

.shot-dot.is-on {
  width: 1.15rem;
  background: var(--gy-gold);
}

.shot-dot:focus-visible {
  outline: 2px solid var(--gy-gold);
  outline-offset: 2px;
}

.property__float {
  position: absolute;
  z-index: 4;
  left: max(var(--gy-page-gutter), calc((100% - var(--gy-page-max)) / 2));
  bottom: clamp(1rem, 2.4vh, 1.65rem);
  width: min(34rem, calc(var(--gy-page-width) - 1.5rem));
  max-width: calc(100% - 2 * var(--gy-page-gutter));
  margin: 0;
}

.property__card {
  position: relative;
  display: grid;
  gap: 0.55rem;
  padding: 0.85rem 0.95rem 0.8rem;
  overflow: hidden;
  color: #f6f1e7;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background:
    linear-gradient(
      165deg,
      rgba(246, 241, 231, 0.16),
      rgba(196, 163, 90, 0.08) 26%,
      rgba(22, 28, 25, 0.55) 68%
    ),
    rgba(20, 26, 23, 0.62);
  box-shadow:
    0 18px 40px rgba(0, 0, 0, 0.28),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(16px) saturate(1.25);
  -webkit-backdrop-filter: blur(16px) saturate(1.25);
  animation: card-in 0.7s cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.property__card::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, var(--gy-gold), transparent 78%);
}

.property__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.55rem 0.75rem;
}

.property__name {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.35rem, 1.1rem + 0.8vw, 1.7rem);
  font-weight: 700;
  letter-spacing: normal;
  line-height: 1.12;
  color: #fff;
}

.property__name a {
  color: inherit;
  transition: color 0.25s ease;
}

.property__meta {
  margin: 0;
  min-width: 0;
  font-family: var(--font-display);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  line-height: 1.45;
  text-transform: uppercase;
  color: var(--gy-gold);
}

.property__stars {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.35rem;
  margin: 0;
  padding: 0.18rem 0.4rem;
  border: 1px solid rgba(196, 163, 90, 0.45);
  background: rgba(196, 163, 90, 0.12);
  font-family: var(--font-display);
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gy-gold);
  white-space: nowrap;
}

.property__star-row {
  display: inline-flex;
  gap: 0.05rem;
  letter-spacing: 0;
  font-size: 0.68rem;
  line-height: 1;
  color: rgba(246, 241, 231, 0.28);
}

.property__star-row .is-on {
  color: var(--gy-gold);
}

.property__lead {
  margin: 0;
  font-family: var(--font-body);
  font-weight: 400;
  letter-spacing: normal;
  font-size: 0.92rem;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.property__card :deep(.feature-chips) {
  gap: 0.28rem;
}

.property__card :deep(.feature-chips li) {
  padding: 0.16rem 0.42rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.08);
  color: rgba(246, 241, 231, 0.92);
  font-size: 0.68rem;
}

.property__card :deep(.feature-chips li .q-icon) {
  color: var(--gy-gold);
  font-size: 13px;
}

.property__card :deep(.feature-chips li:has(.feature-chips__more-btn)) {
  min-height: 0;
  background: transparent;
  border-color: transparent;
}

.property__card :deep(.feature-chips__more-btn) {
  min-height: 1.5rem;
  min-width: 0;
  padding: 0.1rem 0.05rem;
  color: var(--gy-gold);
  font-size: 0.68rem;
  letter-spacing: 0.06em;
}

.property__foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.55rem 0.85rem;
}

.property__notes {
  display: grid;
  gap: 0.15rem;
  min-width: 0;
}

.property__times {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.45rem;
  margin: 0;
  font-family: var(--font-display);
  font-size: 0.62rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: none;
  color: rgba(246, 241, 231, 0.72);
}

.property__price {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.28rem;
  margin: 0;
  font-family: var(--font-display);
  font-size: 0.62rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(246, 241, 231, 0.72);
}

.property__price strong {
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: normal;
  color: var(--gy-gold);
}

.property__cta {
  flex: 0 0 auto;
}

.rooms {
  position: relative;
  max-width: 100%;
  min-width: 0;
  background: #f4efe6;
  color: var(--gy-forest);
  padding-bottom: 0.65rem;
}

.rooms__head {
  padding: 1.15rem var(--gy-page-gutter) 0.5rem;
}

.eyebrow {
  margin: 0 0 0.35rem;
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: var(--gy-gold);
}

.rooms__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--gy-text-4xl);
  font-weight: 700;
  letter-spacing: normal;
  line-height: 1;
}

.rooms__slider {
  position: relative;
  max-width: 100%;
  min-width: 0;
}

.rooms__track {
  display: flex;
  gap: 1rem;
  padding: 0.5rem var(--gy-page-gutter) 0.4rem;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory;
  scroll-padding-inline: clamp(1.2rem, 4vw, 3rem);
  scroll-behavior: smooth;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

.rooms__track::-webkit-scrollbar {
  display: none;
}

.rooms__track.is-dragging,
.rooms__track.is-coasting {
  scroll-behavior: auto;
  scroll-snap-type: none;
  cursor: grabbing;
}

.rooms-nav {
  position: absolute;
  z-index: 3;
  top: 50%;
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border: 1.5px solid var(--q-secondary, var(--gy-gold));
  border-radius: 0;
  background: var(--q-primary, var(--gy-forest));
  color: var(--q-secondary, var(--gy-gold));
  box-shadow: 0 10px 24px rgba(69, 76, 75, 0.18);
  cursor: pointer;
  transform: translateY(-50%);
  transition:
    opacity 0.25s ease,
    transform 0.25s ease,
    background-color 0.25s ease;
}

.rooms-nav--prev {
  left: 0.75rem;
}

.rooms-nav--next {
  right: 0.75rem;
}

.rooms-nav:hover:not(:disabled) {
  background: color-mix(in srgb, var(--q-primary, var(--gy-forest)) 88%, #000);
  transform: translateY(-50%) scale(1.04);
}

.rooms-nav:disabled {
  opacity: 0.35;
  cursor: default;
}

.room {
  position: relative;
  flex: 0 0 min(68vw, 28rem);
  height: min(48vh, 400px);
  min-height: 260px;
  overflow: hidden;
  border-radius: 0;
  color: #fff;
  background: #2a2e2c;
  scroll-snap-align: start;
}

.room__media,
.room__media img,
.room__shade {
  position: absolute;
  inset: 0;
}

.room__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.8s ease;
}

.room__shade {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 0.35rem;
  padding: 1.2rem;
  background: linear-gradient(to top, rgba(8, 8, 7, 0.82), transparent 62%);
}

.room__hotel {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  line-height: 1.3;
  color: var(--gy-gold);
  overflow-wrap: break-word;
}

.room__name {
  font-family: var(--font-display);
  font-weight: 700;
  letter-spacing: normal;
  font-size: 1.15rem;
  line-height: 1.3;
  color: var(--gy-white);
  overflow-wrap: break-word;
}

.room__beds {
  font-family: var(--font-body);
  font-size: 0.92rem;
  font-weight: 400;
  letter-spacing: normal;
  line-height: 1.35;
  color: var(--gy-gold);
}

@media (hover: hover) {
  .room:hover img {
    transform: scale(1.08);
  }
}

@keyframes ken {
  from {
    transform: scale(1);
  }
  to {
    transform: scale(1.1);
  }
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .shot-nav:hover {
    border-color: var(--gy-gold);
    background: rgba(18, 22, 20, 0.62);
    color: var(--gy-gold);
    transform: translateY(-50%) scale(1.05);
  }

  .shot-dot:hover {
    background: rgba(255, 255, 255, 0.85);
  }

  .property__card {
    transition:
      transform 0.35s cubic-bezier(0.22, 1, 0.36, 1),
      border-color 0.35s ease,
      box-shadow 0.35s ease;
  }

  .property__card:hover {
    border-color: rgba(196, 163, 90, 0.55);
    box-shadow:
      0 22px 44px rgba(0, 0, 0, 0.34),
      inset 0 1px 0 rgba(255, 255, 255, 0.2);
    transform: translateY(-3px);
  }

  .property__name a:hover {
    color: var(--gy-gold);
  }
}

@media (max-width: 860px) {
  .property__media {
    height: 62vh;
    min-height: 320px;
  }

  .property__float {
    position: relative;
    left: auto;
    bottom: auto;
    width: var(--gy-page-width);
    max-width: 100%;
    margin: 0.75rem auto 1rem;
  }

  .property__card {
    background:
      linear-gradient(165deg, rgba(36, 44, 40, 0.96), rgba(16, 20, 18, 0.98)),
      #161c19;
  }

  .shot-nav {
    top: 50%;
  }

  .shot-ui {
    top: 5.4rem;
  }

  .property__head {
    flex-wrap: wrap;
  }

  .rooms-nav {
    display: none;
  }

  .room {
    flex-basis: 82vw;
    height: 46vh;
  }

  .rooms__head {
    padding-top: 1rem;
  }

  .rooms__track {
    padding-bottom: 0.5rem;
  }
}

@media (max-width: 420px) {
  .property__media {
    height: 52vh;
    min-height: 240px;
  }

  .property__foot {
    align-items: stretch;
    flex-direction: column;
  }

  .property__cta {
    align-self: flex-start;
  }

  .shot-nav {
    width: 36px;
    height: 36px;
  }

  .shot-nav--prev {
    left: 0.55rem;
  }

  .shot-nav--next {
    right: 0.55rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .property__img,
  .room__media img {
    animation: none !important;
    transition: none !important;
    transform: none !important;
  }

  .property__card,
  .shot-nav,
  .shot-dot,
  .rooms-nav {
    animation: none !important;
    transition: none !important;
  }

  .rooms__track {
    scroll-behavior: auto;
  }
}
</style>
