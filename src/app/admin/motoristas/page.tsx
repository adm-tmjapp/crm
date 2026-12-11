"use client";

import { useEffect, useRef, useState } from "react";
import { AdminPeopleDirectory } from "@/components/admin/admin-people-directory";
import people from "@/components/admin/admin-people.module.css";
import styles from "@/components/admin/admin-design.module.css";
import { MaterialIcon } from "@/components/admin/material-icon";
import {
  AdminApiError,
  blockUser,
  getDriverDetails,
  resetDriverOnboarding,
  unblockUser,
  type AdminDriverDetails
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
  const [revision, setRevision] = useState(0);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<AdminDriverDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const openRequest = useRef(false);
  const writing = useRef(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const detailHeading = useRef<HTMLHeadingElement | null>(null);
  const detailMode = detailsLoading || Boolean(detailsError || selectedDriver);

  useEffect(() => {
    if (detailMode) detailHeading.current?.focus();
  }, [detailMode]);

  function closeDetails() {
    if (detailsLoading || writing.current) return;
    setSelectedDriver(null);
    setDetailsError("");
    setActionError("");
    requestAnimationFrame(() => previousFocus.current?.focus());
  }

  async function handleOpenDetails(userId: string) {
    if (openRequest.current) return;
    openRequest.current = true;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setNotice("");
    setDetailsLoading(true);
    setDetailsError("");
    setActionError("");
    try {
      setSelectedDriver(await getDriverDetails(userId));
    } catch {
      setDetailsError("Não foi possível carregar o perfil deste motorista. Volte à lista e tente novamente.");
    } finally {
      openRequest.current = false;
      setDetailsLoading(false);
    }
  }

  async function runAccountAction(action: "block" | "unblock" | "reset") {
    if (writing.current || !selectedDriver) return;
    const { id, name } = selectedDriver.user;
    const person = name || "este motorista";
    const prompts = { block: `Bloquear a conta de ${person}?`, unblock: `Desbloquear ${person}?`, reset: `Reabrir as etapas do cadastro de ${person}?` };
    if (!window.confirm(prompts[action])) return;
    writing.current = true;
    setBusy(true);
    setActionError("");
    try {
      if (action === "block") await blockUser(id);
      if (action === "unblock") await unblockUser(id);
      if (action === "reset") await resetDriverOnboarding(id);
      setRevision(v => v + 1);
      setNotice(action === "block" ? "Conta bloqueada." : action === "unblock" ? "Conta desbloqueada." : "Etapas do cadastro reabertas.");
      setSelectedDriver(null);
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 404) {
        setRevision(v => v + 1);
        setNotice("O cadastro não foi encontrado. A lista foi atualizada.");
        setSelectedDriver(null);
      } else {
        setActionError("Não foi possível confirmar a ação. Confira o perfil antes de tentar novamente.");
      }
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <div hidden={detailMode}>
        {notice && <p role="status" className={styles.notice}>{notice}</p>}
        <AdminPeopleDirectory role="driver" revision={revision} onOpen={id => void handleOpenDetails(id)} />
      </div>
      {detailMode && (
        <div className={styles.page}>
          <button type="button" className={styles.secondary} onClick={closeDetails} disabled={detailsLoading || busy}>Voltar para Motoristas</button>
          <h1 ref={detailHeading} tabIndex={-1} className="sr-only">Perfil do motorista</h1>
          {detailsLoading && <p role="status" className={styles.notice}>Carregando perfil do motorista…</p>}
          {(detailsError || actionError) && <p role="alert" className={styles.error}>{detailsError || actionError}</p>}
          {selectedDriver && <DriverDetailsPanel details={selectedDriver} busy={busy}
            onAccountChange={() => void runAccountAction(selectedDriver.user.authStatus === "BLOCKED" ? "unblock" : "block")}
            onReset={() => void runAccountAction("reset")} />}
        </div>
      )}
    </>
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
          <details className={people.recordActions}>
            <summary>Gerenciar acesso</summary>
            <div className={styles.sensitiveActions}>
            <button type="button" className={styles.secondary} onClick={onAccountChange} disabled={busy}>
              {details.user.authStatus === "BLOCKED" ? "Desbloquear" : "Bloquear"}
            </button>
            <button type="button" className={styles.secondary} onClick={onReset} disabled={busy}>Reabrir cadastro</button>
            </div>
          </details>
        </div>

        <div className="grid gap-4 border-b border-slate-200 p-6 md:grid-cols-4 md:p-8">
          <SummaryCard label="Conta" value={labelForStatus(details.user.authStatus)} />
          <SummaryCard label="Etapa do cadastro" value={labelForStatus(onboardingLabel)} />
          <SummaryCard
            label="Progresso"
            value={totalSteps ? `${completedSteps} de ${totalSteps} etapas` : "Sem dados"}
          />
          <SummaryCard
            label="Próxima etapa"
            value={onboardingStepLabels[currentStep] || (onboarding?.isCompleted ? "Cadastro concluído" : "Não informada")}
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
            <SectionTitle title="Etapas do cadastro" />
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
