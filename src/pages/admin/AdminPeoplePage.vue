<template>
  <q-page padding>
    <AdminPageHeader
      eyebrow="Access"
      title="People"
      subtitle="Team members and invites that are not accepted yet."
    >
      <template #actions>
        <q-btn
          v-if="auth.canDo('users', 'create')"
          unelevated
          no-caps
          color="primary"
          icon="person_add"
          label="Add people"
          @click="openAdd"
        />
      </template>
    </AdminPageHeader>

    <section class="gy-adm-panel gy-adm-scroll">
      <table class="gy-adm-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Seat</th>
            <th>Status</th>
            <th><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="person in team" :key="person.id">
            <td>
              <span class="gy-adm-strong">{{ person.name }}</span>
              <span class="gy-adm-sub">{{ person.email }}</span>
            </td>
            <td>
              <div v-for="pkg in person.packages" :key="pkg.id">
                {{ seatLine(pkg) }}
              </div>
              <span v-if="!person.packages.length" class="gy-adm-muted"
                >No seat</span
              >
            </td>
            <td>
              <span
                class="gy-adm-pill"
                :class="{ 'gy-adm-pill--inactive': person.status !== 'active' }"
                >{{ person.status === "active" ? "Active" : "Inactive" }}</span
              >
            </td>
            <td>
              <button
                v-if="canToggle(person)"
                type="button"
                class="gy-adm-link"
                :disabled="busyId === person.id"
                @click="toggleStatus(person)"
              >
                {{ person.status === "active" ? "Deactivate" : "Activate" }}
              </button>
            </td>
          </tr>
          <tr v-if="!loading && !team.length">
            <td colspan="4" class="gy-adm-empty">No team members yet.</td>
          </tr>
          <tr v-if="loading">
            <td colspan="4" class="gy-adm-empty">Loading people…</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="gy-adm-panel gy-adm-scroll">
      <table class="gy-adm-table">
        <thead>
          <tr>
            <th>Invited</th>
            <th>Seat</th>
            <th>Status</th>
            <th>Expires</th>
            <th><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in invites" :key="item.id">
            <td>
              <span class="gy-adm-strong">{{ item.email }}</span>
              <span v-if="item.name" class="gy-adm-sub">{{ item.name }}</span>
            </td>
            <td>
              <div v-for="(pkg, i) in item.packages" :key="i">
                {{ inviteSeatLine(pkg) }}
              </div>
            </td>
            <td>
              <span
                class="gy-adm-pill"
                :class="`gy-adm-pill--${item.status}`"
                >{{ statusLabel(item.status) }}</span
              >
            </td>
            <td>{{ expiresLabel(item) }}</td>
            <td>
              <span
                v-if="
                  item.status !== 'accepted' && auth.canDo('users', 'create')
                "
                class="gy-adm-row"
                style="gap: 0.35rem"
              >
                <button
                  type="button"
                  class="gy-adm-link"
                  :disabled="busyInvite === item.id"
                  @click="resend(item)"
                >
                  Resend
                </button>
                <template v-if="item.status === 'pending'">
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    class="gy-adm-link"
                    :disabled="busyInvite === item.id"
                    @click="revoke(item)"
                  >
                    Revoke
                  </button>
                </template>
              </span>
            </td>
          </tr>
          <tr v-if="!loading && !invites.length">
            <td colspan="5" class="gy-adm-empty">No invites sent yet.</td>
          </tr>
        </tbody>
      </table>
    </section>

    <AdminDialog
      v-model="dialog"
      size="xl"
      icon="person_add"
      eyebrow="Access"
      title="Add people"
      :subtitle="
        addMode === 'invite'
          ? 'Send a Google invite link. They pick their password when they accept.'
          : 'Create an account with a password — usable right away.'
      "
    >
      <div class="people-mode" role="tablist" aria-label="How to add">
        <button
          type="button"
          role="tab"
          class="people-mode__btn"
          :class="{ 'is-active': addMode === 'invite' }"
          :aria-selected="addMode === 'invite'"
          @click="addMode = 'invite'"
        >
          Invite by email
        </button>
        <button
          type="button"
          role="tab"
          class="people-mode__btn"
          :class="{ 'is-active': addMode === 'create' }"
          :aria-selected="addMode === 'create'"
          @click="addMode = 'create'"
        >
          Create account
        </button>
      </div>

      <p v-if="lastLink" class="gy-adm-notice people-notice">
        <strong>Invite link (shown once):</strong>
        {{ lastLink.url }}
        <br />
        <span class="gy-adm-muted">{{
          lastLink.emailSent
            ? `Also emailed to ${lastLink.email}.`
            : `Email could not be sent — copy this link to ${lastLink.email}.`
        }}</span>
        <br />
        <button type="button" class="gy-adm-link" @click="copyLink">
          Copy link
        </button>
      </p>

      <div class="gy-adm-grid">
        <div class="gy-adm-field">
          <label class="gy-adm-label" for="add-email">
            {{ addMode === "invite" ? "Google email" : "Email" }}
          </label>
          <input
            id="add-email"
            v-model.trim="form.email"
            type="email"
            class="gy-adm-input"
            required
            autocomplete="off"
          />
        </div>
        <div class="gy-adm-field">
          <label class="gy-adm-label" for="add-name">
            Name{{ addMode === "invite" ? " (optional)" : "" }}
          </label>
          <input
            id="add-name"
            v-model.trim="form.name"
            class="gy-adm-input"
            :required="addMode === 'create'"
            autocomplete="off"
          />
        </div>
        <div v-if="addMode === 'create'" class="gy-adm-field">
          <label class="gy-adm-label" for="add-password">Password</label>
          <q-input
            id="add-password"
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            outlined
            dense
            hide-bottom-space
            required
            minlength="8"
            autocomplete="new-password"
            class="gy-adm-q-input"
          >
            <template #append>
              <button
                type="button"
                class="gy-adm-eye"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
                @click="showPassword = !showPassword"
              >
                <q-icon
                  :name="showPassword ? 'visibility_off' : 'visibility'"
                  size="22px"
                />
              </button>
            </template>
          </q-input>
        </div>
      </div>

      <div
        v-for="(row, idx) in form.seats"
        :key="idx"
        class="gy-adm-grid people-seat"
      >
        <div class="gy-adm-field">
          <label class="gy-adm-label" :for="`add-seat-${idx}`">Role</label>
          <select
            :id="`add-seat-${idx}`"
            v-model.number="row.packageId"
            class="gy-adm-input"
            required
          >
            <option :value="0" disabled>Choose a role</option>
            <option v-for="seat in seats" :key="seat.id" :value="seat.id">
              {{ seat.name }}{{ seat.isSystem ? "" : " (custom)" }}
            </option>
          </select>
        </div>
        <div class="gy-adm-field">
          <label class="gy-adm-label" :for="`add-dest-${idx}`"
            >Destination</label
          >
          <select
            :id="`add-dest-${idx}`"
            v-model="row.locationId"
            class="gy-adm-input"
            required
            @change="onDestinationChange(row)"
          >
            <option value="" disabled>Choose a destination</option>
            <option v-for="loc in cms.locations" :key="loc.id" :value="loc.id">
              {{ loc.name }}
            </option>
          </select>
        </div>
        <div class="gy-adm-field">
          <label class="gy-adm-label" :for="`add-hotel-${idx}`">
            Hotel{{ seatKinds(row.packageId).hotelOnly ? "" : " (optional)" }}
          </label>
          <select
            :id="`add-hotel-${idx}`"
            v-model="row.hotelId"
            class="gy-adm-input"
            :required="seatKinds(row.packageId).hotelOnly"
            :disabled="!row.locationId"
          >
            <option value="" :disabled="seatKinds(row.packageId).hotelOnly">
              {{
                !row.locationId
                  ? "Choose a destination first"
                  : seatKinds(row.packageId).hotelOnly
                    ? "Choose a hotel"
                    : "Whole destination"
              }}
            </option>
            <option
              v-for="hotel in hotelsIn(row.locationId)"
              :key="hotel.id"
              :value="hotel.id"
            >
              {{ hotel.name }}
            </option>
          </select>
          <p
            v-if="row.locationId && hotelsLoadingFor === row.locationId"
            class="people-hint"
          >
            Loading hotels…
          </p>
          <p
            v-else-if="
              row.locationId &&
              hotelsLoadingFor !== row.locationId &&
              !hotelsIn(row.locationId).length
            "
            class="people-hint"
          >
            No hotels under this destination yet.
          </p>
        </div>
        <div class="gy-adm-field people-seat__remove">
          <button
            v-if="form.seats.length > 1"
            type="button"
            class="gy-adm-link gy-adm-link--danger"
            @click="form.seats.splice(idx, 1)"
          >
            Remove this role
          </button>
        </div>
      </div>

      <p v-if="formError" class="people-error">{{ formError }}</p>

      <template #actions>
        <q-btn flat no-caps type="button" label="Cancel" v-close-popup />
        <q-btn
          flat
          no-caps
          type="button"
          label="+ Add another role"
          @click="addSeatRow"
        />
        <q-btn
          unelevated
          no-caps
          color="primary"
          type="button"
          :loading="saving"
          :label="addMode === 'invite' ? 'Send invite' : 'Create account'"
          @click="submitAdd"
        />
      </template>
    </AdminDialog>
  </q-page>
</template>

<script setup lang="ts">
import "@/css/admin-access.css";
import { onMounted, reactive, ref } from "vue";
import { useQuasar } from "quasar";
import AdminDialog from "@/components/admin/AdminDialog.vue";
import AdminPageHeader from "@/components/admin/AdminPageHeader.vue";
import {
  createAccountViaInvite,
  createInvite,
  fetchHotelsForDestination,
  fetchInvites,
  fetchSeatOptions,
  fetchTeam,
  mapTeamMember,
  resendInvite,
  revokeInvite,
  setTeamMemberStatus,
  type AdminInvite,
  type InviteResult,
  type InviteStatus,
  type SeatAssignment,
  type SeatOption,
  type TeamMember,
  type TeamPackage
} from "@/services/engine/adminAccess";
import { useAuthStore } from "@/stores/auth-store";
import { useCmsStore } from "@/stores/cms-store";
import type { Hotel } from "@/types/greyon";

const auth = useAuthStore();
const cms = useCmsStore();
const $q = useQuasar();

const team = ref<TeamMember[]>([]);
const invites = ref<AdminInvite[]>([]);
const seats = ref<SeatOption[]>([]);
const loading = ref(true);
const busyId = ref<number | null>(null);
const busyInvite = ref<number | null>(null);
const saving = ref(false);
const formError = ref("");
const dialog = ref(false);
const addMode = ref<"invite" | "create">("invite");
const showPassword = ref(false);
const lastLink = ref<{ url: string; email: string; emailSent: boolean } | null>(
  null
);
/** Hotels keyed by destination — filled via GET /admin/hotels?locationId=. */
const hotelsByDestination = ref<Record<string, Hotel[]>>({});
const hotelsLoadingFor = ref("");

type SeatRow = { packageId: number; locationId: string; hotelId: string };
const form = reactive<{
  email: string;
  name: string;
  password: string;
  seats: SeatRow[];
}>({
  email: "",
  name: "",
  password: "",
  seats: [{ packageId: 0, locationId: "", hotelId: "" }]
});

async function load() {
  loading.value = true;
  try {
    const [people, list, seatList] = await Promise.all([
      fetchTeam(),
      fetchInvites(),
      fetchSeatOptions(),
      cms.ensureLocations(true),
      cms.ensureHotels(true)
    ]);
    team.value = people;
    invites.value = list;
    seats.value = seatList;
  } catch (e) {
    $q.notify({
      type: "negative",
      message: e instanceof Error ? e.message : "Could not load people."
    });
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function locationName(id: number | string) {
  return cms.locations.find(l => String(l.id) === String(id))?.name ?? "";
}

function hotelName(id: number | string) {
  const cached = Object.values(hotelsByDestination.value) as Hotel[][];
  for (const list of cached) {
    const hit = list.find(h => String(h.id) === String(id));
    if (hit) return hit.name;
  }
  return cms.hotels.find(h => String(h.id) === String(id))?.name ?? "";
}

function hotelsIn(locationId: string) {
  if (!locationId) return [];
  const keyed = hotelsByDestination.value[locationId];
  if (keyed) return keyed;
  return cms.hotels.filter(h => String(h.locationId) === String(locationId));
}

async function loadHotelsForDestination(locationId: string) {
  if (!locationId) return;
  hotelsLoadingFor.value = locationId;
  try {
    const list = await fetchHotelsForDestination(locationId);
    hotelsByDestination.value = {
      ...hotelsByDestination.value,
      [locationId]: list
    };
  } catch (e) {
    $q.notify({
      type: "negative",
      message:
        e instanceof Error
          ? e.message
          : "Could not load hotels for this destination."
    });
  } finally {
    if (hotelsLoadingFor.value === locationId) hotelsLoadingFor.value = "";
  }
}

function placeLabel(locationIds: number[], hotelIds: number[]) {
  const names = [
    ...locationIds.map(locationName),
    ...hotelIds.map(hotelName)
  ].filter(Boolean);
  return names.join(", ");
}

function seatLine(pkg: TeamPackage) {
  const where = placeLabel(pkg.locationIds, pkg.hotelIds);
  return where ? `${pkg.name} · ${where}` : pkg.name;
}

function inviteSeatLine(pkg: SeatAssignment & { name: string | null }) {
  const where = placeLabel(pkg.locationIds, pkg.hotelIds);
  const name = pkg.name ?? "Removed role";
  return where ? `${name} · ${where}` : name;
}

/**
 * What a seat can be placed on. Custom roles carry both base roles, so they
 * work at a destination or at one hotel. Built-in manager is destination-
 * scoped (hotel optional); hotel desk is hotel-only.
 */
function seatKinds(packageId: number) {
  const roles = seats.value.find(s => s.id === packageId)?.roles ?? [];
  const location = roles.some(r => r.scope === "location");
  const hotel = roles.some(r => r.scope === "hotel");
  return {
    locationOnly: location && !hotel,
    hotelOnly: hotel && !location
  };
}

function onDestinationChange(row: SeatRow) {
  row.hotelId = "";
  void loadHotelsForDestination(row.locationId);
}

function canToggle(person: TeamMember) {
  if (!auth.canDo("users", "edit")) return false;
  if (String(person.id) === String(auth.user?.id)) return false;
  return !person.packages.some(p => p.roleNames.includes("admin"));
}

async function toggleStatus(person: TeamMember) {
  const next = person.status === "active" ? "inactive" : "active";
  busyId.value = person.id;
  try {
    await setTeamMemberStatus(person.id, next);
    person.status = next;
    $q.notify({
      type: "positive",
      message: next === "active" ? "Person activated." : "Person deactivated."
    });
  } catch (e) {
    $q.notify({
      type: "negative",
      message: e instanceof Error ? e.message : "Could not update this person."
    });
  } finally {
    busyId.value = null;
  }
}

function blankForm() {
  form.email = "";
  form.name = "";
  form.password = "";
  form.seats = [{ packageId: 0, locationId: "", hotelId: "" }];
  formError.value = "";
  lastLink.value = null;
  showPassword.value = false;
}

function openAdd() {
  blankForm();
  addMode.value = "invite";
  dialog.value = true;
  void cms.ensureLocations(true);
}

function addSeatRow() {
  form.seats.push({ packageId: 0, locationId: "", hotelId: "" });
}

/**
 * Engine: locationIds = whole destination; hotelIds = only those hotels.
 * A row with a hotel sends that hotel (hotel desk / custom). A manager row
 * without a hotel sends the destination; with an optional hotel it still
 * sends the destination (manager is location-scoped).
 */
function assignments(): SeatAssignment[] {
  return form.seats.map(row => {
    const kinds = seatKinds(row.packageId);
    if (kinds.hotelOnly || (row.hotelId && !kinds.locationOnly)) {
      return {
        packageId: row.packageId,
        locationIds: [],
        hotelIds: [Number(row.hotelId)]
      };
    }
    return {
      packageId: row.packageId,
      locationIds: [Number(row.locationId)],
      hotelIds: row.hotelId ? [Number(row.hotelId)] : []
    };
  });
}

function validateSeats(): string | null {
  if (form.seats.some(s => !s.packageId)) {
    return "Choose a role for every seat.";
  }
  if (form.seats.some(s => !s.locationId)) {
    return "Choose a destination for every role.";
  }
  if (form.seats.some(s => seatKinds(s.packageId).hotelOnly && !s.hotelId)) {
    return "Choose a hotel for every hotel desk role.";
  }
  return null;
}

function showLink(result: InviteResult) {
  lastLink.value = {
    url: result.inviteUrl,
    email: result.invite.email,
    emailSent: result.emailSent
  };
}

async function submitAdd() {
  formError.value = "";
  if (!form.email) {
    formError.value = "Email is required.";
    return;
  }
  if (addMode.value === "create") {
    if (!form.name) {
      formError.value = "Name is required.";
      return;
    }
    if (!form.password || form.password.length < 8) {
      formError.value = "Password must be at least 8 characters.";
      return;
    }
  }
  const seatError = validateSeats();
  if (seatError) {
    formError.value = seatError;
    return;
  }

  saving.value = true;
  try {
    if (addMode.value === "invite") {
      const result = await createInvite({
        email: form.email,
        name: form.name || null,
        packages: assignments()
      });
      showLink(result);
      form.email = "";
      form.name = "";
      form.seats = [{ packageId: 0, locationId: "", hotelId: "" }];
      invites.value = await fetchInvites();
      $q.notify({ type: "positive", message: "Invite created." });
    } else {
      // POST /admin/invites mode=create — same contract as POST /admin/team.
      const created = await createAccountViaInvite({
        name: form.name,
        email: form.email,
        password: form.password,
        packages: assignments()
      });
      const member = mapTeamMember(created.admin);
      team.value = [member, ...team.value.filter(p => p.id !== member.id)];
      dialog.value = false;
      blankForm();
      $q.notify({
        type: "positive",
        message: "Account created — they can sign in at /admin/login now."
      });
    }
  } catch (e) {
    formError.value =
      e instanceof Error
        ? e.message
        : addMode.value === "invite"
          ? "Could not send the invite."
          : "Could not create the account.";
  } finally {
    saving.value = false;
  }
}

async function resend(item: AdminInvite) {
  busyInvite.value = item.id;
  try {
    showLink(await resendInvite(item.id));
    invites.value = await fetchInvites();
    addMode.value = "invite";
    dialog.value = true;
  } catch (e) {
    $q.notify({
      type: "negative",
      message: e instanceof Error ? e.message : "Could not resend the invite."
    });
  } finally {
    busyInvite.value = null;
  }
}

function revoke(item: AdminInvite) {
  $q.dialog({
    title: `Revoke the invite for ${item.email}?`,
    message: "The link stops working straight away.",
    cancel: true,
    persistent: true
  }).onOk(async () => {
    busyInvite.value = item.id;
    try {
      await revokeInvite(item.id);
      invites.value = await fetchInvites();
    } catch (e) {
      $q.notify({
        type: "negative",
        message: e instanceof Error ? e.message : "Could not revoke the invite."
      });
    } finally {
      busyInvite.value = null;
    }
  });
}

async function copyLink() {
  if (!lastLink.value) return;
  try {
    await navigator.clipboard.writeText(lastLink.value.url);
    $q.notify({ type: "positive", message: "Link copied." });
  } catch {
    $q.notify({
      type: "warning",
      message: "Copy failed — select the link and copy it."
    });
  }
}

function statusLabel(status: InviteStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function expiresLabel(item: AdminInvite) {
  if (
    item.status === "accepted" ||
    item.status === "revoked" ||
    !item.expiresAt
  ) {
    return "—";
  }
  const days = Math.round(
    (new Date(item.expiresAt).getTime() - Date.now()) / 86_400_000
  );
  if (days > 1) return `in ${days} days`;
  if (days === 1) return "in 1 day";
  if (days === 0) return "today";
  if (days === -1) return "1 day ago";
  return `${Math.abs(days)} days ago`;
}
</script>

<style scoped>
.people-mode {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem;
  margin: 0 0 1.1rem;
  padding: 0.3rem;
  background: #f4f3ef;
  border: 1px solid rgba(18, 17, 16, 0.08);
}

.people-mode__btn {
  margin: 0;
  padding: 0.65rem 0.75rem;
  border: 0;
  background: transparent;
  color: var(--gy-muted);
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}

.people-mode__btn.is-active {
  background: #fff;
  color: var(--gy-ink);
  box-shadow: 0 1px 0 rgba(18, 17, 16, 0.06);
}

.people-notice {
  margin-bottom: 1rem;
}

.people-seat {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.people-seat__remove {
  display: flex;
  align-items: end;
}

.people-error {
  margin: 0 0 0.9rem;
  color: #8a3b33;
  font-size: 0.88rem;
}

.people-hint {
  margin: 0.35rem 0 0;
  font-size: 0.78rem;
  color: var(--gy-muted);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

.gy-adm-q-input :deep(.q-field__control) {
  min-height: 40px;
  border-radius: 0;
  background: #fff;
}

.gy-adm-q-input :deep(.q-field__native) {
  min-height: 38px;
  padding: 0.45rem 0;
  font-size: 0.92rem;
  color: var(--gy-ink);
}

.gy-adm-eye {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 40px;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 0;
  background: transparent;
  color: var(--gy-ink);
  cursor: pointer;
}

.gy-adm-eye:hover {
  background: rgba(18, 17, 16, 0.04);
}

.gy-adm-eye:focus-visible {
  outline: 2px solid rgba(75, 90, 77, 0.45);
  outline-offset: 1px;
}
</style>
