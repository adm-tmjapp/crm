const { test } = require('node:test');
const assert = require('node:assert/strict');
const { documents, parsePublished, renderBlocks, readPublished } =
  require('../site-public/legal-documents.js');

const published = {
  document: {
    version: 9,
    publishedAt: '2026-12-14T16:36:47.299Z',
    blocks: [
      { kind: 'h1', runs: [{ text: 'Documento fictício' }] },
      { kind: 'p', runs: [{ text: 'Edição 2.3. ' }, { text: 'Texto <b>literal</b>.' }] },
      { kind: 'h2', runs: [{ text: 'Seção fictícia' }] },
    ],
  },
};

test('usa quatro rotas por perfil e privacidade comum separada', async () => {
  assert.deepEqual(Object.values(documents).map((d) => d.path), [
    'termos-de-uso/passageiro', 'termos-de-uso/motorista',
    'politicas-de-uso/passageiro', 'politicas-de-uso/motorista', 'politica-de-privacidade',
  ]);
  const called = [];
  const fake = async (url, options) => {
    called.push(url);
    assert.equal(options.method, 'GET');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.redirect, 'error');
    return { ok: true, json: async () => published };
  };
  for (const key of Object.keys(documents)) assert.equal((await readPublished(key, fake)).revision, 9);
  const base = 'https://api.tmjapp.com.br/api/v2/legal-documents/';
  assert.deepEqual(called, [base + 'passenger/terms', base + 'driver/terms', base + 'passenger/usage-policy', base + 'driver/usage-policy', base + 'all/privacy-policy']);
  await assert.rejects(readPublished('outro', fake), /desconhecido/);
  assert.equal(called.length, 5);
});

test('preserva a edição como texto e a separa da revisão da publicação', () => {
  const p = parsePublished(published);
  assert.equal(p.revision, 9);
  assert.equal(new Date(p.publication).toISOString(), published.document.publishedAt);
  assert.deepEqual(p.blocks.map((d) => d.tag), ['h2', 'p', 'h3']);
  assert.equal(p.blocks[1].text, 'Edição 2.3. Texto <b>literal</b>.');
});

test('renderiza sem interpretar texto recebido como HTML', () => {
  const fakeDocument = {
    createDocumentFragment() {
      return { children: [], appendChild(el) { this.children.push(el); } };
    },
    createElement(tag) {
      return { tag, textContent: '', set innerHTML(_) { assert.fail('Não interpretar HTML'); } };
    },
  };
  const fragment = renderBlocks(parsePublished(published), fakeDocument);
  assert.deepEqual(fragment.children.map((e) => e.tag), ['h2', 'p', 'h3']);
  assert.match(fragment.children[1].textContent, /<b>literal<\/b>/);
});

test('distingue ausência publicada de falha de leitura ou corpo inválido', async () => {
  assert.equal(parsePublished({ document: null }), null);
  assert.throws(() => parsePublished({}), /inválida/);
  assert.throws(() => parsePublished({ document: { ...published.document, blocks: [] } }), /inválida/);
  assert.throws(() => parsePublished({ document: { ...published.document, blocks: [{ kind: 'img', runs: [] }] } }), /inválido/);
  assert.throws(() => parsePublished({ document: { ...published.document, blocks: [{ kind: 'p', runs: [] }] } }), /sem texto/);
  await assert.rejects(readPublished('privacy', async () => ({ ok: false })), /indisponível/);
  await assert.rejects(readPublished('driver', async () => { throw Error('Rede'); }), /Rede/);
  assert.equal(await readPublished('passenger', async () => ({ ok: true, json: async () => ({ document: null }) })), null);
});

test('a leitura requer transporte explícito e rejeita documentos identificados como rascunhos', async () => {
  await assert.rejects(readPublished('driverUsage'), /não autorizado/);
  for (const field of [{ draft: true }, { status: 'draft' }]) {
    assert.throws(() => parsePublished({ document: { ...published.document, ...field } }), /inválida/);
  }
});
test('a prévia não inicia leitura automaticamente nem substitui uma política pela outra', async () => {
  const calls = [];
  const read = async (endpoint) => {
    calls.push(endpoint);
    return { ok: true, json: async () => ({ document: null }) };
  };
  assert.equal(await readPublished('passengerUsage', read), null);
  assert.equal(await readPublished('driverUsage', read), null);
  assert.deepEqual(calls.map((u) => u.split('/').slice(-2).join('/')), ['passenger/usage-policy', 'driver/usage-policy']);
});
