// Carregador de dados: lê data/*.json no navegador (fetch) ou no Node (fs).
const isNode = typeof process !== 'undefined' && !!(process.versions && process.versions.node);
const FILES = ['balance', 'classes', 'enemies', 'items', 'areas', 'texts'];

async function loadJSON(name) {
  const file = name + '.json';
  if (isNode) {
    const fs = await import('node:fs/promises');
    const url = new URL('../../data/' + file, import.meta.url);
    return JSON.parse(await fs.readFile(url, 'utf8'));
  }
  const r = await fetch('data/' + file);
  if (!r.ok) throw new Error('Falha ao carregar data/' + file);
  return r.json();
}

export const DATA = {};
for (const f of FILES) DATA[f] = await loadJSON(f);

// Índices auxiliares
DATA.classById = Object.fromEntries(DATA.classes.classes.map((c) => [c.id, c]));
DATA.areaById = Object.fromEntries(DATA.areas.areas.map((a) => [a.id, a]));
DATA.enemyById = Object.fromEntries(DATA.enemies.enemies.map((e) => [e.id, e]));
DATA.bossById = Object.fromEntries(DATA.enemies.bosses.map((b) => [b.id, b]));
DATA.skillById = {};
for (const c of DATA.classes.classes) {
  DATA.skillById[c.basic.id] = { ...c.basic, classe: c.id, basico: true, unlock: 1 };
  for (const s of c.skills) DATA.skillById[s.id] = { ...s, classe: c.id };
}
DATA.passiveById = {};
for (const c of DATA.classes.classes) for (const b of c.branches) for (const p of b.passivas) DATA.passiveById[p.id] = { ...p, classe: c.id, ramo: b.id, ramoNome: b.nome };
DATA.affixById = Object.fromEntries(DATA.items.afixos.map((a) => [a.id, a]));
DATA.leadById = Object.fromEntries(DATA.items.lendarios.map((l) => [l.id, l]));
