<template>
  <q-page class="auth-complete">
    <p class="gy-eyebrow">Greyon</p>
    <h1 class="gy-display">{{ title }}</h1>
    <p class="auth-complete__msg">{{ message }}</p>
    <router-link v-if="failed" to="/sign-in" class="gy-btn"
      >Back to sign in</router-link
    >
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { consumeAuthRedirect } from "@/helpers/authRedirect";
import {
  clearPendingAdminInvite,
  peekPendingAdminInvite
} from "@/helpers/pendingAdminInvite";
import { useAuthStore } from "@/stores/auth-store";
import { useCustomerStore } from "@/stores/customer-store";
import { hasStaffRole, resolveAdminHome } from "@/utils/adminHome";

const customer = useCustomerStore();
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const title = ref("Signing you in…");
const message = ref("Finishing Google sign-in.");
const failed = ref(false);

onMounted(async () => {
  auth.hydrate();
  if (auth.isAuthenticated && hasStaffRole(auth)) {
    clearPendingAdminInvite();
    void router.replace(resolveAdminHome(auth));
    return;
  }

  const ticket =
    typeof route.query.ticket === "string" ? route.query.ticket : "";
  if (!ticket) {
    title.value = "Sign-in incomplete";
    message.value = "Missing Google ticket. Please try again.";
    failed.value = true;
    return;
  }
  const result = await customer.completeGoogle(ticket);
  if (!result.ok) {
    title.value = "Sign-in failed";
    message.value = result.message;
    failed.value = true;
    return;
  }

  // Any staff invite in flight (every role/seat) but Google finished on the
  // *guest* callback — do not silently keep a guest session on "My account".
  const pending = peekPendingAdminInvite();
  if (pending?.token) {
    const signedIn = (customer.user?.email ?? "").trim().toLowerCase();
    const invited = pending.email.trim().toLowerCase();
    const mismatch =
      invited !== "" && signedIn !== "" && invited !== signedIn
        ? "invite_email_mismatch"
        : "guest_instead_of_invite";

    await customer.logout();
    // Keep the token so accept-invite can retry; clear only after success.
    void router.replace({
      path: "/admin/accept-invite",
      query: { token: pending.token, error: mismatch }
    });
    return;
  }

  void router.replace(consumeAuthRedirect("/account"));
});
</script>

<style scoped>
.auth-complete {
  min-height: 60vh;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.65rem;
  padding: 4rem 1.25rem;
  text-align: center;
  background: var(--gy-sand);
}

.auth-complete h1 {
  margin: 0;
  font-size: var(--gy-text-display);
}

.auth-complete__msg {
  margin: 0 0 0.75rem;
  color: var(--gy-forest);
  max-width: 28rem;
}
</style>
