"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { listSupportTickets, type AdminSupportTicket } from "@/services/admin-content-service";
import { QueueDialog, QueueHero, QueueStatus, queueDate, queueSearch } from "./admin-review-queue";
import ui from "./admin-queues.module.css";

const statuses: Record<string,string> = { OPEN:"Aberto", IN_PROGRESS:"Em atendimento", UNDER_REVIEW:"Em análise", RESOLVED:"Resolvido" };
const issues: Record<string,string> = { SECURITY_INCIDENT:"Segurança", PAYMENT_ISSUE:"Pagamento", FORGOTTEN_OBJECT:"Objeto esquecido", PASSENGER_ABSENT:"Passageiro ausente", OTHER:"Outro" };
const limit=25;

export function AdminSupportPage({ issueCode }: { issueCode?: string }) {
  const security=issueCode==="SECURITY_INCIDENT";
  const [status,setStatus]=useState("");
  const [type,setType]=useState("");
  const [query,setQuery]=useState("");
  const [page,setPage]=useState(1);
  const [retry,setRetry]=useState(0);
  const key=[issueCode,type,status,page,retry].join(":");
  const [data,setData]=useState<{key:string;items:AdminSupportTicket[];total:number|null}|null>(null);
  const [failed,setFailed]=useState("");
  const [selected,setSelected]=useState<AdminSupportTicket|null>(null);

  useEffect(()=>{
    let alive=true;
    void listSupportTickets({status:status||undefined,issueCode:issueCode||type||undefined,page,limit}).then(result=>{
      if(alive)setData({key,items:result.tickets||[],total:result.total??null});
    }).catch(()=>{if(alive)setFailed(key);});
    return ()=>{alive=false;};
  },[issueCode,key,page,status,type]);

  const result=data?.key===key?data:null;
  const error=failed===key;
  const loading=!result&&!error;
  const tickets=result?.items||[];
  const visible=tickets.filter(ticket=>queueSearch([ticket.id,ticket.rideId,ticket.subject].filter(Boolean).join(" ")).includes(queueSearch(query.trim())));
  const pages=Math.max(1,Math.ceil((result?.total??0)/limit));

  return <div className={ui.page}>
    <QueueHero title={security?"Segurança e incidentes":"Suporte operacional"} tag="SEGURANÇA E CADASTROS"
      description={security?"Consulte os incidentes de segurança registrados nas corridas.":"Localize chamados pelo protocolo, assunto ou corrida."}>
      <Link className={ui.button} href={security?"/admin/suporte":"/admin/seguranca"}>{security?"Ver central de suporte":"Ver incidentes de segurança"} →</Link>
    </QueueHero>
    <section className={ui.metrics} aria-label="Resumo dos chamados">
      <article className={ui.metric}><span>{security?"Incidentes no filtro":"Chamados no filtro"}</span><strong>{result?.total??"—"}</strong><small>Total informado pela API</small></article>
      <article className={ui.metric}><span>Abertos</span><strong>{result?tickets.filter(ticket=>ticket.status==="OPEN").length:"—"}</strong><small>Só nesta página</small></article>
      <article className={ui.metric}><span>Em atendimento ou análise</span><strong>{result?tickets.filter(ticket=>["IN_PROGRESS","UNDER_REVIEW"].includes(ticket.status)).length:"—"}</strong><small>Só nesta página</small></article>
    </section>
    <section className={ui.panel} aria-labelledby="ticket-list-title">
      <div className={ui.heading}><div><h2 id="ticket-list-title">{security?"Fila de incidentes":"Fila de chamados"}</h2><p>Consulta de protocolos e ocorrências registradas.</p></div>
        <button className={ui.button} type="button" disabled={loading} onClick={()=>setRetry(v=>v+1)}>Atualizar</button></div>
      <div className={ui.filters}>
        <label>Buscar nesta página<input type="search" value={query} placeholder="Protocolo, assunto ou corrida" onChange={event=>setQuery(event.target.value)} /></label>
        <label>Status<select value={status} onChange={event=>{setStatus(event.target.value);setPage(1);}}><option value="">Todos os status</option>
          {Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select></label>
        {!security&&<label>Tipo<select value={type} onChange={event=>{setType(event.target.value);setPage(1);}}><option value="">Todos os tipos</option>
          {Object.entries(issues).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select></label>}
        <button className={ui.button} type="button" disabled={!status&&!type&&!query&&page===1} onClick={()=>{setStatus("");setType("");setQuery("");setPage(1);}}>Limpar</button>
      </div>
      {loading&&<p className={ui.state} role="status">Carregando registros…</p>}
      {error&&<p className={ui.error} role="alert">Não foi possível carregar os registros. Use Atualizar para tentar de novo.</p>}
      {result&&visible.length===0&&<p className={ui.state}>{tickets.length?"Nenhum registro corresponde à busca nesta página.":"Nenhum registro no filtro selecionado."}</p>}
      {visible.length>0&&<div className={ui.wrap}><table className={ui.table} role="table">
        <caption className="sr-only">Registros operacionais filtrados</caption>
        <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Assunto e protocolo</th><th scope="col" role="columnheader">Tipo</th><th scope="col" role="columnheader">Status</th>
          <th scope="col" role="columnheader">Última atualização</th><th scope="col" role="columnheader">Ação</th></tr></thead>
        <tbody role="rowgroup">{visible.map(ticket=><tr key={ticket.id} role="row">
          <td role="cell"><strong>{ticket.subject||issues[ticket.issueCode]||"Solicitação"}</strong><small>{ticket.id}</small></td>
          <td role="cell" data-label="Tipo">{issues[ticket.issueCode]||ticket.issueCode}</td>
          <td role="cell" data-label="Status"><QueueStatus value={ticket.status} /></td>
          <td role="cell" data-label="Última atualização">{queueDate(ticket.updatedAt||ticket.createdAt)}</td>
          <td role="cell"><button type="button" className={ui.button} onClick={()=>setSelected(ticket)}>Ver ocorrência</button></td>
        </tr>)}</tbody>
      </table></div>}
      <nav className={ui.footer} aria-label="Paginação de chamados">
        <span>Página {page}{result?.total!=null?" de "+pages:""}</span><div className={ui.actions}>
          <button type="button" className={ui.button} disabled={loading||page===1} onClick={()=>setPage(v=>v-1)}>Anterior</button>
          <button type="button" className={ui.button} disabled={!result||(result.total==null?tickets.length<limit:page>=pages)} onClick={()=>setPage(v=>v+1)}>Próxima</button>
        </div>
      </nav>
    </section>
    {selected&&<QueueDialog title={selected.subject||"Detalhes da ocorrência"} close={()=>setSelected(null)}>
      <div><QueueStatus value={selected.status} /></div>
      <dl className={ui.facts}><div><dt>Protocolo</dt><dd>{selected.id}</dd></div><div><dt>Corrida</dt><dd>{selected.rideId||"Não informada"}</dd></div>
        <div><dt>Tipo</dt><dd>{issues[selected.issueCode]||selected.issueCode}</dd></div><div><dt>Última atualização</dt><dd>{queueDate(selected.updatedAt||selected.createdAt)}</dd></div></dl>
      <div><strong>Relato registrado</strong><p>{selected.description||selected.message||"Sem descrição disponível."}</p></div>
    </QueueDialog>}
  </div>;
}
