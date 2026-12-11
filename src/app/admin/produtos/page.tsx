"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { MaterialIcon } from "@/components/admin/material-icon";
import {
  createProduct, listProducts, listTarifas, updateProduct, type AdminProduct, type AdminTarifa
} from "@/services/admin-content-service";
import styles from "@/components/admin/admin-products.module.css";
import base from "@/components/admin/admin-design.module.css";

type Fare = AdminTarifa & { label?: string };
type Draft = { id?: string; name: string; icon: string; taxaId: string; active: boolean };
type Offer = "ready" | "missing" | "disabledFare" | "hidden" | "unknown";
const labels: Record<Offer, string> = {
  ready: "Disponível com preço", missing: "Sem tarifa válida", disabledFare: "Tarifa inativa",
  hidden: "Oculto no app", unknown: "Vínculo não verificado"
};
const explanations: Record<Offer, string> = {
  ready: "Tipo ativo com tarifa ativa. Pode ser oferecido em novas cotações.",
  missing: "Pode aparecer sem preço, mas não pode ser selecionado. Vincule uma tarifa ativa.",
  disabledFare: "O tipo está ativo no cadastro, mas a tarifa inativa o retira das novas cotações.",
  hidden: "Este tipo não entra em novas cotações. O histórico das corridas é preservado.",
  unknown: "Não foi possível consultar as tarifas. Atualize antes de publicar este tipo."
};
const nameOfFare = (fare: Fare) => fare.label?.trim() || fare.name?.trim() || "Tarifa sem nome";
const displayName = (product: AdminProduct) => product.name?.trim() || "Tipo sem nome";
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

function getOffer(product: AdminProduct, fares: Fare[] | null): Offer {
  if (product.active === false) return "hidden";
  if (!product.taxaId) return "missing";
  if (fares === null) return "unknown";
  const fare = fares.find(item => item._id === product.taxaId);
  return !fare ? "missing" : fare.status === false ? "disabledFare" : "ready";
}

function OfferBadge({ status }: { status: Offer }) {
  const tone = status === "ready" ? base.good : status === "hidden" || status === "unknown" ? base.neutral : base.pending;
  return <span className={base.badge + " " + tone}>{labels[status]}</span>;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [fares, setFares] = useState<Fare[] | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "ready" | "attention" | "hidden">("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [hint, setHint] = useState("");
  const [error, setError] = useState("");
  const [editorError, setEditorError] = useState("");
  const [saving, setSaving] = useState(false);
  const requestId = useRef(0);
  const locked = useRef(false);
  const editor = useRef<HTMLDialogElement | null>(null);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true); setLoadError(false);
    const [catalog, tariffs] = await Promise.allSettled([listProducts(), listTarifas()]);
    if (id !== requestId.current) return;
    if (catalog.status === "fulfilled") setProducts(catalog.value);
    else { setProducts([]); setLoadError(true); }
    setFares(tariffs.status === "fulfilled" ? tariffs.value : null);
    setLoading(false);
  }, []);
  const invalidate = useCallback(() => { requestId.current++; }, []);
  useEffect(() => { void load(); return invalidate; }, [load, invalidate]);
  useEffect(() => {
    if (draft && editor.current && !editor.current.open) editor.current.showModal();
  }, [draft]);

  const options = new Map((fares || []).map(fare => [fare._id, fare]));
  const byOffer = products.map(product => ({ product, offer: getOffer(product, fares), fare: options.get(product.taxaId || "") }));
  const filtered = byOffer.filter(({ product, offer, fare }) =>
    (filter === "all" || (filter === "attention" ? ["missing", "disabledFare", "unknown"].includes(offer) : offer === filter)) &&
    normalize(displayName(product) + " " + (fare ? nameOfFare(fare) : "")).includes(normalize(query.trim())));
  const selected = filtered.find(({ product }) => product._id === selectedId) || filtered[0];
  const { product, offer, fare } = selected || {};
  const linkedDraftFare = options.get(draft?.taxaId || "");
  const draftActiveUnavailable = !!draft?.active && (!linkedDraftFare || linkedDraftFare.status === false);
  const activeFares = (fares || []).filter(item => item.status !== false);

  function startEdit(item?: AdminProduct) {
    if (locked.current) return;
    setHint(""); setError(""); setEditorError("");
    setDraft(item ? { id: item._id, name: item.name || "", icon: item.icon || "", taxaId: item.taxaId || "", active: item.active !== false }
      : { name: "", icon: "", taxaId: "", active: false });
  }

  function closeEditor() {
    if (locked.current) return;
    editor.current?.close();
    setEditorError(""); setDraft(null);
  }

  function setField<K extends keyof Draft>(field: K, value: Draft[K]) {
    setDraft(current => current ? { ...current, [field]: value } : null);
  }

  function updateLocal(saved: AdminProduct) {
    setProducts(items => items.some(item => item._id === saved._id)
      ? items.map(item => item._id === saved._id ? saved : item) : [saved, ...items]);
    setSelectedId(saved._id);
    setQuery(""); setFilter("all");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || locked.current) return;
    if (!draft.name.trim() || draftActiveUnavailable) {
      setEditorError(!draft.name.trim() ? "Informe o nome do tipo de viagem." : "Escolha uma tarifa ativa antes de publicar no app.");
      return;
    }
    const input = { name: draft.name.trim(), icon: draft.icon.trim() || undefined, taxaId: draft.taxaId || undefined, active: draft.active };
    locked.current = true; setSaving(true); setEditorError("");
    try {
      const saved = draft.id ? await updateProduct(draft.id, input) : await createProduct(input);
      updateLocal(saved);
      setHint(draft.id ? "Tipo de viagem atualizado." : "Tipo de viagem criado.");
      editor.current?.close(); setDraft(null);
    } catch {
      setEditorError("Não foi possível salvar. Confira o vínculo da tarifa e tente novamente.");
    } finally { locked.current = false; setSaving(false); }
  }

  async function toggle(item: AdminProduct) {
    if (locked.current) return;
    const active = item.active === false;
    const linked = options.get(item.taxaId || "");
    if (active && (!linked || linked.status === false)) {
      startEdit(item);
      setEditorError("Para disponibilizar no app, primeiro vincule uma tarifa ativa.");
      return;
    }
    if (!window.confirm((active ? "Disponibilizar " : "Ocultar ") + displayName(item) + " para novas cotações?")) return;
    locked.current = true; setSaving(true); setHint(""); setError("");
    try {
      const saved = await updateProduct(item._id, { name: item.name || "", icon: item.icon, taxaId: item.taxaId, active });
      updateLocal(saved);
      setHint(active ? "Tipo de viagem disponibilizado para novas cotações." : "Tipo de viagem ocultado. O histórico foi mantido.");
    } catch {
      setError("Não foi possível confirmar a mudança. Atualize o catálogo e confira o status.");
    } finally { locked.current = false; setSaving(false); }
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div><p><i /> TMJAPP · OFERTA DE TRANSPORTE</p><h1>Tipos de viagem</h1><span>Organize o catálogo que o passageiro encontra ao pedir uma corrida.</span></div>
        <button type="button" className={styles.heroAction} onClick={() => startEdit()} disabled={saving || loading || loadError}>+ Novo tipo</button>
      </header>
      {loading && <p className={styles.blank} role="status">Carregando tipos de viagem…</p>}
      {hint && <p className={styles.success} role="status">{hint}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {loadError && <p className={styles.error} role="alert">Não foi possível carregar o catálogo. <button type="button" className={base.detailsLink} onClick={() => void load()}>Tentar novamente</button></p>}
      {!loading && !loadError && <>
        {fares === null && <p className={styles.blank} role="status">O catálogo carregou, mas as tarifas não puderam ser verificadas. <button type="button" className={base.detailsLink} onClick={() => void load()}>Atualizar tarifas</button></p>}
        <section className={styles.summary} aria-label="Resumo da oferta">
          {([
            ["ready", "Com preço", byOffer.filter(item => item.offer === "ready").length],
            ["attention", "Precisa de revisão", byOffer.filter(item => ["missing", "disabledFare", "unknown"].includes(item.offer)).length],
            ["hidden", "Ocultos no app", byOffer.filter(item => item.offer === "hidden").length]
          ] as const).map(([value,label,count]) => <button type="button" aria-pressed={filter === value} key={value}
            onClick={() => setFilter(filter === value ? "all" : value)}><span>{label}</span><strong>{value === "ready" && fares === null ? "—" : count}</strong></button>)}
        </section>
        <div className={styles.workspace}>
          <section className={styles.panel} aria-labelledby="tmj-trip-catalog">
            <div className={styles.heading}><div><h2 id="tmj-trip-catalog">Catálogo de viagem</h2><p>{products.length} tipo(s) cadastrado(s)</p></div>
              {filter !== "all" && <button className={base.detailsLink} type="button" onClick={() => setFilter("all")}>Ver todos</button>}</div>
            <label className={styles.search}>Buscar no catálogo<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nome do tipo ou da tarifa" /></label>
            {filtered.length ? <ul className={styles.list}>{filtered.map(item => (
              <li key={item.product._id}><button type="button" aria-current={product?._id === item.product._id ? "true" : undefined} onClick={() => setSelectedId(item.product._id)}>
                <MaterialIcon name="directions_car" /><span><strong>{displayName(item.product)}</strong><small>{item.fare ? nameOfFare(item.fare) : "Tarifa não confirmada"}</small><OfferBadge status={item.offer} /></span>
              </button></li>
            ))}</ul> : <p className={styles.blank}>{products.length ? "Nenhum tipo corresponde ao filtro." : "Nenhum tipo de viagem cadastrado."}</p>}
          </section>

          {product && offer && <section className={styles.panel} aria-labelledby="tmj-trip-selected">
            <div className={styles.heading}>
              <div><p className={styles.kickerLabel}>Tipo selecionado</p><h2 id="tmj-trip-selected">{displayName(product)}</h2><OfferBadge status={offer} /></div>
              <button type="button" onClick={() => startEdit(product)} className={base.primary} disabled={saving}>Editar tipo</button>
            </div>
            <p className={styles.explanation}>{explanations[offer]}</p>
            <dl className={styles.fareHeader}>
              <div><dt>Status do cadastro</dt><dd>{product.active === false ? "Inativo" : "Ativo"}</dd></div>
              <div><dt>Tarifa vinculada</dt><dd>{fare ? nameOfFare(fare) : product.taxaId && fares === null ? "Não verificada" : "Sem tarifa válida"}</dd></div>
            </dl>
            {fare && <dl className={styles.fareValues}>
              <div><dt>Valor base</dt><dd>{money.format(fare.valorBase || 0)}</dd></div>
              <div><dt>Valor por km</dt><dd>{money.format(fare.valorKm || 0)}</dd></div>
              <div><dt>Custo fixo</dt><dd>{money.format(fare.custoFixo || 0)}</dd></div>
              <div><dt>Intermediação</dt><dd>{decimal.format(fare.taxaIntermediacao || 0)}%</dd></div>
            </dl>}
            <div className={styles.actions}>
              <Link href="/admin/tarifas" className={base.detailsLink}>Consultar tarifas →</Link>
              <button type="button" className={base.secondary} disabled={saving} onClick={() => void toggle(product)}>
                {product.active === false ? "Disponibilizar no app" : "Ocultar no app"}
              </button>
            </div>
          </section>}
        </div>
      </>}

      {draft && <dialog ref={editor} className={styles.dialog} aria-labelledby="tmj-trip-editor" onCancel={event => { event.preventDefault(); closeEditor(); }}>
        <div className={styles.dialogHeader}><h2 id="tmj-trip-editor">{draft.id ? "Editar tipo de viagem" : "Novo tipo de viagem"}</h2>
          <button type="button" className={styles.heroAction} disabled={saving} onClick={closeEditor}>Fechar</button></div>
        <form className={styles.form} onSubmit={save} aria-busy={saving}>
          <label>Nome no aplicativo<input value={draft.name} onChange={e => setField("name", e.target.value)} placeholder="Ex.: Econômico" required maxLength={100} /></label>
          <label>Tarifa vinculada<select value={draft.taxaId} onChange={e => setField("taxaId", e.target.value)} disabled={fares === null || saving}>
            <option value="" disabled={Boolean(products.find(item => item._id === draft.id)?.taxaId)}>Selecione uma tarifa</option>
            {draft.taxaId && (!linkedDraftFare || linkedDraftFare.status === false) && <option value={draft.taxaId}>{linkedDraftFare ? nameOfFare(linkedDraftFare) + " (inativa)" : "Tarifa atual não verificada"}</option>}
            {activeFares.map(item => <option key={item._id} value={item._id}>{nameOfFare(item)}</option>)}
          </select></label>
          <label className={styles.toggle}><input type="checkbox" checked={draft.active} onChange={e => setField("active", e.target.checked)} disabled={saving} /> Disponível para passageiros</label>
          <p className={styles.note}>{draft.active ? "Para publicar este tipo, selecione uma tarifa ativa." : "Salvo como inativo, este tipo não aparece para novas cotações."}</p>
          <details className={styles.extra}><summary>Opções de exibição</summary>
            <label>Ícone do aplicativo<input value={draft.icon} onChange={e => setField("icon", e.target.value)} placeholder="Ex.: local_taxi" /></label>
          </details>
          {editorError && <p role="alert" className={styles.error}>{editorError}</p>}
          {draftActiveUnavailable && !editorError && <p className={styles.warning}>O vínculo atual não permite publicar. Selecione uma tarifa ativa ou deixe o tipo inativo.</p>}
          <div className={styles.actions}>
            <button type="button" onClick={closeEditor} className={base.secondary} disabled={saving}>Cancelar</button>
            <button type="submit" className={base.primary} disabled={saving || draftActiveUnavailable}>{saving ? "Salvando…" : "Salvar tipo de viagem"}</button>
          </div>
        </form>
      </dialog>}
    </div>
  );
}
