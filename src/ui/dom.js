// Utilitários de DOM para a interface (sem framework).
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(9)) {
    if (kid == null || kid === false) continue;
    e.appendChild(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return e;
}

export function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }

export function icon(name, cls = '') {
  return el('img', { class: ('ico ' + cls).trim(), src: `assets/icons/${name}.svg`, alt: '', draggable: 'false' });
}

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function newUid(prefix = 'u') {
  return prefix + Date.now().toString(36) + Math.floor(Math.random() * 0xFFFFFF).toString(36);
}

// Modal genérico: overlay + caixa com título e botão X.
export function modal(opts) {
  const { title = '', sub = '', cls = '', body = [], onClose = null, closeLabel = 'Fechar', wide = false } = opts;
  const box = el('div', { class: `panel modal ${cls}`.trim() },
    el('div', { class: 'modal-head' },
      el('div', {},
        el('div', { class: 'modal-title', text: title }),
        sub ? el('div', { class: 'modal-sub', text: sub }) : null),
      el('button', { class: 'xbtn', title: closeLabel, 'aria-label': closeLabel, onclick: () => onClose && onClose() }, '✕')),
    el('div', { class: 'modal-body' }, body));
  const back = el('div', { class: 'modal-back' + (wide ? ' wide' : '') }, box);
  back.addEventListener('mousedown', (e) => { if (e.target === back && onClose) onClose(); });
  return back;
}

export const RARITY_NAME = { comum: 'Comum', incomum: 'Incomum', raro: 'Raro', lendario: 'Lendário' };
export const RARITY_COLOR = { comum: '#b9b2a0', incomum: '#6fb04a', raro: '#4a9be6', lendario: '#e6a52e' };
export const RARITY_SYM = { comum: '●', incomum: '◆', raro: '★', lendario: '♛' };
// nome com símbolo: a raridade não depende só da cor (modo daltonismo)
export const rarityLabel = (r) => `${RARITY_SYM[r] || RARITY_SYM.comum} ${RARITY_NAME[r] || RARITY_NAME.comum}`;
