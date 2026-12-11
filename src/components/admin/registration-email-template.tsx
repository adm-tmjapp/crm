"use client";

import { useEffect, useRef, useState } from "react";
import { AdminErrorState, AdminLoadingState } from "./admin-state";
import {
  AdminApiError, getRegistrationEmailTemplate, previewRegistrationEmail, saveRegistrationEmailTemplate,
  type RegistrationEmailDraft, type RegistrationEmailTemplate, type RegistrationEmailPreview, type RegistrationRole,
} from "@/services/admin-content-service";

const variables = ["nome", "perfil", "links_lojas", "codigo", "validade"];
const card = "min-w-0 rounded-xl border border-[color:var(--tmj-border)] bg-white p-4";
const field = "mt-1 block w-full rounded-lg border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] px-3 py-2 text-sm";
const button = "min-h-11 rounded-lg border border-[color:var(--tmj-border)] bg-white px-4 py-2 text-sm font-bold disabled:opacity-50";

export type EmailPanelState = { dirty: boolean; busy: boolean };

export function RegistrationEmailTemplatePanel({ role, onState }: {
  role: RegistrationRole; onState: (state: EmailPanelState) => void;
}) {
  const [saved, setSaved] = useState<RegistrationEmailTemplate>();
  const [draft, setDraft] = useState<RegistrationEmailDraft>({ subject: "", body: "" });
  const [preview, setPreview] = useState<RegistrationEmailPreview>();
  const [previewError, setPreviewError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [revisionConflict, setRevisionConflict] = useState(false);
  const [reload, setReload] = useState(0);
  const pending = useRef(false);
  const dirty = !!saved && (draft.subject !== saved.subject || draft.body !== saved.body);

  useEffect(() => { onState({ dirty, busy }); }, [dirty, busy, onState]);

  useEffect(() => {
    const controller = new AbortController();
    getRegistrationEmailTemplate(role, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setSaved(result);
      setDraft({ subject: result.subject, body: result.body });
    }).catch(error => {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Não foi possível carregar o modelo.");
    });
    return () => controller.abort();
  }, [role, reload]);

  useEffect(() => {
    if (!saved) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void previewRegistrationEmail(role, draft, controller.signal).then((value) => {
        if (!controller.signal.aborted) setPreview(value);
      }).catch(error => {
        if (!controller.signal.aborted) setPreviewError(error instanceof Error ? error.message : "Não foi possível gerar a prévia.");
      });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [role, draft, saved]);

  function update(next: RegistrationEmailDraft) {
    setPreview(undefined);
    setPreviewError("");
    setNotice("");
    setSaveError("");
    setDraft(next);
  }

  function refresh() {
    if (dirty && !window.confirm("Recarregar o modelo e descartar o texto não salvo?")) return;
    setLoadError("");
    setRevisionConflict(false);
    setSaved(undefined);
    update({ subject: "", body: "" });
    setReload(count => count + 1);
  }

  async function save() {
    if (!saved || !dirty || !preview || pending.current || revisionConflict) return;
    pending.current = true;
    setBusy(true);
    setSaveError("");
    setNotice("");
    try {
      const result = await saveRegistrationEmailTemplate(role, draft, saved.revision);
      setSaved(result);
      update({ subject: result.subject, body: result.body });
      setNotice("Modelo salvo. Nenhum e-mail foi enviado.");
    } catch (error) {
      setRevisionConflict(error instanceof AdminApiError && error.status === 409);
      setSaveError(error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (!saved) return loadError
    ? <div className="space-y-2"><AdminErrorState light message={loadError} /><button className={button} type="button" onClick={refresh}>Tentar novamente</button></div>
    : <AdminLoadingState light label="Carregando modelo de e-mail..." />;

  const profile = role === "driver" ? "Motorista" : "Passageiro";
  return <div className="min-w-0 space-y-3">
    <div className="grid min-w-0 gap-3 lg:grid-cols-2">
      <section className={card} aria-labelledby="edit-invite-template">
        <h2 id="edit-invite-template" className="text-lg font-extrabold">Editar modelo</h2>
        <p className="mb-3 text-sm text-[color:var(--tmj-muted)]">Personalize o assunto e o texto para {profile}. Os links vêm da configuração do app.</p>
        <fieldset className="min-w-0 space-y-3" disabled={busy}>
          <label className="block text-xs font-bold">Assunto
            <input className={field} maxLength={160} value={draft.subject} onChange={e => update({ ...draft, subject: e.target.value })} />
          </label>
          <label className="block text-xs font-bold">Mensagem
            <textarea className={field + " min-h-60 resize-y"} rows={12} maxLength={4000} value={draft.body} onChange={e => update({ ...draft, body: e.target.value })} />
          </label>
          <div className="flex flex-wrap gap-1" aria-label="Variáveis da mensagem">
            {variables.map(key => {
              const token = "{{" + key + "}}";
              const required = key === "links_lojas" || key === "codigo" || key === "validade";
              return <button key={key} type="button" aria-label={"Inserir " + key} disabled={required && draft.body.includes(token)}
                className="min-h-9 max-w-full rounded-md border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] px-2 font-mono text-xs disabled:opacity-45"
                onClick={() => update({ ...draft, body: draft.body + (draft.body ? "\n" : "") + token })}>{token}</button>;
            })}
          </div>
          <p className="text-xs text-[color:var(--tmj-muted)]">Mantenha os links, o código e a validade uma vez na mensagem.</p>
        </fieldset>
        <div className="mt-4 border-t border-[color:var(--tmj-border)] pt-3 text-sm">
          <strong>Lojas do TMJ {profile}</strong>
          <ul className="mt-1 space-y-1 text-xs text-[color:var(--tmj-muted)]">
            {saved.stores.map(store => <li key={store.platform}>{store.label}: {store.url ? "link configurado" : "link não configurado"}</li>)}
          </ul>
        </div>
      </section>
      <section className={card} aria-labelledby="preview-invite-template">
        <h2 id="preview-invite-template" className="text-lg font-extrabold">Prévia do e-mail</h2>
        <p className="mb-3 text-sm text-[color:var(--tmj-muted)]">Nome, código e validade fictícios. Não envia e-mail.</p>
        {previewError ? <AdminErrorState light message={previewError} /> : !preview ?
          <AdminLoadingState light label="Atualizando prévia..." /> :
          <div className="min-w-0 rounded-lg border border-[color:var(--tmj-border)] p-4">
            <p className="mb-3 break-words text-base font-extrabold">{preview.subject}</p>
            <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">
              {preview.parts.map((part, index) => part.kind === "stores" ?
                <div key={index} className="inline-flex flex-wrap gap-2 align-middle">
                  {preview.stores.map(store => store.url ?
                    <a key={store.platform} href={store.url} target="_blank" rel="noopener noreferrer" className="rounded-md bg-[var(--tmj-navy)] px-3 py-2 text-xs font-bold text-white">{store.label}</a> :
                    <span key={store.platform} className="rounded-md bg-[var(--tmj-bg)] px-3 py-2 text-xs font-bold text-[color:var(--tmj-muted)]">{store.label} (sem link)</span>)}
                </div> : part.kind === "code" ?
                  <code key={index} className="rounded-md bg-[var(--tmj-bg)] px-2 py-1 font-mono font-bold">{part.value}</code> :
                  <span key={index}>{part.value}</span>)}
            </div>
          </div>}
      </section>
    </div>
    {saveError ? <AdminErrorState light message={saveError} /> : null}
    {notice ? <p role="status" className="rounded-lg bg-[#eaf6ef] p-3 text-sm text-[#185839]">{notice}</p> : null}
    <div className="flex flex-wrap items-center gap-2">
      <button className={button + " !border-transparent !bg-[var(--tmj-action)] !text-white"} type="button"
        disabled={busy || !dirty || !preview || revisionConflict} onClick={() => void save()}>{busy ? "Salvando..." : "Salvar modelo"}</button>
      <button className={button} type="button" disabled={busy || !dirty}
        onClick={() => update({ subject: saved.subject, body: saved.body })}>Descartar alterações</button>
      {revisionConflict ? <button className={button} type="button" onClick={refresh} disabled={busy}>Recarregar modelo</button> : null}
      <span className="text-xs text-[color:var(--tmj-muted)]">Salvar o modelo não gera convites nem envia mensagens.</span>
    </div>
  </div>;
}
