/* Quote cards and form */
K.quotes = (() => {
  const { el, uid, formatDate, toast, modal, closeModal, confirmAction } = K.utils;
  const store = K.store;

  function openForm(quote) {
    const body = el('textarea', { placeholder: 'The line worth remembering' }, quote ? quote.text : '');
    const author = el('input', { value: quote ? quote.author : '' });
    const source = el('input', { value: quote ? quote.source : '', placeholder: 'Book, article, talk, link…' });
    const chosen = new Set(quote ? quote.tags : []);
    const picker = K.tags.picker(chosen);
    const error = el('p', { class: 'error', role: 'alert' });
    let color = quote ? quote.color : store.COLORS[store.data.quotes.length % store.COLORS.length];

    const swatches = el('div', { class: 'swatches' }, store.COLORS.map(name => el('button', {
      type: 'button', class: name, title: name, 'aria-label': name, 'aria-pressed': String(name === color),
      onclick: e => {
        color = name;
        [...swatches.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.target)));
      }
    })));

    function submit(event) {
      event.preventDefault();
      if (!body.value.trim()) { error.textContent = 'Write the quote first.'; body.focus(); return; }
      picker.flush();
      const fields = { text: body.value.trim(), author: author.value.trim(), source: source.value.trim(), color, tags: [...chosen] };
      const ok = store.commit(d => {
        if (quote) Object.assign(d.quotes.find(q => q.id === quote.id), fields);
        else d.quotes.push({ id: uid(), ...fields, favorite: false, createdAt: new Date().toISOString() });
      });
      if (!ok) return;
      closeModal(); K.app.render(); toast(quote ? 'Quote updated' : 'Quote saved');
    }

    modal(quote ? 'Edit quote' : 'Save a quote', el('form', { class: 'form', onsubmit: submit },
      el('label', { class: 'field' }, 'Quote', body),
      el('label', { class: 'field' }, 'Author (optional)', author),
      el('label', { class: 'field' }, 'Source (optional)', source),
      el('div', { class: 'field' }, 'Card colour', swatches),
      picker.node, error,
      el('div', { class: 'form-end' },
        el('button', { type: 'button', class: 'btn', onclick: closeModal }, 'Cancel'),
        el('button', { class: 'btn primary' }, 'Save'))));
  }

  function toggle(id) {
    if (store.commit(d => { const q = d.quotes.find(x => x.id === id); q.favorite = !q.favorite; })) K.app.render();
  }

  function remove(quote) {
    confirmAction('Delete quote?', 'This quote will be permanently deleted.', 'Delete', () => {
      if (store.commit(d => { d.quotes = d.quotes.filter(q => q.id !== quote.id); })) { K.app.render(); toast('Quote deleted'); }
    });
  }

  const card = quote => el('article', { class: 'card quote ' + quote.color },
    el('blockquote', {}, quote.text),
    (quote.author || quote.source) && el('div', {}, '— ' + [quote.author, quote.source].filter(Boolean).join(', ')),
    K.tags.badges(quote.tags),
    el('div', { class: 'meta' }, 'Added ' + formatDate(quote.createdAt)),
    el('div', { class: 'actions' },
      el('button', { class: 'btn small', 'aria-pressed': String(quote.favorite), onclick: () => toggle(quote.id) }, quote.favorite ? '★ Favorite' : '☆ Favorite'),
      el('button', { class: 'btn small', onclick: () => openForm(quote) }, 'Edit'),
      el('button', { class: 'btn small', onclick: () => remove(quote) }, 'Delete')));

  const matches = (quote, query) => [quote.text, quote.author, quote.source].join(' ').toLowerCase().includes(query);

  return { openForm, card, matches };
})();
