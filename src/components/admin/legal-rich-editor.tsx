"use client";

import { Fragment, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUturnLeftIcon, ArrowUturnRightIcon, ArrowsPointingInIcon, ArrowsPointingOutIcon,
  BoldIcon, CodeBracketIcon, ItalicIcon, LinkIcon, LinkSlashIcon, ListBulletIcon, UnderlineIcon,
  Bars3BottomLeftIcon, Bars3BottomRightIcon, Bars3CenterLeftIcon, Bars3Icon,
} from "@heroicons/react/24/outline";
import { EditorContent, useEditor } from "@tiptap/react";
import { Fragment as FragmentPM, Slice } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";
import { ListItem } from "@tiptap/extension-list";
import { FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import { fromEditorDocument, toEditorDocument } from "@/lib/legal-editor-tiptap";
import {
  legalFonts, legalFontStyle, legalHref, legalSizes, legalSizeStyle,
  type LegalBlock, type LegalRun,
} from "@/lib/legal-document";

const paper = "min-h-72 break-words whitespace-pre-wrap bg-white px-5 py-6 text-[16px] leading-7 text-slate-900 sm:px-9 [&_a]:text-blue-700 [&_a]:underline [&_h1]:mb-2 [&_h1]:mt-4 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-1 [&_h2]:mt-3 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-7 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-7";
const control = "min-h-8 rounded-md border border-transparent px-2 text-xs font-medium text-slate-900 hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9b1759] disabled:opacity-45";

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

const extensions = [
  StarterKit.configure({
    blockquote: false, code: false, codeBlock: false, horizontalRule: false,
    strike: false, listItem: false,
    heading: { levels: [1, 2] },
    link: { openOnClick: false, autolink: false, linkOnPaste: false,
      defaultProtocol: "https", isAllowedUri: (href) => legalHref(href) !== undefined },
  }),
  ListItem.extend({ content: "paragraph" }),
  TextStyle, FontFamily, FontSize,
  TextAlign.configure({ types: ["paragraph", "heading"], defaultAlignment: null }),
];

export function LegalRichEditor({ initialBlocks, onChange, disabled }: {
  initialBlocks: LegalBlock[];
  onChange: (blocks: LegalBlock[]) => void;
  disabled: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editingLink, setEditingLink] = useState(false);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState("");
  const editor = useEditor({
    extensions,
    content: toEditorDocument(initialBlocks),
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editable: !disabled,
    editorProps: {
      attributes: { role: "textbox", "aria-label": "Conteúdo do documento",
        "aria-multiline": "true", lang: "pt-BR", spellcheck: "true",
        class: paper + " max-h-[68vh] overflow-y-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#9b1759]" },
      handleDrop: () => true,
      // Keep the existing plain-text paste rule; styling is added through the toolbar.
      handlePaste: (view, event) => {
        event.preventDefault();
        if (!view.editable) return true;
        const lines = (event.clipboardData?.getData("text/plain") ?? "").replace(/\r\n?/g, "\n").split("\n");
        if (!lines.some(Boolean)) return true;
        const { schema } = view.state;
        if (lines.length === 1) view.dispatch(view.state.tr.insertText(lines[0]).scrollIntoView());
        else {
          const paragraphs = lines.map((line) => schema.nodes.paragraph.create(null, line ? schema.text(line) : undefined));
          const slice = Slice.maxOpen(FragmentPM.fromArray(paragraphs), false);
          view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView());
        }
        return true;
      },
    },
    onUpdate: ({ editor: instance }) => onChange(fromEditorDocument(instance.getJSON())),
  });

  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);

  useEffect(() => {
    if (!expanded) return;
    function close(event: KeyboardEvent) { if (event.key === "Escape" && !event.defaultPrevented) setExpanded(false); }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [expanded]);

  if (!editor) return <p role="status" className="rounded-xl bg-white p-4 text-slate-700">Carregando editor…</p>;
  const chain = () => editor.chain().focus();
  const iconStyle = "h-4 w-4 shrink-0";
  const iconClass = "inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-rose-50 hover:text-[#9b1759] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9b1759] disabled:opacity-40";
  const iconButton = (label: string, glyph: React.ReactNode, run: () => void, active?: boolean, unavailable?: boolean) => (
    <button type="button" aria-label={label} title={label} aria-pressed={active}
      className={iconClass + (active ? " bg-rose-100 text-[#9b1759]" : "")}
      disabled={disabled || unavailable} onMouseDown={(event) => event.preventDefault()} onClick={run}>
      <span aria-hidden="true" className="inline-flex">{glyph}</span>
    </button>
  );
  const separator = <span aria-hidden="true" className="mx-1 h-5 w-px bg-slate-200" />;
  function addLink() {
    if (!editor || disabled) return;
    const href = legalHref(link.trim());
    if (!href) return setLinkError("Informe um endereço HTTPS sem usuário ou senha.");
    if (editor.state.selection.empty && !editor.isActive("link")) return setLinkError("Selecione o texto que deve virar um link.");
    if (chain().extendMarkRange("link").setLink({ href }).run()) setEditingLink(false);
  }
  const selectedFont = editor.getAttributes("textStyle").fontFamily;
  const selectedSize = editor.getAttributes("textStyle").fontSize;
  const surface = (
    <>
    {expanded ? <div aria-hidden="true" className="fixed inset-0 z-[69] bg-slate-950/60" /> : null}
    <div
      className={"overflow-hidden rounded-xl border border-slate-300 bg-white text-slate-900 " +
        (expanded ? "fixed inset-3 z-[70] flex flex-col shadow-2xl sm:inset-8 xl:inset-x-24 [&_.tiptap]:h-full [&_.tiptap]:max-h-none" : "relative")}
      role={expanded ? "region" : undefined} aria-label={expanded ? "Editor expandido" : undefined}>
      <div role="group" aria-label="Formatação do documento" className="flex shrink-0 flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-3 py-2">
        {iconButton("Desfazer", <ArrowUturnLeftIcon className={iconStyle} />, () => chain().undo().run(), undefined, !editor.can().undo())}
        {iconButton("Refazer", <ArrowUturnRightIcon className={iconStyle} />, () => chain().redo().run(), undefined, !editor.can().redo())}
        {separator}
        <select aria-label="Estilo do parágrafo" className={control} disabled={disabled}
          value={editor.isActive("heading", { level: 1 }) ? "h1" : editor.isActive("heading", { level: 2 }) ? "h2" : "p"}
          onChange={(event) => {
            const style = event.target.value;
            if (style === "p") chain().setParagraph().run();
            else chain().setHeading({ level: style === "h1" ? 1 : 2 }).run();
          }}>
          <option value="p">Parágrafo</option><option value="h1">Título 1</option><option value="h2">Título 2</option>
        </select>
        {separator}
        {iconButton("Negrito", <BoldIcon className={iconStyle} />, () => chain().toggleBold().run(), editor.isActive("bold"))}
        {iconButton("Itálico", <ItalicIcon className={iconStyle} />, () => chain().toggleItalic().run(), editor.isActive("italic"))}
        {iconButton("Sublinhado", <UnderlineIcon className={iconStyle} />, () => chain().toggleUnderline().run(), editor.isActive("underline"))}
        <button type="button" className={iconClass} disabled={disabled} aria-label="Inserir link" title="Inserir link" aria-expanded={editingLink}
          onMouseDown={(event) => event.preventDefault()} onClick={() => {
            setEditingLink(!editingLink); setLink(editor.getAttributes("link").href ?? ""); setLinkError("");
          }}><LinkIcon aria-hidden="true" className={iconStyle} /></button>
        {editor.isActive("link") && iconButton("Remover link", <LinkSlashIcon className={iconStyle} />, () => chain().extendMarkRange("link").unsetLink().run())}
        {iconButton("Lista com marcadores", <ListBulletIcon className={iconStyle} />, () => chain().toggleBulletList().run(), editor.isActive("bulletList"))}
        {iconButton("Lista numerada", <span className="text-xs font-bold">1.</span>, () => chain().toggleOrderedList().run(), editor.isActive("orderedList"))}
        {iconButton("Remover formatação", <CodeBracketIcon className={iconStyle} />, () => chain().clearNodes().unsetAllMarks().unsetTextAlign().run())}
        {separator}
        <select aria-label="Fonte do texto" className={control} disabled={disabled} value={selectedFont || ""}
          onChange={(event) => event.target.value ? chain().setFontFamily(event.target.value).run() : chain().unsetFontFamily().run()}>
          <option value="">Fonte padrão</option>
          {Object.values(legalFonts).map((font) => <option key={font} value={font}>{font}</option>)}
        </select>
        <select aria-label="Tamanho do texto" className={control} disabled={disabled} value={selectedSize || ""}
          onChange={(event) => event.target.value ? chain().setFontSize(event.target.value).run() : chain().unsetFontSize().run()}>
          <option value="">Tamanho padrão</option>
          {Array.from(new Set([...legalSizes.map((n) => n + "px"), ...(selectedSize ? [selectedSize] : [])])).map((size) =>
            <option key={size} value={size}>{size}</option>)}
        </select>
        {iconButton("Alinhar à esquerda", <Bars3BottomLeftIcon className={iconStyle} />, () => chain().setTextAlign("left").run(), editor.isActive({ textAlign: "left" }))}
        {iconButton("Centralizar", <Bars3CenterLeftIcon className={iconStyle} />, () => chain().setTextAlign("center").run(), editor.isActive({ textAlign: "center" }))}
        {iconButton("Alinhar à direita", <Bars3BottomRightIcon className={iconStyle} />, () => chain().setTextAlign("right").run(), editor.isActive({ textAlign: "right" }))}
        {iconButton("Justificar texto", <Bars3Icon className={iconStyle} />, () => chain().setTextAlign("justify").run(), editor.isActive({ textAlign: "justify" }))}
        <span className="flex-1" />
        <button type="button" className={iconClass} aria-expanded={expanded}
          aria-label={expanded ? "Sair da tela expandida" : "Expandir editor"} title={expanded ? "Sair da tela expandida" : "Expandir editor"}
          onMouseDown={(event) => event.preventDefault()} onClick={() => setExpanded(!expanded)}>
          {expanded ? <ArrowsPointingInIcon aria-hidden="true" className={iconStyle} /> : <ArrowsPointingOutIcon aria-hidden="true" className={iconStyle} />}
        </button>
        {editingLink ? <div className="flex w-full flex-wrap gap-2 pt-2">
          <input type="url" aria-label="Endereço do link (HTTPS)" placeholder="https://" autoFocus value={link} disabled={disabled}
            className={control + " min-w-48 flex-1"} onChange={(event) => setLink(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") { event.preventDefault(); addLink(); }
              if (event.key === "Escape") { event.preventDefault(); setEditingLink(false); editor.commands.focus(); }
            }} />
          <button type="button" className={control} disabled={disabled} onClick={addLink}>Aplicar link</button>
          {linkError ? <p role="alert" className="w-full text-sm text-red-800">{linkError}</p> : null}
        </div> : null}
      </div>
      <EditorContent editor={editor} aria-disabled={disabled} className={expanded ? "min-h-0 flex-1 overflow-y-auto" : undefined} />
      <footer className="flex shrink-0 flex-wrap justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
        <span>Use títulos e listas para organizar o documento.</span>
        <span>{editor.getText().length.toLocaleString("pt-BR")} caracteres</span>
      </footer>
    </div>
    </>
  );
  return expanded ? createPortal(surface, document.body) : surface;
}
