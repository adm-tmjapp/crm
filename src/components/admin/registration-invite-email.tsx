"use client";

import { useRef, useState } from "react";
import { AdminApiError, reviewRegistrationInviteEmail, sendRegistrationInviteEmail,
  type RegistrationInviteEmailReview, type RegistrationRole } from "@/services/admin-content-service";
import { AdminErrorState } from "./admin-state";

const button = "min-h-11 rounded-lg border border-[color:var(--tmj-border)] bg-white px-4 text-sm font-bold disabled:opacity-50";
const field = "mt-1 block w-full min-w-0 rounded-lg border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] p-2.5 text-sm";
export function RegistrationInviteEmail({ role, code, onBusy, onRefresh, onClose }: {
  role: RegistrationRole; code: string; onBusy: (busy: boolean) => void;
  onRefresh: () => void; onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [review, setReview] = useState<RegistrationInviteEmailReview>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState<"accepted" | "uncertain">();
  const pending = useRef(false);
  const input = { code, name, email };

  async function run(operation: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setError("");
    setBusy(true);
    onBusy(true);
    try { await operation(); } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível concluir a ação.");
    } finally {
      pending.current = false;
      setBusy(false);
      onBusy(false);
    }
  }
  function clearReview() { setReview(undefined); setError(""); }

  function confirmSend() {
    if (!review?.canSend || !review.reviewToken || finished) return;
    const token = review.reviewToken;
    void run(async () => {
      try {
        await sendRegistrationInviteEmail(role, input, token);
        setFinished("accepted");
        setReview(undefined);
        onRefresh();
      } catch (err) {
        if (!(err instanceof AdminApiError) || err.code === "INVITE_EMAIL_UNCONFIRMED" ||
            err.code === "INVITE_EMAIL_ALREADY_REQUESTED" || err.status >= 500) {
          setFinished("uncertain");
          onRefresh();
        }
        setReview(undefined);
        throw err;
      }
    });
  }

  return <section className="mt-4 space-y-3 rounded-xl border border-[color:var(--tmj-border)] bg-white p-4" aria-labelledby="send-invite">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h3 id="send-invite" className="text-base font-extrabold">Enviar convite por e-mail</h3>
        <p className="text-xs text-[color:var(--tmj-muted)]">{role === "driver" ? "Motorista" : "Passageiro"} · Convite final …{code.slice(-4)}</p>
      </div>
      <button type="button" className={button} disabled={busy} onClick={onClose}>Fechar envio</button>
    </div>
    {error ? <AdminErrorState light message={error} /> : null}
    {finished === "accepted" ? <p role="status" className="rounded-lg bg-[#eaf6ef] p-3 text-sm text-[#185839]">
      O provedor aceitou o e-mail para {email.trim()}. Isso ainda não confirma a entrega na caixa de entrada.
    </p> : null}
    {finished === "uncertain" ? <p role="status" className="rounded-lg bg-[#fff5e6] p-3 text-sm text-[#754607]">
      Confira o histórico e o provedor antes de emitir outro convite. Não repita este envio.
    </p> : null}
    {!finished && <form onSubmit={event => {
      event.preventDefault();
      void run(async () => { setReview(undefined); setReview(await reviewRegistrationInviteEmail(role, input)); });
    }} className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-1 basis-40 text-xs font-bold">Nome do convidado
        <input className={field} value={name} maxLength={100} required disabled={busy} onChange={e => { setName(e.target.value); clearReview(); }} />
      </label>
      <label className="min-w-0 flex-1 basis-52 text-xs font-bold">E-mail do convidado
        <input className={field} type="email" value={email} maxLength={254} required disabled={busy} onChange={e => { setEmail(e.target.value); clearReview(); }} />
      </label>
      <button type="submit" className={button} disabled={busy}>{busy ? "Aguarde..." : "Revisar e-mail"}</button>
    </form>}
    {review && !finished ? <div className="min-w-0 rounded-lg border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] p-3">
      <dl className="grid gap-1 break-words text-xs sm:grid-cols-[auto_1fr]">
        <dt className="font-bold">De</dt><dd>{review.from}</dd>
        <dt className="font-bold">Para</dt><dd>{review.recipient.name} · {review.recipient.email}</dd>
        <dt className="font-bold">Responder a</dt><dd>{review.replyTo}</dd>
      </dl>
      <p className="my-2 break-words text-sm font-extrabold">{review.subject}</p>
      <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">
        {review.parts.map((part, index) => part.kind === "stores" ?
          <span key={index} className="inline-flex flex-wrap gap-2">
            {review.stores.map(store => store.url ? <a key={store.platform} href={store.url} target="_blank" rel="noopener noreferrer"
              className="rounded-md bg-[var(--tmj-navy)] px-2 py-1 text-xs font-bold text-white">{store.label}</a> :
              <span key={store.platform} className="text-xs">{store.label} (sem link)</span>)}
          </span> : part.kind === "code" ? <strong key={index} className="font-mono">{part.value}</strong> : <span key={index}>{part.value}</span>)}
      </div>
      {review.reason ? <p role="status" className="mb-2 mt-3 text-sm text-[#8c2b42]">{review.reason}</p> : null}
      <button type="button" className={button + " mt-3 !border-transparent !bg-[var(--tmj-action)] !text-white"}
        disabled={busy || !review.canSend} onClick={confirmSend}>{busy ? "Enviando..." : "Confirmar envio"}</button>
    </div> : null}
  </section>;
}
