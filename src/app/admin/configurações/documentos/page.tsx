"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { AdminErrorState, AdminLoadingState } from "@/components/admin/admin-state";
import { LegalDocumentPreview, LegalRichEditor } from "@/components/admin/legal-rich-editor";
import {
  legalDocuments, maxLegalBlocks, maxLegalBodyBytes,
  type LegalAdminDocument, type LegalBlock, type LegalVersion,
} from "@/lib/legal-document";
import { AdminApiError } from "@/services/admin-content-service";
import { getLegalDocument, getLegalVersion, publishLegalDraft, saveLegalDraft } from "@/services/admin-legal-document-service";

const button = "rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ed80b6] disabled:cursor-not-allowed disabled:opacity-45";
const primary = `${button} border-[#a12865] bg-[#a12865] hover:bg-[#872052]`;
const panel = "min-w-0 rounded-2xl border border-white/10 bg-[#111111] p-4 sm:p-5";

function dateTime(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Recife" }).format(date)
    : "Sem data";
}

function messageFor(error: unknown) {
  if (error instanceof AdminApiError && error.status === 409) {
    return "O documento mudou enquanto você editava. Seu texto continua aqui. Copie o que precisar antes de recarregar e revisar a versão mais recente.";
  }
  if (error instanceof AdminApiError && [401, 403].includes(error.status)) {
    return "Sua sessão não tem permissão para esta ação. Entre com uma conta autorizada.";
  }
  return error instanceof Error ? error.message : "Não foi possível concluir esta ação.";
}

export default function LegalDocumentsPage() {
  const [selected, setSelected] = useState(0);
  const documentId = legalDocuments[selected];
  const [data, setData] = useState<LegalAdminDocument | null>(null);
  const [initialBlocks, setInitialBlocks] = useState<LegalBlock[]>([]);
  const [blocks, setBlocks] = useState<LegalBlock[]>([]);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"save" | "publish" | null>(null);
  const [mode, setMode] = useState<"edit" | "preview" | "published" | "history">("edit");
  const [previous, setPrevious] = useState<LegalVersion | null>(null);
  const [previousLoading, setPreviousLoading] = useState(false);
  const [reload, setReload] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const mutation = useRef(false);
  const historyRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const request = new AbortController();
    setLoading(true);
    setError("");
    setStatus("");
    setData(null);
    setMode("edit");
    setPrevious(null);
    setPreviousLoading(false);
    setDirty(false);
    setConfirming(false);
    getLegalDocument(documentId, request.signal)
      .then((incoming) => {
        if (request.signal.aborted) return;
        const starting = incoming.draft?.blocks ?? incoming.published?.blocks ?? [];
        setData(incoming);
        setInitialBlocks(starting);
        setBlocks(starting);
      })
      .catch((failure) => { if (!request.signal.aborted) setError(messageFor(failure)); })
      .finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => {
      request.abort();
      historyRequest.current?.abort();
    };
  }, [documentId, reload]);

  useEffect(() => {
    if (!dirty) return;
    function beforeLeave(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", beforeLeave);
    return () => window.removeEventListener("beforeunload", beforeLeave);
  }, [dirty]);

  function mayLeave() {
    return !dirty || window.confirm("Descartar as alterações ainda não salvas?");
  }

  function select(next: number) {
    if (next === selected || mutation.current || !mayLeave()) return;
    setData(null);
    setSelected(next);
  }

  async function openHistory(version: number) {
    if (mutation.current) return;
    historyRequest.current?.abort();
    const request = new AbortController();
    historyRequest.current = request;
    setMode("history");
    setConfirming(false);
    setPrevious(null);
    setPreviousLoading(true);
    setError("");
    try {
      const result = await getLegalVersion(documentId, version, request.signal);
      if (!request.signal.aborted) setPrevious(result.document);
    } catch (failure) {
      if (!request.signal.aborted) setError(messageFor(failure));
    } finally {
      if (!request.signal.aborted) setPreviousLoading(false);
    }
  }

  async function save() {
    if (!data || !dirty || mutation.current) return;
    const revision = data.draft?.revision ?? 0;
    const payload = JSON.stringify({ blocks, expectedRevision: revision });
    if (blocks.length > maxLegalBlocks || new TextEncoder().encode(payload).length > maxLegalBodyBytes) {
      setError("O documento ultrapassou o limite de 500 blocos ou 80 KiB. Reduza o texto ou a formatação e tente novamente.");
      return;
    }
    mutation.current = true;
    setBusy("save");
    setError("");
    setStatus("");
    try {
      const { draft } = await saveLegalDraft(documentId, blocks, revision);
      setData({ ...data, draft });
      setDirty(false);
      setStatus("Rascunho salvo. A versão exibida no app não mudou.");
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      mutation.current = false;
      setBusy(null);
    }
  }

  async function publish() {
    if (!data?.draft || dirty || mutation.current || !confirming) return;
    mutation.current = true;
    setBusy("publish");
    setError("");
    setStatus("");
    try {
      const { document } = await publishLegalDraft(documentId, data.draft.revision);
      const history = [...data.history];
      if (data.published && !history.some((item) => item.version === data.published?.version)) {
        const { blocks: _previousBlocks, ...item } = data.published;
        history.unshift(item);
      }
      setData({ draft: null, published: document, history });
      setConfirming(false);
      setStatus(`Versão ${document.version} publicada. As versões anteriores foram preservadas.`);
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      mutation.current = false;
      setBusy(null);
    }
  }

  const savedText = data?.draft?.blocks.some((block) => block.runs.some((run) => run.text.trim()));
  const history = data?.history.filter((item) => item.version !== data.published?.version) ?? [];
  return (
    <AdminPageShell title="Documentos dos apps"
      description="Gerencie as Políticas de Uso e os Termos de Uso do Passageiro e do Motorista. Somente a versão publicada é exibida no app.">
      <Link href="/admin/configurações" onClick={(event) => {
        if (mutation.current || !mayLeave()) event.preventDefault();
      }} className="inline-flex text-sm font-semibold text-[#ef9ec8] hover:underline">← Configurações</Link>
      <div className="grid min-w-0 gap-5 min-[1180px]:grid-cols-[230px_minmax(0,1fr)]">
        <div className="space-y-4">
          <nav className={panel} aria-label="Documentos">
            <h2 className="mb-3 text-sm font-semibold text-white">Selecione um documento</h2>
            {legalDocuments.map((item, index) => (
              <button type="button" key={item.label} aria-pressed={selected === index}
                disabled={Boolean(busy)} onClick={() => select(index)}
                className={`mb-1 w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ed80b6] ${selected === index ? "bg-[#a12865] text-white" : "text-[#cbd5e1] hover:bg-white/10"}`}>
                {item.label}
              </button>
            ))}
          </nav>
          {data ? (
            <section className={panel} aria-label="Histórico de publicação">
              <h2 className="mb-2 text-sm font-semibold text-white">Versões anteriores</h2>
              {history.length ? <ul className="space-y-2">
                {history.map((entry) => (
                  <li key={entry.version}>
                    <button type="button" className={`${button} w-full text-left`} disabled={Boolean(busy)}
                      onClick={() => { void openHistory(entry.version); }}>
                      Versão {entry.version}<span className="mt-0.5 block text-xs text-[#aebbd0]">{dateTime(entry.publishedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul> : <p className="text-sm text-[#aebbd0]">Ainda não há versões anteriores.</p>}
            </section>
          ) : null}
        </div>
        <section className={`${panel} space-y-4`} aria-busy={loading || Boolean(busy)}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-white">{documentId.label}</h2>
              <p className="mt-1 text-sm text-[#aebbd0]">
                {data?.published ? `Publicada: versão ${data.published.version} · ${dateTime(data.published.publishedAt)}` : "Nenhuma versão publicada neste painel"}
              </p>
            </div>
            {!loading ? <button type="button" className={button} disabled={Boolean(busy)}
              onClick={() => {
                if (mutation.current || !mayLeave()) return;
                setData(null);
                setReload((current) => current + 1);
              }}>Recarregar</button> : null}
          </div>

          {error ? <div role="alert"><AdminErrorState message={error} /></div> : null}
          {status ? <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-950/60 p-3 text-sm text-emerald-100">{status}</p> : null}
          {loading ? <AdminLoadingState label="Carregando documento..." /> : null}

          {!loading && data ? (
            <>
              <div className="flex flex-wrap items-center gap-2" aria-label="Visualização">
                <button type="button" className={mode === "edit" ? primary : button} aria-pressed={mode === "edit"}
                  onClick={() => setMode("edit")}>Editar</button>
                <button type="button" className={mode === "preview" ? primary : button} aria-pressed={mode === "preview"}
                  onClick={() => setMode("preview")}>Prévia da edição</button>
                <button type="button" className={mode === "published" ? primary : button} aria-pressed={mode === "published"}
                  disabled={!data.published} onClick={() => { setMode("published"); setConfirming(false); }}>Ver versão publicada</button>
              </div>
              <div hidden={mode !== "edit"}>
                <LegalRichEditor key={`${selected}:${reload}`} initialBlocks={initialBlocks} disabled={Boolean(busy)}
                  onChange={(value) => {
                    setBlocks(value);
                    setDirty(true);
                    setConfirming(false);
                    setStatus("");
                  }} />
              </div>
              {mode === "preview" ? <LegalDocumentPreview blocks={blocks} /> : null}
              {mode === "published" && data.published ? <>
                {data.published.publishedBy ? <p className="text-sm text-[#aebbd0]">Publicada por {data.published.publishedBy}</p> : null}
                <LegalDocumentPreview blocks={data.published.blocks} />
              </> : null}
              {mode === "history" ? (
                <div className="space-y-3">
                  {previousLoading ? <AdminLoadingState label="Carregando versão anterior..." /> : null}
                  {previous ? <>
                    <p className="text-sm font-medium text-[#cbd5e1]">Versão {previous.version} · {dateTime(previous.publishedAt)}
                      {previous.publishedBy ? ` · Publicada por ${previous.publishedBy}` : ""}
                    </p>
                    <LegalDocumentPreview blocks={previous.blocks} />
                  </> : null}
                </div>
              ) : null}

              {mode === "edit" || mode === "preview" ? <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <p className="text-sm text-[#aebbd0]">
                  {dirty ? "Alterações não salvas" : data.draft ? `Rascunho salvo em ${dateTime(data.draft.updatedAt)}` : "Sem rascunho pendente"}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={button} disabled={!dirty || Boolean(busy)}
                    onClick={() => { void save(); }}>{busy === "save" ? "Salvando…" : "Salvar rascunho"}</button>
                  <button type="button" className={primary} disabled={!savedText || dirty || Boolean(busy) || confirming}
                    onClick={() => setConfirming(true)}>Publicar nova versão</button>
                </div>
              </div> : null}
              {confirming ? <section className="rounded-xl border border-amber-400/40 bg-amber-950/50 p-4" aria-label="Confirmação de publicação">
                <p className="text-sm text-amber-100">A nova versão de <strong>{documentId.label}</strong> passará a ser a versão servida ao app correspondente. A versão anterior ficará no histórico.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={button} disabled={Boolean(busy)} onClick={() => setConfirming(false)}>Cancelar</button>
                  <button type="button" className={primary} disabled={Boolean(busy)} onClick={() => { void publish(); }}>
                    {busy === "publish" ? "Publicando…" : "Confirmar publicação"}
                  </button>
                </div>
              </section> : null}
            </>
          ) : null}
        </section>
      </div>
    </AdminPageShell>
  );
}
