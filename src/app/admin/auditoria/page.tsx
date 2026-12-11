"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { listAuditLogs, type AdminAuditLog } from "@/services/admin-content-service";
import { AdminEmptyState, AdminErrorState, AdminLoadingState } from "@/components/admin/admin-state";
import styles from "@/components/admin/admin-governance.module.css";

const LIMIT = 25;
const ENTITIES: Record<string, string> = {
  ride: "Corrida", driver_document: "Documento", vehicle: "Veículo",
  user: "Usuário", tarifa: "Tarifa", registration: "Cadastro e convites"
};
const ACTIONS: Record<string, string> = {
  ADMIN_CANCEL_RIDE: "Cancelamento de corrida",
  ADMIN_REASSIGN_DRIVER: "Troca de motorista",
  DRIVER_DOCUMENT_APPROVE: "Aprovação de documento",
  DRIVER_DOCUMENT_REJECT: "Rejeição de documento",
  VEHICLE_APPROVE: "Aprovação de veículo",
  VEHICLE_REJECT: "Rejeição de veículo",
  USER_BLOCK: "Bloqueio de usuário",
  USER_UNBLOCK: "Desbloqueio de usuário",
  DRIVER_ONBOARDING_RESET: "Reinício do cadastro do motorista",
  TARIFA_CREATE: "Criação de tarifa",
  TARIFA_UPDATE: "Alteração de tarifa",
  TARIFA_DEACTIVATE: "Desativação de tarifa",
  "registration.mode.changed": "Alteração do modo de cadastro",
  "registration.invites.issued": "Geração de convites",
  "registration.invite.revoked": "Revogação de convite",
  "registration.email_template.saved": "Alteração de modelo de e-mail",
  "registration.invite_email.accepted": "E-mail de convite aceito pelo provedor"
};
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Recife", dateStyle: "short", timeStyle: "medium"
});

function formatDate(value?: string | null) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? dateFormat.format(date) : "Não registrada";
}
function display(labels: Record<string, string>, key?: string | null) {
  return key ? (Object.prototype.hasOwnProperty.call(labels, key) ? labels[key] : key) : "Não informado";
}
function author(log: AdminAuditLog) {
  return log.adminUser?.name || log.adminUser?.email || "Não identificado";
}
function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
type Query = { page: number; action: string; targetType: string };
const initialQuery: Query = { page: 1, action: "", targetType: "" };

export default function AdminAuditoriaPage() {
  const [query, setQuery] = useState<Query>(initialQuery);
  const [search, setSearch] = useState("");
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<AdminAuditLog | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let current = true;
    listAuditLogs({ ...query, limit: LIMIT }).then((result) => {
      if (!current) return;
      setLogs(result.logs || []);
      setTotal(typeof result.total === "number" ? result.total : null);
    }).catch(() => {
      if (current) setError("Não foi possível carregar a auditoria. Tente atualizar.");
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [query]);

  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal();
  }, [selected]);

  const needle = normalize(search);
  const visible = logs.filter((log) => !needle || normalize(
    [author(log), log.adminUser?.email, log.targetId, log.id].filter(Boolean).join(" ")
  ).includes(needle));
  const lastPage = total === null ? null : Math.max(1, Math.ceil(total / LIMIT));
  const hasNext = lastPage === null ? logs.length === LIMIT : query.page < lastPage;
  function load(next: Query) {
    setLoading(true);
    setError("");
    setLogs([]);
    setTotal(null);
    setQuery({ ...next });
  }

  return <div className={styles.page}>
    <header className={styles.hero}>
      <span className={styles.kicker}>CONTROLE ADMINISTRATIVO</span>
      <h1>Auditoria</h1>
      <p>Veja quem fez o quê, quando e em qual registro. Horário de Recife (UTC−3).</p>
    </header>
    <section className={styles.panel} aria-labelledby="audit-heading" aria-busy={loading}>
      <header className={styles.panelHead}>
        <div><h2 id="audit-heading">Histórico de alterações</h2><p>Eventos registrados no painel, do mais recente ao mais antigo.</p></div>
        <button type="button" className={styles.button} onClick={() => load(query)} disabled={loading}>Atualizar</button>
      </header>
      <div className={styles.filters}>
        <label>Ação<select value={query.action} onChange={(e) => load({ ...query, page: 1, action: e.target.value })}>
          <option value="">Todas as ações</option>
          {Object.entries(ACTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Tipo de registro<select value={query.targetType} onChange={(e) => load({ ...query, page: 1, targetType: e.target.value })}>
          <option value="">Todos os tipos</option>
          {Object.entries(ENTITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Buscar nesta página<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Responsável ou ID" /></label>
        <button type="button" className={styles.button} disabled={!query.action && !query.targetType && !search} onClick={() => {
          setSearch("");
          if (query.action || query.targetType) load(initialQuery);
        }}>Limpar filtros</button>
      </div>
      <div className={styles.summary} aria-live="polite">
        {loading || error ? "Ação e tipo filtram todo o histórico." : total !== null
          ? `${total.toLocaleString("pt-BR")} ${total === 1 ? "evento" : "eventos"} no histórico filtrado · ${visible.length} nesta página`
          : `${visible.length} eventos nesta página`}
      </div>
      {loading ? <div className={styles.state}><AdminLoadingState light label="Carregando auditoria..." /></div>
        : error ? <div className={styles.state}><AdminErrorState light message={error} /></div>
        : !visible.length ? <div className={styles.state}><AdminEmptyState light label={needle && logs.length ? "Nenhum resultado para a busca nesta página." : "Nenhum evento encontrado."} /></div>
        : <div className={styles.tableWrap}><table className={styles.table}>
          <thead><tr><th scope="col">Ação</th><th scope="col">Responsável</th><th scope="col">Registro</th><th scope="col">Data e hora</th><th scope="col"><span className="sr-only">Detalhes</span></th></tr></thead>
          <tbody>{visible.map((log) => <tr key={log.id}>
            <td data-label="Ação"><strong>{display(ACTIONS, log.action)}</strong></td>
            <td data-label="Responsável"><span>{author(log)}</span></td>
            <td data-label="Registro"><span>{display(ENTITIES, log.targetType)}{log.targetId ? <small>{log.targetId}</small> : null}</span></td>
            <td data-label="Data e hora"><span>{formatDate(log.createdAt)}</span></td>
            <td><button type="button" className={styles.button} onClick={() => setSelected(log)} aria-label={`Ver detalhes: ${display(ACTIONS, log.action)}, ${formatDate(log.createdAt)}`}>Ver detalhes</button></td>
          </tr>)}</tbody>
        </table></div>}
      <footer className={styles.footer}>
        <span>Página {query.page}{lastPage !== null && lastPage >= query.page ? ` de ${lastPage}` : ""}</span>
        <div>
          <button type="button" className={styles.button} disabled={loading || query.page <= 1} onClick={() => load({ ...query, page: query.page - 1 })}>Anterior</button>
          <button type="button" className={styles.button} disabled={loading || !hasNext} onClick={() => load({ ...query, page: query.page + 1 })}>Próxima</button>
        </div>
      </footer>
    </section>
    <Link className={styles.back} href="/admin/configurações">← Configurações</Link>
    <dialog ref={dialog} className={styles.dialog} onClose={() => setSelected(null)} aria-labelledby="event-title">
      {selected && <>
        <header><h2 id="event-title">{display(ACTIONS, selected.action)}</h2><button className={styles.button} type="button" onClick={() => dialog.current?.close()}>Fechar</button></header>
        <dl>
          <div><dt>Responsável</dt><dd>{author(selected)}</dd></div>
          <div><dt>Data e hora de Recife</dt><dd>{formatDate(selected.createdAt)}</dd></div>
          <div><dt>Tipo de registro</dt><dd>{display(ENTITIES, selected.targetType)}</dd></div>
          <div><dt>ID do registro</dt><dd>{selected.targetId || "Não informado"}</dd></div>
          <div><dt>ID do evento</dt><dd>{selected.id}</dd></div>
          <div><dt>Código da ação</dt><dd>{selected.action || "Não informado"}</dd></div>
        </dl>
      </>}
    </dialog>
  </div>;
}
