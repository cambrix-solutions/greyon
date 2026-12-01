<template>
  <q-page padding class="reports-page">
    <AdminPageHeader eyebrow="Insights" title="Reports" :subtitle="subtitle">
      <template #actions>
        <button
          type="button"
          class="gy-adm-btn gy-adm-btn--ghost"
          :disabled="exporting"
          @click="exportCsv"
        >
          {{ exporting ? "Exporting…" : "Export CSV" }}
        </button>
      </template>
    </AdminPageHeader>

    <section class="gy-adm-panel reports-filters" aria-label="Report filters">
      <div class="gy-adm-chips" role="group" aria-label="Date presets">
        <button
          v-for="preset in presets"
          :key="preset.id"
          type="button"
          class="gy-adm-chip"
          :class="{ 'is-on': from === preset.from && to === preset.to }"
          @click="applyPreset(preset)"
        >
          {{ preset.label }}
        </button>
      </div>

      <div class="reports-filters__grid">
        <div>
          <label class="gy-adm-label" for="rep-from">From</label>
          <input
            id="rep-from"
            v-model="from"
            type="date"
            class="gy-adm-input"
          />
        </div>
        <div>
          <label class="gy-adm-label" for="rep-to">To</label>
          <input
            id="rep-to"
            v-model="to"
            type="date"
            class="gy-adm-input"
            :min="from || undefined"
          />
        </div>
        <div>
          <label class="gy-adm-label" for="rep-basis">Date basis</label>
          <select id="rep-basis" v-model="basis" class="gy-adm-input">
            <option value="created">Booked date</option>
            <option value="stay">Check-in date</option>
          </select>
        </div>
        <div>
          <label class="gy-adm-label" for="rep-status">Status</label>
          <select id="rep-status" v-model="status" class="gy-adm-input">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <div v-if="locationOptions.length">
          <label class="gy-adm-label" for="rep-location">Destination</label>
          <select
            id="rep-location"
            v-model="locationId"
            class="gy-adm-input"
            @change="onLocationChange"
          >
            <option value="">All destinations</option>
            <option
              v-for="location in locationOptions"
              :key="location.id"
              :value="location.id"
            >
              {{ location.name }}
            </option>
          </select>
        </div>
        <div v-if="hotelOptions.length">
          <label class="gy-adm-label" for="rep-hotel">Hotel</label>
          <select id="rep-hotel" v-model="hotelId" class="gy-adm-input">
            <option value="">All hotels</option>
            <option
              v-for="hotel in hotelOptions"
              :key="hotel.id"
              :value="hotel.id"
            >
              {{ hotel.name }}
            </option>
          </select>
        </div>
      </div>
    </section>

    <p v-if="error" class="gy-adm-notice" role="alert">{{ error }}</p>

    <div
      class="reports-results"
      :class="{ 'is-refreshing': refreshing }"
      :aria-busy="loading || refreshing"
    >
      <p v-if="loading || refreshing" class="reports-sr">
        {{ loading ? "Loading report" : "Updating report" }}
      </p>

      <div v-if="loading && !summary" class="reports-skel" aria-hidden="true">
        <div class="reports-kpis">
          <q-skeleton v-for="n in 6" :key="n" type="rect" height="96px" />
        </div>
        <q-skeleton type="rect" height="280px" />
        <div class="reports-split">
          <q-skeleton type="rect" height="240px" />
          <q-skeleton type="rect" height="240px" />
        </div>
      </div>

      <template v-else-if="summary">
        <div class="reports-kpis">
          <article
            v-for="card in kpis"
            :key="card.key"
            class="reports-kpi"
            :class="`reports-kpi--${card.tone}`"
          >
            <div class="reports-kpi__icon">
              <q-icon :name="card.icon" size="20px" />
            </div>
            <div class="reports-kpi__body">
              <span class="gy-adm-label">{{ card.label }}</span>
              <span class="reports-kpi__value">{{ card.value }}</span>
              <span
                v-if="card.delta"
                class="reports-delta"
                :class="`reports-delta--${card.delta.tone}`"
              >
                <q-icon
                  v-if="card.delta.label !== 'New'"
                  :name="deltaIcon(card.delta.tone)"
                  size="14px"
                />
                {{ card.delta.label }}
              </span>
              <span class="reports-kpi__hint">{{ card.hint }}</span>
            </div>
          </article>
        </div>

        <p v-if="comparisonLabel" class="reports-compare">
          {{ comparisonLabel }}
        </p>

        <div v-if="!hasReservations" class="reports-empty">
          <q-icon name="insights" size="36px" />
          <h2>{{ emptyTitle }}</h2>
          <p>{{ emptyCopy }}</p>
          <p v-if="priorSummary">{{ priorSummary }}</p>
        </div>

        <template v-else>
          <section class="gy-adm-panel">
            <div class="gy-adm-panel__body">
              <div class="reports-panel__head">
                <h2 class="gy-adm-panel__title">Value over time</h2>
                <span v-if="trend.caption" class="gy-adm-muted">{{
                  trend.caption
                }}</span>
              </div>
              <ReportChart
                v-if="trendSpec"
                :spec="trendSpec"
                :height="250"
                label="Reservation value and count over time"
              />
              <p v-else class="reports-chart-empty">
                No daily value in this period. Cancelled reservations are left
                out of value.
              </p>
            </div>
          </section>

          <div class="reports-split">
            <section class="gy-adm-panel">
              <div class="gy-adm-panel__body">
                <div class="reports-panel__head">
                  <h2 class="gy-adm-panel__title">By hotel</h2>
                  <span class="gy-adm-muted">{{ hotelChartCaption }}</span>
                </div>
                <ReportChart
                  v-if="hotelSpec"
                  :spec="hotelSpec"
                  :height="chartHeight(hotelSpec)"
                  label="Reservation value by hotel"
                />
                <p v-else class="reports-chart-empty">
                  No hotel value in this period.
                </p>
              </div>
            </section>

            <section class="gy-adm-panel">
              <div class="gy-adm-panel__body">
                <div class="reports-panel__head">
                  <h2 class="gy-adm-panel__title">By status</h2>
                  <span class="gy-adm-muted">Reservations</span>
                </div>
                <ReportChart
                  v-if="statusSpec"
                  :spec="statusSpec"
                  :height="240"
                  label="Reservations by status"
                />
                <p v-else class="reports-chart-empty">No status breakdown.</p>
              </div>
            </section>
          </div>

          <div class="reports-split">
            <section class="gy-adm-panel">
              <div class="gy-adm-panel__body">
                <div class="reports-panel__head">
                  <h2 class="gy-adm-panel__title">By room type</h2>
                  <span class="gy-adm-muted">By value</span>
                </div>
                <ReportChart
                  v-if="roomSpec"
                  :spec="roomSpec"
                  :height="chartHeight(roomSpec)"
                  label="Reservation value by room type"
                />
                <p v-else class="reports-chart-empty">
                  No room-type value in this period.
                </p>
              </div>
            </section>

            <section class="gy-adm-panel">
              <div class="gy-adm-panel__body">
                <div class="reports-panel__head">
                  <h2 class="gy-adm-panel__title">By source</h2>
                  <span class="gy-adm-muted">Reservations</span>
                </div>
                <ReportChart
                  v-if="sourceSpec"
                  :spec="sourceSpec"
                  :height="240"
                  label="Reservations by source"
                />
                <p v-else class="reports-chart-empty">No source breakdown.</p>
              </div>
            </section>
          </div>

          <section class="gy-adm-panel">
            <div class="gy-adm-panel__body">
              <div class="reports-panel__head">
                <h2 class="gy-adm-panel__title">Breakdown</h2>
                <span class="gy-adm-muted">{{ rowCountLabel }}</span>
              </div>
              <div class="gy-adm-chips reports-tabs" role="tablist">
                <button
                  v-for="tab in tabs"
                  :key="tab.id"
                  type="button"
                  class="gy-adm-chip"
                  role="tab"
                  :aria-selected="activeTab === tab.id"
                  :class="{ 'is-on': activeTab === tab.id }"
                  @click="activeTab = tab.id"
                >
                  {{ tab.label }}
                </button>
              </div>
              <div class="reports-table-tools">
                <label class="gy-adm-label" for="rep-table-filter"
                  >Filter</label
                >
                <input
                  id="rep-table-filter"
                  v-model="tableQuery"
                  type="search"
                  class="gy-adm-input"
                  placeholder="Filter this table"
                  autocomplete="off"
                />
              </div>
              <div class="gy-adm-scroll">
                <table class="gy-adm-table">
                  <thead>
                    <tr>
                      <th scope="col" :aria-sort="ariaSort('label')">
                        <button
                          type="button"
                          class="reports-sort"
                          @click="toggleSort('label')"
                        >
                          {{ labelHeading }}
                          <span v-if="sortKey === 'label'" aria-hidden="true">{{
                            sortMark
                          }}</span>
                        </button>
                      </th>
                      <th scope="col" :aria-sort="ariaSort('reservations')">
                        <button
                          type="button"
                          class="reports-sort"
                          @click="toggleSort('reservations')"
                        >
                          Reservations
                          <span
                            v-if="sortKey === 'reservations'"
                            aria-hidden="true"
                            >{{ sortMark }}</span
                          >
                        </button>
                      </th>
                      <th
                        v-if="showNights"
                        scope="col"
                        :aria-sort="ariaSort('nights')"
                      >
                        <button
                          type="button"
                          class="reports-sort"
                          @click="toggleSort('nights')"
                        >
                          Nights
                          <span
                            v-if="sortKey === 'nights'"
                            aria-hidden="true"
                            >{{ sortMark }}</span
                          >
                        </button>
                      </th>
                      <th scope="col" :aria-sort="ariaSort('value')">
                        <button
                          type="button"
                          class="reports-sort"
                          @click="toggleSort('value')"
                        >
                          Value
                          <span v-if="sortKey === 'value'" aria-hidden="true">{{
                            sortMark
                          }}</span>
                        </button>
                      </th>
                      <th scope="col" :aria-sort="ariaSort('share')">
                        <button
                          type="button"
                          class="reports-sort"
                          @click="toggleSort('share')"
                        >
                          Share
                          <span v-if="sortKey === 'share'" aria-hidden="true">{{
                            sortMark
                          }}</span>
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="row in visibleRows" :key="row.key">
                      <td class="gy-adm-strong">{{ row.label }}</td>
                      <td>{{ row.reservations.toLocaleString("en-US") }}</td>
                      <td v-if="showNights">
                        {{
                          row.nights === null
                            ? "—"
                            : row.nights.toLocaleString("en-US")
                        }}
                      </td>
                      <td>
                        <div class="reports-share">
                          <span>{{ formatMoney(row.value) }}</span>
                          <span class="reports-share__track" aria-hidden="true">
                            <span
                              class="reports-share__fill"
                              :style="{ width: `${Math.min(100, row.share)}%` }"
                            />
                          </span>
                        </div>
                      </td>
                      <td>{{ formatShare(row.share) }}</td>
                    </tr>
                    <tr v-if="!visibleRows.length">
                      <td :colspan="columnCount" class="gy-adm-empty">
                        {{
                          tableQuery.trim()
                            ? "Nothing matches this filter."
                            : "Nothing to list for this breakdown."
                        }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </template>

        <p class="reports-note">{{ note }}</p>
      </template>

      <div v-else-if="!loading" class="reports-empty">
        <q-icon name="insights" size="36px" />
        <h2>Report unavailable</h2>
        <p>The summary could not be loaded. Adjust the dates and try again.</p>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import "@/css/admin-access.css";
import { computed, onMounted, ref, watch } from "vue";
import { useQuasar } from "quasar";
import AdminPageHeader from "@/components/admin/AdminPageHeader.vue";
import ReportChart from "@/components/admin/ReportChart.vue";
import {
  exportReportCsv,
  fetchReportSummary,
  type ReportBasis,
  type ReportFilters,
  type ReportStatus,
  type ReportSummary
} from "@/services/engine/adminAccess";
import {
  fetchAdminHotels,
  fetchAdminLocations
} from "@/services/engine/adminCatalog";
import { useAuthStore } from "@/stores/auth-store";
import type { Hotel, Location } from "@/types/greyon";
import {
  capitalise,
  formatDay,
  formatMoney,
  formatSource
} from "@/utils/adminFormat";
import {
  dayRows,
  formatDecimal,
  formatShare,
  keptReservations,
  periodDelta,
  previousRange,
  reportPresets,
  reportRows,
  SERIES_COLORS,
  STATUS_COLORS,
  trendSeries,
  type PeriodDelta,
  type ReportChartSpec,
  type ReportRow
} from "@/utils/reportAnalytics";

const $q = useQuasar();
const auth = useAuthStore();

const presets = reportPresets(new Date());
const opening = presets.find(preset => preset.id === "month") ?? presets[0];

const from = ref(opening?.from ?? "");
const to = ref(opening?.to ?? "");
const basis = ref<ReportBasis>("created");
const status = ref<"" | ReportStatus>("");
const hotelId = ref("");
const locationId = ref("");

const summary = ref<ReportSummary | null>(null);
const previous = ref<ReportSummary | null>(null);
const priorWindow = ref<{ from: string; to: string } | null>(null);
const loading = ref(true);
const refreshing = ref(false);
const exporting = ref(false);
const error = ref("");

const hotels = ref<Hotel[]>([]);
const locations = ref<Location[]>([]);

const tabs = [
  { id: "hotel", label: "Hotels" },
  { id: "destination", label: "Destinations" },
  { id: "room", label: "Room types" },
  { id: "source", label: "Sources" },
  { id: "day", label: "Days" }
] as const;

type TabId = (typeof tabs)[number]["id"];
type SortKey = "label" | "reservations" | "nights" | "value" | "share";

const activeTab = ref<TabId>("hotel");
const tableQuery = ref("");
const sortKey = ref<SortKey>("value");
const sortDir = ref<"asc" | "desc">("desc");

let requestId = 0;

const locationOptions = computed(() =>
  locations.value
    .slice()
    .sort((a: Location, b: Location) => a.name.localeCompare(b.name))
);

const hotelOptions = computed(() => {
  const rows = locationId.value
    ? hotels.value.filter(
        (hotel: Hotel) => hotel.locationId === locationId.value
      )
    : hotels.value;
  return rows
    .slice()
    .sort((a: Hotel, b: Hotel) => a.name.localeCompare(b.name));
});

const basisLabel = computed(() =>
  basis.value === "stay" ? "Check-in" : "Booked"
);

const subtitle = computed(() => {
  if (from.value && to.value) {
    return `${basisLabel.value} ${formatDay(from.value)} – ${formatDay(to.value)}.`;
  }
  if (from.value)
    return `${basisLabel.value} on or after ${formatDay(from.value)}.`;
  if (to.value)
    return `${basisLabel.value} on or before ${formatDay(to.value)}.`;
  return `${basisLabel.value} on any date.`;
});

const hasReservations = computed(
  () => (summary.value?.totals.reservations ?? 0) > 0
);

const comparisonLabel = computed(() => {
  const range = priorWindow.value;
  if (!range || !previous.value) return "";
  const kind = basis.value === "stay" ? "check-in" : "booked date";
  return `Compared with ${formatDay(range.from)} – ${formatDay(range.to)} (${kind}).`;
});

function deltaFor(
  current: number,
  previousValue: number | undefined,
  invert = false
) {
  if (previousValue === undefined || !priorWindow.value || !previous.value) {
    return null;
  }
  return periodDelta(current, previousValue, invert);
}

const kpis = computed(() => {
  const totals = summary.value?.totals;
  if (!totals) return [];
  const prior = previous.value?.totals;
  const perNight =
    totals.nights > 0
      ? `${formatMoney(totals.value / totals.nights)} per night`
      : "Excludes cancelled";
  const cancelShare =
    totals.reservations > 0
      ? `${formatShare((totals.cancelled / totals.reservations) * 100)} of reservations`
      : "None in this period";
  return [
    {
      key: "reservations",
      label: "Reservations",
      value: totals.reservations.toLocaleString("en-US"),
      hint: `${keptReservations(summary.value).toLocaleString("en-US")} not cancelled`,
      icon: "confirmation_number",
      tone: "default",
      delta: deltaFor(totals.reservations, prior?.reservations)
    },
    {
      key: "value",
      label: "Value",
      value: formatMoney(totals.value),
      hint: perNight,
      icon: "payments",
      tone: "value",
      delta: deltaFor(totals.value, prior?.value)
    },
    {
      key: "nights",
      label: "Nights",
      value: totals.nights.toLocaleString("en-US"),
      hint: "Excludes cancelled",
      icon: "nights_stay",
      tone: "default",
      delta: deltaFor(totals.nights, prior?.nights)
    },
    {
      key: "average",
      label: "Average value",
      value: formatMoney(totals.averageValue),
      hint: "Per reservation",
      icon: "sell",
      tone: "default",
      delta: deltaFor(totals.averageValue, prior?.averageValue)
    },
    {
      key: "stay",
      label: "Average nights",
      value: formatDecimal(totals.averageNights),
      hint: "Per reservation",
      icon: "hotel",
      tone: "default",
      delta: deltaFor(totals.averageNights, prior?.averageNights)
    },
    {
      key: "cancelled",
      label: "Cancelled",
      value: totals.cancelled.toLocaleString("en-US"),
      hint: cancelShare,
      icon: "event_busy",
      tone: "cancelled",
      delta: deltaFor(totals.cancelled, prior?.cancelled, true)
    }
  ];
});

const hotelRows = computed(() => reportRows(summary.value?.byHotel, "hotel"));
const destinationRows = computed(() =>
  reportRows(summary.value?.byDestination, "destination")
);
const roomRows = computed(() =>
  reportRows(summary.value?.byRoomType, "roomType")
);
const sourceRows = computed(() =>
  reportRows(summary.value?.bySource, "source").map(row => ({
    ...row,
    label: formatSource(row.sortLabel)
  }))
);
const statusOrder = ["confirmed", "pending", "completed", "cancelled"];
const statusRows = computed(() =>
  reportRows(summary.value?.byStatus, "status")
    .map(row => ({ ...row, label: capitalise(row.label) }))
    .sort(
      (a, b) =>
        statusOrder.indexOf(a.sortLabel) - statusOrder.indexOf(b.sortLabel)
    )
);

const trend = computed(() =>
  trendSeries(
    summary.value?.byDay,
    from.value || undefined,
    to.value || undefined
  )
);

const trendSpec = computed<ReportChartSpec | null>(() => {
  const series = trend.value;
  const active =
    series.value.some((value: number) => value > 0) ||
    series.reservations.some((value: number) => value > 0);
  if (!active) return null;
  return {
    kind: "trend",
    labels: series.labels,
    reservations: series.reservations,
    value: series.value
  };
});

function barSpec(rows: ReportRow[], limit = 8): ReportChartSpec | null {
  const active = rows
    .filter(row => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
  if (!active.length) return null;
  return {
    kind: "bar",
    labels: active.map(row => row.label),
    values: active.map(row => row.value),
    metric: "money"
  };
}

const hotelSpec = computed(() => barSpec(hotelRows.value));
const roomSpec = computed(() => barSpec(roomRows.value, 10));

const hotelChartCaption = computed(() => {
  const count = hotelRows.value.filter(
    (row: ReportRow) => row.value > 0
  ).length;
  return count > 8 ? `Top 8 of ${count} by value` : "By value";
});

function barHeight(count: number) {
  return Math.min(320, Math.max(160, count * 46 + 28));
}

function chartHeight(spec: ReportChartSpec | null) {
  if (!spec || spec.kind !== "bar") return 220;
  return barHeight(spec.labels.length);
}

const statusSpec = computed<ReportChartSpec | null>(() => {
  const rows = statusRows.value.filter(
    (row: ReportRow) => row.reservations > 0
  );
  if (!rows.length) return null;
  return {
    kind: "doughnut" as const,
    labels: rows.map((row: ReportRow) => row.label),
    values: rows.map((row: ReportRow) => row.reservations),
    colors: rows.map(
      (row: ReportRow) => STATUS_COLORS[row.sortLabel] ?? "#a89278"
    )
  };
});

const sourceSpec = computed<ReportChartSpec | null>(() => {
  const rows = sourceRows.value
    .filter((row: ReportRow) => row.reservations > 0)
    .sort((a: ReportRow, b: ReportRow) => b.reservations - a.reservations);
  if (!rows.length) return null;
  return {
    kind: "doughnut" as const,
    labels: rows.map((row: ReportRow) => row.label),
    values: rows.map((row: ReportRow) => row.reservations),
    colors: rows.map(
      (_row: ReportRow, index: number) =>
        SERIES_COLORS[index % SERIES_COLORS.length] ?? "#627063"
    )
  };
});

const tableSource = computed(() => {
  if (activeTab.value === "day") return dayRows(summary.value?.byDay);
  if (activeTab.value === "destination") return destinationRows.value;
  if (activeTab.value === "room") return roomRows.value;
  if (activeTab.value === "source") return sourceRows.value;
  return hotelRows.value;
});

const visibleRows = computed(() => {
  const query = tableQuery.value.trim().toLowerCase();
  const rows = tableSource.value.filter(
    (row: ReportRow) => !query || row.label.toLowerCase().includes(query)
  );
  const dir = sortDir.value === "asc" ? 1 : -1;
  const key = sortKey.value;
  return rows.slice().sort((a: ReportRow, b: ReportRow) => {
    const left = sortValue(a, key);
    const right = sortValue(b, key);
    if (left < right) return -1 * dir;
    if (left > right) return 1 * dir;
    return 0;
  });
});

const rowCountLabel = computed(() => {
  const count = visibleRows.value.length;
  return `${count.toLocaleString("en-US")} ${count === 1 ? "row" : "rows"}`;
});

const showNights = computed(() => activeTab.value !== "day");
const columnCount = computed(() => (showNights.value ? 5 : 4));
const sortMark = computed(() => (sortDir.value === "asc" ? "↑" : "↓"));

const labelHeading = computed(() => {
  if (activeTab.value === "destination") return "Destination";
  if (activeTab.value === "room") return "Room type";
  if (activeTab.value === "source") return "Source";
  if (activeTab.value === "day") return "Date";
  return "Hotel";
});

const emptyTitle = computed(() =>
  from.value || to.value
    ? "No reservations in this period"
    : "No reservations yet"
);

const emptyCopy = computed(() => {
  const when = basis.value === "stay" ? "checking in" : "booked";
  if (from.value && to.value) {
    return `Nothing was ${when} between ${formatDay(from.value)} and ${formatDay(to.value)}.`;
  }
  return "Reservations will show here once they are on the books.";
});

const priorSummary = computed(() => {
  const totals = previous.value?.totals;
  if (!totals || totals.reservations <= 0) return "";
  return `The previous period had ${totals.reservations.toLocaleString("en-US")} reservations (${formatMoney(totals.value)}).`;
});

const note = computed(
  () =>
    summary.value?.note ||
    "Value is the total of reservations that were not cancelled, not money received."
);

function sortValue(row: ReportRow, key: SortKey) {
  if (key === "label") return row.sortLabel;
  if (key === "nights") return row.nights ?? -1;
  return row[key];
}

function ariaSort(key: SortKey) {
  if (sortKey.value !== key) return "none" as const;
  return sortDir.value === "asc"
    ? ("ascending" as const)
    : ("descending" as const);
}

function toggleSort(key: SortKey) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === "asc" ? "desc" : "asc";
    return;
  }
  sortKey.value = key;
  sortDir.value = key === "label" ? "asc" : "desc";
}

function deltaIcon(tone: PeriodDelta["tone"]) {
  if (tone === "up") return "arrow_upward";
  if (tone === "down") return "arrow_downward";
  return "remove";
}

function applyPreset(preset: (typeof presets)[number]) {
  from.value = preset.from;
  to.value = preset.to;
}

function onLocationChange() {
  if (!hotelId.value) return;
  const hotel = hotels.value.find((item: Hotel) => item.id === hotelId.value);
  if (hotel && locationId.value && hotel.locationId !== locationId.value) {
    hotelId.value = "";
  }
}

function currentFilters(): ReportFilters {
  const filters: ReportFilters = { basis: basis.value };
  if (from.value) filters.from = from.value;
  if (to.value) filters.to = to.value;
  if (status.value) filters.status = status.value;
  const hotel = Number(hotelId.value);
  const location = Number(locationId.value);
  if (hotelId.value && Number.isInteger(hotel)) filters.hotelId = hotel;
  if (locationId.value && Number.isInteger(location))
    filters.locationId = location;
  return filters;
}

async function loadCatalog() {
  const tasks: Promise<void>[] = [];
  if (auth.can("locations")) {
    tasks.push(
      fetchAdminLocations()
        .then(rows => {
          locations.value = rows;
        })
        .catch(() => undefined)
    );
  }
  if (auth.can("hotels")) {
    tasks.push(
      fetchAdminHotels()
        .then(rows => {
          hotels.value = rows;
        })
        .catch(() => undefined)
    );
  }
  await Promise.all(tasks);
}

async function load() {
  if (from.value && to.value && to.value < from.value) {
    error.value = "The end date must be on or after the start date.";
    loading.value = false;
    refreshing.value = false;
    return;
  }

  const ticket = ++requestId;
  const first = summary.value === null;
  if (first) loading.value = true;
  else refreshing.value = true;
  error.value = "";

  const filters = currentFilters();
  const prior = previousRange(from.value, to.value);

  try {
    const [current, earlier] = await Promise.all([
      fetchReportSummary(filters),
      prior
        ? fetchReportSummary({
            ...filters,
            from: prior.from,
            to: prior.to
          }).catch(() => null)
        : Promise.resolve(null)
    ]);
    if (ticket !== requestId) return;
    summary.value = current;
    previous.value = earlier;
    priorWindow.value = prior;
  } catch (e) {
    if (ticket !== requestId) return;
    error.value = e instanceof Error ? e.message : "Could not load the report.";
    if (first) {
      summary.value = null;
      previous.value = null;
      priorWindow.value = null;
    }
  } finally {
    if (ticket === requestId) {
      loading.value = false;
      refreshing.value = false;
    }
  }
}

async function exportCsv() {
  exporting.value = true;
  try {
    await exportReportCsv(currentFilters());
  } catch (e) {
    $q.notify({
      type: "negative",
      message: e instanceof Error ? e.message : "Export failed."
    });
  } finally {
    exporting.value = false;
  }
}

watch([from, to, basis, status, hotelId, locationId], () => {
  void load();
});

watch(activeTab, (tab: TabId) => {
  tableQuery.value = "";
  if (tab === "day") {
    sortKey.value = "label";
    sortDir.value = "asc";
  } else {
    sortKey.value = "value";
    sortDir.value = "desc";
  }
});

onMounted(() => {
  void loadCatalog();
  void load();
});
</script>

<style scoped>
.reports-filters {
  padding: 0.95rem 1.1rem 1.05rem;
}

.reports-filters__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 0.75rem;
  margin-top: 0.9rem;
}

.reports-results {
  position: relative;
}

.reports-results.is-refreshing::before {
  content: "";
  position: absolute;
  z-index: 2;
  top: 0;
  right: 0;
  left: 0;
  height: 2px;
  background: var(--gy-forest);
}

.reports-kpis {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.7rem;
  margin-bottom: 0.55rem;
}

.reports-kpi {
  display: flex;
  gap: 0.6rem;
  align-items: flex-start;
  min-width: 0;
  padding: 0.8rem 0.75rem;
  background: #fff;
  border: 1px solid rgba(18, 17, 16, 0.1);
}

.reports-kpi__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 2rem;
  height: 2rem;
  background: rgba(98, 112, 99, 0.12);
  color: var(--gy-forest);
}

.reports-kpi--value .reports-kpi__icon {
  background: rgba(196, 163, 90, 0.2);
  color: var(--gy-gold-deep);
}

.reports-kpi--cancelled .reports-kpi__icon {
  background: #f8e1df;
  color: #8a3b33;
}

.reports-kpi__body {
  min-width: 0;
}

.reports-kpi__value {
  display: block;
  margin-top: 0.1rem;
  font-family: var(--font-display);
  font-size: 1.28rem;
  font-weight: 700;
  line-height: 1.1;
  color: var(--gy-ink);
}

.reports-kpi__hint {
  display: block;
  margin-top: 0.2rem;
  color: var(--gy-muted);
  font-size: 0.72rem;
  line-height: 1.3;
}

.reports-delta {
  display: inline-flex;
  align-items: center;
  gap: 0.1rem;
  margin-top: 0.2rem;
  font-size: 0.75rem;
  font-weight: 700;
}

.reports-delta--up {
  color: #3f5c42;
}

.reports-delta--down {
  color: #8a3b33;
}

.reports-delta--flat {
  color: var(--gy-muted);
}

.reports-compare {
  margin: 0 0 0.9rem;
  color: var(--gy-muted);
  font-size: 0.78rem;
}

.reports-split {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(240px, 0.8fr);
  gap: 1rem;
  align-items: start;
  margin-bottom: 1.1rem;
}

.reports-split > .gy-adm-panel {
  margin-bottom: 0;
}

.reports-panel__head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.reports-panel__head .gy-adm-panel__title {
  margin: 0;
}

.reports-chart-empty {
  margin: 0;
  padding: 2.2rem 0.4rem;
  text-align: center;
  color: var(--gy-muted);
  font-size: 0.88rem;
}

.reports-tabs {
  margin-bottom: 0.85rem;
}

.reports-table-tools {
  max-width: 280px;
  margin-bottom: 0.85rem;
}

.reports-sort {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;
}

.reports-sort:hover {
  color: var(--gy-ink);
}

.reports-share {
  display: grid;
  gap: 0.28rem;
  min-width: 7rem;
}

.reports-share__track {
  display: block;
  height: 6px;
  background: #ece8de;
}

.reports-share__fill {
  display: block;
  height: 100%;
  background: #627063;
}

.reports-empty {
  display: grid;
  justify-items: center;
  gap: 0.35rem;
  margin-bottom: 1.1rem;
  padding: 2.4rem 1.2rem;
  text-align: center;
  background: #fff;
  border: 1px solid rgba(18, 17, 16, 0.1);
  color: var(--gy-gold-deep);
}

.reports-empty h2 {
  margin: 0.2rem 0 0;
  font-family: var(--font-display);
  font-size: 1.15rem;
  color: var(--gy-ink);
}

.reports-empty p {
  margin: 0;
  max-width: 36rem;
  color: var(--gy-muted);
  font-size: 0.9rem;
}

.reports-note {
  margin: 0;
  color: var(--gy-muted);
  font-size: 0.8rem;
}

.reports-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

.reports-skel {
  display: grid;
  gap: 1rem;
}

.reports-skel :deep(.q-skeleton) {
  border-radius: 0;
}

@media (max-width: 1180px) {
  .reports-kpis {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .reports-split {
    grid-template-columns: 1fr;
  }

  .reports-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
