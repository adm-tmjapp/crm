"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { listUsers, type AdminUser } from "@/services/admin-content-service";
import { MaterialIcon } from "./material-icon";
import base from "./admin-design.module.css";
import styles from "./admin-people.module.css";

const pageSize = 25;
const statuses: Record<string, string> = {
  ACTIVE: "Ativo", BLOCKED: "Bloqueado", PENDING_EMAIL: "E-mail a verificar",
  PENDING_PHONE: "Telefone a verificar", PENDING: "Pendente",
  INACTIVE: "Inativo", UNDER_REVIEW: "Em análise", APPROVED: "Aprovado",
  COMPLETE: "Concluído", COMPLETED: "Concluído", REJECTED: "Rejeitado"
};
const accountFilters = [
  ["ALL", "Todas as contas"], ["ACTIVE", "Ativas"], ["PENDING_EMAIL", "E-mail a verificar"],
  ["PENDING_PHONE", "Telefone a verificar"], ["BLOCKED", "Bloqueadas"]
] as const;
const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Recife" });
const number = new Intl.NumberFormat("pt-BR");

export function peopleStatus(value?: string | null) {
  if (!value) return "Não informado";
  return statuses[value.toUpperCase()] || value.replaceAll("_", " ");
}

function tone(value?: string | null) {
  if (!value || value === "INACTIVE") return base.neutral;
  if (["ACTIVE", "COMPLETED", "APPROVED", "COMPLETE"].includes(value)) return base.good;
  if (["BLOCKED", "REJECTED"].includes(value)) return base.danger;
  return base.pending;
}

function displayDate(value?: string | null) {
  const timestamp = value ? new Date(value) : null;
  return !timestamp || Number.isNaN(timestamp.getTime()) ? "Não informado" : date.format(timestamp);
}

function normalize(value: string | null | undefined) {
  return (value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function matches(user: AdminUser, needle: string) {
  if (!needle) return true;
  if ([user.name, user.phone, user.email].some((value) => normalize(value).includes(needle))) return true;
  const digits = needle.replace(/\D/g, "");
  return /^[0-9+().\s-]+$/.test(needle) && digits.length > 0 &&
    (user.phone || "").replace(/\D/g, "").includes(digits);
}

export function AdminPeopleDirectory({
  role, onOpen, revision = 0
}: {
  role: "driver" | "passenger"; onOpen: (id: string) => void; revision?: number;
}) {
  const id = useId();
  const isDriver = role === "driver";
  const title = isDriver ? "Motoristas" : "Passageiros";
  const itemLabel = isDriver ? "motorista" : "passageiro";
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("ALL");
  const [stage, setStage] = useState("ALL");
  const [query, setQuery] = useState("");
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ key: string; users: AdminUser[]; total: number | null; size: number } | null>(null);
  const [failedKey, setFailedKey] = useState("");
  const key = [role, page, status, revision, retry].join(":");

  useEffect(() => {
    let active = true;
    void listUsers({ role, status: status === "ALL" ? undefined : status, page, limit: pageSize }).then((payload) => {
      if (!active) return;
      const size = payload.limit && payload.limit > 0 ? payload.limit : pageSize;
      const total = typeof payload.total === "number" && payload.total >= 0 ? payload.total : null;
      if (total !== null && page > Math.max(1, Math.ceil(total / size))) {
        setPage(Math.max(1, Math.ceil(total / size)));
        return;
      }
      setResult({ key, users: payload.users || [], total, size });
    }).catch(() => { if (active) setFailedKey(key); });
    return () => { active = false; };
  }, [key, page, role, status]);

  const data = result?.key === key ? result : null;
  const error = failedKey === key;
  const loading = !data && !error;
  const filtered = useMemo(() => {
    const needle = normalize(query.trim());
    return (data?.users || []).filter((user) => matches(user, needle) &&
      (!isDriver || stage === "ALL" || (stage === "UNKNOWN" ? !user.onboardingStatus : user.onboardingStatus === stage)));
  }, [data, isDriver, query, stage]);
  const users = data?.users || [];
  const maxPage = data?.total != null ? Math.max(1, Math.ceil(data.total / data.size)) : null;
  const canNext = !!data && (maxPage !== null ? page < maxPage : users.length >= data.size);
  const cards = [
    { label: status === "ALL" ? "Cadastros na base" : "Contas no filtro", value: data?.total, detail: "Total informado pela API", icon: "groups" },
    { label: "Contas ativas", value: data ? users.filter((user) => user.authStatus === "ACTIVE").length : null, detail: "Nesta página · não indica online", icon: "check" },
    isDriver
      ? { label: "Em análise", value: data ? users.filter((user) => user.onboardingStatus === "UNDER_REVIEW").length : null, detail: "Cadastros nesta página", icon: "fact_check" }
      : { label: "A verificar", value: data ? users.filter((user) => ["PENDING_EMAIL", "PENDING_PHONE"].includes(user.authStatus || "")).length : null, detail: "E-mail ou telefone nesta página", icon: "mail" }
  ];

  function clear() {
    setQuery(""); setStatus("ALL"); setStage("ALL"); setPage(1);
  }

  return (
    <div className={styles.directory}>
      <header className={styles.hero}>
        <div><p><span /> TMJAPP · {isDriver ? "GESTÃO DA OPERAÇÃO" : "ATENDIMENTO"}</p>
          <h1>{title}</h1>
          <div>{isDriver ? "Consulte etapas do cadastro e pendências antes da liberação." : "Localize o cadastro e acesse corridas, pagamentos e suporte."}</div>
        </div>
        {isDriver && <Link className={styles.heroLink} href="/admin/documentos">Revisar cadastros <span aria-hidden="true">→</span></Link>}
      </header>
      <section className={styles.metrics} aria-label="Resumo do cadastro">
        {cards.map((card) => <div key={card.label} className={styles.metric}>
          <span><MaterialIcon name={card.icon} />{card.label}</span>
          <strong>{card.value == null ? "—" : number.format(card.value)}</strong>
          <small>{card.detail}</small>
        </div>)}
      </section>
      <section className={styles.panel} aria-labelledby={id + "-list"}>
        <div className={styles.heading}>
          <div><h2 id={id + "-list"}>Lista de {title.toLowerCase()}</h2><p>Os cadastros mais recentes aparecem primeiro.</p></div>
          <button type="button" className={base.secondary} disabled={loading} onClick={() => setRetry(v => v + 1)}>
            <MaterialIcon name="refresh" className={styles.controlIcon} /> Atualizar
          </button>
        </div>
        <div className={styles.controls}>
          <label>Buscar nesta página<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nome, e-mail ou telefone" /></label>
          <label>Status da conta<select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            {accountFilters.map(([value,label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          {isDriver && <label>Etapa nesta página<select value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="ALL">Todas as etapas</option><option value="COMPLETED">Concluído</option><option value="UNDER_REVIEW">Em análise</option>
            <option value="PENDING">Pendente</option><option value="UNKNOWN">Sem informação</option>
          </select></label>}
          <button type="button" className={base.secondary} disabled={!query && status === "ALL" && stage === "ALL" && page === 1} onClick={clear}>Limpar filtros</button>
        </div>
        {loading ? <p role="status" className={styles.state}>Carregando {title.toLowerCase()}…</p> : null}
        {error ? <p role="alert" className={styles.error}>Não foi possível carregar esta página. Use Atualizar para tentar de novo.</p> : null}
        {data && filtered.length === 0 ? <p className={styles.state}>{users.length ? "Nenhum cadastro desta página corresponde aos filtros. Tente outra página ou limpe os filtros." : "Nenhum cadastro com este status."}</p> : null}
        {data && filtered.length > 0 && (
          <div className={base.tableWrap}>
            <table className={base.driverTable + " " + styles.table} role="table">
              <caption className="sr-only">Lista de {title.toLowerCase()}</caption>
              <thead role="rowgroup"><tr role="row">
                <th role="columnheader" scope="col">{isDriver ? "Motorista" : "Passageiro"}</th>
                <th role="columnheader" scope="col">Status da conta</th>
                {isDriver && <th role="columnheader" scope="col">Etapa do cadastro</th>}
                <th role="columnheader" scope="col">Cadastro em</th>
                <th role="columnheader" scope="col">Ação</th>
              </tr></thead>
              <tbody role="rowgroup">{filtered.map((user) => {
                const name = user.name?.trim() || "Cadastro sem nome";
                const initials = name.split(/\s+/).slice(0,2).map((word) => word[0]).join("").toUpperCase();
                return <tr key={user.id} role="row">
                  <td role="cell"><div className={base.driver}>
                    <span className={base.avatar} aria-hidden="true">{initials}</span>
                    <div><strong>{name}</strong><small>{user.email || user.phone || "Sem contato cadastrado"}</small>{user.email && user.phone && <small>{user.phone}</small>}</div>
                  </div></td>
                  <td role="cell" data-label="Status da conta"><span className={base.badge + " " + tone(user.authStatus)}>{peopleStatus(user.authStatus)}</span></td>
                  {isDriver && <td role="cell" data-label="Etapa do cadastro"><span className={base.badge + " " + tone(user.onboardingStatus)}>{peopleStatus(user.onboardingStatus)}</span></td>}
                  <td role="cell" data-label="Cadastro em">{displayDate(user.createdAt)}</td>
                  <td role="cell"><button type="button" className={base.detailsLink} aria-label={`Abrir perfil de ${name}`} onClick={() => onOpen(user.id)}>Abrir perfil <span aria-hidden="true">›</span></button></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        )}
        <div className={styles.footer}>
          <p aria-live="polite">{data ? `${filtered.length} de ${users.length} registros nesta página` : `Página ${page}`}</p>
          <nav aria-label={`Paginação de ${itemLabel === "motorista" ? "motoristas" : "passageiros"}`}>
            <button type="button" className={base.secondary} disabled={page <= 1 || loading} onClick={() => setPage(v => Math.max(1,v - 1))}>Anterior</button>
            <span>Página {page}{maxPage !== null ? ` de ${maxPage}` : ""}</span>
            <button type="button" className={base.secondary} disabled={!canNext} onClick={() => setPage(v => v + 1)}>Próxima</button>
          </nav>
        </div>
      </section>
    </div>
  );
}
