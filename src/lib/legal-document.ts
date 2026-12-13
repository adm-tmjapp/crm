export const legalDocuments = [
  { audience: "passenger", kind: "usage-policy", label: "Política de Uso do Passageiro" },
  { audience: "passenger", kind: "terms", label: "Termo de Uso do Passageiro" },
  { audience: "driver", kind: "usage-policy", label: "Política de Uso do Motorista" },
  { audience: "driver", kind: "terms", label: "Termo de Uso do Motorista" },
] as const;

export type LegalDocumentId = Pick<(typeof legalDocuments)[number], "audience" | "kind">;
export type LegalAlignment = "left" | "center" | "right" | "justify";
export type LegalFont = "sans" | "serif" | "mono";
export type LegalRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  font?: LegalFont;
  size?: number;
  href?: string;
};
export type LegalBlock = {
  kind: "p" | "h1" | "h2" | "ul" | "ol";
  align?: LegalAlignment;
  runs: LegalRun[];
};
export type LegalDraft = { blocks: LegalBlock[]; revision: number; updatedAt: string };
export type LegalVersion = {
  blocks: LegalBlock[];
  version: number;
  publishedAt: string;
  publishedBy?: string;
};
export type LegalAdminDocument = {
  draft: LegalDraft | null;
  published: LegalVersion | null;
  history: Array<Omit<LegalVersion, "blocks">>;
};

export const legalFonts = {
  sans: "Arial",
  serif: "Georgia",
  mono: "Courier New",
} satisfies Record<LegalFont, string>;
export const legalSizes = [10, 12, 14, 16, 18, 24, 32] as const;
export const maxLegalBodyBytes = 80 * 1024;
export const maxLegalBlocks = 500;

export function legalHref(input?: string) {
  if (!input || input.length > 2048) return undefined;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password) return undefined;
    return input;
  } catch {
    return undefined;
  }
}

export function legalFontStyle(font?: LegalFont) {
  if (font === "sans") return "Arial, sans-serif";
  if (font === "serif") return "Georgia, serif";
  if (font === "mono") return '"Courier New", monospace';
  return undefined;
}

export function legalSizeStyle(size?: number) {
  if (typeof size !== "number" || !Number.isInteger(size) || size < 8 || size > 48) return undefined;
  return `${size}px`;
}
