"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import styles from "@/components/admin/admin-design.module.css";
import { MaterialIcon } from "@/components/admin/material-icon";
import {
  AdminApiError,
  blockUser,
  getDriverDetails,
  listUsers,
  resetDriverOnboarding,
  unblockUser,
  type AdminDriverDetails,
  type AdminUser
} from "@/services/admin-content-service";

const onboardingStepLabels: Record<string, string> = {
  profilePhoto: "Foto de perfil",
  email: "Verificação de e-mail",
  phone: "Verificação de telefone",
  documents: "CNH",
  criminalRecord: "Antecedentes criminais",
  vehicle: "Cadastro do veículo",
  vehiclePhotos: "Fotos do veículo"
};

const statusLabels: Record<string, string> = {
  APPROVED: "Aprovado",
  ACTIVE: "Ativo",
  BLOCKED: "Bloqueado",
  COMPLETED: "Concluído",
  PENDING: "Pendente",
  PENDING_EMAIL: "E-mail pendente",
  REJECTED: "Rejeitado",
  UNDER_REVIEW: "Em análise",
  INACTIVE: "Inativo"
};

function labelForStatus(status?: string | null) {
  return statusLabels[String(status || "PENDING").toUpperCase()] || status || "Pendente";
}

function statusTone(status?: string | null) {
  switch (String(status || "PENDING").toUpperCase()) {
    case "ACTIVE":
    case "APPROVED":
    case "COMPLETED":
      return styles.good;
    case "BLOCKED":
    case "REJECTED":
      return styles.danger;
    case "INACTIVE":
      return styles.neutral;
    default:
      return styles.pending;
  }
}

function formatDate(value?: string | null) {
  return value ? new Date(value).toLocaleString("pt-BR") : "-";
}

const securityEventLabels: Record<string, string> = {
  PASSWORD_RESET_REQUESTED: "Solicitou recuperação de senha",
  PASSWORD_RESET_CODE_GENERATED: "Código de recuperação gerado",
  PASSWORD_RESET_EMAIL_SENT: "Código enviado por e-mail",
  PASSWORD_RESET_EMAIL_FAILED: "Falha no envio do código",
  PASSWORD_RESET_CODE_INVALID: "Código informado inválido",
  PASSWORD_RESET_CODE_EXPIRED: "Código informado expirado",
  PASSWORD_RESET_CODE_VERIFIED: "Código validado",
  PASSWORD_RESET_COMPLETED: "Senha redefinida com sucesso"
};

function securityEventLabel(action?: string | null) {
  return securityEventLabels[String(action || "")] || action || "Evento de segurança";
}

export default function AdminDriversPage() {
  const [items, setItems] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [authStatusFilter, setAuthStatusFilter] = useState("ALL");
  const [onboardingFilter, setOnboardingFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [selectedDriver, setSelectedDriver] = useState<AdminDriverDetails | null>(null);
  const [listTotal, setListTotal] = useState<number | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const payload = await listUsers({ role: "driver", page: 1, limit: 100 });
      setItems(payload.users || []);
      setListTotal(payload.total ?? null);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Falha ao carregar motoristas."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function removeUserFromList(userId: string) {
    setItems((currentItems) => currentItems.filter((item) => item.id !== userId));
  }

  async function handleBlock(userId: string) {
    setBusyId(userId);
    try {
      await blockUser(userId);
      setSelectedDriver(null);
      await load();
    } catch (actionError) {
      setError(
        actionError instanceof Error ? actionError.message : "Falha ao bloquear motorista."
      );
    } finally {
      setBusyId("");
    }
  }

  async function handleUnblock(userId: string) {
    setBusyId(userId);
    try {
      await unblockUser(userId);
      setSelectedDriver(null);
      await load();
    } catch (actionError) {
      if (actionError instanceof AdminApiError && actionError.status === 404) {
        removeUserFromList(userId);
        setSelectedDriver(null);
        setError(
          `${actionError.message} O registro foi removido da lista local porque não existe mais na base atual.`
        );
        return;
      }
      setError(
        actionError instanceof Error ? actionError.message : "Falha ao desbloquear motorista."
      );
    } finally {
      setBusyId("");
    }
  }

  async function handleResetOnboarding(userId: string) {
    setBusyId(`reset-${userId}`);
    try {
      await resetDriverOnboarding(userId);
      setSelectedDriver(null);
      await load();
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Falha ao resetar onboarding do motorista."
      );
    } finally {
      setBusyId("");
    }
  }

  async function handleOpenDetails(userId: string) {
    setDetailsLoading(true);
    setDetailsError("");
    setSelectedDriver(null);
    try {
      setSelectedDriver(await getDriverDetails(userId));
    } catch (detailsLoadError) {
      setDetailsError(
        detailsLoadError instanceof Error
          ? detailsLoadError.message
          : "Falha ao carregar detalhes do motorista."
      );
    } finally {
      setDetailsLoading(false);
    }
  }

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

      const matchesOnboarding =
        onboardingFilter === "ALL"
          ? true
          : (item.onboardingStatus || "PENDING") === onboardingFilter;

      return matchesQuery && matchesAuthStatus && matchesOnboarding;
    });
  }, [authStatusFilter, items, onboardingFilter, query]);

  const operations = [
    { label: "Na lista", value: items.length, icon: "groups" },
    { label: "Ativos", value: items.filter((item) => item.authStatus === "ACTIVE").length, icon: "check" },
    { label: "Em análise", value: items.filter((item) => item.onboardingStatus === "UNDER_REVIEW").length, icon: "fact_check" },
    { label: "Cadastro pendente", value: items.filter((item) => !item.onboardingStatus || item.onboardingStatus === "PENDING").length, icon: "person_pin" }
  ];

  function closeDetails() {
    setSelectedDriver(null);
    setDetailsError("");
    setError("");
  }

  if (detailsLoading || detailsError || selectedDriver) {
    return (
      <div className={styles.page}>
        <button type="button" className={styles.secondary} onClick={closeDetails} disabled={detailsLoading}>Voltar para Motoristas</button>
        {detailsLoading && <p role="status" className={styles.notice}>Carregando detalhes do motorista…</p>}
        {(detailsError || error) && <p role="alert" className={styles.error}>{detailsError || error}</p>}
        {selectedDriver && <DriverDetailsPanel details={selectedDriver} busy={Boolean(busyId)}
          onAccountChange={() => {
            const blocked = selectedDriver.user.authStatus === "BLOCKED";
            const name = selectedDriver.user.name || "este motorista";
            if (!busyId && window.confirm(blocked ? `Desbloquear ${name}?` : `Bloquear a conta de ${name}?`)) {
              void (blocked ? handleUnblock(selectedDriver.user.id) : handleBlock(selectedDriver.user.id));
            }
          }}
          onReset={() => {
            const name = selectedDriver.user.name || "este motorista";
            if (!busyId && window.confirm(`Resetar o cadastro de ${name} e reabrir as etapas de onboarding?`)) {
              void handleResetOnboarding(selectedDriver.user.id);
            }
          }}
        />}
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <p className={styles.eyebrow}>Gestão operacional</p>
          <h1>Motoristas</h1>
          <p className={styles.description}>Acompanhe cadastros e pendências em um só lugar.</p>
        </div>
        <Link className={styles.primary} href="/admin/documentos">Revisar cadastros <span aria-hidden="true">→</span></Link>
      </div>

      {error && <div role="alert" className={styles.error}>{error} <button type="button" className={styles.secondary} onClick={() => void load()}>Tentar novamente</button></div>}
      {loading ? <p role="status" className={styles.notice}>Carregando motoristas…</p> : (
        <>
          {(!error || items.length > 0) && <div className={styles.metrics} aria-label="Resumo da lista">
            {operations.map((metric) => <div className={styles.metric} key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong><MaterialIcon name={metric.icon} className={styles.metricIcon} /></div>)}
          </div>}

          <section className={styles.panel} aria-labelledby="drivers-list-title">
            <div className={styles.panelHeading}><h2 id="drivers-list-title">Lista de motoristas</h2><p>Consulte o status da conta e a etapa do cadastro.</p></div>
            <div className={styles.filters}>
              <label>Buscar motorista<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome, e-mail ou telefone" /></label>
              <label>Status<select value={authStatusFilter} onChange={(event) => setAuthStatusFilter(event.target.value)}>
                <option value="ALL">Todos</option><option value="ACTIVE">Ativos</option><option value="PENDING">Pendentes</option><option value="PENDING_EMAIL">E-mail pendente</option><option value="UNDER_REVIEW">Em análise</option><option value="BLOCKED">Bloqueados</option><option value="INACTIVE">Inativos</option>
              </select></label>
              <label>Onboarding<select value={onboardingFilter} onChange={(event) => setOnboardingFilter(event.target.value)}>
                <option value="ALL">Todos</option><option value="COMPLETED">Completo</option><option value="UNDER_REVIEW">Em análise</option><option value="PENDING">Pendente</option>
              </select></label>
              <button type="button" className={styles.secondary} onClick={() => { setQuery(""); setAuthStatusFilter("ALL"); setOnboardingFilter("ALL"); }}>Limpar</button>
            </div>
            {filteredItems.length === 0 ? <p className={styles.notice}>{error ? "A lista não está disponível." : "Nenhum motorista encontrado."}</p> : (
              <div className={styles.tableWrap}>
                <table className={styles.driverTable} role="table">
                  <caption className="sr-only">Tabela operacional de motoristas</caption>
                  <thead role="rowgroup"><tr role="row">
                    <th scope="col" role="columnheader">Motorista</th><th scope="col" role="columnheader">Status da conta</th><th scope="col" role="columnheader">Onboarding</th><th scope="col" role="columnheader">Cadastro</th><th scope="col" role="columnheader">Ações</th>
                  </tr></thead>
                  <tbody role="rowgroup">
                    {filteredItems.map((item) => {
                      const name = item.name || "Motorista sem nome";
                      const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
                      return <tr key={item.id} role="row">
                        <td role="cell"><div className={styles.driver}><span aria-hidden="true" className={styles.avatar}>{initials}</span><div><strong>{name}</strong><small>{item.email || item.phone || "Sem contato"}</small></div></div></td>
                        <td role="cell" data-label="Status da conta"><span className={`${styles.badge} ${statusTone(item.authStatus)}`}>{labelForStatus(item.authStatus)}</span></td>
                        <td role="cell" data-label="Onboarding">{labelForStatus(item.onboardingStatus)}</td>
                        <td role="cell" data-label="Cadastro">{item.createdAt ? new Date(item.createdAt).toLocaleDateString("pt-BR") : "—"}</td>
                        <td role="cell"><button type="button" aria-label={`Detalhes de ${name}`} onClick={() => void handleOpenDetails(item.id)} className={styles.detailsLink}>Detalhes <span aria-hidden="true">›</span></button></td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className={styles.tableFooter} aria-live="polite">Exibindo {filteredItems.length} de {items.length} motoristas carregados{listTotal !== null && listTotal > items.length ? ` · ${listTotal} na base` : ""}</p>
          </section>
        </>
      )}
    </div>
  );
}

function DriverDetailsPanel({
  details,
  busy,
  onAccountChange,
  onReset
}: {
  details: AdminDriverDetails;
  busy: boolean;
  onAccountChange: () => void;
  onReset: () => void;
}) {
  const onboarding = details.onboardingStatus;
  const steps = Object.entries(onboarding?.steps || {});
  const completedSteps = steps.filter(([, step]) => step.completed).length;
  const totalSteps = steps.length;
  const currentStep =
    steps.find(([, step]) => !step.completed)?.[0] || "-";
  const onboardingLabel = onboarding?.isCompleted
    ? "COMPLETED"
    : onboarding?.isUnderReview
      ? "UNDER_REVIEW"
      : "PENDING";

  return (
    <div className="min-h-[60vh]">
      <div className="w-full max-w-6xl rounded-[28px] border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 p-5 md:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#a41159]">
              Detalhes do motorista
            </p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              {details.user.name || "Motorista sem nome"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {details.user.email || details.user.phone || "Sem contato"}
            </p>
          </div>
          <div className={styles.sensitiveActions}>
            <button type="button" className={styles.secondary} onClick={onAccountChange} disabled={busy}>
              {details.user.authStatus === "BLOCKED" ? "Desbloquear" : "Bloquear"}
            </button>
            <button type="button" className={styles.secondary} onClick={onReset} disabled={busy}>Resetar onboarding</button>
          </div>
        </div>

        <div className="grid gap-4 border-b border-slate-200 p-6 md:grid-cols-4 md:p-8">
          <SummaryCard label="Conta" value={labelForStatus(details.user.authStatus)} />
          <SummaryCard label="Onboarding" value={labelForStatus(onboardingLabel)} />
          <SummaryCard
            label="Progresso"
            value={totalSteps ? `${completedSteps} de ${totalSteps} etapas` : "Sem dados"}
          />
          <SummaryCard
            label="Próxima etapa"
            value={onboardingStepLabels[currentStep] || currentStep}
          />
        </div>

        {onboarding?.blockingReasons?.length ? (
          <div className="mx-6 mt-6 rounded-2xl border border-amber-400/20 bg-amber-50 p-4 md:mx-8">
            <p className="text-sm font-semibold text-amber-900">Pendências para ficar online</p>
            <p className="mt-1 text-xs text-amber-900">
              A conta pode estar ativa, mas o motorista só fica online após resolver estas etapas.
            </p>
            <ul className="mt-3 grid gap-2 text-sm text-amber-900 md:grid-cols-2">
              {onboarding.blockingReasons.map((reason) => <li key={reason}>• {reason}</li>)}
            </ul>
          </div>
        ) : null}

        <div className="grid gap-6 p-6 md:grid-cols-[1.1fr_0.9fr] md:p-8">
          <section>
            <SectionTitle title="Linha do tempo do onboarding" />
            <div className="mt-4 space-y-3">
              {steps.map(([key, step]) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4"
                >
                  <div className="flex items-center gap-3">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm ${step.completed ? "bg-emerald-100 text-emerald-800" : step.underReview ? "bg-amber-100 text-amber-900" : "bg-red-100 text-red-800"}`}>
                      {step.completed ? "✓" : step.underReview ? "…" : "!"}
                    </span>
                    <span className="text-sm font-medium text-slate-900">
                      {onboardingStepLabels[key] || key}
                    </span>
                  </div>
                  <span className="text-xs text-slate-600">
                    {step.completed ? "Concluído" : step.underReview ? "Em análise" : "Pendente"}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <SectionTitle title="Dados do cadastro" />
            <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm">
              <InfoRow label="Telefone" value={details.user.phone} />
              <InfoRow label="CPF" value={details.user.cpf} />
              <InfoRow label="E-mail verificado" value={details.user.emailVerified ? "Sim" : "Não"} />
              <InfoRow label="Telefone verificado" value={details.user.phoneVerified ? "Sim" : "Não"} />
              <InfoRow label="Cadastro" value={formatDate(details.user.createdAt)} />
              <InfoRow label="Última atualização" value={formatDate(details.user.updatedAt)} />
            </div>
          </section>

          <section className="md:col-span-2">
            <SectionTitle title="Segurança e recuperação de acesso" />
            <p className="mt-1 text-xs text-slate-600">
              Histórico seguro das tentativas de recuperação. Senhas, códigos e tokens nunca são exibidos.
            </p>
            <div className="mt-4 space-y-3">
              {details.securityEvents?.length ? details.securityEvents.map((event) => {
                const eventDetails = event.details || {};
                const outcome = eventDetails.outcome ? String(eventDetails.outcome) : "";
                const provider = eventDetails.provider ? String(eventDetails.provider) : "";
                const retryable = eventDetails.retryable === true ? "Pode tentar novamente" : "";
                return (
                  <div key={event.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-900">{securityEventLabel(event.action)}</p>
                        <p className="mt-1 text-xs text-slate-600">{formatDate(event.createdAt)}</p>
                      </div>
                      <span className="rounded-lg bg-[#1f2d4b] px-2.5 py-1 text-xs text-[#9bb0d1]">
                        {eventDetails.channel ? String(eventDetails.channel) : "AUTENTICAÇÃO"}
                      </span>
                    </div>
                    {(outcome || provider || retryable) ? (
                      <p className="mt-3 text-xs text-slate-600">
                        {[outcome, provider, retryable].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}
                  </div>
                );
              }) : <EmptyDetail text="Nenhuma tentativa de recuperação registrada." />}
            </div>
          </section>

          <section>
            <SectionTitle title={`Documentos (${details.documents.length})`} />
            <div className="mt-4 space-y-3">
              {details.documents.length ? details.documents.map((document) => (
                <div key={document.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-900">{document.type}{document.side ? ` · ${document.side}` : ""}</p>
                      <p className="mt-1 text-xs text-slate-600">Enviado em {formatDate(document.createdAt)}</p>
                    </div>
                    <span className="rounded-lg bg-[#1f2d4b] px-2.5 py-1 text-xs text-[#9bb0d1]">{labelForStatus(document.status)}</span>
                  </div>
                  {document.rejectionReason ? <p className="mt-3 text-xs text-red-800">Motivo: {document.rejectionReason}</p> : null}
                </div>
              )) : <EmptyDetail text="Nenhum documento enviado." />}
            </div>
          </section>

          <section>
            <SectionTitle title={`Veículos (${details.vehicles.length})`} />
            <div className="mt-4 space-y-3">
              {details.vehicles.length ? details.vehicles.map((vehicle) => (
                <div key={vehicle.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-900">{vehicle.manufacturer} {vehicle.modelName}</p>
                      <p className="mt-1 text-sm text-slate-600">{vehicle.vehiclePlate || "Sem placa"} · {vehicle.color || "Cor não informada"}</p>
                    </div>
                    <span className="rounded-lg bg-[#3c1228] px-2.5 py-1 text-xs text-[#a41159]">{labelForStatus(vehicle.status)}</span>
                  </div>
                  <p className="mt-3 text-xs text-slate-600">Documentação: {labelForStatus(vehicle.documentationStatus)} · Fotos: {vehicle.photos?.length || 0}</p>
                  {vehicle.photos?.some((photo) => photo.rejectionReason) ? <p className="mt-2 text-xs text-red-800">Há fotos rejeitadas que precisam de novo envio.</p> : null}
                </div>
              )) : <EmptyDetail text="Nenhum veículo cadastrado." />}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs uppercase tracking-[0.08em] text-slate-600">{label}</p><p className="mt-2 text-sm font-semibold text-slate-900">{value}</p></div>;
}

function SectionTitle({ title }: { title: string }) {
  return <h3 className="text-base font-semibold text-slate-900">{title}</h3>;
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return <div className="flex items-center justify-between gap-4 border-b border-white/5 pb-3 last:border-0 last:pb-0"><span className="text-slate-600">{label}</span><span className="text-right text-slate-900">{value || "-"}</span></div>;
}

function EmptyDetail({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-600">{text}</div>;
}
