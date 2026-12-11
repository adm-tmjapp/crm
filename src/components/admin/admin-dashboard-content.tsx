"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MaterialIcon } from "@/components/admin/material-icon";
import {
  approvePendingDocument,
  approvePendingVehicle,
  loadAdminDashboardData,
  rejectPendingDocument,
  rejectPendingVehicle,
  type DashboardData,
  type DashboardDispatchMetrics
} from "@/services/admin-dashboard-service";
import { listDriverWithdrawals, listPayments, listRides, listSupportTickets } from "@/services/admin-content-service";
import styles from "./admin-dashboard.module.css";

const periods = [
  { key: "weekly", label: "7 dias" },
  { key: "biweekly", label: "14 dias" },
  { key: "monthly", label: "30 dias" }
] as const;
type Period = (typeof periods)[number]["key"];
type Decision = "approve" | "reject";
type QueueKind = "document" | "vehicle";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const number = new Intl.NumberFormat("pt-BR");
const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Recife" });
const clock = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Recife" });

function dateLabel(value: string, formatter: Intl.DateTimeFormat) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? null : formatter.format(date);
}

const shortcuts = [
  { label: "Corridas", href: "/admin/corridas", icon: "directions_car" },
  { label: "Pagamentos", href: "/admin/pagamentos", icon: "account_balance_wallet" },
  { label: "Saques", href: "/admin/saques-motoristas", icon: "payments" },
  { label: "Tipos de viagem", href: "/admin/produtos", icon: "local_taxi" },
  { label: "Tarifas", href: "/admin/tarifas", icon: "settings" },
  { label: "Auditoria", href: "/admin/auditoria", icon: "fact_check" }
];

function Arrow() {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 12h15m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function RevenueChart({ data }: { data: DashboardData }) {
  const series = data.revenueSeries;
  const hasRevenue = series.some((point) => point.value !== 0);
  return (
    <section className={styles.panel} aria-labelledby="tmj-revenue-title">
      <div className={styles.sectionHeading}>
        <div><p className={styles.eyebrow}>Desempenho</p><h2 id="tmj-revenue-title">Receita das corridas</h2><p>Valor das corridas concluídas no período, não o saldo recebido.</p></div>
        {data.stats.completedRides > 0 && <div className={styles.ticket}><span>Valor médio</span><strong>{money.format(data.stats.averageRideValue)}</strong></div>}
      </div>
      {!hasRevenue ? <p className={styles.empty}>Sem receita registrada neste período.</p> : (
        <>
          <div className={styles.chart} style={{ gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))` }} aria-hidden="true">
            {series.map((point, index) => {
              const max = Math.max(...series.map(({ value }) => Math.abs(value)), 1);
              return (
                <div className={styles.barGroup} key={`${point.label}-${index}`} title={`${point.label}: ${money.format(point.value)}`}>
                  <div className={styles.barTrack}><div className={point.value < 0 ? styles.negativeBar : styles.bar} style={{ height: `${Math.max(2, Math.abs(point.value) / max * 100)}%` }} /></div>
                  <span>{point.label}</span>
                </div>
              );
            })}
          </div>
          <details className={styles.chartDetails}>
            <summary>Ver valores do gráfico</summary>
            <dl>{series.map((point, index) => <div key={`${point.label}-${index}`}><dt>{point.label}</dt><dd>{money.format(point.value)}</dd></div>)}</dl>
          </details>
        </>
      )}
    </section>
  );
}

const percentage = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

function displayRate(value: number | null) {
  return value == null ? "Sem amostra" : percentage.format(value / 100);
}

function displayDuration(seconds: number | null) {
  if (seconds == null) return "Sem amostra";
  if (seconds < 60) return number.format(seconds) + " s";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return number.format(minutes) + " min " + (seconds % 60) + " s";
  return number.format(Math.floor(minutes / 60)) + " h " + (minutes % 60) + " min";
}

function DispatchPanel({ metrics }: { metrics: DashboardDispatchMetrics | null }) {
  const dispatch = metrics?.dispatch;
  const supply = metrics?.supply;
  return (
    <div className={styles.overview}>
      <section className={styles.panel} aria-labelledby="tmj-dispatch-title">
        <div className={styles.sectionHeading}>
          <div><p className={styles.eyebrow}>Qualidade do despacho</p><h2 id="tmj-dispatch-title">Aceite e cancelamento</h2>
            <p>Considera as corridas enviadas a motoristas pela primeira vez no período.</p></div>
        </div>
        {!dispatch ? <p className={styles.empty}>Indicadores de despacho indisponíveis nesta consulta.</p> : (
          <div className={styles.dispatchGrid}>
            <div><span>Corridas despachadas</span><strong>{number.format(dispatch.dispatched)}</strong></div>
            <div><span>Taxa de aceite</span><strong>{displayRate(dispatch.acceptanceRate)}</strong><small>{number.format(dispatch.accepted)} com aceite registrado</small></div>
            <div><span>Taxa de cancelamento</span><strong>{displayRate(dispatch.cancellationRate)}</strong><small>{number.format(dispatch.canceled)} canceladas até a consulta</small></div>
            <div><span>Tempo até o aceite</span><strong>{displayDuration(dispatch.p50Seconds)}</strong><small>{dispatch.p90Seconds == null ? "Nenhum aceite com horário válido" : "Mediana · 90% em até " + displayDuration(dispatch.p90Seconds)}</small></div>
          </div>
        )}
      </section>
      <section className={styles.panel} aria-labelledby="tmj-supply-title">
        <div className={styles.sectionHeading}>
          <div><p className={styles.eyebrow}>Oferta agora</p><h2 id="tmj-supply-title">Motoristas online</h2><p>Não acompanha o filtro de períodos.</p></div>
        </div>
        {!supply ? <p className={styles.empty}>Disponibilidade não confirmada nesta consulta.</p> : (
          <>
            <strong className={styles.attentionCount}>{number.format(supply.online)}</strong>
            <p className={styles.metricNote}>Contas ativas que se marcaram disponíveis e enviaram localização nos últimos {displayDuration(supply.freshnessSeconds)}. Não garante que estejam livres para uma corrida.</p>
            {supply.regionsConfigured ? (
              <dl className={styles.regionList}>
                {supply.byRegion.map((region) => <div key={region.id}><dt>{region.label}</dt><dd>{number.format(region.online)}</dd></div>)}
                {supply.unmapped !== null && supply.unmapped > 0 && <div><dt>Fora das áreas configuradas</dt><dd>{number.format(supply.unmapped)}</dd></div>}
              </dl>
            ) : <p className={styles.empty}>Total geral. Áreas de operação ainda não configuradas.</p>}
          </>
        )}
      </section>
    </div>
  );
}

type Operations = {
  pending: number | null;
  ongoing: number | null;
  tickets: number | null;
  withdrawals: number | null;
  failedPayments: number | null;
};

function available(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

async function loadOperations(): Promise<Operations> {
  const [rides, support, withdrawals, payments] = await Promise.allSettled([
    listRides({ page: 1, limit: 1 }),
    listSupportTickets({ status: "OPEN", page: 1, limit: 1 }),
    listDriverWithdrawals({ status: "REQUESTED", page: 1, limit: 1 }),
    listPayments({ status: "FAILED", page: 1, limit: 1 })
  ]);
  return {
    pending: rides.status === "fulfilled" ? available(rides.value.summary?.pending) : null,
    ongoing: rides.status === "fulfilled" ? available(rides.value.summary?.ongoing) : null,
    tickets: support.status === "fulfilled" ? available(support.value.total) : null,
    withdrawals: withdrawals.status === "fulfilled" ? available(withdrawals.value.total) : null,
    failedPayments: payments.status === "fulfilled" ? available(payments.value.total) : null
  };
}

function OperationsPanel({ data, loading, approvals }: { data: Operations | null; loading: boolean; approvals: number | null }) {
  const cards = [
    { label: "Aguardando aceite", value: data?.pending, icon: "directions_car", href: "/admin/corridas" },
    { label: "Corridas em curso", value: data?.ongoing, icon: "local_taxi", href: "/admin/corridas" },
    { label: "Tickets novos", value: data?.tickets, icon: "chat", href: "/admin/suporte" },
    { label: "Saques a revisar", value: data?.withdrawals, icon: "payments", href: "/admin/saques-motoristas" },
    { label: "Pagamentos com falha", value: data?.failedPayments, icon: "account_balance_wallet", href: "/admin/pagamentos" },
    { label: "Aprovações pendentes", value: approvals, icon: "fact_check", href: "/admin/documentos" }
  ];
  return (
    <section className={styles.operations} aria-labelledby="tmj-operations-title" aria-busy={loading}>
      <div className={styles.sectionHeading}>
        <div>
          <p className={styles.eyebrow}>Central de operação</p>
          <h2 id="tmj-operations-title">Operação agora</h2>
          <p>Situação das filas na última consulta. O filtro de dias não muda estes números.</p>
        </div>
        <Link className={styles.link} href="/admin/seguranca">Ver incidentes <Arrow /></Link>
      </div>
      <div className={styles.operationsGrid}>
        {cards.map(({ label, value, icon, href }) => (
          <Link key={label} href={href} className={styles.operationCard}>
            <span className={styles.metricLabel}><MaterialIcon name={icon} />{label}</span>
            {value == null ? <span className={styles.metricNote}>{loading ? "Atualizando…" : "Indisponível"}</span> : <strong>{number.format(value)}</strong>}
          </Link>
        ))}
      </div>
    </section>
  );
}

type QueueItem = { id: string; name: string; detail: string };

function ReviewQueue({ title, kind, href, items, busy, decide }: {
  title: string; kind: QueueKind; href: string; items: QueueItem[]; busy: boolean;
  decide: (kind: QueueKind, item: QueueItem, action: Decision) => void;
}) {
  return (
    <section className={styles.panel} aria-labelledby={`tmj-queue-${kind}`}>
      <div className={styles.sectionHeading}>
        <div><h2 id={`tmj-queue-${kind}`}>{title}</h2><p>Até 5 pendências recentes</p></div>
        <Link className={styles.link} href={href}>Ver fila <Arrow /></Link>
      </div>
      {items.length === 0 ? <p className={styles.empty}>Nenhum item pendente nesta fila.</p> : (
        <ul className={styles.queue}>
          {items.map((item) => (
            <li key={item.id}>
              <span className={styles.queueIcon}><MaterialIcon name={kind === "document" ? "fact_check" : "directions_car"} /></span>
              <div className={styles.queueName}><strong>{item.name}</strong><span>{item.detail}</span></div>
              <div className={styles.queueActions}>
                <button type="button" disabled={busy} aria-label={`Aprovar pendência de ${item.name}`} title="Aprovar pendência"
                  onClick={() => decide(kind, item, "approve")}><MaterialIcon name="check" /></button>
                <button type="button" disabled={busy} aria-label={`Rejeitar pendência de ${item.name}`} title="Rejeitar pendência"
                  onClick={() => decide(kind, item, "reject")}><MaterialIcon name="close" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AdminDashboardContent() {
  const [period, setPeriod] = useState<Period>("monthly");
  const [snapshot, setSnapshot] = useState<{ period: Period; data: DashboardData } | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ success: boolean; text: string } | null>(null);
  const [working, setWorking] = useState(false);
  const requestId = useRef(0);
  const actionPending = useRef(false);
  const [operations, setOperations] = useState<Operations | null>(null);
  const [operationsLoading, setOperationsLoading] = useState(true);
  const operationsId = useRef(0);

  const refreshOperations = useCallback(async () => {
    const id = ++operationsId.current;
    setOperationsLoading(true);
    const result = await loadOperations();
    if (id === operationsId.current) {
      setOperations(result);
      setOperationsLoading(false);
    }
  }, []);

  const invalidateOperations = useCallback(() => { operationsId.current++; }, []);
  useEffect(() => {
    void refreshOperations();
    return invalidateOperations;
  }, [refreshOperations, invalidateOperations]);

  const refresh = useCallback(async (next: Period) => {
    const id = ++requestId.current;
    setLoading(true);
    setFailure(false);
    try {
      const result = await loadAdminDashboardData(next);
      if (requestId.current === id) setSnapshot({ period: next, data: result });
    } catch {
      if (requestId.current === id) setFailure(true);
    } finally {
      if (requestId.current === id) setLoading(false);
    }
  }, []);

  const invalidatePeriod = useCallback(() => { requestId.current++; }, []);
  useEffect(() => {
    void refresh(period);
    return invalidatePeriod;
  }, [period, refresh, invalidatePeriod]);

  async function decide(kind: QueueKind, item: QueueItem, action: Decision) {
    if (actionPending.current || loading || failure) return;
    const method = kind === "document"
      ? action === "approve" ? approvePendingDocument : rejectPendingDocument
      : action === "approve" ? approvePendingVehicle : rejectPendingVehicle;
    const verb = action === "approve" ? "Aprovar" : "Rejeitar";
    if (!window.confirm(`${verb} a pendência de ${item.name}?`)) return;
    actionPending.current = true;
    setWorking(true);
    setActionNotice(null);
    try {
      await method(item.id);
      setActionNotice({ success: true, text: action === "approve" ? "Pendência aprovada." : "Pendência rejeitada." });
      await refresh(period);
    } catch {
      setActionNotice({ success: false, text: "Não foi possível concluir a decisão. Confira a fila antes de tentar novamente." });
    } finally {
      actionPending.current = false;
      setWorking(false);
    }
  }

  const data = snapshot?.period === period ? snapshot.data : null;
  const start = data && dateLabel(data.period.startDate, shortDate);
  const end = data && dateLabel(data.period.endDate, shortDate);
  const updated = data && dateLabel(data.updatedAt, clock);
  const count = data?.stats.pendingApprovals;
  const metrics = data && [
    { label: "Receita em corridas", value: money.format(data.stats.totalRevenue), note: "No período", icon: "payments", href: "/admin/pagamentos" },
    { label: "Corridas concluídas", value: number.format(data.stats.completedRides), note: "No período", icon: "directions_car", href: "/admin/corridas" },
    { label: "Motoristas ativos", value: number.format(data.stats.activeDrivers), note: "Contas ativas, não online", icon: "person", href: "/admin/motoristas" },
    { label: "Passageiros cadastrados", value: number.format(data.stats.totalPassengers), note: `${number.format(data.stats.newPassengers)} novos no período`, icon: "groups", href: "/admin/passageiros" }
  ];

  return (
    <div className={styles.dashboard}>
      <header className={styles.hero}>
        <div>
          <p className={styles.heroEyebrow}><span /> TMJAPP · PAINEL DE OPERAÇÕES</p>
          <h1>Visão geral da operação</h1>
          <p>Desempenho das corridas, atividade da plataforma e filas que precisam de atenção.</p>
        </div>
        <Link className={styles.heroLink} href="/admin/corridas">Acompanhar corridas <Arrow /></Link>
      </header>
      <OperationsPanel data={operations} loading={operationsLoading || (loading && !snapshot)} approvals={snapshot?.data.stats.pendingApprovals ?? null} />

      <div className={styles.toolbar}>
        <div className={styles.periods} role="group" aria-label="Período dos indicadores">
          {periods.map(({ key, label }) => (
            <button type="button" key={key} aria-pressed={period === key} disabled={working}
              onClick={() => { if (period !== key) { setActionNotice(null); setPeriod(key); } }}>{label}</button>
          ))}
        </div>
        <div className={styles.update}>
          <p role="status">{loading ? "Atualizando indicadores…" : failure ? "Dados não atualizados" : start && end ? `${start} a ${end}${updated ? ` · Atualizado às ${updated}` : ""}` : "Período selecionado"}</p>
          <button type="button" className={styles.secondary} disabled={loading || working || operationsLoading} onClick={() => { void refresh(period); void refreshOperations(); }}>
            <MaterialIcon name="refresh" /> Atualizar
          </button>
        </div>
      </div>

      {failure && <p role="alert" className={styles.alert}>Não foi possível atualizar o painel. {data ? "Os dados exibidos são da última atualização." : "Tente atualizar novamente."}</p>}
      {actionNotice && <p role={actionNotice.success ? "status" : "alert"} className={actionNotice.success ? styles.success : styles.alert}>{actionNotice.text}</p>}
      {!data && loading && <p className={styles.empty} role="status">Carregando indicadores e pendências…</p>}

      {data && metrics && (
        <>
          <section className={styles.metrics} aria-label="Indicadores da operação">
            {metrics.map((metric) => (
              <Link key={metric.href} href={metric.href} className={styles.metric}>
                <span className={styles.metricLabel}><MaterialIcon name={metric.icon} />{metric.label}</span>
                <strong>{metric.value}</strong>
                <span className={styles.metricNote}>{metric.note}</span>
              </Link>
            ))}
          </section>

          <DispatchPanel metrics={data.dispatchMetrics} />

          <div className={styles.overview}>
            <RevenueChart data={data} />
            <section className={styles.attention} aria-labelledby="tmj-attention-title">
              <p className={styles.eyebrow}>Fila operacional</p>
              <h2 id="tmj-attention-title">Precisa de atenção</h2>
              <strong className={styles.attentionCount}>{number.format(count ?? 0)}</strong>
              <p>{count === 1 ? "Pendência de aprovação" : "Pendências de aprovação"}</p>
              <div className={styles.attentionLinks}>
                <Link href="/admin/documentos">Documentos <Arrow /></Link>
                <Link href="/admin/veiculos">Veículos <Arrow /></Link>
              </div>
            </section>
          </div>

          <div className={styles.review}>
            <ReviewQueue kind="document" title="Documentos pendentes" href="/admin/documentos"
              items={data.pendingDrivers.map((item) => ({ id: item.id, name: item.name, detail: item.documents.join(" · ") }))}
              busy={loading || failure || working} decide={decide} />
            <ReviewQueue kind="vehicle" title="Veículos pendentes" href="/admin/veiculos"
              items={data.pendingVehicles.map((item) => ({ id: item.id, name: item.name, detail: item.details }))}
              busy={loading || failure || working} decide={decide} />
          </div>
        </>
      )}

      <section className={styles.panel} aria-labelledby="tmj-shortcuts-title">
        <div className={styles.sectionHeading}><div><h2 id="tmj-shortcuts-title">Acesso rápido</h2></div></div>
        <div className={styles.shortcuts}>
          {shortcuts.map(({ label, href, icon }) => <Link key={href} href={href}><MaterialIcon name={icon} /><span>{label}</span><Arrow /></Link>)}
        </div>
      </section>
    </div>
  );
}
