"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "@/components/admin/admin-design.module.css";
import ui from "@/components/admin/admin-rides.module.css";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
} from "@/components/admin/admin-state";
import { MaterialIcon } from "@/components/admin/material-icon";
import {
  AdminApiError,
  adminCancelRide,
  adminReassignDriver,
  deleteRides,
  getRideDetails,
  listRides,
  type AdminRide,
  type AdminRideDetails,
} from "@/services/admin-content-service";

const rideStatuses = ["pending", "accepted", "ongoing", "completed", "canceled"] as const;
const knownPaymentMethods = ["PIX", "CREDIT_CARD", "CASH"];

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Recife" });
}

function formatMoney(value?: number | null, currency = "BRL") {
  if (value == null || !Number.isFinite(value)) return "Não informado";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
  }).format(Number(value || 0));
}

function getPassengerDisplayName(ride: AdminRide) {
  return ride.rider?.name || "Sem passageiro";
}

function paymentLabel(method?: string | null) {
  const labels: Record<string, string> = { PIX: "Pix", CREDIT_CARD: "Cartão de crédito", CASH: "Dinheiro" };
  return method ? labels[method.toUpperCase()] || method : "Não informado";
}

function mapUrl(origin: string, destination: string) {
  return "https://www.google.com/maps/dir/?" + new URLSearchParams({ api: "1", origin, destination }).toString();
}

function getRideTotalAmount(ride: AdminRide | AdminRideDetails) {
  const fare = ride.fare as
    | { total_amount?: number | null; totalAmount?: number | null }
    | undefined;

  return fare?.total_amount ?? fare?.totalAmount ?? ride.product?.price ?? null;
}

function getRideCurrency(ride: AdminRide | AdminRideDetails) {
  return ride.fare?.currency || "BRL";
}

function getStatusLabel(status?: string | null) {
  switch (status) {
    case "pending":
      return "Pendente";
    case "accepted":
      return "Aceita";
    case "ongoing":
      return "Em andamento";
    case "completed":
      return "Concluída";
    case "canceled":
      return "Cancelada";
    default:
      return status || "-";
  }
}

function getStatusTone(status?: string | null) {
  switch (status) {
    case "completed":
      return "bg-emerald-50 text-emerald-800";
    case "ongoing":
      return "bg-blue-50 text-blue-800";
    case "accepted":
      return "bg-violet-50 text-violet-800";
    case "canceled":
      return "bg-rose-50 text-rose-800";
    default:
      return "bg-amber-50 text-amber-900";
  }
}

function DetailRow({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      <p className="text-[11px] uppercase tracking-[0.18em] text-slate-600">{label}</p>
      <p className="mt-2 text-sm text-[#132238]">{value ?? "—"}</p>
    </div>
  );
}

export default function AdminRidesPage() {
  const [items, setItems] = useState<AdminRide[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyAction, setBusyAction] = useState("");
  const [detailRideId, setDetailRideId] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detail, setDetail] = useState<AdminRideDetails | null>(null);
  const listRequest = useRef(0);
  const detailRequest = useRef(0);
  const actionRef = useRef(false);
  const dialog = useRef<HTMLDialogElement | null>(null);

  const limit = 12;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const load = useCallback(async (options: { silent?: boolean } = {}) => {
    const request = ++listRequest.current;
    if (!options.silent) setLoading(true);
    setError("");
    if (startDate && endDate && startDate > endDate) {
      setError("A data inicial precisa ser igual ou anterior à data final.");
      setLoading(false);
      return;
    }
    try {
      const payload = await listRides({
        statuses: statusFilter === "ALL" ? undefined : [statusFilter],
        page,
        limit,
        query: query.trim() || undefined,
        paymentMethod: paymentFilter === "ALL" ? undefined : paymentFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      if (request !== listRequest.current) return;
      setItems(payload.rides);
      setSummary(payload.summary || {});
      setTotal(payload.total || 0);
      setSelectedIds((selected) => selected.filter((id) => payload.rides.some((ride) => ride.id === id)));
    } catch (loadError) {
      if (request !== listRequest.current) return;
      setError(
        loadError instanceof Error ? loadError.message : "Falha ao carregar corridas.",
      );
    } finally {
      if (request === listRequest.current) setLoading(false);
    }
  }, [page, paymentFilter, query, statusFilter, startDate, endDate]);

  const invalidateList = useCallback(() => { listRequest.current++; }, []);

  useEffect(() => {
    setLoading(true);
    setSelectedIds([]);
    const timeout = window.setTimeout(() => void load(), 300);
    return () => { window.clearTimeout(timeout); invalidateList(); };
  }, [load, invalidateList]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!actionRef.current && !document.hidden) void load({ silent: true });
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [load]);

  useEffect(() => {
    const element = dialog.current;
    if (detailRideId && element && !element.open) element.showModal();
  }, [detailRideId]);

  function closeDetails() {
    if (actionRef.current) return;
    detailRequest.current++;
    dialog.current?.close();
    setDetailRideId("");
    setDetail(null);
    setDetailError("");
    setDetailLoading(false);
  }

  async function handleDelete(ids: string[]) {
    if (!ids.length || actionRef.current) return;
    if (!window.confirm(ids.length === 1 ? "Remover permanentemente este registro de corrida?" : "Remover permanentemente " + ids.length + " registros de corrida?")) return;
    actionRef.current = true;
    setBusyAction("DELETING");

    try {
      await deleteRides(ids);
      if (detailRideId && ids.includes(detailRideId)) {
        setDetailRideId("");
        setDetail(null);
        setDetailError("");
      }
      await load();
    } catch (actionError) {
      setError(
        actionError instanceof Error ? actionError.message : "Falha ao remover corridas.",
      );


    } finally {
      actionRef.current = false;
      setBusyAction("");
    }
  }

  async function handleCancelRide(id: string) {
    if (actionRef.current) return;
    const reason = window.prompt("Motivo do cancelamento:");
    if (reason === null) return;
    actionRef.current = true;
    setBusyAction("CANCELING");
    try {
      await adminCancelRide(id, reason);
      await load();
      setDetailRideId("");
    } catch (err) {
      alert("Erro ao cancelar: " + (err instanceof AdminApiError ? err.message : "Erro desconhecido"));
    } finally {
      actionRef.current = false;
      setBusyAction("");
    }
  }

  async function handleReassignDriver(id: string) {
    if (actionRef.current) return;
    const driverId = window.prompt("Digite o User ID do novo motorista:");
    if (!driverId) return;
    actionRef.current = true;
    setBusyAction("REASSIGNING");
    try {
      await adminReassignDriver(id, driverId);
      await load();
      setDetailRideId("");
      alert("Motorista reatribuído com sucesso!");
    } catch (err) {
      alert("Erro ao reatribuir: " + (err instanceof AdminApiError ? err.message : "Erro desconhecido"));
    } finally {
      actionRef.current = false;
      setBusyAction("");
    }
  }

  function handleExportCSV() {
    if (!items.length) return;

    const headers = ["ID", "Status", "Passageiro", "Motorista", "Valor", "Data", "Pagamento"];
    const rows = items.map((ride) => [
      ride.id,
      getStatusLabel(ride.status),
      getPassengerDisplayName(ride),
      ride.driver?.name || "-",
      getRideTotalAmount(ride) ?? "",
      formatDateTime(ride.requestedAt),
      ride.paymentMethod || "-",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [
        headers.join(","),
        ...rows.map((e) => e.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(",")),
      ].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `corridas_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function handleOpenDetails(rideId: string) {
    const request = ++detailRequest.current;
    setDetailRideId(rideId);
    setDetailLoading(true);
    setDetailError("");
    setDetail(null);

    try {
      const payload = await getRideDetails(rideId);
      if (request === detailRequest.current) setDetail(payload);
    } catch (loadError) {
      if (request !== detailRequest.current) return;
      setDetailError(
        loadError instanceof Error ? loadError.message : "Falha ao carregar detalhes da corrida.",
      );
    } finally {
      if (request === detailRequest.current) setDetailLoading(false);
    }
  }

  const paymentMethods = useMemo(() => {
    const methods = new Set<string>(knownPaymentMethods);
    items.forEach((ride) => {
      if (ride.paymentMethod) methods.add(ride.paymentMethod);
    });
    return Array.from(methods);
  }, [items]);

  const allSelected = items.length > 0 && items.every((ride) => selectedIds.includes(ride.id));

  function toggleSelection(rideId: string) {
    setSelectedIds((currentIds) =>
      currentIds.includes(rideId)
        ? currentIds.filter((id) => id !== rideId)
        : [...currentIds, rideId],
    );
  }

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
      return;
    }

    setSelectedIds(items.map((ride) => ride.id));
  }

  return (
    <div className={ui.page}>
      <header className={ui.hero}>
        <div><p className={ui.kicker}><i /> TMJAPP · GESTÃO DA OPERAÇÃO</p><h1>Corridas</h1>
          <p>Consulte o andamento, o trajeto e os dados de cada corrida.</p></div>
        <button type="button" className={ui.heroAction} onClick={() => void load()} disabled={loading || Boolean(busyAction)}>
          <MaterialIcon name="refresh" /> Atualizar corridas
        </button>
      </header>

      <section className={ui.overview} aria-labelledby="ride-overview">
        <h2 id="ride-overview">Visão por status</h2>
        <p>Contagens da busca e do período. Toque em um status para filtrar a lista.</p>
        <div className={ui.statusGrid}>
          {rideStatuses.map((status) => <button key={status} type="button" className={ui.statusCard}
            aria-pressed={statusFilter === status} disabled={Boolean(busyAction)}
            onClick={() => { setStatusFilter(statusFilter === status ? "ALL" : status); setPage(1); }}>
            <span className={styles.badge + " " + getStatusTone(status)}>{getStatusLabel(status)}</span>
            <strong>{loading || error || typeof summary[status] !== "number" ? "—" : summary[status].toLocaleString("pt-BR")}</strong>
          </button>)}
        </div>
      </section>

      <section className={ui.panel} aria-labelledby="ride-list-title" aria-busy={loading}>
        <div className={ui.listHead}>
          <div><h2 id="ride-list-title">Lista de corridas</h2><p>As solicitações mais recentes aparecem primeiro.</p></div>
          <button type="button" className={styles.secondary} onClick={handleExportCSV} disabled={!items.length || loading || Boolean(error)}>
            <span aria-hidden="true">↓</span> Exportar esta página (CSV)
          </button>
        </div>
        <div className={ui.filters}>
          <label>Buscar corrida<input type="search" value={query} placeholder="ID, pessoa ou endereço"
            onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></label>
          <label>Status<select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
            <option value="ALL">Todos os status</option>
            {rideStatuses.map((status) => <option key={status} value={status}>{getStatusLabel(status)}</option>)}
          </select></label>
          <label>Pagamento<select value={paymentFilter} onChange={(event) => { setPaymentFilter(event.target.value); setPage(1); }}>
            <option value="ALL">Todos os meios</option>
            {paymentMethods.map((method) => <option key={method} value={method}>{paymentLabel(method)}</option>)}
          </select></label>
          <label>Solicitada de<input type="date" value={startDate} max={endDate || undefined}
            onChange={(event) => { setStartDate(event.target.value); setPage(1); }} /></label>
          <label>Até<input type="date" value={endDate} min={startDate || undefined}
            onChange={(event) => { setEndDate(event.target.value); setPage(1); }} /></label>
          <button type="button" className={styles.secondary} disabled={!query && statusFilter === "ALL" && paymentFilter === "ALL" && !startDate && !endDate && page === 1} onClick={() => {
            setQuery(""); setStatusFilter("ALL"); setPaymentFilter("ALL"); setStartDate(""); setEndDate(""); setPage(1);
          }}>Limpar filtros</button>
        </div>

        {error && <div className={ui.feedback}><AdminErrorState light message={error} /></div>}
        {loading && <div className={ui.feedback}><AdminLoadingState light label="Buscando corridas…" /></div>}
        {!loading && !error && !items.length && <div className={ui.feedback}><AdminEmptyState light label="Nenhuma corrida corresponde aos filtros." /></div>}

        {!loading && !error && items.length > 0 && (
          <>
            <div className={ui.selection}>
              <label><input type="checkbox" checked={allSelected} onChange={toggleSelectAll} disabled={Boolean(busyAction)} /> Selecionar página</label>
              <span>{selectedIds.length ? `${selectedIds.length} selecionada(s)` : `${items.length} exibida(s) de ${total.toLocaleString("pt-BR")}`}</span>
              {selectedIds.length > 0 && <button type="button" className={ui.dangerButton} disabled={Boolean(busyAction)} onClick={() => void handleDelete(selectedIds)}>Remover selecionadas</button>}
            </div>
            <div className={ui.tableWrap}>
              <table className={ui.table} role="table">
                <caption className="sr-only">Corridas filtradas</caption>
                <thead role="rowgroup"><tr role="row">
                  <th scope="col" role="columnheader"><span className="sr-only">Selecionar</span></th>
                  <th scope="col" role="columnheader">Corrida e trajeto</th><th scope="col" role="columnheader">Motorista</th>
                  <th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Pagamento</th>
                  <th scope="col" role="columnheader">Ação</th>
                </tr></thead>
                <tbody role="rowgroup">
                {items.map((ride) => {
                  const passenger = getPassengerDisplayName(ride);
                  return <tr key={ride.id} role="row">
                    <td role="cell" className={ui.checkboxCell}>
                      <label><input type="checkbox" checked={selectedIds.includes(ride.id)} disabled={Boolean(busyAction)}
                        onChange={() => toggleSelection(ride.id)} aria-label={`Selecionar corrida de ${passenger}`} /></label>
                    </td>
                    <td role="cell" className={ui.routeCell}>
                      <strong>{passenger}</strong><small>Solicitada em {formatDateTime(ride.requestedAt)}</small>
                      <div className={ui.route}>
                        <span><i />{ride.locations?.pickupAddress || "Origem não informada"}</span>
                        <span><i />{ride.locations?.destinationAddress || "Destino não informado"}</span>
                      </div>
                    </td>
                    <td role="cell" data-label="Motorista"><strong>{ride.driver?.name || "Sem motorista"}</strong>
                      {ride.vehicle?.model && <small>{ride.vehicle.model}</small>}</td>
                    <td role="cell" data-label="Status"><span className={styles.badge + " " + getStatusTone(ride.status)}>{getStatusLabel(ride.status)}</span></td>
                    <td role="cell" data-label="Pagamento"><strong>{formatMoney(getRideTotalAmount(ride), getRideCurrency(ride))}</strong><small>{paymentLabel(ride.paymentMethod)}</small></td>
                    <td role="cell" className={ui.actionsCell}><button type="button" className={styles.detailsLink} disabled={Boolean(busyAction)}
                      onClick={() => void handleOpenDetails(ride.id)} aria-label={`Ver detalhes da corrida de ${passenger}`}>Ver detalhes <span aria-hidden="true">›</span></button></td>
                  </tr>;
                })}
                </tbody>
              </table>
            </div>
          </>
        )}

        <nav className={ui.pager} aria-label="Paginação de corridas">
          <span role="status">Página {page} de {totalPages}</span>
          <div>
            <button type="button" className={styles.secondary} onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1 || loading || Boolean(busyAction)}>Página anterior</button>
            <button type="button" className={styles.secondary} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || loading || Boolean(busyAction)}>Próxima página</button>
          </div>
        </nav>
      </section>
      {detailRideId && (
        <dialog ref={dialog} className={ui.dialog} aria-labelledby="ride-details-title" onCancel={(event) => {
          event.preventDefault();
          if (!actionRef.current) closeDetails();
        }}>
          <header className={ui.dialogHead}>
            <div>
              <h2 id="ride-details-title">Detalhes da corrida</h2>
              <p>{detail?.passenger?.name || "Consulta operacional"} · {detail?.id || detailRideId}</p>
            </div>
            <button type="button" onClick={closeDetails} disabled={Boolean(busyAction)}>Fechar</button>
          </header>
          <div className={ui.dialogBody}>
              {detailError ? <AdminErrorState light message={detailError} /> : null}
              {detailLoading ? (
                <AdminLoadingState light label="Carregando detalhes da corrida..." />
              ) : null}

              {!detailLoading && detail ? (
                <div className="space-y-6">
                  <section className="grid gap-4 xl:grid-cols-4">
                    <DetailRow label="Status atual" value={getStatusLabel(detail.status)} />
                    <DetailRow label="Método de pagamento" value={paymentLabel(detail.paymentMethod)} />
                    <DetailRow label="Solicitada em" value={formatDateTime(detail.requestedAt)} />
                    <DetailRow label="Concluída em" value={formatDateTime(detail.completedAt)} />
                  </section>

                  <section className="grid gap-6 xl:grid-cols-2">
                    <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                      <h3 className="text-lg font-semibold text-[#132238]">Origem e destino</h3>
                      <div className="mt-4 grid gap-3">
                        <DetailRow label="Origem" value={detail.locations?.pickup?.address} />
                        <DetailRow
                          label="Coordenadas origem"
                          value={
                            detail.locations?.pickup?.coordinates
                              ? `${detail.locations.pickup.coordinates.latitude}, ${detail.locations.pickup.coordinates.longitude}`
                              : "-"
                          }
                        />
                        <DetailRow
                          label="Destino"
                          value={detail.locations?.destination?.address}
                        />
                        <DetailRow
                          label="Coordenadas destino"
                          value={
                            detail.locations?.destination?.coordinates
                              ? `${detail.locations.destination.coordinates.latitude}, ${detail.locations.destination.coordinates.longitude}`
                              : "-"
                          }
                        />
                      </div>
                      {detail.locations?.pickup?.address && detail.locations?.destination?.address && (
                        <a href={mapUrl(detail.locations.pickup.address, detail.locations.destination.address)}
                          target="_blank" rel="noreferrer" className={styles.detailsLink}>Abrir trajeto no Google Maps ↗</a>
                      )}
                    </div>

                    <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                      <h3 className="text-lg font-semibold text-[#132238]">Pagamento e rota</h3>
                      <div className="mt-4 grid gap-3">
                        <DetailRow
                          label="Distância"
                          value={
                            detail.route?.distanceKm ? `${detail.route.distanceKm} km` : "-"
                          }
                        />
                        <DetailRow
                          label="Duração"
                          value={
                            detail.route?.durationMin ? `${detail.route.durationMin} min` : "-"
                          }
                        />
                        <DetailRow label="Produto" value={detail.product?.name} />
                        <DetailRow label="Observações" value={detail.notes} />
                      </div>
                    </div>
                    <details className="rounded-xl border border-slate-200 bg-white p-4 xl:col-span-2">
                      <summary>Ações administrativas</summary>
                      <div className="mt-4 space-y-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleReassignDriver(detail.id)}
                            disabled={Boolean(busyAction)}
                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 text-sm font-semibold text-[#132238] transition hover:bg-slate-100 disabled:opacity-50"
                          >
                            Trocar Motorista
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelRide(detail.id)}
                            disabled={Boolean(busyAction)}
                            className="w-full rounded-2xl bg-rose-50 py-3 text-sm font-semibold text-rose-800 transition hover:brightness-110 disabled:opacity-50"
                          >
                            Cancelar Corrida
                          </button>
                          <button type="button" className={ui.dangerButton} disabled={Boolean(busyAction)} onClick={() => void handleDelete([detail.id])}>Remover registro</button>
                        </div>
                      </div>
                    </details>
                  </section>
                  <section className="grid gap-6 xl:grid-cols-2">
                    <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                      <h3 className="text-lg font-semibold text-[#132238]">Passageiro</h3>
                      <div className="mt-4 grid gap-3">
                        <DetailRow label="Nome" value={detail.passenger?.name} />
                        <DetailRow label="ID" value={detail.passenger?.id} />
                        <DetailRow label="E-mail" value={detail.passenger?.email} />
                        <DetailRow label="Telefone" value={detail.passenger?.phone} />
                        <DetailRow label="Status" value={detail.passenger?.authStatus} />
                      </div>
                    </div>

                    <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                      <h3 className="text-lg font-semibold text-[#132238]">Motorista</h3>
                      <div className="mt-4 grid gap-3">
                        <DetailRow label="Nome" value={detail.driver?.name} />
                        <DetailRow label="ID" value={detail.driver?.id} />
                        <DetailRow label="E-mail" value={detail.driver?.email} />
                        <DetailRow label="Telefone" value={detail.driver?.phone} />
                        <DetailRow label="Status" value={detail.driver?.authStatus} />
                        <DetailRow label="Avaliação" value={detail.driver?.rating ?? "-"} />
                      </div>
                    </div>
                  </section>

                  <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                    <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold text-[#132238]">Linha do tempo</h3>
                        <span className="text-sm text-slate-600">
                          {detail.timeline?.length || 0} eventos
                        </span>
                      </div>
                      <div className="mt-5 space-y-3">
                        {(detail.timeline || []).map((item) => (
                          <div
                            key={item.key}
                            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-8 w-8 items-center justify-center rounded-full ${
                                  item.done
                                    ? "bg-emerald-50 text-emerald-800"
                                    : "bg-slate-50 text-slate-600"
                                }`}
                              >
                                <MaterialIcon
                                  name={item.done ? "check" : "expand_more"}
                                  className="h-4 w-4"
                                />
                              </span>
                              <div>
                                <p className="text-sm font-medium text-[#132238]">{item.label}</p>
                                <p className="text-xs text-slate-600">{item.key}</p>
                              </div>
                            </div>
                            <p className="text-sm text-slate-700">{formatDateTime(item.at)}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                      <h3 className="text-lg font-semibold text-[#132238]">Valores</h3>
                      <div className="mt-4 grid gap-3">
                        <DetailRow
                          label="Total"
                          value={formatMoney(getRideTotalAmount(detail), getRideCurrency(detail))}
                        />
                        <DetailRow
                          label="Base"
                          value={formatMoney(
                            detail.fare?.breakdown?.baseFare,
                            detail.fare?.currency || "BRL",
                          )}
                        />
                        <DetailRow
                          label="Distância"
                          value={formatMoney(
                            detail.fare?.breakdown?.distanceFee,
                            detail.fare?.currency || "BRL",
                          )}
                        />
                        <DetailRow
                          label="Tempo"
                          value={formatMoney(
                            detail.fare?.breakdown?.timeFee,
                            detail.fare?.currency || "BRL",
                          )}
                        />
                        <DetailRow
                          label="Serviço"
                          value={formatMoney(
                            detail.fare?.breakdown?.serviceFee,
                            detail.fare?.currency || "BRL",
                          )}
                        />
                      </div>
                    </div>
                  </section>

                </div>
              ) : null}
          </div>
        </dialog>
      )}
    </div>
  );
}
