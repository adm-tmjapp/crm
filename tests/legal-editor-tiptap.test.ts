import { deepStrictEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { fromEditorDocument, toEditorDocument } from "../src/lib/legal-editor-tiptap";
import type { LegalBlock } from "../src/lib/legal-document";

test("preserva documentos antigos e marcações ao reabrir e salvar", () => {
  const original: LegalBlock[] = [
    { kind: "h1", align: "center", runs: [{ text: "Termos do Motorista", bold: true, size: 24, font: "serif" }] },
    { kind: "h2", runs: [{ text: "Título secundário" }] },
    { kind: "p", align: "justify", runs: [{ text: "Linha 1\nLinha 2", italic: true, font: "mono", size: 17 }, { text: " link", underline: true, href: "https://example.com/politica" }] },
    { kind: "ul", align: "right", runs: [{ text: "Primeiro item" }] },
    { kind: "ul", runs: [{ text: "Segundo item" }] },
    { kind: "ol", runs: [{ text: "Item numerado" }] },
    { kind: "p", runs: [] },
  ];
  deepStrictEqual(fromEditorDocument(toEditorDocument(original)), original);
});

test("mantém agrupamento e ordem de listas, incluindo itens com alinhamento", () => {
  const doc = toEditorDocument([
    { kind: "ol", runs: [{ text: "Dois" }], align: "center" },
    { kind: "ol", runs: [{ text: "Três" }] },
    { kind: "ul", runs: [{ text: "Quatro" }] },
  ]);
  equal(doc.content?.[0].type, "orderedList");
  equal(doc.content?.[0].content?.length, 2);
  equal(doc.content?.[1].type, "bulletList");
});

test("mantém a tela vazia editável sem inventar texto", () => {
  deepStrictEqual(fromEditorDocument(toEditorDocument([])), [{ kind: "p", runs: [] }]);
});

