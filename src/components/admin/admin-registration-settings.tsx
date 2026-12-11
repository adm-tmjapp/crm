"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RegistrationInviteEmail } from "@/components/admin/registration-invite-email";
import { RegistrationEmailTemplatePanel, type EmailPanelState } from "@/components/admin/registration-email-template";
import styles from "@/components/admin/admin-governance.module.css";
import { AdminErrorState, AdminLoadingState } from "@/components/admin/admin-state";
import {
  getRegistration, listRegistrationInvites, saveRegistration, issueRegistrationInvites,
  revokeRegistrationInvite, type RegistrationRole, type RegistrationMode,
  type RegistrationPolicy, type RegistrationInvites,
} from "@/services/admin-content-service";

const profiles = { passenger: "Passageiro", driver: "Motorista" } as const;
const modes = {
  invite_only: { label: "Somente por convite", hint: "Exige um código válido para criar uma conta. Contas existentes mantêm o acesso." },
  open: { label: "Cadastro aberto", hint: "Libera novas contas sem código. A análise de motoristas continua obrigatória." },
  paused: { label: "Cadastro pausado", hint: "Impede novas contas, mesmo com convite. Contas existentes não mudam." },
} as const;
const inviteStatuses = { available: "Disponível", used: "Usado", revoked: "Revogado", expired: "Expirado" };
const card = "min-w-0 rounded-xl border border-[color:var(--tmj-border)] bg-white p-4 sm:p-5";
const button = "min-h-11 rounded-lg border border-[color:var(--tmj-border)] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--tmj-navy)] disabled:opacity-50";
const primary = button + " !border-transparent !bg-[var(--tmj-action)] !text-white";

type Section = "mode" | "invites" | "email";

function ProfileSettings({ role, section, onNavigationState }: {
  role: RegistrationRole;
  section: Section;
  onNavigationState: (state: "busy" | "codes" | "ready") => void;
}) {
  const [policy, setPolicy] = useState<RegistrationPolicy>();
  const [invites, setInvites] = useState<RegistrationInvites>();
  const [mode, setMode] = useState<RegistrationMode>("paused");
  const [quantity, setQuantity] = useState("10");
  const [issued, setIssued] = useState<string[]>([]);
  const [mailCode, setMailCode] = useState("");
  const [mailBusy, setMailBusy] = useState(false);
  const [attemptedCodes, setAttemptedCodes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setPolicy(undefined);
    setInvites(undefined);
    setError("");
    Promise.all([getRegistration(role), listRegistrationInvites(role)]).then(([settings, list]) => {
      if (current) {
        setPolicy(settings);
        setMode(settings.mode);
        setInvites(list);
      }
    }).catch((err: unknown) => {
      if (current) setError(err instanceof Error ? err.message : "Não foi possível carregar o cadastro.");
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [role, reload]);

  useEffect(() => {
    onNavigationState(busy || mailBusy ? "busy" : (issued.length ? "codes" : "ready"));
  }, [busy, mailBusy, issued, onNavigationState]);

  async function run(task: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try { await task(); } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível concluir a ação.");
    } finally { inFlight.current = false; setBusy(false); }
  }

  if (loading) return <AdminLoadingState light label="Carregando cadastro..." />;
  if (!policy || !invites) return <div>
    <AdminErrorState light message={error} />
    <button type="button" className={button} onClick={() => setReload(n => n + 1)}>Tentar novamente</button>
  </div>;

  return <div className="space-y-5">
    {error && <AdminErrorState light message={error} />}
    {notice && <p role="status" className="rounded-xl border border-[color:var(--tmj-border)] p-3 text-[color:var(--tmj-navy)]">{notice}</p>}
    <section className={card} hidden={section !== "mode"}>
      <h2 className="text-lg font-semibold text-[color:var(--tmj-navy)]">Modo de cadastro</h2>
      <p className="mt-2 text-sm text-[color:var(--tmj-muted)]">Em vigor: {modes[policy.mode].label}.
        {policy.updatedAt && " Alterado em " + new Date(policy.updatedAt).toLocaleString("pt-BR") + "."}
      </p>
      <form className="mt-4 space-y-4" onSubmit={event => {
        event.preventDefault();
        if (busy || mode === policy.mode) return;
        if (!window.confirm("Alterar " + profiles[role] + " para “" + modes[mode].label + "”? " + modes[mode].hint)) return;
        void run(async () => {
          const updated = await saveRegistration(role, mode, policy.revision);
          setPolicy(updated);
          setMode(updated.mode);
          setNotice("Modo de cadastro atualizado.");
        });
      }}>
        <fieldset className="grid min-w-0 gap-3" disabled={busy}>
          <legend className="sr-only">Configuração da Mala Direta e da pausa</legend>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--tmj-border)] p-4">
            <div className="min-w-0 flex-1 basis-48">
              <p id="invite-switch-title" className="text-sm font-extrabold">Mala Direta no app</p>
              <p id="invite-switch-help" className="mt-1 text-sm text-[color:var(--tmj-muted)]">
                {mode === "paused" ? "Retome os cadastros abaixo para escolher o modo."
                  : mode === "invite_only" ? "Ligada no modo selecionado. Novas contas precisam de convite."
                    : "Desligada no modo selecionado. Novas contas podem ser criadas sem convite."}
              </p>
            </div>
            <button type="button" role="switch" aria-checked={mode === "invite_only"}
              aria-labelledby="invite-switch-title" aria-describedby="invite-switch-help"
              className={button + (mode === "invite_only" ? " !border-transparent !bg-[var(--tmj-action)] !text-white" : "")}
              disabled={mode === "paused"} onClick={() => setMode(current => current === "invite_only" ? "open" : "invite_only")}>
              {mode === "paused" ? "Pausado" : mode === "invite_only" ? "Ligada" : "Desligada"}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] p-4">
            <div className="min-w-0 flex-1 basis-48">
              <p className="text-sm font-extrabold">Pausa de cadastros</p>
              <p className="mt-1 text-sm text-[color:var(--tmj-muted)]">Bloqueia novas contas sem alterar o acesso de quem já usa o app.</p>
            </div>
            {mode === "paused" ? <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => setMode("open")}>Retomar sem convite</button>
              <button type="button" className={button} onClick={() => setMode("invite_only")}>Retomar com convite</button>
            </div> : <button type="button" className={button} onClick={() => setMode("paused")}>Pausar cadastros</button>}
          </div>
          {policy.mode !== mode ? <p role="status" className="rounded-lg bg-[#f9edf4] px-3 py-2 text-sm text-[#81234f]">
            Alteração não salva para {profiles[role]}: {modes[mode].label}.
          </p> : null}
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button className={primary} disabled={busy || policy.mode === mode}>Salvar modo</button>
          <button type="button" className={button} disabled={busy} onClick={() => setReload(n => n + 1)}>Recarregar</button>
        </div>
      </form>
    </section>
    <section className={card} hidden={section !== "invites"}>
      <h2 className="text-lg font-semibold text-[color:var(--tmj-navy)]">Convites</h2>
      <dl className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
        {[
          ["Emitidos", invites.issued], ["Disponíveis", invites.available], ["Usados", invites.used],
          ["Expirados", Math.max(0, invites.issued - invites.available - invites.used - invites.revoked)], ["Revogados", invites.revoked]
        ].map(([label, value]) => <div key={label} className="min-w-0 rounded-lg border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] p-3">
          <dt className="text-xs text-[color:var(--tmj-muted)]">{label}</dt><dd className="text-xl font-bold tabular-nums">{value}</dd>
        </div>)}
      </dl>
      <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={event => {
        event.preventDefault();
        if (busy || issued.length) return;
        if (!window.confirm(`Gerar ${quantity} convite(s) para ${profiles[role]}? Nenhuma mensagem será enviada.`)) return;
        void run(async () => {
          const batch = await issueRegistrationInvites(role, Number(quantity));
          setIssued(batch.codes);
          setAttemptedCodes([]);
          setMailCode("");
          setNotice("Convites gerados. Nenhuma mensagem foi enviada.");
          setInvites(await listRegistrationInvites(role));
        });
      }}>
        <label className="block text-sm text-[color:var(--tmj-navy)]">Quantidade
          <input className="mt-1 block w-24 rounded-xl border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] p-2.5 text-[color:var(--tmj-navy)]"
            type="number" required min="1" max="50" step="1" value={quantity}
            onChange={event => setQuantity(event.target.value)} disabled={busy} />
        </label>
        <button className={primary} disabled={busy || Boolean(issued.length)}>Gerar convites</button>
      </form>
      <p className="mt-2 text-sm text-[color:var(--tmj-muted)]">Cada código pode ser usado uma vez e expira em 7 dias.</p>
      {issued.length > 0 && <div className="mt-4 rounded-xl border border-[color:var(--tmj-border)] p-4">
        <label className="block text-sm text-[color:var(--tmj-navy)]" htmlFor="issued-codes">Copie os códigos agora. Eles só aparecem nesta etapa.</label>
        <textarea id="issued-codes" rows={Math.min(8, issued.length + 1)}
          readOnly onFocus={event => event.target.select()} value={issued.join("\n")}
          className="mt-2 w-full rounded-lg bg-[var(--tmj-bg)] p-3 font-mono text-sm text-[color:var(--tmj-navy)]" />
        <button type="button" className={button} disabled={mailBusy} onClick={() => {
          if (window.confirm("Ocultar códigos? Não será possível vê-los novamente.")) { setIssued([]); setMailCode(""); }
        }}>Ocultar códigos</button>
        <div className="mt-3 grid gap-1">
          {issued.map(code => <div key={code} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--tmj-bg)] px-3 py-1">
            <span className="text-xs font-bold">Convite final …{code.slice(-4)}</span>
            <button className={button} type="button" disabled={busy || mailBusy || attemptedCodes.includes(code) || mailCode === code}
              aria-label={`Enviar por e-mail: convite final ${code.slice(-4)}`} onClick={() => setMailCode(code)}>Enviar por e-mail</button>
          </div>)}
        </div>
        {mailCode ? <RegistrationInviteEmail key={mailCode} role={role} code={mailCode} onBusy={setMailBusy} onClose={() => setMailCode("")}
          onRefresh={() => {
            setAttemptedCodes(current => current.includes(mailCode) ? current : [...current, mailCode]);
            void listRegistrationInvites(role).then(setInvites).catch(() => setError("Não foi possível atualizar a lista. Confira o histórico antes de repetir qualquer ação."));
          }} /> : null}
      </div>}
      <h3 className="mt-5 text-sm font-semibold text-[color:var(--tmj-navy)]">Últimos convites</h3>
      {!invites.invites.length && <p className="mt-2 text-sm text-[color:var(--tmj-muted)]">Nenhum convite emitido.</p>}
      <ul className="mt-2 divide-y divide-[color:var(--tmj-border)]">
        {invites.invites.map(invite => <li key={invite.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm text-[color:var(--tmj-navy)]">
          <span className="font-mono">…{invite.codeSuffix}</span>
          <span>{inviteStatuses[invite.status]}</span>
          {invite.emailStatus ? <span>{invite.emailStatus === "sent" ? "E-mail aceito pelo provedor" :
            invite.emailStatus === "uncertain" ? "Envio não confirmado" : "Envio em andamento ou a conferir"}</span> : null}
          <span className="text-[color:var(--tmj-muted)]">Validade: {new Date(invite.expiresAt).toLocaleDateString("pt-BR")}</span>
          {invite.status === "available" && <button type="button" className={button} disabled={busy || mailBusy}
            onClick={() => {
              if (!window.confirm("Revogar este convite? O código não poderá mais ser usado.")) return;
              void run(async () => {
                await revokeRegistrationInvite(role, invite.id);
                setInvites(await listRegistrationInvites(role));
                setNotice("Convite revogado.");
              });
            }}>Revogar</button>}
        </li>)}
      </ul>
    </section>
  </div>;
}

export function AdminRegistrationSettings({ initialSection = "mode" }: { initialSection?: Section }) {
  const [role, setRole] = useState<RegistrationRole>("passenger");
  const [section, setSection] = useState<Section>(initialSection);
  const [emailState, setEmailState] = useState<EmailPanelState>({ dirty: false, busy: false });
  const [navigationState, setNavigationState] = useState<"busy" | "codes" | "ready">("ready");
  return <div className={styles.page}>
    <header className={styles.hero}><span className={styles.kicker}>ADMINISTRAÇÃO TMJ</span><h1>Cadastro e convites</h1><p>Defina quem pode se cadastrar e acompanhe cada lote de convites da Mala Direta.</p></header>
    <nav aria-label="Áreas de cadastro" className="flex flex-wrap gap-2">
      {([["mode", "Modo de cadastro"], ["invites", "Convites emitidos"], ["email", "Modelo de e-mail"]] as const).map(([key, label]) =>
        <button key={key} type="button" aria-pressed={section === key} className={section === key ? primary : button}
          disabled={navigationState === "busy" || emailState.busy} onClick={() => {
            if (section === key) return;
            if (emailState.dirty && !window.confirm("Descartar as alterações não salvas do modelo?")) return;
            setEmailState({ dirty: false, busy: false });
            setSection(key);
          }}>{label}</button>)}
    </nav>
    <nav aria-label="Perfil de cadastro" className="flex flex-wrap gap-2">
      {(Object.keys(profiles) as RegistrationRole[]).map(profile => (
        <button key={profile} type="button" aria-pressed={profile === role} disabled={navigationState === "busy" || emailState.busy}
          className={profile === role ? primary : button} onClick={() => {
            if (profile === role) return;
            if (navigationState === "codes" && !window.confirm("Mudar de perfil e ocultar os códigos recém-gerados?")) return;
            if (emailState.dirty && !window.confirm("Mudar de perfil e descartar as alterações não salvas do modelo?")) return;
            setEmailState({ dirty: false, busy: false });
            setRole(profile);
          }}>{profiles[profile]}</button>
      ))}
    </nav>
    <div hidden={section === "email"}><ProfileSettings key={role} role={role} section={section} onNavigationState={setNavigationState} /></div>
    {section === "email" ? <RegistrationEmailTemplatePanel key={role} role={role} onState={setEmailState} /> : null}
    <Link className={styles.back} href="/admin/configurações">← Configurações</Link>
  </div>;
}
