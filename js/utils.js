/* Small shared helpers. Everything hangs off one global, K, so the app
   also works when index.html is opened straight from disk. */
window.K = {};

K.utils = (() => {
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // el('button', {class: 'btn', onclick}, 'Save'): text is never parsed as HTML
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key.startsWith('on')) node[key] = value;
      else if (value !== false && value != null) node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.flat().filter(c => c != null && c !== false));
    return node;
  }

  // Returns a clean http(s) URL, or '' if the input is not a web address
  function normalizeUrl(value) {
    let text = String(value || '').trim();
    if (!text || /\s/.test(text)) return '';
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = 'https://' + text;
    try {
      const url = new URL(text);
      const ok = /^https?:$/.test(url.protocol) && (url.hostname.includes('.') || url.hostname === 'localhost');
      return ok ? url.href : '';
    } catch { return ''; }
  }

  const domain = url => new URL(url).hostname.replace(/^www\./, '');
  const titleFromUrl = url => {
    const name = domain(url).split('.')[0];
    return name.charAt(0).toUpperCase() + name.slice(1);
  };
  const formatDate = iso => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  function toast(message) {
    const node = el('div', { class: 'toast' }, message);
    document.getElementById('toasts').append(node);
    setTimeout(() => node.remove(), 3500);
  }

  // Opens the shared modal. Escape closes it (native <dialog> behaviour).
  function modal(title, ...content) {
    const dialog = document.getElementById('modal');
    if (dialog.open) dialog.close();
    dialog.replaceChildren(el('h2', { id: 'modalTitle' }, title), ...content);
    dialog.showModal();
    const first = dialog.querySelector('input, textarea, select, button');
    if (first) first.focus();
  }
  const closeModal = () => document.getElementById('modal').close();

  function confirmAction(title, message, label, action) {
    modal(title, el('p', { class: 'muted' }, message), el('div', { class: 'form-end' },
      el('button', { class: 'btn', onclick: closeModal }, 'Cancel'),
      el('button', { class: 'btn danger', onclick: () => { closeModal(); action(); } }, label)));
  }

  return { uid, el, normalizeUrl, domain, titleFromUrl, formatDate, toast, modal, closeModal, confirmAction };
})();
