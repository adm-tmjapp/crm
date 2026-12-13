"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import {
  legalFonts, legalFontStyle, legalHref, legalSizes, legalSizeStyle,
  type LegalBlock, type LegalRun,
} from "@/lib/legal-document";
import { fillLegalEditor, readLegalEditor } from "@/lib/legal-editor-dom";
import styles from "./legal-rich-editor.module.css";

const paper = "min-h-72 break-words whitespace-pre-wrap bg-white px-5 py-6 text-[16px] leading-7 text-slate-900 sm:px-9 [&_a]:text-blue-700 [&_a]:underline [&_h1]:mb-2 [&_h1]:mt-4 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-1 [&_h2]:mt-3 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-7 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-7";
const control = "min-h-9 rounded-md border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9b1759] disabled:opacity-45";

function inlineRuns(runs: LegalRun[]) {
  return runs.map((run, index) => {
    const href = legalHref(run.href);
    const styled = (
      <span style={{
        fontWeight: run.bold ? "bold" : undefined,
        fontStyle: run.italic ? "italic" : undefined,
        textDecoration: run.underline ? "underline" : undefined,
        fontFamily: legalFontStyle(run.font),
        fontSize: legalSizeStyle(run.size),
      }}>{run.text}</span>
    );
    return <Fragment key={index}>{href ? <a href={href} target="_blank" rel="noopener noreferrer">{styled}</a> : styled}</Fragment>;
  });
}

export function LegalDocumentPreview({ blocks }: { blocks: LegalBlock[] }) {
  const parts: React.ReactNode[] = [];
  let index = 0;
  while (index < blocks.length) {
    const start = index;
    const block = blocks[index++];
    const Tag = block.kind === "h1" || block.kind === "h2" ? block.kind : "p";
    if (block.kind === "ul" || block.kind === "ol") {
      const list = [block];
      while (blocks[index]?.kind === block.kind) list.push(blocks[index++]);
      const List = block.kind;
      parts.push(
        <List key={start}>
          {list.map((item, offset) => <li key={offset} style={{ textAlign: item.align }}>{inlineRuns(item.runs)}</li>)}
        </List>
      );
    } else {
      parts.push(<Tag key={start} style={{ textAlign: block.align }}>{block.runs.length ? inlineRuns(block.runs) : <br />}</Tag>);
    }
  }
  return <article className={`${paper} rounded-xl`}>{parts.length ? parts : <p>Nenhum texto para visualizar.</p>}</article>;
}

export function LegalRichEditor({ initialBlocks, onChange, disabled }: {
  initialBlocks: LegalBlock[];
  onChange: (blocks: LegalBlock[]) => void;
  disabled: boolean;
}) {
  const editor = useRef<HTMLDivElement>(null);
  const rememberedSelection = useRef<Range | null>(null);
  const initial = useRef(initialBlocks);
  const [editingLink, setEditingLink] = useState(false);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const root = editor.current;
    if (!root) return;
    fillLegalEditor(root, initial.current);
    function remember() {
      const selection = window.getSelection();
      if (root && (document.activeElement === root || root.contains(document.activeElement)) && selection?.rangeCount &&
          root.contains(selection.anchorNode) && root.contains(selection.focusNode)) {
        rememberedSelection.current = selection.getRangeAt(0).cloneRange();
      }
    }
    document.addEventListener("selectionchange", remember);
    return () => document.removeEventListener("selectionchange", remember);
  }, []);

  function change() {
    if (editor.current) onChange(readLegalEditor(editor.current));
  }

  function restoreSelection() {
    const root = editor.current;
    const range = rememberedSelection.current;
    const selection = window.getSelection();
    if (!root || !selection) return;
    root.focus({ preventScroll: true });
    if (range && root.contains(range.startContainer) && root.contains(range.endContainer)) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }

  function format(command: string, value?: string) {
    if (disabled) return;
    restoreSelection();
    setNotice("");
    if (document.execCommand(command, false, value)) change();
    else setNotice("Selecione o texto ou posicione o cursor no editor para aplicar a formatação.");
  }

  function addLink() {
    if (disabled) return;
    const href = legalHref(link.trim());
    if (!href) {
      setLinkError("Informe um endereço HTTPS sem usuário ou senha.");
      return;
    }
    const range = rememberedSelection.current;
    if (!range || range.collapsed) {
      setLinkError("Selecione a parte do texto que deve virar um link.");
      return;
    }
    format("createLink", href);
    setEditingLink(false);
  }

  const buttons = [
    ["Negrito", "bold", "B", "font-bold"],
    ["Itálico", "italic", "I", "italic"],
    ["Sublinhado", "underline", "U", "underline"],
    ["Lista com marcadores", "insertUnorderedList", "• Lista", ""],
    ["Lista numerada", "insertOrderedList", "1. Lista", ""],
    ["Alinhar à esquerda", "justifyLeft", "Esquerda", ""],
    ["Centralizar", "justifyCenter", "Centro", ""],
    ["Alinhar à direita", "justifyRight", "Direita", ""],
    ["Justificar texto", "justifyFull", "Justificar", ""],
    ["Desfazer", "undo", "Desfazer", ""],
    ["Refazer", "redo", "Refazer", ""],
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 text-slate-900">
      <div role="group" aria-label="Formatação do documento" className="flex flex-wrap items-center gap-2 border-b border-slate-300 bg-slate-100 p-3">
        <select aria-label="Estilo do parágrafo" className={control} disabled={disabled} value="" onChange={(e) => format("formatBlock", e.target.value)}>
          <option value="" disabled>Estilo</option>
          <option value="p">Texto normal</option>
          <option value="h1">Título</option>
          <option value="h2">Subtítulo</option>
        </select>
        <select aria-label="Fonte do texto" className={control} disabled={disabled} value="" onChange={(e) => format("fontName", e.target.value)}>
          <option value="" disabled>Fonte</option>
          {Object.values(legalFonts).map((font) => <option key={font} value={font}>{font}</option>)}
        </select>
        <select aria-label="Tamanho do texto" className={control} disabled={disabled} value="" onChange={(e) => format("fontSize", e.target.value)}>
          <option value="" disabled>Tamanho</option>
          {legalSizes.map((size, index) => <option key={size} value={index + 1}>{size}</option>)}
        </select>
        {buttons.map(([label, command, visual, extra]) => (
          <button key={command} type="button" aria-label={label} title={label}
            className={`${control} ${extra}`} disabled={disabled}
            onMouseDown={(e) => e.preventDefault()} onClick={() => format(command)}>{visual}</button>
        ))}
        <button type="button" className={control} disabled={disabled} aria-expanded={editingLink}
          onMouseDown={(e) => e.preventDefault()} onClick={() => {
            setEditingLink(!editingLink);
            setLink("");
            setLinkError("");
          }}>Inserir link</button>
        <button type="button" className={control} disabled={disabled}
          onMouseDown={(e) => e.preventDefault()} onClick={() => format("unlink")}>Remover link</button>
        {editingLink ? (
          <div className="flex w-full flex-wrap gap-2 pt-2">
            <input aria-label="Endereço do link (HTTPS)" type="url" autoFocus value={link}
              className={`${control} min-w-48 flex-1`} placeholder="https://" disabled={disabled}
              onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); addLink(); }
                if (e.key === "Escape") { setEditingLink(false); restoreSelection(); }
              }} />
            <button type="button" className={control} onClick={addLink} disabled={disabled}>Aplicar link</button>
            {linkError ? <p role="alert" className="w-full text-sm text-red-800">{linkError}</p> : null}
          </div>
        ) : null}
        {notice ? <p role="status" className="w-full text-sm text-slate-700">{notice}</p> : null}
      </div>
      <div ref={editor} role="textbox" aria-label="Conteúdo do documento" aria-multiline="true"
        aria-readonly={disabled} contentEditable={!disabled} spellCheck lang="pt-BR"
        tabIndex={0} className={`${styles.editor} ${paper} max-h-[68vh] overflow-y-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#9b1759]`}
        onInput={change}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a")) event.preventDefault();
        }}
        onDrop={(event) => event.preventDefault()}
        onPaste={(event) => {
          event.preventDefault();
          if (disabled) return;
          const plain = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
          if (!plain) return;
          if (!document.execCommand("insertText", false, plain)) {
            const current = window.getSelection();
            if (!current?.rangeCount || !editor.current?.contains(current.anchorNode) || !editor.current.contains(current.focusNode)) return;
            const range = current.getRangeAt(0);
            range.deleteContents();
            const node = document.createTextNode(plain);
            range.insertNode(node);
            current.collapse(node, node.length);
          }
          change();
        }} />
    </div>
  );
}
