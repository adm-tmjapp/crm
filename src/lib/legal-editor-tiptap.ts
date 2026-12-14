import type { JSONContent } from "@tiptap/core";
import { legalFonts, legalHref, legalSizeStyle, type LegalAlignment, type LegalBlock, type LegalFont, type LegalRun } from "./legal-document";

function textNodes(runs: LegalRun[]): JSONContent[] {
  return runs.flatMap((run) => {
    const marks: NonNullable<JSONContent["marks"]> = [];
    for (const type of ["bold", "italic", "underline"] as const) if (run[type]) marks.push({ type });
    const href = legalHref(run.href);
    if (href) marks.push({ type: "link", attrs: { href } });
    const fontFamily = run.font ? legalFonts[run.font] : undefined;
    const fontSize = legalSizeStyle(run.size);
    if (fontFamily || fontSize) marks.push({ type: "textStyle", attrs: { fontFamily, fontSize } });
    return run.text.split("\n").flatMap<JSONContent>((text, i) => [
      ...(i > 0 ? [{ type: "hardBreak", marks }] : []),
      ...(text.length ? [{ type: "text", text, marks }] : []),
    ]);
  });
}

export function toEditorDocument(blocks: LegalBlock[]): JSONContent {
  const content: JSONContent[] = [];
  for (const block of blocks) {
    const isList = block.kind === "ul" || block.kind === "ol";
    const attrs = { textAlign: block.align ?? null };
    if (!isList) {
      const isHeading = block.kind === "h1" || block.kind === "h2";
      content.push({ type: isHeading ? "heading" : "paragraph",
        attrs: isHeading ? { ...attrs, level: block.kind === "h1" ? 1 : 2 } : attrs,
        content: textNodes(block.runs) });
      continue;
    }
    const type = block.kind === "ul" ? "bulletList" : "orderedList";
    let list = content.at(-1);
    if (list?.type !== type || !list.content) { list = { type, content: [] }; content.push(list); }
    list.content!.push({ type: "listItem", content: [{ type: "paragraph", attrs, content: textNodes(block.runs) }] });
  }
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

function inlineRuns(nodes: JSONContent[]): LegalRun[] {
  const runs: LegalRun[] = [];
  for (const node of nodes) {
    const text = node.type === "hardBreak" ? "\n" : node.type === "text" ? node.text : undefined;
    if (!text) continue;
    const styles: Omit<LegalRun, "text"> = {};
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold" || mark.type === "italic" || mark.type === "underline") styles[mark.type] = true;
      if (mark.type === "link" && typeof mark.attrs?.href === "string") {
        const href = legalHref(mark.attrs.href);
        if (href) styles.href = href;
      }
      if (mark.type === "textStyle") {
        const font = (Object.keys(legalFonts) as LegalFont[]).find((key) => legalFonts[key] === mark.attrs?.fontFamily);
        if (font) styles.font = font;
        const raw = mark.attrs?.fontSize;
        if (typeof raw === "string" && /^\d+px$/.test(raw)) {
          const size = Number.parseInt(raw, 10);
          if (legalSizeStyle(size)) styles.size = size;
        }
      }
    }
    const prev = runs.at(-1);
    if (prev && prev.bold === styles.bold && prev.italic === styles.italic && prev.underline === styles.underline &&
        prev.href === styles.href && prev.font === styles.font && prev.size === styles.size) prev.text += text;
    else runs.push({ text, ...styles });
  }
  return runs;
}

export function fromEditorDocument(doc: JSONContent): LegalBlock[] {
  function paragraph(node: JSONContent, kind: LegalBlock["kind"]): LegalBlock {
    const align = node.attrs?.textAlign as LegalAlignment;
    return { kind, ...(["left", "center", "right", "justify"].includes(align) ? { align } : {}),
      runs: inlineRuns(node.content ?? []) };
  }
  return (doc.content ?? []).flatMap((node) => {
    if (node.type === "bulletList" || node.type === "orderedList") {
      const kind = node.type === "bulletList" ? "ul" : "ol";
      return (node.content ?? []).map((item) => paragraph(item.content?.[0] ?? {}, kind));
    }
    if (node.type === "heading") return [paragraph(node, node.attrs?.level === 1 ? "h1" : "h2")];
    return node.type === "paragraph" ? [paragraph(node, "p")] : [];
  });
}

