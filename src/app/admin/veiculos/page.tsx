"use client";

import { AdminReviewQueue, QueueStatus, type ReviewRow } from "@/components/admin/admin-review-queue";
import { approveVehicle, batchApproveVehicles, batchRejectVehicles, listPendingVehicles, rejectVehicle } from "@/services/admin-content-service";
import ui from "@/components/admin/admin-queues.module.css";

async function load(): Promise<ReviewRow[]> {
  return (await listPendingVehicles()).map(item => ({
    id: item.id,
    title: [item.manufacturer, item.modelName].filter(Boolean).join(" ") || "Veículo sem modelo",
    subtitle: item.vehiclePlate || "Placa não informada",
    owner: item.owner?.name || item.owner?.email || "Proprietário não identificado",
    status: item.status || item.documentationStatus,
    createdAt: item.createdAt,
    group: item.manufacturer,
    preview: <dl className={ui.facts}>
      <div><dt>Placa</dt><dd>{item.vehiclePlate || "Não informada"}</dd></div>
      <div><dt>Fabricante</dt><dd>{item.manufacturer || "Não informado"}</dd></div>
      <div><dt>Modelo</dt><dd>{item.modelName || "Não informado"}</dd></div>
      <div><dt>Documentação</dt><dd><QueueStatus value={item.documentationStatus} /></dd></div>
      <div><dt>Contato cadastrado</dt><dd>{item.owner?.email || item.owner?.phone || "Não informado"}</dd></div>
    </dl>
  }));
}

async function act(ids: string[], action: "approve" | "reject", batch: boolean) {
  if (batch) return action === "approve" ? batchApproveVehicles(ids) : batchRejectVehicles(ids);
  return action === "approve" ? approveVehicle(ids[0]) : rejectVehicle(ids[0]);
}

export default function AdminVehiclesPage() {
  return <AdminReviewQueue title="Veículos pendentes" description="Confira placa, modelo e proprietário antes de aprovar um veículo."
    searchLabel="Placa, modelo ou proprietário" dataLabel="Fabricante" link={{href:"/admin/documentos",label:"Ver aprovações"}} load={load} act={act} />;
}
