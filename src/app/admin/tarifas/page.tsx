"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MaterialIcon } from "@/components/admin/material-icon";
import styles from "@/components/admin/admin-tariffs.module.css";
import base from "@/components/admin/admin-design.module.css";
import {
  createTarifa, deleteTarifa, listProducts, listTarifas, updateTarifa,
  type AdminProduct, type AdminTarifa
} from "@/services/admin-content-service";

type Fare = AdminTarifa & { label?: string };
type FareDraft = {
  label: string; from: string; to: string; active: boolean;
  base: string; perKm: string; fixed: string; rate: string;
};

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" });
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const fareName = (fare: Fare) => fare.label?.trim() || fare.name?.trim() || "Tarifa sem nome";

function inputDate(value?: string) {
  const timestamp = value ? new Date(value) : null;
  return timestamp && !Number.isNaN(timestamp.getTime()) ? timestamp.toISOString().slice(0, 10) : "";
}

function displayDate(value?: string) {
  const parsed = inputDate(value);
  return parsed ? date.format(new Date(parsed)) : "Não informada";
}

function toDraft(fare?: Fare): FareDraft {
  return {
    label: fare ? fare.label || fare.name || "" : "",
    from: inputDate(fare?.vigenciaInicio), to: inputDate(fare?.vigenciaFim), active: fare ? fare.status !== false : false,
    base: String(fare?.valorBase ?? 0), perKm: String(fare?.valorKm ?? 0),
    fixed: String(fare?.custoFixo ?? 0), rate: String(fare?.taxaIntermediacao ?? 0)
  };
}

function isNonNegative(value: string) {
  return value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;
}

function FareStatus({ active }: { active: boolean }) {
  return <span className={base.badge + " " + (active ? base.good : base.neutral)}>{active ? "Ativa" : "Inativa"}</span>;
}

function Calculations({ fare }: { fare: Fare }) {
  const [distance, setDistance] = useState("12");
  const km = isNonNegative(distance) ? Number(distance) : null;
  const baseValue = fare.valorBase || 0;
  const perKm = fare.valorKm || 0;
  const fixed = fare.custoFixo || 0;
  const rate = fare.taxaIntermediacao || 0;
  const subtotal = km == null ? null : baseValue + km * perKm;
  const fee = subtotal == null ? null : subtotal * rate / 100;
  const roughTotal = subtotal == null || fee == null ? null : Number((subtotal + fixed + fee).toFixed(2));
  return (
    <section className={styles.panel} aria-labelledby="tmj-fare-simulation">
      <div className={styles.sectionHeading}>
        <div><h2 id="tmj-fare-simulation">Simular uma corrida</h2><p>Usa a tarifa salva. Não muda o preço de nenhuma corrida.</p></div>
        <label className={styles.distance}>Distância (km)
          <input type="number" min="0" step="any" value={distance} onChange={e => setDistance(e.target.value)} />
        </label>
      </div>
      {roughTotal == null ? <p className={styles.blank}>Informe uma distância igual ou maior que zero.</p> : (
        <div className={styles.calculation}>
          <dl>
            <div><dt>Base + distância</dt><dd>{money.format(subtotal!)}</dd></div>
            <div><dt>Custo fixo</dt><dd>{money.format(fixed)}</dd></div>
            <div><dt>Intermediação ({decimal.format(rate)}% sobre base + distância)</dt><dd>{money.format(fee!)}</dd></div>
          </dl>
          <div className={styles.total}><span>Total estimado</span><strong aria-live="polite">{money.format(roughTotal)}</strong></div>
        </div>
      )}
    </section>
  );
}

export default function AdminTarifasPage() {
  const [fares, setFares] = useState<Fare[]>([]);
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("all");
  const [loading, setLoading] = useState(true);
  const [fatal, setFatal] = useState(false);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<FareDraft | null>(null);
  const [editingId, setEditingId] = useState("");
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [operationError, setOperationError] = useState("");
  const actionPending = useRef(false);
  const catalogRequest = useRef(0);
  const editor = useRef<HTMLDialogElement | null>(null);

  const load = useCallback(async () => {
    const request = ++catalogRequest.current;
    setLoading(true); setFatal(false);
    const [catalog, links] = await Promise.allSettled([listTarifas(), listProducts()]);
    if (request !== catalogRequest.current) return;
    if (catalog.status === "fulfilled") setFares(catalog.value);
    else { setFares([]); setFatal(true); }
    setProducts(links.status === "fulfilled" ? links.value : null);
    setLoading(false);
  }, []);

  const cancelCatalog = useCallback(() => { catalogRequest.current++; }, []);
  useEffect(() => { void load(); return cancelCatalog; }, [load, cancelCatalog]);
  useEffect(() => {
    if (draft && editor.current && !editor.current.open) editor.current.showModal();
  }, [draft]);

  const filtered = fares.filter(fare => (
    (filter === "all" || (filter === "active" ? fare.status !== false : fare.status === false)) &&
    normalize(fareName(fare)).includes(normalize(query.trim()))
  ));
  const selected = filtered.find(fare => fare._id === selectedId) || filtered[0];
  const links = products && selected ? products.filter(product => product.taxaId === selected._id) : null;

  function startEditing(fare?: Fare) {
    if (actionPending.current) return;
    setNotice(""); setOperationError(""); setEditError("");
    setEditingId(fare?._id || "");
    setDraft(toDraft(fare));
  }

  function dismissEditor() {
    if (actionPending.current) return;
    editor.current?.close();
    setDraft(null);
    setEditError("");
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || actionPending.current) return;
    if (!draft.label.trim() || !draft.from || !draft.to || draft.from > draft.to ||
        ![draft.base, draft.perKm, draft.fixed, draft.rate].every(isNonNegative)) {
      setEditError("Confira o nome, as datas e os valores antes de salvar.");
      return;
    }
    const label = draft.label.trim();
    const input = {
      label, name: label, status: draft.active,
      vigenciaInicio: draft.from, vigenciaFim: draft.to,
      valorBase: Number(draft.base), valorKm: Number(draft.perKm),
      custoFixo: Number(draft.fixed), taxaIntermediacao: Number(draft.rate)
    };
    actionPending.current = true;
    setSaving(true); setEditError("");
    try {
      const saved = editingId ? await updateTarifa(editingId, input) : await createTarifa(input);
      setFares(items => editingId ? items.map(item => item._id === saved._id ? saved : item) : [saved, ...items]);
      setSelectedId(saved._id); setQuery(""); setFilter("all");
      setNotice(editingId ? "Tarifa atualizada." : "Tarifa criada.");
      editor.current?.close(); setDraft(null);
    } catch {
      setEditError("Não foi possível salvar a tarifa. Confira os dados e tente novamente.");
    } finally {
      actionPending.current = false; setSaving(false);
    }
  }

  async function deactivate() {
    if (!selected || selected.status === false || actionPending.current) return;
    const activeLinks = links?.filter(product => product.active !== false).length;
    const linkWarning = links === null ? " Não foi possível conferir os produtos vinculados." :
      activeLinks ? " Há tipos de viagem ativos vinculados; eles podem deixar de aparecer no app." : "";
    if (!window.confirm("Desativar " + fareName(selected) + "?" + linkWarning)) return;
    actionPending.current = true;
    setSaving(true); setOperationError(""); setNotice("");
    try {
      await deleteTarifa(selected._id);
      setFares(items => items.map(item => item._id === selected._id ? { ...item, status: false } : item));
      if (filter === "active") setFilter("all");
      setNotice("Tarifa desativada. O histórico foi preservado.");
    } catch {
      setOperationError("Não foi possível desativar a tarifa. Confira seu status antes de tentar novamente.");
    } finally {
      actionPending.current = false; setSaving(false);
    }
  }

  function setField<K extends keyof FareDraft>(field: K, value: FareDraft[K]) {
    setDraft(current => current ? { ...current, [field]: value } : null);
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div><p className={styles.kicker}><i /> TMJAPP · OFERTA DE TRANSPORTE</p><h1>Tarifas</h1><p>Gerencie as regras de preço usadas pelos tipos de viagem.</p></div>
        <button type="button" className={styles.heroAction} onClick={() => startEditing()} disabled={loading || fatal || saving}>+ Nova tarifa</button>
      </header>
      {notice && <p className={styles.success} role="status">{notice}</p>}
      {operationError && <p className={styles.error} role="alert">{operationError}</p>}
      {fatal && <p className={styles.error} role="alert">Não foi possível consultar as tarifas. <button type="button" className={base.detailsLink} onClick={() => void load()}>Tentar novamente</button></p>}
      {loading ? <p className={styles.blank} role="status">Carregando tarifas…</p> : !fatal && (
        <div className={styles.workspace}>
          <section className={styles.panel} aria-labelledby="tmj-fare-catalog">
            <div className={styles.sectionHeading}>
              <div><h2 id="tmj-fare-catalog">Catálogo de tarifas</h2><p>{fares.filter(item => item.status !== false).length} ativas · {fares.filter(item => item.status === false).length} inativas</p></div>
            </div>
            <div className={styles.catalogControls}>
              <label>Buscar por nome<input value={query} type="search" placeholder="Ex.: Urbana" onChange={event => setQuery(event.target.value)} /></label>
              <div className={styles.statusFilters} role="group" aria-label="Filtrar por status">
                {([["all","Todas"],["active","Ativas"],["inactive","Inativas"]] as const).map(([value,label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
              </div>
            </div>
            {filtered.length ? <ul className={styles.catalog}>
              {filtered.map(fare => <li key={fare._id}><button type="button" aria-current={selected?._id === fare._id ? "true" : undefined} onClick={() => { setSelectedId(fare._id); setNotice(""); setOperationError(""); }}>
                <span><strong>{fareName(fare)}</strong><small>{money.format(fare.valorBase || 0)} de base · {money.format(fare.valorKm || 0)}/km</small></span>
                <FareStatus active={fare.status !== false} />
              </button></li>)}
            </ul> : <p className={styles.blank}>{fares.length ? "Nenhuma tarifa corresponde à busca." : "Nenhuma tarifa cadastrada."}</p>}
          </section>

          {selected && (
            <div className={styles.detail}>
              <section className={styles.panel} aria-labelledby="tmj-fare-overview">
                <div className={styles.sectionHeading}>
                  <div><p className={styles.eyebrow}>Tarifa selecionada</p><h2 id="tmj-fare-overview">{fareName(selected)}</h2><FareStatus active={selected.status !== false} /></div>
                  <button type="button" className={base.primary} disabled={saving} onClick={() => startEditing(selected)}>Editar tarifa</button>
                </div>
                <dl className={styles.components}>
                  <div><dt>Valor base</dt><dd>{money.format(selected.valorBase || 0)}</dd></div>
                  <div><dt>Valor por km</dt><dd>{money.format(selected.valorKm || 0)}</dd></div>
                  <div><dt>Custo fixo</dt><dd>{money.format(selected.custoFixo || 0)}</dd></div>
                  <div><dt>Intermediação</dt><dd>{decimal.format(selected.taxaIntermediacao || 0)}%</dd></div>
                </dl>
                <p className={styles.vigencia}><strong>Datas cadastradas:</strong> {displayDate(selected.vigenciaInicio)} a {displayDate(selected.vigenciaFim)}. As datas não ativam ou desativam a tarifa: a cotação atual usa o status.</p>
                <div className={styles.links}>
                  <h3>Tipos de viagem vinculados</h3>
                  <p>{links === null ? "Não foi possível conferir os vínculos." : links.length ? links.map(product => product.name || "Sem nome").join(", ") : "Nenhum tipo de viagem vinculado."}</p>
                  <Link href="/admin/produtos" className={base.detailsLink}>Ver tipos de viagem →</Link>
                </div>
                {selected.status !== false && <details className={styles.actions}><summary>Ações administrativas</summary><button type="button" className={styles.danger} onClick={() => void deactivate()} disabled={saving}>Desativar tarifa</button></details>}
              </section>
              <Calculations fare={selected} key={selected._id} />
            </div>
          )}
        </div>
      )}

      {draft && <dialog ref={editor} className={styles.dialog} aria-labelledby="tmj-fare-editor" onCancel={event => { event.preventDefault(); dismissEditor(); }}>
        <div className={styles.dialogHeader}><h2 id="tmj-fare-editor">{editingId ? "Editar tarifa" : "Nova tarifa"}</h2>
          <button type="button" className={styles.heroAction} disabled={saving} onClick={dismissEditor}>Fechar</button></div>
        <form className={styles.form} onSubmit={save} aria-busy={saving}>
          <fieldset disabled={saving}>
            <legend>Identificação e datas</legend>
            <label className={styles.full}>Nome da tarifa<input value={draft.label} onChange={e => setField("label", e.target.value)} required maxLength={100} /></label>
            <label>Início<input type="date" value={draft.from} onChange={e => setField("from", e.target.value)} required max={draft.to || undefined} /></label>
            <label>Fim<input type="date" value={draft.to} onChange={e => setField("to", e.target.value)} required min={draft.from || undefined} /></label>
          </fieldset>
          <fieldset disabled={saving}>
            <legend>Composição do preço</legend>
            <label>Valor base (R$)<input type="number" min="0" step="any" required value={draft.base} onChange={e => setField("base", e.target.value)} /></label>
            <label>Valor por km (R$)<input type="number" min="0" step="any" required value={draft.perKm} onChange={e => setField("perKm", e.target.value)} /></label>
            <label>Custo fixo (R$)<input type="number" min="0" step="any" required value={draft.fixed} onChange={e => setField("fixed", e.target.value)} /></label>
            <label>Intermediação (%)<input type="number" min="0" step="any" required value={draft.rate} onChange={e => setField("rate", e.target.value)} /></label>
          </fieldset>
          <label className={styles.toggle}><input type="checkbox" checked={draft.active} onChange={e => setField("active", e.target.checked)} disabled={saving} /> Tarifa ativa</label>
          <p className={styles.formNote}>{draft.active ? "Ao salvar ativa, os tipos de viagem vinculados podem usar estes valores nas novas cotações." : "Uma tarifa inativa não é usada nas cotações, mesmo quando vinculada a um tipo de viagem."}</p>
          {editError && <p className={styles.error} role="alert">{editError}</p>}
          <div className={styles.formActions}><button type="button" className={base.secondary} onClick={dismissEditor} disabled={saving}>Cancelar</button><button type="submit" className={base.primary} disabled={saving}>{saving ? "Salvando…" : "Salvar tarifa"}</button></div>
        </form>
      </dialog>}
    </div>
  );
}
