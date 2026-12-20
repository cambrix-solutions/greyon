/**
 * Remembers an in-flight staff invite across Google OAuth.
 *
 * Applies to every invited seat (Manager, Admin, Hotel admin, custom packages —
 * not Manager alone). Google may finish on the guest callback
 * (`/auth/google/complete`) when the admin redirect URI is missing, or when
 * the Google email does not match the invite (e.g. Gmail +alias). Without this
 * marker the invitee would silently land on the guest "My account" page.
 */

const KEY = "greyon_pending_admin_invite";

export type PendingAdminInvite = {
  token: string;
  email: string;
};

export function setPendingAdminInvite(
  invite: PendingAdminInvite | null | undefined
): void {
  if (typeof sessionStorage === "undefined") return;
  if (!invite?.token) {
    sessionStorage.removeItem(KEY);
    return;
  }
  sessionStorage.setItem(
    KEY,
    JSON.stringify({
      token: invite.token,
      email: invite.email.trim().toLowerCase()
    })
  );
}

export function peekPendingAdminInvite(): PendingAdminInvite | null {
  if (typeof sessionStorage === "undefined") return null;
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PendingAdminInvite;
    if (!parsed?.token || typeof parsed.token !== "string") return null;
    return {
      token: parsed.token,
      email: typeof parsed.email === "string" ? parsed.email : ""
    };
  } catch {
    sessionStorage.removeItem(KEY);
    return null;
  }
}

export function clearPendingAdminInvite(): void {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.removeItem(KEY);
}

/** Engine / SPA error codes for admin Google invite + sign-in. */
export const ADMIN_GOOGLE_ERRORS: Record<string, string> = {
  invite_invalid: "This invite is invalid or has expired. Ask for a new one.",
  google_code: "Google sign-in was cancelled.",
  google_failed: "Google sign-in failed. Please try again.",
  google_unverified: "Your Google email address is not verified.",
  inactive: "This account is not active. Please contact the hotel.",
  invite_email_mismatch:
    "Google signed you in with a different email than the invite. Use the Google account for the invited address (Gmail +aliases usually do not work — ask to be re-invited at the address shown on your Google account).",
  no_invite:
    "This Google account has no Greyon admin access. Ask your admin for an invite.",
  guest_instead_of_invite:
    "Google signed you in as a guest instead of accepting the invite. Use the Google account for the invited email, or ask your admin to re-invite that address."
};

export function adminGoogleErrorMessage(
  code: string | null | undefined
): string {
  if (!code) return "";
  return (
    ADMIN_GOOGLE_ERRORS[code] ?? "Google sign-in did not work for this account."
  );
}
