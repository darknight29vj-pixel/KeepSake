/* Tags shared by websites and quotes */
K.tags = (() => {
  const { el, uid, toast, modal, closeModal, confirmAction } = K.utils;
  const store = K.store;
  const HUES = [250, 340, 205, 40, 130, 20, 180, 290];

  const byName = name => store.data.tags.find(t => t.name.toLowerCase() === name.toLowerCase());
  const count = id => [...store.data.websites, ...store.data.quotes].filter(i => i.tags.includes(id)).length;

  // Returns the id of the new or existing tag
  function create(name) {
    name = name.trim();
    if (!name) return null;
    const existing = byName(name);
    if (existing) return existing.id;
    const tag = { id: uid(), name, hue: HUES[store.data.tags.length % HUES.length] };
    return store.commit(d => d.tags.push(tag)) ? tag.id : null;
  }

  const badges = ids => el('div', { class: 'chips' },
    store.data.tags.filter(t => ids.includes(t.id)).map(t => el('span', { class: 'tag', style: `--hue:${t.hue}` }, t.name)));

  // Tag selector used inside the add/edit forms
  function picker(selected) {
    const chips = el('div', { class: 'chips' });
    const input = el('input', { placeholder: 'New tag name', maxlength: 30, 'aria-label': 'New tag name' });
    const draw = () => chips.replaceChildren(...store.data.tags.map(t => el('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(selected.has(t.id)),
      onclick: e => {
        selected.has(t.id) ? selected.delete(t.id) : selected.add(t.id);
        e.target.setAttribute('aria-pressed', String(selected.has(t.id)));
      }
    }, t.name)));
    const add = () => {
      const id = create(input.value);
      if (!id) return;
      selected.add(id);
      input.value = '';
      draw();
    };
    input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    draw();
    const node = el('div', { class: 'field' }, 'Tags', chips,
      el('div', { class: 'inline-form' }, input, el('button', { type: 'button', class: 'btn', onclick: add }, 'Add')));
    return { node, flush: add }; // flush keeps a tag that was typed but not added
  }

  function rename(tag) {
    const input = el('input', { value: tag.name, maxlength: 30, required: true, 'aria-label': 'Tag name' });
    const error = el('p', { class: 'error', role: 'alert' });
    modal('Rename tag', el('form', {
      class: 'form',
      onsubmit: e => {
        e.preventDefault();
        const name = input.value.trim();
        const clash = byName(name);
        if (!name) { error.textContent = 'Enter a name.'; return; }
        if (clash && clash.id !== tag.id) { error.textContent = 'You already have a tag with that name.'; return; }
        if (!store.commit(d => { d.tags.find(t => t.id === tag.id).name = name; })) return;
        closeModal(); K.app.render(); toast('Tag renamed');
      }
    }, input, error, el('div', { class: 'form-end' },
      el('button', { type: 'button', class: 'btn', onclick: closeModal }, 'Cancel'),
      el('button', { class: 'btn primary' }, 'Save'))));
  }

  function remove(tag) {
    confirmAction('Delete tag?', `"${tag.name}" will be removed. Your websites and quotes stay.`, 'Delete tag', () => {
      const ok = store.commit(d => {
        d.tags = d.tags.filter(t => t.id !== tag.id);
        [...d.websites, ...d.quotes].forEach(i => { i.tags = i.tags.filter(t => t !== tag.id); });
      });
      if (ok) { K.app.clearTag(tag.id); toast('Tag deleted'); }
    });
  }

  // The Tags page list
  function manager(active, onSelect) {
    const input = el('input', { placeholder: 'e.g. Design Inspiration', maxlength: 30, 'aria-label': 'New tag name' });
    const form = el('form', {
      class: 'inline-form',
      onsubmit: e => {
        e.preventDefault();
        if (create(input.value)) { K.app.render(); toast('Tag created'); }
      }
    }, input, el('button', { class: 'btn primary' }, 'Create tag'));
    const rows = store.data.tags.map(tag => el('div', { class: 'tag-row' },
      el('span', { class: 'name' }, el('span', { class: 'dot', style: `--hue:${tag.hue}` }), tag.name,
        el('span', { class: 'muted' }, ` · ${count(tag.id)} item${count(tag.id) === 1 ? '' : 's'}`)),
      el('button', { class: 'btn small', 'aria-pressed': String(active === tag.id), onclick: () => onSelect(tag.id) },
        active === tag.id ? 'Hide items' : 'View items'),
      el('button', { class: 'btn small', onclick: () => rename(tag) }, 'Rename'),
      el('button', { class: 'btn small danger', onclick: () => remove(tag) }, 'Delete')));
    return el('div', {}, form, el('div', { class: 'section' },
      rows.length ? rows : el('div', { class: 'empty' }, 'No tags yet. Create one above.')));
  }

  return { picker, badges, manager };
})();
