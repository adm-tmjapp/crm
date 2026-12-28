const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync, existsSync } = require("node:fs");
const { join } = require("node:path");

const root = join(__dirname, "../site-public");
const html = readFileSync(join(root, "index.html"), "utf8");
const css = readFileSync(join(root, "site.css"), "utf8");

test("keeps the reviewed official logo unmodified and the map decorative", () => {
  const logo = readFileSync(join(root, "tmj-marca-rosa.png"));
  assert.equal(createHash("sha256").update(logo).digest("hex"),
    "f295243649a9e8c9d2470adf4e52415f608a3d824cdb4963b74431bf2518e885");
  assert.equal(logo.readUInt32BE(16), 512);
  assert.equal(logo.readUInt32BE(20), 512);
  const approvedMap = readFileSync(join(root, "mapa.svg"));
  assert.equal(createHash("sha256").update(approvedMap).digest("hex"),
    "9d59bfdbecd90dbf962aca85a20e7df4c2e8e56a60c165316fce6a6fac4bdc62");
  assert.match(html, /<figure class="map-frame" aria-hidden="true">\s*<img src="\/site-2\/mapa\.svg\?v=proposta-10" alt=""/);
});

test("bounds the live home to reachable navigation and the approved invitation paths", () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, new Set(ids).size, "anchor targets must be unique");
  const footer = html.match(/<footer>[\s\S]*?<\/footer>/)?.[0] ?? "";
  const expectedContacts = [
    "mailto:suporte@tmjapp.com.br",
    "mailto:privacidade@tmjapp.com.br",
  ];
  assert.deepEqual([...footer.matchAll(/href="(mailto:[^"]+)"/g)].map(([, link]) => link), expectedContacts);
  assert.doesNotMatch(html.replace(footer, ""), /mailto:/i);
  assert.match(footer, /mailto:suporte@tmjapp\.com\.br">Suporte e ajuda com viagem/);
  assert.match(footer, /mailto:privacidade@tmjapp\.com\.br">Privacidade e solicitação de exclusão/);
  for (const [, target] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    if (target.startsWith("#")) {
      assert.ok(ids.includes(target.slice(1)), target);
    } else if (target.startsWith("mailto:")) {
      assert.ok(expectedContacts.includes(target), target);
    } else {
      assert.match(target, /^\/site-2\/[\w.-]+(?:\?v=[\w-]+)?$/);
      assert.ok(existsSync(join(root, target.slice("/site-2/".length).split("?")[0])), target);
    }
  }
  assert.doesNotMatch(html, /noindex|Prévia do Site/i);
  assert.doesNotMatch(html, /Tamo Junto/i);
  assert.match(html, /site\.css\?v=layout-5/);
  assert.match(css, /@media \(max-width: 48rem\) \{[\s\S]*?\.map-frame \{[^}]*inline-size: calc\(100% \+ 1\.25rem\); aspect-ratio: 462 \/ 340; \}/);

  const brand = html.match(/<a class="brand"[^>]*>([\s\S]*?)<\/a>/);
  assert.ok(brand);
  assert.match(brand[0], /href="#conteudo" aria-label="TMJ — início"/);
  assert.match(brand[1], /^\s*<img src="\/site-2\/tmj-marca-rosa\.png"[^>]*>\s*$/);
  assert.match(html, /Acesso por convite/);
  assert.match(html, /id="convite-passageiro"/);
  assert.match(html, /id="convite-motorista"/);
  assert.match(html, /TMJ Tecnologia Ltda\./);
  assert.match(footer, /CNPJ 62\.333\.140\/0001-39/);
  assert.match(footer, /Estrada dos Menezes, 850, sala 1310, Mutondo, São Gonçalo\/RJ, CEP 24451-230/);
  assert.match(footer, /Aplicativos[\s\S]*href="#passageiro"[\s\S]*href="#motorista"/);
  assert.doesNotMatch(footer, /\bCPF\b|https?:|Termos de Uso|Política de Privacidade/i);

  assert.doesNotMatch(html, /<\s*(?:form|iframe)\b|\bCPF\b|cadastro aberto/i);
  assert.doesNotMatch(html.replace(footer, ""), /\bCNPJ\b/i);
  assert.deepEqual([...html.matchAll(/<script\b[^>]*>/g)].map(match => match[0]),
    ['<script src="/site-2/menu.js?v=1" defer>']);
  assert.match(html, /href="#ajuda">Já tem convite\?/);
  assert.match(css, /@media \(max-width: 48rem\) \{[\s\S]*?\.help \{[^}]*padding: 1rem; border: 1px solid var\(--line\); border-radius: 1rem; background: var\(--white\);/);

  assert.match(html, /aria-expanded="false" aria-controls="menu-site" hidden/);
  assert.equal((html.match(/Sem convite, o cadastro não está disponível nesta etapa\./g) || []).length, 2);
  assert.doesNotMatch(css, /url\s*\(/i);
});

test("has AA contrast in the preview palette for text and focus", () => {
  const colors = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[\da-f]{3,6})/gi)]
    .map(([, name, value]) => [name, value]));
  const luminance = (value) => {
    const hex = value.length === 4 ? value.slice(1).split("").map((c) => c + c).join("") : value.slice(1);
    return [0.2126, 0.7152, 0.0722].reduce((total, weight, index) => {
      const s = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16) / 255;
      return total + weight * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
    }, 0);
  };
  for (const [fg, bg] of [["ink", "paper"], ["muted", "paper"], ["muted", "white"],
    ["pink", "white"], ["pink", "pale"], ["white", "graphite"]]) {
    const [light, dark] = [luminance(colors[fg]), luminance(colors[bg])].sort((a, b) => b - a);
    assert.ok((light + 0.05) / (dark + 0.05) >= 4.5, `${fg} on ${bg}`);
  }
  assert.match(css, /a:focus-visible, button:focus-visible/);
});
