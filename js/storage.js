/* Data model, validation and LocalStorage. No UI rendering here. */
K.store = (() => {
  const KEY = 'keepsake-v1';
  const COLORS = ['lavender', 'pink', 'blue', 'beige', 'sage', 'peach'];
  const { uid, normalizeUrl, titleFromUrl } = K.utils;
  let data;
  let warning = '';

  const empty = () => ({ version: 1, websites: [], quotes: [], tags: [], settings: { lookup: true } });
  const text = v => (typeof v === 'string' ? v : '');
  const list = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
  const date = v => (Number.isNaN(Date.parse(v)) ? new Date().toISOString() : v);

  // Rebuilds any input into a safe, complete data object
  function sanitize(raw) {
    const out = empty();
    const seen = new Set();
    const id = v => { const next = /^[\w-]+$/.test(v) && !seen.has(v) ? v : uid(); seen.add(next); return next; };

    out.tags = list(raw.tags).filter(t => text(t.name).trim()).map(t => ({
      id: id(t.id), name: t.name.trim(), hue: Number.isFinite(t.hue) ? t.hue : 250 }));
    const known = new Set(out.tags.map(t => t.id));
    const tags = v => (Array.isArray(v) ? [...new Set(v.filter(x => known.has(x)))] : []);

    out.websites = list(raw.websites).filter(w => normalizeUrl(w.url)).map(w => {
      const url = normalizeUrl(w.url);
      return { id: id(w.id), url, title: text(w.title) || titleFromUrl(url), note: text(w.note),
        tags: tags(w.tags), favorite: w.favorite === true, createdAt: date(w.createdAt) };
    });
    out.quotes = list(raw.quotes).filter(q => text(q.text).trim()).map(q => ({
      id: id(q.id), text: q.text, author: text(q.author), source: text(q.source),
      color: COLORS.includes(q.color) ? q.color : COLORS[0],
      tags: tags(q.tags), favorite: q.favorite === true, createdAt: date(q.createdAt) }));
    out.settings.lookup = !(raw.settings && raw.settings.lookup === false);
    return out;
  }

  const looksValid = raw => raw && Array.isArray(raw.websites) && Array.isArray(raw.quotes) && Array.isArray(raw.tags);

  function load() {
    data = empty();
    let saved = null;
    try {
      saved = localStorage.getItem(KEY);
      if (!saved) return;
      const raw = JSON.parse(saved);
      if (!looksValid(raw)) throw new Error('unexpected shape');
      data = sanitize(raw);
    } catch {
      // Keep a copy of unreadable data so it is not lost on the next save
      try { if (saved) localStorage.setItem(KEY + '-damaged-' + Date.now(), saved); } catch {}
      warning = saved ? 'Saved data was damaged. A copy was set aside and a new vault started.'
        : 'This browser is blocking storage, so nothing can be saved.';
    }
  }

  // All changes go through here: apply to a copy, save, then accept
  function commit(change) {
    const next = JSON.parse(JSON.stringify(data));
    change(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      K.utils.toast('Could not save. Browser storage is full or blocked.');
      return false;
    }
    data = next;
    return true;
  }

  // Adds incoming items, matching tags by name and skipping duplicates
  function merge(incoming) {
    return commit(next => {
      const tagIds = new Map();
      for (const tag of incoming.tags) {
        const same = next.tags.find(t => t.name.toLowerCase() === tag.name.toLowerCase());
        const id = same ? same.id : uid();
        if (!same) next.tags.push({ ...tag, id });
        tagIds.set(tag.id, id);
      }
      const add = (key, signature) => {
        const have = new Set(next[key].map(signature));
        for (const item of incoming[key]) {
          if (have.has(signature(item))) continue;
          have.add(signature(item));
          next[key].push({ ...item, id: uid(), tags: item.tags.map(t => tagIds.get(t)) });
        }
      };
      add('websites', w => w.url);
      add('quotes', q => q.text.trim() + '|' + q.author);
    });
  }

  // Reads a Keepsake export, or a backup from the earlier Starkeep page
  function parseBackup(json) {
    const raw = JSON.parse(json);
    if (looksValid(raw)) return sanitize(raw);
    if (!raw || !Array.isArray(raw.sites) || !Array.isArray(raw.quotes)) throw new Error('not a backup');
    const names = [...new Set([...(raw.tags || []), ...list(raw.sites).flatMap(s => s.tags || []), ...list(raw.quotes).flatMap(q => q.tags || [])])];
    const tags = names.map((name, i) => ({ id: 't' + i, name, hue: (i * 67) % 360 }));
    const ids = v => (v || []).map(n => 't' + names.indexOf(n));
    const oldColors = { '#8ea2ff': 'blue', '#f48fb1': 'pink', '#ffd166': 'beige', '#6fe0b7': 'sage', '#ff9f6e': 'peach', '#c79bff': 'lavender', '#6fd3ff': 'blue' };
    return sanitize({
      tags,
      websites: list(raw.sites).map(s => ({ url: s.url, title: s.title, note: s.desc, tags: ids(s.tags) })),
      quotes: list(raw.quotes).map(q => ({ text: q.quote, author: q.author, color: oldColors[q.color], tags: ids(q.tags) }))
    });
  }

  load();
  return {
    KEY, COLORS, load, commit, merge, parseBackup,
    replace: incoming => commit(next => Object.assign(next, incoming)),
    get data() { return data; },
    get warning() { return warning; }
  };
})();
