"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import base from "./admin-design.module.css";
import ui from "./admin-queues.module.css";

const timestamp = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Recife" });
export function queueDate(value?: string | null) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? timestamp.format(date) : "—";
}
export const queueSearch = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const labels: Record<string,string> = { PENDING:"Pendente", UNDER_REVIEW:"Em análise", APPROVED:"Aprovado", REJECTED:"Rejeitado", OPEN:"Aberto", IN_PROGRESS:"Em atendimento", RESOLVED:"Resolvido", ACTIVE:"Ativo", INACTIVE:"Inativo" };
export function QueueStatus({ value }: { value?: string | null }) {
  const key=value?.toUpperCase() || "";
  const tone = ["APPROVED","RESOLVED","ACTIVE"].includes(key) ? base.good : key==="REJECTED" ? base.danger : key ? base.pending : base.neutral;
  return <span className={base.badge+" "+tone}>{labels[key] || value || "Não informado"}</span>;
}

export function QueueHero({ title, description, tag, children }: { title:string;description:string;tag:string;children?:ReactNode }) {
  return <header className={ui.hero}><div><p className={ui.kicker}><i /> TMJAPP · {tag}</p><h1>{title}</h1><p>{description}</p></div>{children}</header>;
}

export function QueueDialog({ title, close, children, busy }: { title: string;close:()=>void;children:ReactNode;busy?:boolean }) {
  const ref=useRef<HTMLDialogElement | null>(null);
  useEffect(()=>{ const node=ref.current;if(node&&!node.open)node.showModal(); },[]);
  return <dialog ref={ref} className={ui.dialog} aria-label={title} onCancel={event=>{event.preventDefault();if(!busy)close();}}>
    <header className={ui.dialogHead}><h2>{title}</h2><button type="button" className={ui.button} disabled={busy} onClick={close}>Fechar</button></header>
    <div className={ui.dialogBody}>{children}</div>
  </dialog>;
}

export type ReviewRow = { id:string;title:string;subtitle:string;owner:string;status?:string;createdAt?:string|null;group?:string;preview?:ReactNode };
type ReviewProps = {
  title:string; description:string; searchLabel:string; dataLabel:string; link:{href:string;label:string};
  load:()=>Promise<ReviewRow[]>; act:(ids:string[],action:"approve"|"reject",batch:boolean)=>Promise<void>;
};

export function AdminReviewQueue(props: ReviewProps) {
  const [rows,setRows]=useState<ReviewRow[]>([]);
  const [query,setQuery]=useState("");
  const [group,setGroup]=useState("");
  const [loading,setLoading]=useState(true);
  const [failed,setFailed]=useState(false);
  const [actionError,setActionError]=useState("");
  const [notice,setNotice]=useState("");
  const [selected,setSelected]=useState<string[]>([]);
  const [preview,setPreview]=useState<ReviewRow|null>(null);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const request=useRef(0);

  const loadRows=props.load;
  const invalidate=useCallback(()=>{request.current++;},[]);
  useEffect(()=>{
    let active=true;
    void loadRows().then(data=>{if(active)setRows(data);}).catch(()=>{if(active)setFailed(true);})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;invalidate();};
  },[loadRows,invalidate]);

  async function refresh() {
    const id=++request.current;
    setLoading(true);setFailed(false);
    try{const data=await loadRows();if(id===request.current){setRows(data);setSelected([]);}}
    catch{if(id===request.current)setFailed(true);}
    finally{if(id===request.current)setLoading(false);}
  }

  const visible=rows.filter(row=>(!group||row.group===group)&&queueSearch([row.title,row.subtitle,row.owner].join(" ")).includes(queueSearch(query.trim())));
  const groups=Array.from(new Set(rows.map(row=>row.group).filter((key): key is string=>Boolean(key)))).sort();
  const current=selected.filter(id=>visible.some(row=>row.id===id));
  function select(id:string){setSelected(items=>items.includes(id)?items.filter(item=>item!==id):[...items,id]);}

  async function decide(ids:string[],action:"approve"|"reject",batch=false){
    if(lock.current||!ids.length)return;
    const verb=action==="approve"?"Aprovar":"Rejeitar";
    if(!window.confirm(verb+" "+(ids.length===1?"este registro?":ids.length+" registros selecionados?")))return;
    lock.current=true;setBusy(true);setNotice("");setActionError("");
    try{
      await props.act(ids,action,batch);
      setPreview(null);await refresh();
      setNotice(ids.length===1?"Decisão registrada.":"Decisões enviadas. Confira a fila atualizada.");
    }catch{
      setActionError("Não foi possível confirmar a ação. Atualize a fila antes de tentar novamente.");
    }finally{lock.current=false;setBusy(false);}
  }

  return <div className={ui.page}>
    <QueueHero title={props.title} description={props.description} tag="SEGURANÇA E CADASTROS">
      <Link className={ui.button} href={props.link.href}>{props.link.label} →</Link>
    </QueueHero>
    <section className={ui.metrics} aria-label="Resumo da fila">
      <article className={ui.metric}><span>Na fila carregada</span><strong>{loading||failed?"—":rows.length}</strong><small>Até 50 registros retornados</small></article>
      <article className={ui.metric}><span>Visíveis no filtro</span><strong>{loading||failed?"—":visible.length}</strong><small>Busca na fila carregada</small></article>
      <article className={ui.metric}><span>Selecionados</span><strong>{current.length}</strong><small>Somente registros visíveis</small></article>
    </section>
    {notice&&<p role="status" className={ui.success}>{notice}</p>}
    {actionError&&!preview&&<p role="alert" className={ui.error}>{actionError}</p>}
    <section className={ui.panel} aria-label="Fila de revisão">
      <div className={ui.heading}><div><h2>Fila de revisão</h2><p>Abra a ficha para conferir antes de decidir.</p></div><button type="button" disabled={busy||loading} className={ui.button} onClick={()=>void refresh()}>Atualizar</button></div>
      <div className={ui.filters}>
        <label>Buscar nesta fila<input type="search" value={query} placeholder={props.searchLabel} onChange={e=>{setQuery(e.target.value);setSelected([]);}} /></label>
        {groups.length>0&&<label>{props.dataLabel}<select value={group} onChange={e=>{setGroup(e.target.value);setSelected([]);}}>
          <option value="">Todos</option>{groups.map(item=><option key={item}>{item}</option>)}
        </select></label>}
        <button type="button" className={ui.button} disabled={!query&&!group} onClick={()=>{setQuery("");setGroup("");setSelected([]);}}>Limpar</button>
      </div>
      {loading&&<p role="status" className={ui.state}>Consultando pendências…</p>}
      {failed&&<p role="alert" className={ui.error}>Não foi possível carregar a fila. Use Atualizar para tentar de novo.</p>}
      {!failed&&!loading&&visible.length===0&&<p className={ui.state}>{rows.length?"Nenhuma pendência corresponde ao filtro.":"Nenhuma pendência nesta fila."}</p>}
      {!loading&&!failed&&visible.length>0&&<>
        <div className={ui.selection}>
          <label><input type="checkbox" disabled={busy} checked={current.length===visible.length} onChange={()=>setSelected(current.length===visible.length?[]:visible.map(row=>row.id))} /> Selecionar visíveis</label>
          <span>{current.length} selecionado(s)</span>
          {current.length>0&&<div className={ui.actions}><button type="button" className={ui.button} disabled={busy} onClick={()=>void decide(current,"approve",true)}>Aprovar selecionados</button>
            <button type="button" className={ui.danger} disabled={busy} onClick={()=>void decide(current,"reject",true)}>Rejeitar selecionados</button></div>}
        </div>
        <div className={ui.wrap}><table className={ui.table} role="table">
          <caption className="sr-only">Registros pendentes</caption>
          <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader"><span className="sr-only">Seleção</span></th>
            <th scope="col" role="columnheader">Registro</th><th scope="col" role="columnheader">Responsável pelo cadastro</th><th scope="col" role="columnheader">Status</th>
            <th scope="col" role="columnheader">Enviado em</th><th scope="col" role="columnheader">Ação</th></tr></thead>
          <tbody role="rowgroup">{visible.map(row=><tr role="row" key={row.id}>
            <td role="cell" className={ui.rowCheck}><label><input type="checkbox" disabled={busy} checked={current.includes(row.id)} aria-label={"Selecionar "+row.title+" de "+row.owner} onChange={()=>select(row.id)} /></label></td>
            <td role="cell"><strong>{row.title}</strong><small>{row.subtitle}</small></td>
            <td role="cell" data-label="Responsável">{row.owner}</td>
            <td role="cell" data-label="Status"><QueueStatus value={row.status} /></td>
            <td role="cell" data-label="Enviado em">{queueDate(row.createdAt)}</td>
            <td role="cell"><button type="button" className={ui.button} disabled={busy} onClick={()=>{setActionError("");setPreview(row);}}>Revisar ficha</button></td>
          </tr>)}</tbody>
        </table></div>
      </>}
    </section>
    {preview&&<QueueDialog title={preview.title} busy={busy} close={()=>{setPreview(null);setActionError("");}}>
      <div><QueueStatus value={preview.status}/></div>
      <dl className={ui.facts}><div><dt>Cadastro</dt><dd>{preview.owner}</dd></div><div><dt>Enviado em</dt><dd>{queueDate(preview.createdAt)}</dd></div>
        <div><dt>Referência</dt><dd>{preview.subtitle}</dd></div></dl>
      {preview.preview}
      {actionError&&<p className={ui.error} role="alert">{actionError}</p>}
      <div className={ui.actions}>
        <button type="button" className={base.primary} disabled={busy||!!actionError} onClick={()=>void decide([preview.id],"approve")}>Aprovar registro</button>
        <button type="button" className={ui.danger} disabled={busy||!!actionError} onClick={()=>void decide([preview.id],"reject")}>Rejeitar registro</button>
      </div>
    </QueueDialog>}
  </div>;
}
