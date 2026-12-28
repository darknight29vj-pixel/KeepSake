/* Routing, filtering, page rendering and settings */
K.app = (() => {
  const { el, normalizeUrl, toast, modal, closeModal, confirmAction } = K.utils;
  const store = K.store;
  const $ = id => document.getElementById(id);
  const state = { view: 'overview', query: '', tag: null, sort: 'recent', favOnly: false };

  const PAGES = {
    overview: ['Welcome back', 'The things you wanted to remember.'],
    websites: ['Saved Websites', 'Tools, articles and places worth returning to.'],
    quotes: ['Quote Journal', 'Lines and ideas that stayed with you.'],
    tags: ['Tags', 'Organise everything your own way.'],
    settings: ['Settings', 'Backups and preferences.']
  };

  const newest = (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt);

  // Items of one kind after search, tag, favorite and sort
  function select(kind) {
    const module = K[kind];
    const name = i => (i.title || i.text).toLowerCase();
    return store.data[kind]
      .filter(i => (!state.tag || i.tags.includes(state.tag))
        && (!state.favOnly || i.favorite)
        && module.matches(i, state.query))
      .sort((a, b) => {
        if (state.view === 'websites' && a.favorite !== b.favorite) return a.favorite ? -1 : 1; // pinned first
        return state.sort === 'alpha' ? name(a).localeCompare(name(b)) : newest(a, b);
      });
  }

  const grid = (kind, items, message) => items.length
    ? el('div', { class: 'grid' }, items.map(K[kind].card))
    : el('div', { class: 'empty' }, message);

  const section = (title, body) => el('section', { class: 'section' }, el('h2', {}, title), body);

  const filtering = () => Boolean(state.query || state.tag);

  function results() {
    return [
      section('Websites', grid('websites', select('websites'), 'No matching websites.')),
      section('Quotes', grid('quotes', select('quotes'), 'No matching quotes.'))
    ];
  }

  function overview() {
    if (filtering()) return results();
    const { websites, quotes, tags } = store.data;
    const stat = (n, label, view) => el('a', { class: 'stat', href: '#' + view }, el('strong', {}, String(n)), el('span', { class: 'muted' }, label));
    const favorites = [...websites.map(w => ['websites', w]), ...quotes.map(q => ['quotes', q])]
      .filter(([, i]) => i.favorite).sort((a, b) => newest(a[1], b[1]));
    return [
      el('div', { class: 'stats' }, stat(websites.length, 'Websites', 'websites'), stat(quotes.length, 'Quotes', 'quotes'), stat(tags.length, 'Tags', 'tags')),
      section('Recently added websites', grid('websites', select('websites').slice(0, 3), 'Nothing here yet. Paste a link above to keep your first one.')),
      section('Recently saved quotes', grid('quotes', select('quotes').slice(0, 3), 'No quotes yet. Use “+ Save Quote” when a line stays with you.')),
      section('Favorites', favorites.length
        ? el('div', { class: 'grid' }, favorites.map(([kind, i]) => K[kind].card(i)))
        : el('div', { class: 'empty' }, 'Pin a website or favorite a quote to see it here.'))
    ];
  }

  function library(kind, message) {
    return el('div', {}, grid(kind, select(kind), store.data[kind].length ? 'Nothing matches. Try another search or filter.' : message));
  }

  function tagsPage() {
    const manager = K.tags.manager(state.tag, id => { state.tag = state.tag === id ? null : id; render(); });
    return state.tag ? [manager, ...results()] : [manager];
  }

  function settings() {
    const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: importFile });
    const lookup = el('input', {
      type: 'checkbox', checked: store.data.settings.lookup,
      onchange: e => { if (store.commit(d => { d.settings.lookup = e.target.checked; })) toast('Preference saved'); }
    });
    return el('div', { class: 'panel' },
      el('h2', {}, 'Your data'),
      el('p', { class: 'muted' }, 'Everything is stored only in this browser. Export a backup now and then, because clearing browser data erases it.'),
      el('div', { class: 'chips' },
        el('button', { class: 'btn', onclick: exportData }, 'Export JSON'),
        el('button', { class: 'btn', onclick: () => file.click() }, 'Import JSON'), file),
      el('h2', {}, 'Online lookups'),
      el('label', { class: 'check' }, lookup, 'Fetch website titles, descriptions and icons'),
      el('p', { class: 'muted' }, 'When on, links you add are sent to microlink.io and saved domains to Google for icons. Turn off to make no outside requests.'));
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(store.data, null, 2)], { type: 'application/json' });
    const link = el('a', { href: URL.createObjectURL(blob), download: `keepsake-backup-${new Date().toISOString().slice(0, 10)}.json` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  async function importFile(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    let incoming;
    try { incoming = store.parseBackup(await file.text()); }
    catch { toast('That file is not a Keepsake backup.'); return; }

    const done = ok => { if (ok) { state.tag = null; render(); toast('Import complete'); } };
    modal('Import backup',
      el('p', {}, `The file has ${incoming.websites.length} websites, ${incoming.quotes.length} quotes and ${incoming.tags.length} tags.`),
      el('p', { class: 'muted' }, 'Merge adds what you do not have yet. Replace erases your current vault first.'),
      el('div', { class: 'form-end' },
        el('button', { class: 'btn', onclick: closeModal }, 'Cancel'),
        el('button', { class: 'btn primary', onclick: () => { closeModal(); done(store.merge(incoming)); } }, 'Merge'),
        el('button', {
          class: 'btn danger',
          onclick: () => confirmAction('Replace everything?', 'Your current websites, quotes and tags will be erased.', 'Replace', () => done(store.replace(incoming)))
        }, 'Replace')));
  }

  function renderFilters() {
    const show = ['overview', 'websites', 'quotes'].includes(state.view) && store.data.tags.length;
    const chip = (label, id) => el('button', {
      class: 'chip', 'aria-pressed': String(state.tag === id),
      onclick: () => { state.tag = id; render(); }
    }, label);
    $('filters').replaceChildren(...(show ? [chip('All', null), ...store.data.tags.map(t => chip(t.name, t.id))] : []));
  }

  function render() {
    const view = state.view;
    const listing = view === 'websites' || view === 'quotes';
    [$('heading').textContent, $('subheading').textContent] = PAGES[view];
    document.querySelectorAll('[data-view]').forEach(a =>
      a.dataset.view === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $('quickAdd').hidden = view === 'tags' || view === 'settings';
    $('toolbar').hidden = !(listing || view === 'overview');
    $('sort').hidden = !listing;
    $('favOnly').hidden = !listing;
    $('favOnly').setAttribute('aria-pressed', String(state.favOnly));
    $('search').placeholder = view === 'quotes' ? 'Search by text or author' : view === 'websites' ? 'Search by title, link or note' : 'Search everything';
    renderFilters();
    renderContent();
  }

  function renderContent() {
    const pages = {
      overview,
      websites: () => library('websites', 'No websites yet. Paste a link above to save your first one.'),
      quotes: () => library('quotes', 'Your journal is empty. Save a quote to begin.'),
      tags: tagsPage,
      settings
    };
    $('content').replaceChildren(...[pages[state.view]()].flat());
  }

  function route() {
    const view = location.hash.slice(1);
    Object.assign(state, { view: PAGES[view] ? view : 'overview', query: '', tag: null, sort: 'recent', favOnly: false });
    $('search').value = '';
    $('sort').value = 'recent';
    render();
    window.scrollTo(0, 0);
  }

  function clearTag(id) { if (state.tag === id) state.tag = null; render(); }

  function init() {
    for (let i = 0; i < 90; i++) {
      const size = Math.random() * 1.6 + .6;
      $('stars').append(el('i', { style: `left:${Math.random() * 100}%;top:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-delay:-${Math.random() * 5}s` }));
    }
    $('quickAdd').onsubmit = e => {
      e.preventDefault();
      const value = $('quickUrl').value.trim();
      if (value && !normalizeUrl(value)) { toast('That does not look like a web address.'); return; }
      $('quickUrl').value = '';
      K.websites.openForm(null, value);
    };
    $('quickQuote').onclick = () => K.quotes.openForm();
    $('search').oninput = e => { state.query = e.target.value.trim().toLowerCase(); renderContent(); };
    $('sort').onchange = e => { state.sort = e.target.value; renderContent(); };
    $('favOnly').onclick = () => { state.favOnly = !state.favOnly; render(); };
    window.addEventListener('hashchange', route);
    // Stay in step with changes made in another tab
    window.addEventListener('storage', e => { if (e.key === store.KEY) { store.load(); render(); } });
    route();
    if (store.warning) toast(store.warning);
  }

  init();
  return { render, clearTag };
})();
