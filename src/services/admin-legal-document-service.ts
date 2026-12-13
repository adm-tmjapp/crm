import type { LegalAdminDocument, LegalBlock, LegalDocumentId, LegalDraft, LegalVersion } from "@/lib/legal-document";
import { fetchAdminJson } from "@/services/admin-content-service";

function path({ audience, kind }: LegalDocumentId) {
  return `/admin/legal-documents/${audience}/${kind}`;
}

export function getLegalDocument(id: LegalDocumentId, signal?: AbortSignal) {
  return fetchAdminJson<LegalAdminDocument>(path(id), { signal });
}

export function saveLegalDraft(id: LegalDocumentId, blocks: LegalBlock[], expectedRevision: number) {
  return fetchAdminJson<{ draft: LegalDraft }>(`${path(id)}/draft`, {
    method: "PUT",
    body: JSON.stringify({ blocks, expectedRevision }),
  });
}

export function publishLegalDraft(id: LegalDocumentId, expectedRevision: number) {
  return fetchAdminJson<{ document: LegalVersion }>(`${path(id)}/publish`, {
    method: "POST",
    body: JSON.stringify({ expectedRevision }),
  });
}

export function getLegalVersion(id: LegalDocumentId, version: number, signal?: AbortSignal) {
  return fetchAdminJson<{ document: LegalVersion }>(`${path(id)}/versions/${version}`, { signal });
}
