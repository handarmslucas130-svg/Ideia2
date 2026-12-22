// Save: chave "save_v1", 3 espaços + 1 do Covil, ajustes, exportar/importar.
import { DATA } from '../core/data.js';

export const SAVE_KEY = 'save_v1';
export const SAVE_VERSION = 1;

export function defaultSettings() {
  return {
    music: 70, sfx: 80, amb: 60,
    fontSize: 100, reduceShake: false, reduceFlashes: false, colorblind: false, holdToAttack: true, muteOnBlur: true,
    keymap: { h1: '1', h2: '2', h3: '3', h4: '4', potion: 'q', dodge: 'Space', inv: 'i', char: 'c', map: 'm', pause: 'Escape', interact: 'e' },
  };
}

export function newSave() {
  return {
    version: SAVE_VERSION,
    settings: defaultSettings(),
    meta: { notes: [], endings: [], tutorialSeen: false, lastClass: 'jagunco', lastDifficulty: 'cabra' },
    slots: [null, null, null],
    covil: null,
  };
}

const ITEM_SLOTS = ['arma', 'cabeca', 'peito', 'maos', 'pes', 'anel', 'amuleto'];
const RARITIES = ['comum', 'incomum', 'raro', 'lendario'];

export function normalizeItem(it) {
  if (!it || typeof it !== 'object') return null;
  if (!ITEM_SLOTS.includes(it.slot) || !RARITIES.includes(it.raridade)) return null;
  if (typeof it.ilvl !== 'number' || !Number.isFinite(it.ilvl)) return null;
  const out = {
    uid: String(it.uid || ('x' + Math.random().toString(36).slice(2))),
    slot: it.slot, classe: it.classe || 'todas', base: String(it.base || 'Item'), icon: String(it.icon || 'knapsack'),
    raridade: it.raridade, ilvl: Math.max(1, Math.min(20, Math.round(it.ilvl))),
    afixos: Array.isArray(it.afixos) ? it.afixos.filter((a) => a && DATA.affixById[a.id] && Number.isFinite(a.val)).map((a) => ({ id: a.id, val: a.val })) : [],
    lead: it.lead && DATA.leadById[it.lead] ? it.lead : null,
    nivel: Math.max(0, Math.min(DATA.balance.upgrade.max, Math.round(it.nivel || 0))),
    nome: String(it.nome || it.base || 'Item'),
  };
  return out;
}

export function normalizeSlot(c) {
  if (!c || typeof c !== 'object' || typeof c.nome !== 'string') return null;
  if (!DATA.classById[c.classe]) return null;
  if (!DATA.balance.difficulty[c.dificuldade]) c.dificuldade = 'cabra';
  const s = structuredClone(c);
  s.nome = c.nome.slice(0, 16) || 'Sem Nome';
  s.nivel = Math.max(1, Math.min(DATA.balance.level.max, Math.floor(c.nivel || 1)));
  s.xp = Math.max(0, Number(c.xp) || 0);
  s.cinzas = Math.max(0, Math.floor(Number(c.cinzas) || 0));
  s.equip = s.equip && typeof s.equip === 'object' ? s.equip : {};
  for (const sl of ITEM_SLOTS) { s.equip[sl] = normalizeItem(s.equip[sl]); }
  s.mochila = Array.isArray(s.mochila) ? s.mochila.map(normalizeItem).filter(Boolean).slice(0, DATA.balance.bagSize) : [];
  return s;
}

export function validateSave(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.version !== SAVE_VERSION) return null;
  if (!Array.isArray(raw.slots) || raw.slots.length !== 3) return null;
  const base = newSave();
  const out = {
    version: SAVE_VERSION,
    settings: { ...base.settings, ...(raw.settings || {}) },
    meta: { ...base.meta, ...(raw.meta || {}) },
    slots: raw.slots.map(normalizeSlot),
    covil: normalizeSlot(raw.covil),
  };
  out.settings.keymap = { ...base.settings.keymap, ...((raw.settings && raw.settings.keymap) || {}) };
  delete out.settings.holdToMove; // migração de saves anteriores ao M3
  for (const k of ['music', 'sfx', 'amb']) out.settings[k] = Math.max(0, Math.min(100, Number(out.settings[k]) || 0));
  // fonte em 3 níveis discretos (90/100/125%); saves antigos com slider contínuo são migrados pelo valor mais próximo
  const fs = Number(out.settings.fontSize) || 100;
  out.settings.fontSize = fs >= 113 ? 125 : fs <= 92 ? 90 : 100;
  out.settings.colorblind = !!out.settings.colorblind;
  if (!Array.isArray(out.meta.notes)) out.meta.notes = [];
  if (!Array.isArray(out.meta.endings)) out.meta.endings = [];
  return out;
}

function storage() {
  if (typeof localStorage !== 'undefined') return localStorage;
  return null;
}

let memory = null;

export function loadSave() {
  const st = storage();
  try {
    const raw = st ? st.getItem(SAVE_KEY) : memory;
    if (!raw) return newSave();
    const parsed = JSON.parse(raw);
    const v = validateSave(parsed);
    return v || newSave();
  } catch { return newSave(); }
}

export function persistSave(save) {
  const raw = JSON.stringify(save);
  const st = storage();
  if (st) st.setItem(SAVE_KEY, raw); else memory = raw;
}

export function resetSave() {
  const st = storage();
  if (st) st.removeItem(SAVE_KEY); else memory = null;
  return newSave();
}

export function exportSave(save) {
  const json = JSON.stringify(save);
  const b64 = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json, 'utf8').toString('base64');
  return 'CINZAS1:' + b64;
}

export function importSave(text) {
  if (typeof text !== 'string' || !text.startsWith('CINZAS1:')) throw new Error('Código de save inválido.');
  const b64 = text.slice(8).trim();
  let json;
  try { json = typeof atob === 'function' ? decodeURIComponent(escape(atob(b64))) : Buffer.from(b64, 'base64').toString('utf8'); }
  catch { throw new Error('Código de save corrompido.'); }
  let parsed;
  try { parsed = JSON.parse(json); } catch { throw new Error('Código de save corrompido.'); }
  const v = validateSave(parsed);
  if (!v) throw new Error('Save incompatível ou inválido.');
  return v;
}
