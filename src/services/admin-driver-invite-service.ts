import { AdminApiError, fetchAdminJson } from "@/services/admin-content-service";
import type { DriverInviteApi, InviteReview } from "@/lib/driver-invite-flow";

const driverPath = "/admin/registration/driver";

export const driverInviteApi: DriverInviteApi = {
  async mode() {
    try {
      const { data } = await fetchAdminJson<{
        data: { role: string; mode: "invite_only" | "open" | "paused" };
      }>(driverPath);
      return data?.role === "driver" ? data.mode : "unavailable";
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 404) return "unavailable";
      throw error;
    }
  },
  async issue() {
    const { data } = await fetchAdminJson<{ data: { codes: string[]; expiresAt: string } }>(
      driverPath + "/invites",
      { method: "POST", body: JSON.stringify({ quantity: 1 }) },
    );
    return data;
  },
  async review(draft) {
    const { data } = await fetchAdminJson<{ data: InviteReview }>(driverPath + "/invite-email/preview", {
      method: "POST",
      body: JSON.stringify(draft),
    });
    return data;
  },
  async send(draft, reviewToken) {
    const { data } = await fetchAdminJson<{ data: { status: "sent"; sentAt: string } }>(
      driverPath + "/invite-email/send",
      { method: "POST", body: JSON.stringify({ ...draft, reviewToken }) },
    );
    return data;
  },
};
