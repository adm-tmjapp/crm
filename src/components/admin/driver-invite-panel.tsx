"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { DriverInviteFlow } from "@/lib/driver-invite-flow";
import { driverInviteApi } from "@/services/admin-driver-invite-service";
import { AdminErrorState, AdminLoadingState } from "./admin-state";

const button = "min-h-11 rounded-lg border border-[color:var(--tmj-border)] bg-white px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50";
const field = "mt-1 block w-full min-w-0 rounded-lg border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] p-2.5 text-sm";
const note = "rounded-lg bg-[var(--tmj-bg)] px-3 py-2 text-sm text-[color:var(--tmj-navy)]";
const expiration = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Recife",
});

function officialStoreLink(platform: "android" | "ios", link: string | null) {
  if (!link) return undefined;
  try {
    const url = new URL(link);
    const expectedHost = platform === "android" ? "play.google.com" : "apps.apple.com";
    return url.protocol === "https:" && url.hostname === expectedHost ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function DriverInvitePanel() {
  const [flow] = useState(() => new DriverInviteFlow(driverInviteApi));
  const state = useSyncExternalStore(flow.subscribe, flow.getSnapshot, flow.getSnapshot);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => { void flow.check(); }, [flow]);

  return (
    <section aria-labelledby="driver-invite-title" className="grid gap-4 rounded-2xl border border-[color:var(--tmj-border)] bg-white p-4 sm:p-6">
      <div>
        <h2 id="driver-invite-title" className="text-lg font-extrabold text-[color:var(--tmj-navy)]">Convite para Motorista</h2>
        <p className="mt-1 text-sm text-[color:var(--tmj-muted)]">Esta área prepara um convite por vez, só para o app Motorista.</p>
      </div>

      {state.step === "checking" && <AdminLoadingState light label="Conferindo disponibilidade da Mala Direta…" />}
      {state.step === "unavailable" && <>
        <AdminErrorState light message="A Mala Direta do Motorista está indisponível neste ambiente. Nenhum envio foi iniciado." />
        <button type="button" className={button + " justify-self-start"} onClick={() => void flow.check()}>Consultar novamente</button>
      </>}
      {state.step === "inactive" && <>
        <p role="status" className={note}>
          {state.mode === "paused" ? "O cadastro de Motorista está pausado." : "O cadastro de Motorista está aberto, sem convite."} O envio individual nesta tela só fica disponível no modo Somente por convite.
        </p>
        <button type="button" className={button + " justify-self-start"} onClick={() => void flow.check()}>Consultar novamente</button>
      </>}

      {(state.step === "ready" || state.step === "issuing") && (
        <form className="grid max-w-2xl gap-3 sm:grid-cols-2" onSubmit={event => {
          event.preventDefault();
          void flow.issueFor({ name, email });
        }}>
          <label className="min-w-0 text-sm font-bold">Nome do convidado
            <input className={field} value={name} maxLength={100} required disabled={state.step === "issuing"} onChange={e => setName(e.target.value)} />
          </label>
          <label className="min-w-0 text-sm font-bold">E-mail do convidado
            <input className={field} value={email} type="email" maxLength={254} required disabled={state.step === "issuing"} onChange={e => setEmail(e.target.value)} />
          </label>
          <p className="text-sm text-[color:var(--tmj-muted)] sm:col-span-2">Gerar e revisar não envia e-mail. O envio precisa de confirmação separada.</p>
          <button type="submit" className={button + " justify-self-start"} disabled={state.step === "issuing" || !name.trim() || !email.trim()}>
            {state.step === "issuing" ? "Gerando um convite…" : "Gerar um convite e revisar"}
          </button>
        </form>
      )}

      {state.step === "issue_unconfirmed" && <AdminErrorState light message="Não foi possível confirmar a emissão. Confira os registros antes de gerar outro convite. Nenhum pedido de envio de e-mail foi feito." />}
      {state.step === "reviewing" && <AdminLoadingState light label="Preparando a revisão do convite; nenhum e-mail enviado." />}
      {state.step === "review_failed" && <>
        <AdminErrorState light message="O convite foi emitido, mas não deu para abrir a revisão. Tente revisar o mesmo código, sem emitir outro." />
        <button type="button" className={button + " justify-self-start"} onClick={() => void flow.retryReview()}>Revisar o mesmo convite</button>
      </>}

      {state.step === "reviewed" && (
        <div className="grid min-w-0 gap-3 rounded-xl border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] p-3">
          <dl className="grid gap-1 break-words text-sm sm:grid-cols-[auto_1fr]">
            <dt className="font-bold">App</dt><dd>Motorista</dd>
            <dt className="font-bold">De</dt><dd>{state.review.from}</dd>
            <dt className="font-bold">Para</dt><dd>{state.review.recipient.name} · {state.review.recipient.email}</dd>
            <dt className="font-bold">Validade</dt><dd>{expiration.format(new Date(state.invite.expiresAt))} (Recife)</dd>
          </dl>
          <p className="break-words text-sm font-bold">{state.review.subject}</p>
          <div className="whitespace-pre-wrap break-words text-sm">
            {state.review.parts.map((part, index) => {
              if (part.kind !== "stores") return part.kind === "code" ?
                <strong key={index}>{part.value}</strong> : <span key={index}>{part.value}</span>;
              return <span key={index} className="inline-flex flex-wrap gap-2">
                {state.review.stores.map(store => {
                  const href = officialStoreLink(store.platform, store.url);
                  return href ? <a key={store.platform} href={href} target="_blank" rel="noopener noreferrer" className="underline">{store.label}</a> :
                    <span key={store.platform}>{store.label} (sem link oficial)</span>;
                })}
              </span>;
            })}
          </div>
          {state.review.canSend && state.review.reviewToken ?
            <button type="button" className={button + " justify-self-start"} onClick={() => void flow.confirm()}>Confirmar envio</button> :
            <>
              <p role="status" className={note}>{state.review.reason || "A API não autorizou o envio deste convite."} Nenhum e-mail foi enviado.</p>
              <button type="button" className={button + " justify-self-start"} onClick={() => void flow.retryReview()}>Revisar o mesmo convite</button>
            </>}
        </div>
      )}
      {state.step === "sending" && <AdminLoadingState light label="Confirmando o pedido de envio; não repita a ação." />}
      {state.step === "accepted" && <p role="status" className={note}>O provedor aceitou o e-mail. Isso ainda não confirma a entrega na caixa de entrada.</p>}
      {state.step === "send_unconfirmed" && <AdminErrorState light message="O envio não foi confirmado. Confira a auditoria e o provedor antes de emitir outro convite. Não repita este envio." />}
    </section>
  );
}
