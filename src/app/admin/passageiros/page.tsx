"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import styles from "@/components/admin/admin-design.module.css";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState
} from "@/components/admin/admin-state";
import { MaterialIcon } from "@/components/admin/material-icon";
import {
  getPassengerDetails,
  listUsers,
  type AdminPassengerDetails,
  type AdminUser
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
  const [items, setItems] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [authStatusFilter, setAuthStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPassenger, setSelectedPassenger] = useState<AdminPassengerDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");

      try {
        const payload = await listUsers({ role: "passenger", page: 1, limit: 100 });
        setItems(payload.users || []);
      } catch (loadError) {
        setError(
          loadError instanceof Error ? loadError.message : "Falha ao carregar passageiros."
        );
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return items.filter((item) => {
      const matchesQuery = !normalizedQuery
        ? true
        : [item.name, item.email, item.phone]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(normalizedQuery));

      const matchesAuthStatus =
        authStatusFilter === "ALL" ? true : item.authStatus === authStatusFilter;

      return matchesQuery && matchesAuthStatus;
    });
  }, [authStatusFilter, items, query]);

  async function handleOpenDetails(passenger: AdminUser) {
    setDetailsLoading(true);
    setDetailsError("");
    setSelectedPassenger(null);

    try {
      setSelectedPassenger(await getPassengerDetails(passenger.id));
    } catch (loadError) {
      setDetailsError(
        loadError instanceof Error ? loadError.message : "Falha ao carregar detalhes do passageiro."
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  if (detailsLoading || detailsError || selectedPassenger) {
    return (
      <AdminPageShell variant="operational"
        title="Detalhes do passageiro"
        description="Visão completa para atendimento, segurança e acompanhamento operacional."
      >
        <PassengerDetailsPanel
          details={selectedPassenger}
          loading={detailsLoading}
          error={detailsError}
          onClose={() => {
            setSelectedPassenger(null);
            setDetailsError("");
          }}
        />
      </AdminPageShell>
    );
  }

  return (
    <AdminPageShell variant="operational"
      title="Passageiros"
      description="Consulte cadastros, histórico de viagens e dados de atendimento."
    >
      {error ? <AdminErrorState light message={error} /> : null}
      {loading ? <AdminLoadingState light label="Carregando passageiros..." /> : null}

      {!loading ? (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr_auto]">
            <label className="block">
              <span className="mb-2 block text-[12px] font-medium uppercase tracking-[0.08em] text-slate-600">
                Buscar passageiro
              </span>
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Nome, email ou telefone"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[14px] text-[#132238] outline-none placeholder:text-slate-500"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-[12px] font-medium uppercase tracking-[0.08em] text-slate-600">
                Status
              </span>
              <select
                value={authStatusFilter}
                onChange={(event) => setAuthStatusFilter(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[14px] text-[#132238] outline-none"
              >
                <option value="ALL">Todos</option>
                <option value="ACTIVE">Ativos</option>
                <option value="PENDING_EMAIL">Pendente de email</option>
                <option value="PENDING_PHONE">Pendente de telefone</option>
                <option value="BLOCKED">Bloqueados</option>
              </select>
            </label>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setAuthStatusFilter("ALL");
                }}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-[#132238] transition hover:bg-slate-50"
              >
                Limpar
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px] text-slate-600">
            <span>
              Exibindo <span className="text-[#132238]">{filteredItems.length}</span> de{" "}
              <span className="text-[#132238]">{items.length}</span> passageiros carregados
            </span>
            {query ? (
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-blue-800">
                Busca: {query}
              </span>
            ) : null}
          </div>
        </section>
      ) : null}

      {!loading && !items.length ? (
        <AdminEmptyState light label="Nenhum passageiro encontrado." />
      ) : null}

      {!loading && items.length && !filteredItems.length ? (
        <AdminEmptyState light label="Nenhum passageiro desta lista corresponde aos filtros." />
      ) : null}

      {!loading && filteredItems.length ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className={styles.tableWrap}>
            <table className={styles.driverTable} role="table">
              <caption className="sr-only">Lista operacional de passageiros</caption>
              <thead role="rowgroup" className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-[0.08em] text-slate-600">
                <tr role="row">
                  <th scope="col" role="columnheader" className="px-5 py-4 font-medium">Passageiro</th>
                  <th scope="col" role="columnheader" className="px-5 py-4 font-medium">Contato</th>
                  <th scope="col" role="columnheader" className="px-5 py-4 font-medium">Status</th>
                  <th scope="col" role="columnheader" className="px-5 py-4 font-medium">Cadastro</th>
                  <th scope="col" role="columnheader" className="px-5 py-4 text-right font-medium">Ação</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="divide-y divide-slate-200">
                {filteredItems.map((item) => (
                  <tr role="row" key={item.id} className="transition hover:bg-slate-50">
                    <td role="cell" className="px-5 py-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-800">
                          <MaterialIcon name="person" className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 break-all">
                          <p className="truncate font-medium text-[#132238]">{item.name || "Passageiro sem nome"}</p>
                          <p className="truncate text-xs text-slate-600">ID: {item.id}</p>
                        </div>
                      </div>
                    </td>
                    <td role="cell" data-label="Contato" className="px-5 py-4 text-sm text-slate-700">
                      <p>{item.email || "E-mail não informado"}</p>
                      <p className="mt-1 text-xs text-slate-600">{item.phone || "Telefone não informado"}</p>
                    </td>
                    <td role="cell" data-label="Status" className="px-5 py-4">
                      <span className={styles.badge + " " + (item.authStatus === "ACTIVE" ? styles.good : item.authStatus === "BLOCKED" ? styles.danger : styles.pending)}>
                        {labelForStatus(item.authStatus)}
                      </span>
                    </td>
                    <td role="cell" data-label="Cadastro" className="px-5 py-4 text-sm text-slate-600">
                      {item.createdAt ? new Date(item.createdAt).toLocaleDateString("pt-BR") : "-"}
                    </td>
                    <td role="cell" className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenDetails(item)}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-[#a41159] transition hover:bg-[#C4146B] hover:text-[#132238]"
                      >
                        Detalhes <span aria-hidden="true">›</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

    </AdminPageShell>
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
      <section className="w-full rounded-[28px] border border-slate-200 bg-white p-5 shadow-2xl md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#a41159]">Atendimento CRM · Passageiros</p>
            <h2 className="mt-1 text-2xl font-semibold text-[#132238]">Detalhes do passageiro</h2>
            <p className="mt-1 text-sm text-slate-600">Visão consolidada para suporte, segurança e acompanhamento operacional.</p>
          </div>
          <button type="button" onClick={onClose} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" aria-label="Voltar para passageiros"><MaterialIcon name="arrow_back" className="h-5 w-5" />Voltar</button>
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <SummaryCard label="Total de corridas" value={details.summary.totalRides || 0} icon="route" />
        <SummaryCard label="Corridas concluídas" value={details.summary.completedRides || 0} icon="check_circle" />
        <SummaryCard label="Corridas canceladas" value={details.summary.canceledRides || 0} icon="cancel" />
        <SummaryCard label="Corrida ativa" value={details.summary.activeRides || 0} icon="directions_car" />
        <SummaryCard label="Total gasto" value={formatCurrency(details.summary.totalSpent)} icon="payments" />
        <SummaryCard label="Tickets abertos" value={details.summary.openSupportTickets || 0} icon="support_agent" />
      </div>

      <nav className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50 p-2" aria-label="Seções do passageiro">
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
