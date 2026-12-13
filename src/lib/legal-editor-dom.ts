import {
  legalFonts, legalFontStyle, legalHref, legalSizes, legalSizeStyle,
  type LegalAlignment, type LegalBlock, type LegalRun,
} from "@/lib/legal-document";

function alignment(value: string): LegalAlignment | undefined {
  return ["left", "center", "right", "justify"].includes(value) ? value as LegalAlignment : undefined;
}

function renderedFont(font: string) {
  const first = font.split(",")[0]?.trim().replace(/^["']|["']$/g, "").toLowerCase();
  if (first === "arial" || first === "sans-serif") return "sans";
  if (first === "georgia" || first === "serif") return "serif";
  if (first === "courier new" || first === "monospace") return "mono";
}

export function fillLegalEditor(root: HTMLElement, blocks: LegalBlock[]) {
  const fragment = document.createDocumentFragment();
  let list: HTMLOListElement | HTMLUListElement | undefined;
  for (const block of blocks) {
    const isList = block.kind === "ul" || block.kind === "ol";
    const tag = block.kind === "h1" || block.kind === "h2" ? block.kind : "p";
    const element = document.createElement(isList ? "li" : tag);
    if (block.align) element.style.textAlign = block.align;
    for (const run of block.runs) {
      const href = legalHref(run.href);
      const node = href ? document.createElement("a") : document.createElement("span");
      if (href && node instanceof HTMLAnchorElement) node.href = href;
      node.textContent = run.text;
      if (run.bold) node.style.fontWeight = "bold";
      if (run.italic) node.style.fontStyle = "italic";
      if (run.underline) node.style.textDecoration = "underline";
      const font = legalFontStyle(run.font);
      if (font) node.style.fontFamily = font;
      const size = legalSizeStyle(run.size);
      if (size) node.style.fontSize = size;
      element.append(node);
    }
    if (!element.hasChildNodes()) element.append(document.createElement("br"));
    if (isList) {
      if (list?.tagName.toLowerCase() !== block.kind) {
        list = document.createElement(block.kind as "ul" | "ol");
        fragment.append(list);
      }
      list?.append(element);
    } else {
      list = undefined;
      fragment.append(element);
    }
  }
  root.replaceChildren(fragment);
}

type Marks = Omit<LegalRun, "text">;

function readMarks(node: HTMLElement, current: Marks): Marks {
  const marks = { ...current };
  const { tagName, style } = node;
  if (tagName === "B" || tagName === "STRONG" || style.fontWeight === "bold" || Number(style.fontWeight) >= 600) marks.bold = true;
  else if (style.fontWeight === "normal" || style.fontWeight === "400") delete marks.bold;
  if (tagName === "I" || tagName === "EM" || style.fontStyle === "italic") marks.italic = true;
  else if (style.fontStyle === "normal") delete marks.italic;
  if (tagName === "U" || style.textDecoration.includes("underline")) marks.underline = true;
  else if (style.textDecoration === "none") delete marks.underline;
  const font = renderedFont(style.fontFamily || node.getAttribute("face") || "");
  if (font && legalFonts[font]) marks.font = font;
  if (style.fontSize.endsWith("px")) {
    const size = Number(style.fontSize.slice(0, -2));
    if (legalSizeStyle(size)) marks.size = size;
  } else if (tagName === "FONT") {
    const nativeSize = node.getAttribute("size");
    if (nativeSize && /^[1-7]$/.test(nativeSize)) marks.size = legalSizes[Number(nativeSize) - 1];
  }
  if (tagName === "A") {
    const href = legalHref(node.getAttribute("href") || undefined);
    if (href) marks.href = href;
  }
  return marks;
}

export function readLegalEditor(root: HTMLElement): LegalBlock[] {
  const blocks: LegalBlock[] = [];

  function walk(
    container: ParentNode,
    kind: LegalBlock["kind"] = "p",
    initialMarks: Marks = {},
    align?: LegalAlignment,
  ) {
    let runs: LegalRun[] = [];
    const flush = (force = false) => {
      if (runs.length || force) blocks.push({ kind, ...(align && { align }), runs });
      runs = [];
    };
    const append = (text: string, marks: Marks) => {
      if (!text) return;
      const last = runs.at(-1);
      if (last) {
        const { text: _existingText, ...previous } = last;
        if (JSON.stringify(previous) === JSON.stringify(marks)) {
          last.text += text;
          return;
        }
      }
      runs.push({ text, ...marks });
    };
    const visit = (node: ChildNode, marks: Marks) => {
      if (node.nodeType === Node.TEXT_NODE) {
        append(node.textContent?.replace(/\u00a0/g, " ") || "", marks);
        return;
      }
      if (!(node instanceof HTMLElement)) return;
      const tag = node.tagName;
      if (tag === "BR") {
        if (node.nextSibling || node.previousSibling) append("\n", marks);
        return;
      }
      if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "IMG"].includes(tag)) return;

      const nextMarks = readMarks(node, marks);
      const nextAlign = alignment(node.style.textAlign || node.getAttribute("align") || "") || align;
      if (tag === "OL" || tag === "UL") {
        flush();
        for (const child of Array.from(node.children)) {
          if (child instanceof HTMLElement && child.tagName === "LI") {
            const before = blocks.length;
            walk(
              child, tag === "OL" ? "ol" : "ul", readMarks(child, nextMarks),
              alignment(child.style.textAlign || child.getAttribute("align") || "") || nextAlign,
            );
            if (before === blocks.length) blocks.push({ kind: tag === "OL" ? "ol" : "ul", runs: [] });
          }
        }
        return;
      }
      if (tag === "DIV" || tag === "P" || tag === "H1" || tag === "H2") {
        flush();
        const nestedKind = tag === "H1" ? "h1" : tag === "H2" ? "h2" : kind;
        const before = blocks.length;
        walk(node, nestedKind, nextMarks, nextAlign);
        if (before === blocks.length) blocks.push({ kind: nestedKind, ...(nextAlign && { align: nextAlign }), runs: [] });
        return;
      }
      Array.from(node.childNodes).forEach((child) => visit(child, nextMarks));
    };
    Array.from(container.childNodes).forEach((node) => visit(node, initialMarks));
    flush();
  }
  walk(root);
  return blocks;
}
