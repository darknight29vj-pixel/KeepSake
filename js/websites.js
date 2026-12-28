/* Website cards, form and metadata lookup */
K.websites = (() => {
  const { el, uid, normalizeUrl, domain, titleFromUrl, formatDate, toast, modal, closeModal, confirmAction } = K.utils;
  const store = K.store;

  // Optional lookup. Saving never waits for it.
  async function fetchMeta(url) {
    const res = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(url), { signal: AbortSignal.timeout(10000) });
    const json = await res.json();
    if (!res.ok || json.status !== 'success') throw new Error('lookup failed');
    return { title: json.data.title || '', note: json.data.description || '' };
  }

  function openForm(site, startUrl = '') {
    const url = el('input', { value: site ? site.url : startUrl, inputmode: 'url', placeholder: 'https://example.com' });
    const title = el('input', { value: site ? site.title : '', placeholder: 'Uses the domain if left empty' });
    const note = el('textarea', { placeholder: 'Why do you want to remember this?' }, site ? site.note : '');
    const chosen = new Set(site ? site.tags : []);
    const picker = K.tags.picker(chosen);
    const status = el('p', { class: 'meta', role: 'status' });
    const error = el('p', { class: 'error', role: 'alert' });
    let request = 0;

    async function lookup() {
      const target = normalizeUrl(url.value);
      if (!target || !store.data.settings.lookup) return;
      const run = ++request;
      status.textContent = 'Looking up page details…';
      try {
        const meta = await fetchMeta(target);
        if (run !== request || normalizeUrl(url.value) !== target) return;
        if (!title.value) title.value = meta.title;
        if (!note.value) note.value = meta.note.slice(0, 300);
        status.textContent = 'Details filled in. Edit them as you like.';
      } catch {
        if (run === request) status.textContent = 'No details found. You can type them, or just save.';
      }
    }
    url.onchange = lookup;

    function submit(event) {
      event.preventDefault();
      const target = normalizeUrl(url.value);
      if (!target) { error.textContent = 'Enter a valid web address, like example.com.'; url.focus(); return; }
      if (store.data.websites.some(w => w.url === target && (!site || w.id !== site.id))) {
        error.textContent = 'You have already saved this link.'; return;
      }
      picker.flush();
      const fields = { url: target, title: title.value.trim() || titleFromUrl(target), note: note.value.trim(), tags: [...chosen] };
      const ok = store.commit(d => {
        if (site) Object.assign(d.websites.find(w => w.id === site.id), fields);
        else d.websites.push({ id: uid(), ...fields, favorite: false, createdAt: new Date().toISOString() });
      });
      if (!ok) return;
      request++;
      closeModal(); K.app.render(); toast(site ? 'Website updated' : 'Website saved');
    }

    modal(site ? 'Edit website' : 'Save a website', el('form', { class: 'form', onsubmit: submit, novalidate: true },
      el('label', { class: 'field' }, 'Link', url), status,
      el('label', { class: 'field' }, 'Title', title),
      el('label', { class: 'field' }, 'Personal note', note),
      picker.node, error,
      el('div', { class: 'form-end' },
        el('button', { type: 'button', class: 'btn', onclick: closeModal }, 'Cancel'),
        el('button', { class: 'btn primary' }, 'Save'))));
    if (!site && startUrl) lookup();
  }

  function icon(site) {
    const box = el('span', { class: 'favicon', 'aria-hidden': 'true' }, domain(site.url).charAt(0).toUpperCase());
    if (store.data.settings.lookup) {
      const img = new Image();
      img.alt = '';
      img.onload = () => box.replaceChildren(img);
      img.src = 'https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(domain(site.url));
    }
    return box;
  }

  function toggle(id) {
    if (store.commit(d => { const w = d.websites.find(x => x.id === id); w.favorite = !w.favorite; })) K.app.render();
  }

  function remove(site) {
    confirmAction('Delete website?', `"${site.title}" will be permanently deleted.`, 'Delete', () => {
      if (store.commit(d => { d.websites = d.websites.filter(w => w.id !== site.id); })) { K.app.render(); toast('Website deleted'); }
    });
  }

  const card = site => el('article', { class: 'card' },
    el('div', { class: 'site-head' }, icon(site),
      el('div', {}, el('h3', {}, site.title), el('div', { class: 'meta' }, domain(site.url)))),
    site.note && el('p', {}, site.note),
    K.tags.badges(site.tags),
    el('div', { class: 'meta' }, 'Added ' + formatDate(site.createdAt)),
    el('div', { class: 'actions' },
      el('a', { class: 'btn small', href: site.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open ↗'),
      el('button', { class: 'btn small', 'aria-pressed': String(site.favorite), onclick: () => toggle(site.id) }, site.favorite ? '★ Pinned' : '☆ Pin'),
      el('button', { class: 'btn small', onclick: () => openForm(site) }, 'Edit'),
      el('button', { class: 'btn small danger', onclick: () => remove(site) }, 'Delete')));

  const matches = (site, query) => [site.title, site.url, site.note].join(' ').toLowerCase().includes(query);

  return { openForm, card, matches };
})();
