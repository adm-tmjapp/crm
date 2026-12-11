"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AdminPeopleDirectory } from "@/components/admin/admin-people-directory";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import {
  AdminErrorState,
  AdminLoadingState
} from "@/components/admin/admin-state";
import { MaterialIcon } from "@/components/admin/material-icon";
import {
  getPassengerDetails,
  type AdminPassengerDetails
} from "@/services/admin-content-service";

const statusLabels: Record<string, string> = {
  ACTIVE: "Ativo",
  BLOCKED: "Bloqueado",
  PENDING_EMAIL: "Pendente de e-mail",
  PENDING_PHONE: "Pendente de telefone",
  PENDING: "Pendente"
};

function labelForStatus(value?: string | null) {
  if (!value) return "Não informado";
  return statusLabels[value] || value.replaceAll("_", " ");
}

function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function formatCurrency(value?: number | null) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
}

export default function AdminPassengersPage() {
  const [selectedPassenger, setSelectedPassenger] = useState<AdminPassengerDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const openRequest = useRef(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const detailRegion = useRef<HTMLDivElement | null>(null);
  const detailMode = detailsLoading || Boolean(detailsError || selectedPassenger);

  useEffect(() => {
    if (detailMode) detailRegion.current?.focus();
  }, [detailMode]);

  async function handleOpenDetails(userId: string) {
    if (openRequest.current) return;
    openRequest.current = true;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDetailsLoading(true);
    setDetailsError("");
    try {
      setSelectedPassenger(await getPassengerDetails(userId));
    } catch {
      setDetailsError("Não foi possível carregar o perfil deste passageiro. Volte à lista e tente novamente.");
    } finally {
      openRequest.current = false;
      setDetailsLoading(false);
    }
  }

  function close() {
    if (openRequest.current) return;
    setSelectedPassenger(null);
    setDetailsError("");
    requestAnimationFrame(() => previousFocus.current?.focus());
  }

  return (
    <>
      <div hidden={detailMode}><AdminPeopleDirectory role="passenger" onOpen={id => void handleOpenDetails(id)} /></div>
      {detailMode && (
        <div ref={detailRegion} tabIndex={-1}>
          <AdminPageShell variant="operational" title="Perfil do passageiro"
            description="Consulte o cadastro e o histórico de atendimento.">
            <PassengerDetailsPanel details={selectedPassenger} loading={detailsLoading} error={detailsError} onClose={close} />
          </AdminPageShell>
        </div>
      )}
    </>
  );
}

function PassengerDetailsPanel({
  details,
  loading,
  error,
  onClose
}: {
  details: AdminPassengerDetails | null;
  loading: boolean;
  error: string;
  onClose: () => void;
}) {
  return (
    <div className="min-h-[60vh]">
      <section className="w-full rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <div className="flex border-b border-slate-200 pb-4">
          <button type="button" onClick={onClose} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" aria-label="Voltar para passageiros">← Voltar para Passageiros</button>
        </div>

        {loading ? <div className="py-16"><AdminLoadingState light label="Carregando detalhes do passageiro..." /></div> : null}
        {error ? <div className="py-8"><AdminErrorState light message={error} /></div> : null}
        {details ? <PassengerDetailsContent details={details} /> : null}
      </section>
    </div>
  );
}

function PassengerDetailsContent({ details }: { details: AdminPassengerDetails }) {
  const [activeTab, setActiveTab] = useState<"overview" | "trips" | "payments" | "support" | "security">("overview");
  const address = details.user.address?.formattedAddress || [
    details.user.address?.street,
    details.user.address?.number,
    details.user.address?.city,
    details.user.address?.state,
    details.user.address?.zipCode
  ].filter(Boolean).join(", ");

  return (
    <div className="mt-6 grid gap-6">
      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h3 className="text-xl font-semibold text-[#132238]">{details.user.name || "Passageiro sem nome"}</h3>
          <div className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
            <p><span className="text-slate-600">E-mail:</span> {details.user.email || "-"}</p>
            <p><span className="text-slate-600">Telefone:</span> {details.user.phone || "-"}</p>
            <p><span className="text-slate-600">CPF:</span> {details.user.cpfMasked || "Não disponível"}</p>
            <p><span className="text-slate-600">Cadastro:</span> {formatDate(details.user.createdAt)}</p>
          </div>
        </div>
        <div className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
          <p><span className="text-slate-600">Status:</span> {labelForStatus(details.user.authStatus)}</p>
          <p><span className="text-slate-600">E-mail verificado:</span> {details.user.emailVerified ? "Sim" : "Não"}</p>
          <p><span className="text-slate-600">Telefone verificado:</span> {details.user.phoneVerified ? "Sim" : "Não"}</p>
          <p><span className="text-slate-600">Última atividade:</span> {formatDate(details.summary.lastActivityAt)}</p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 2xl:grid-cols-6">
        <SummaryCard label="Total de corridas" value={details.summary.totalRides || 0} icon="route" />
        <SummaryCard label="Corridas concluídas" value={details.summary.completedRides || 0} icon="check_circle" />
        <SummaryCard label="Corridas canceladas" value={details.summary.canceledRides || 0} icon="cancel" />
        <SummaryCard label="Corrida ativa" value={details.summary.activeRides || 0} icon="directions_car" />
        <SummaryCard label="Total gasto" value={formatCurrency(details.summary.totalSpent)} icon="payments" />
        <SummaryCard label="Tickets abertos" value={details.summary.openSupportTickets || 0} icon="support_agent" />
      </div>

      <nav className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2" aria-label="Seções do passageiro">
        {([
          ["overview", "Visão geral", "dashboard"],
          ["trips", "Corridas", "route"],
          ["payments", "Pagamentos", "payments"],
          ["support", "Suporte", "support_agent"],
          ["security", "Segurança", "security"]
        ] as const).map(([tab, label, icon]) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`flex min-w-max items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition ${activeTab === tab ? "bg-[#C4146B] text-white" : "text-slate-600 hover:bg-slate-50 hover:text-[#132238]"}`}
          >
            <MaterialIcon name={icon} className="h-4 w-4" />
            {label}
          </button>
        ))}
      </nav>

      {activeTab === "overview" ? (
        <>
      <DetailSection title="Endereço cadastrado" icon="location_on">
        {address || "Nenhum endereço cadastrado."}
      </DetailSection>
        </>
      ) : null}

      {activeTab === "overview" || activeTab === "trips" ? (
      <DetailSection title="Corridas recentes" icon="route">
        {details.recentRides.length ? <div className="grid gap-3">{details.recentRides.map((ride) => (
          <div key={ride.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium text-[#132238]">{labelForStatus(ride.status)}</span><span className="text-sm text-slate-600">{formatDate(ride.requestedAt)}</span></div>
            <p className="mt-2 text-sm text-slate-700">{ride.origin || "Origem não informada"} → {ride.destination || "Destino não informado"}</p>
            <p className="mt-2 text-xs text-slate-600">Motorista: {ride.driver?.name || "Não informado"} · Pagamento: {ride.paymentMethod || "-"} · {formatCurrency(ride.amount)}</p>
          </div>
        ))}</div> : <EmptyDetails label="Nenhuma corrida encontrada para este passageiro." />}
      </DetailSection>
      ) : null}

      {activeTab === "payments" || activeTab === "support" ? (
      <div className="grid gap-6">
        {activeTab === "payments" ? (
        <DetailSection title="Pagamentos" icon="payments">
          {details.payments.length ? <div className="grid gap-2">{details.payments.map((payment) => <div key={`${payment.source}-${payment.id}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"><div className="flex justify-between gap-2 text-[#132238]"><span>{formatCurrency(payment.amount)}</span><span>{labelForStatus(payment.status)}</span></div><p className="mt-1 text-xs text-slate-600">{payment.method || "-"} · {payment.provider || "-"} · {formatDate(payment.createdAt)}</p></div>)}</div> : <EmptyDetails label="Nenhum pagamento encontrado." />}
        </DetailSection>
        ) : null}
        {activeTab === "support" ? (
        <DetailSection title="Suporte" icon="support_agent">
          {details.supportTickets.length ? <div className="grid gap-2">{details.supportTickets.map((ticket) => <div key={ticket.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"><div className="flex justify-between gap-2 text-[#132238]"><span>{ticket.subject || ticket.issueCode || "Solicitação"}</span><span>{labelForStatus(ticket.status)}</span></div><p className="mt-1 text-xs text-slate-700">{ticket.message || "Sem descrição."}</p><p className="mt-1 text-xs text-slate-600">{formatDate(ticket.createdAt)}</p></div>)}</div> : <EmptyDetails label="Nenhum ticket de suporte encontrado." />}
        </DetailSection>
        ) : null}
      </div>
      ) : null}

      {activeTab === "security" ? (
      <div className="grid gap-6 lg:grid-cols-2">
        <DetailSection title="Alertas de segurança" icon="security"><AuditList items={details.securityAlerts} emptyLabel="Nenhum alerta de segurança encontrado." /></DetailSection>
        <DetailSection title="Histórico administrativo" icon="history"><AuditList items={details.auditHistory} emptyLabel="Nenhum evento administrativo encontrado." /></DetailSection>
      </div>
      ) : null}
    </div>
  );
}

function SummaryCard({ label, value, icon }: { label: string; value: string | number; icon: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="flex items-center justify-between text-slate-600"><span className="text-xs uppercase tracking-[0.08em]">{label}</span><MaterialIcon name={icon} className="h-5 w-5" /></div><p className="mt-3 text-2xl font-semibold text-[#132238]">{value}</p></div>;
}

function DetailSection({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="mb-4 flex items-center gap-2 text-base font-semibold text-[#132238]"><MaterialIcon name={icon} className="h-5 w-5 text-[#a41159]" />{title}</h3>{children}</section>;
}

function EmptyDetails({ label }: { label: string }) {
  return <p className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-slate-600">{label}</p>;
}

function AuditList({ items, emptyLabel }: { items: AdminPassengerDetails["auditHistory"]; emptyLabel: string }) {
  return items.length ? <div className="grid gap-2">{items.map((item) => <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"><p className="font-medium text-[#132238]">{item.action || "Evento"}</p><p className="mt-1 text-xs text-slate-600">{item.targetType || "-"} · {formatDate(item.createdAt)}</p></div>)}</div> : <EmptyDetails label={emptyLabel} />;
}
