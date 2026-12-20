import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { DriverInvitePanel } from "@/components/admin/driver-invite-panel";

export default function AdminDriverInvitePage() {
  return (
    <AdminPageShell title="Mala Direta" description="Revise e confirme um convite individual para o app Motorista.">
      <DriverInvitePanel />
    </AdminPageShell>
  );
}
