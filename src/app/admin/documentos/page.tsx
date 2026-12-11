"use client";

import { AdminReviewQueue, type ReviewRow } from "@/components/admin/admin-review-queue";
import { approveDocument, batchApproveDocuments, batchRejectDocuments, listPendingDocuments, rejectDocument } from "@/services/admin-content-service";
import { getApiBaseUrl } from "@/lib/api";
import base from "@/components/admin/admin-design.module.css";
import ui from "@/components/admin/admin-queues.module.css";

const documentTypes: Record<string,string> = { RESIDENCE_PROOF:"Comprovante de residência", CRIMINAL_RECORD:"Antecedentes criminais", SELFIE:"Selfie", OUTRO:"Outro documento" };
const sides: Record<string,string> = { FRONT:"Frente", BACK:"Verso" };

function safeFile(value?: string | null) {
  if (!value) return null;
  try {
    const api = getApiBaseUrl().replace(/\/api\/v2$/, "");
    const url = new URL(value, api + "/");
    return url.protocol === "https:" || (url.protocol === "http:" && url.origin === new URL(api).origin) ? url : null;
  } catch { return null; }
}

function fileView(value?: string | null, filename?: string | null) {
  const file = safeFile(value);
  if (!file) return <p>Arquivo não disponível para visualização.</p>;
  const image = /\.(png|jpe?g|webp|gif)$/i.test(file.pathname);
  const pdf = /\.pdf$/i.test(file.pathname);
  return <>
    <div><a href={file.href} target="_blank" rel="noopener noreferrer" className={base.detailsLink}>Abrir arquivo em nova aba ↗</a></div>
    {image && <div className={ui.preview}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={file.href} alt={filename || "Documento enviado"} referrerPolicy="no-referrer" />
    </div>}
    {pdf && <div className={ui.preview}><iframe src={file.href} title={filename || "Prévia do documento PDF"} referrerPolicy="no-referrer" sandbox="" /></div>}
  </>;
}

async function load(): Promise<ReviewRow[]> {
  return (await listPendingDocuments()).map(item => ({
    id: item.id,
    title: item.type ? documentTypes[item.type] || item.type : "Documento sem tipo",
    subtitle: [item.side ? sides[item.side] || item.side : undefined, item.filename].filter(Boolean).join(" · ") || "Arquivo digital",
    owner: item.user?.name || item.user?.email || "Solicitante não identificado",
    status: item.status,
    createdAt: item.createdAt,
    group: item.type ? documentTypes[item.type] || item.type : undefined,
    preview: fileView(item.fileUrl,item.filename)
  }));
}

async function act(ids: string[], action: "approve" | "reject", batch: boolean) {
  if (batch) return action === "approve" ? batchApproveDocuments(ids) : batchRejectDocuments(ids);
  return action === "approve" ? approveDocument(ids[0]) : rejectDocument(ids[0]);
}

export default function AdminDocumentsPage() {
  return <AdminReviewQueue title="Aprovações de documentos" description="Confira os arquivos enviados e revise cada pendência antes de decidir."
    searchLabel="Tipo, arquivo ou solicitante" dataLabel="Tipo de documento" link={{href:"/admin/veiculos",label:"Ver veículos"}} load={load} act={act} />;
}
