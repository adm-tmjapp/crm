(() => {
  'use strict';

  const documents = Object.freeze({
    passenger: Object.freeze({
      title: 'Termo de Uso do Passageiro',
      path: 'termos-de-uso/passageiro',
      endpoint: 'passenger/terms',
    }),
    driver: Object.freeze({
      title: 'Termo de Uso do Motorista',
      path: 'termos-de-uso/motorista',
      endpoint: 'driver/terms',
    }),
    passengerUsage: Object.freeze({
      title: 'Política de Uso do Passageiro',
      path: 'politicas-de-uso/passageiro',
      endpoint: 'passenger/usage-policy',
    }),
    driverUsage: Object.freeze({
      title: 'Política de Uso do Motorista',
      path: 'politicas-de-uso/motorista',
      endpoint: 'driver/usage-policy',
    }),
    privacy: Object.freeze({
      title: 'Política de Privacidade',
      path: 'politica-de-privacidade',
      endpoint: 'all/privacy-policy',
    }),
  });
  const BASE = 'https://api.tmjapp.com.br/api/v2/legal-documents/';
  const tags = new Map([['p', 'p'], ['h1', 'h2'], ['h2', 'h3']]);

  function parsePublished(response) {
    if (response?.document === null) return null;
    const doc = response?.document;
    const publication = typeof doc?.publishedAt === 'string' && Date.parse(doc.publishedAt);
    if (!doc || doc.draft === true || (doc.status !== undefined && doc.status !== 'published') ||
        !Number.isSafeInteger(doc.version) || doc.version < 1 ||
        !Number.isFinite(publication) || !Array.isArray(doc.blocks) ||
        doc.blocks.length < 1 || doc.blocks.length > 1000) {
      throw new Error('Resposta de documento inválida');
    }
    const blocks = doc.blocks.map((block) => {
      const tag = tags.get(block?.kind);
      if (!tag || !Array.isArray(block.runs) || block.runs.length > 1000 ||
          block.runs.some((run) => typeof run?.text !== 'string')) {
        throw new Error('Formato de bloco inválido');
      }
      const text = block.runs.map((run) => run.text).join('');
      if (text.length > 100000) throw new Error('Bloco de documento inválido');
      return { tag, text };
    });
    if (!blocks.some((block) => block.tag === 'p' && block.text.trim())) {
      throw new Error('Documento sem texto legível');
    }
    return { revision: doc.version, publication, blocks };
  }

  function renderBlocks(parsed, page) {
    const fragment = page.createDocumentFragment();
    for (const block of parsed.blocks) {
      const element = page.createElement(block.tag);
      element.textContent = block.text;
      fragment.appendChild(element);
    }
    return fragment;
  }

  async function readPublished(key, fetchRequest, signal) {
    if (!Object.hasOwn(documents, key)) throw new Error('Documento desconhecido');
    if (typeof fetchRequest !== 'function') throw new Error('Transporte de leitura não autorizado');
    const res = await fetchRequest(BASE + documents[key].endpoint, {
      method: 'GET',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal,
    });
    if (!res.ok) throw new Error('Documento indisponível');
    return parsePublished(await res.json());
  }

  // A prévia não faz requisição por conta própria. Produto/Jurídico aprovam a integração
  // e a navegação oficial em etapa posterior. O harness injeta um transporte fictício.
  function mount(page, fetchRequest) {
    const key = page.body.dataset.document;
    if (!Object.hasOwn(documents, key)) return;
    const region = page.getElementById('documento');
    const status = page.getElementById('documento-estado');
    const metadata = page.getElementById('documento-publicacao');
    const retry = page.getElementById('tentar-novamente');

    async function load(restoreFocus = false) {
      retry.disabled = true;
      region.setAttribute('aria-busy', 'true');
      region.replaceChildren();
      metadata.hidden = true;
      status.classList.remove('legal-sr-only');
      status.textContent = 'Carregando documento…';
      const request = new AbortController();
      const timeout = setTimeout(() => request.abort(), 12000);
      let finished = false;
      try {
        const doc = await readPublished(key, fetchRequest, request.signal);
        if (doc === null) {
          status.textContent = 'Documento ainda não publicado.';
        } else {
          const date = new Intl.DateTimeFormat('pt-BR', {
            dateStyle: 'long',
            timeZone: 'America/Recife',
          }).format(doc.publication);
          metadata.textContent = 'Publicado em ' + date +
            ' · Revisão da publicação: ' + doc.revision + '.';
          metadata.hidden = false;
          region.replaceChildren(renderBlocks(doc, page));
          status.textContent = 'Documento carregado.';
          status.classList.add('legal-sr-only');
          finished = true;
        }
      } catch {
        status.textContent = 'Documento indisponível no momento. Tente novamente.';
      } finally {
        clearTimeout(timeout);
        region.setAttribute('aria-busy', 'false');
        retry.disabled = false;
        retry.hidden = finished;
        if (!finished) status.classList.remove('legal-sr-only');
        if (restoreFocus && finished) page.getElementById('documento-titulo').focus();
        else if (restoreFocus) retry.focus();
      }
    }

    retry.addEventListener('click', () => void load(true));
    return load();
  }

  const exported = { documents, parsePublished, renderBlocks, readPublished, mount };
  if (typeof module === 'object' && module.exports) module.exports = exported;
  else globalThis.TMJLegalPreview = Object.freeze(exported);
})();
