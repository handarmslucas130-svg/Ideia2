// Itens, raridades, afixos, lendários, valores de venda/desmonte/melhoria.
import { DATA } from '../core/data.js';
import { clamp } from '../core/math.js';

const RARITY_ORDER = ['comum', 'incomum', 'raro', 'lendario'];
const SLOT_WEIGHTS = [['arma', 22], ['cabeca', 13], ['peito', 13], ['maos', 13], ['pes', 13], ['anel', 13], ['amuleto', 13]];

export function itemLevel(rng, playerLevel) {
  const m = DATA.balance.itemLevelRange;
  return clamp(playerLevel + rng.int(-m, m), 1, 20);
}

export function rollRarity(rng, luckRolls = 0) {
  const rates = DATA.balance.dropRates;
  let best = 0;
  for (let i = 0; i <= luckRolls; i++) {
    const r = rng.next();
    let acc = 0, idx = 0;
    for (let k = 0; k < RARITY_ORDER.length; k++) {
      acc += rates[RARITY_ORDER[k]];
      if (r < acc) { idx = k; break; }
      idx = k;
    }
    if (idx > best) best = idx;
  }
  return RARITY_ORDER[best];
}

export function weaponDamage(item) {
  const b = DATA.balance;
  const raw = b.weaponBase * Math.pow(b.weaponGrowth, item.ilvl - 1) * (1 + b.upgrade.bonusPct * (item.nivel || 0));
  return Math.round(raw * 10) / 10;
}

export function affixValue(a, ilvl) {
  const t = (clamp(ilvl, 1, 20) - 1) / 19;
  const low = a.min1 + (a.min20 - a.min1) * t;
  const high = a.max1 + (a.max20 - a.max1) * t;
  return Math.round(((low + high) / 2) * 10) / 10;
}

export function makeLegendaryItem(rng, leadDef, ilvl) {
  const lvl = clamp(ilvl, 1, 20);
  const t = (lvl - 1) / 19;
  const item = {
    uid: 'L' + Math.floor(rng.next() * 0xFFFFFFFF).toString(36),
    slot: leadDef.slot, classe: leadDef.classe, base: leadDef.nome, icon: leadDef.icon,
    raridade: 'lendario', ilvl: lvl, afixos: [], lead: leadDef.id, nivel: 0, nome: leadDef.nome,
  };
  const pool = rng.shuffle(DATA.items.afixos.slice()).slice(0, 3);
  for (const a of pool) {
    const low = a.min1 + (a.min20 - a.min1) * t, high = a.max1 + (a.max20 - a.max1) * t;
    item.afixos.push({ id: a.id, val: Math.round((low + (high - low) * 0.75) * 10) / 10 });
  }
  return item;
}

// Cria um item de raridade pedida (rola slot, afixos; lendário vem do pool da classe/neutro)
export function makeItem(rng, opts) {
  const { playerClass, level, rarity = 'comum', slot = null, ownedLegendaries = [], allowLegendary = true } = opts;
  let rar = rarity;
  if (rar === 'lendario' && !allowLegendary) rar = 'raro';
  const slotId = slot || rng.weighted(SLOT_WEIGHTS);
  if (rar === 'lendario') {
    const owned = new Set(ownedLegendaries);
    const pool = DATA.items.lendarios.filter((l) => (l.classe === playerClass || l.classe === 'neutro') && l.slot === slotId && !owned.has(l.id));
    if (pool.length) return makeLegendaryItem(rng, rng.pick(pool), level);
    rar = 'raro';
  }
  const item = {
    uid: 'i' + Math.floor(rng.next() * 0xFFFFFFFF).toString(36) + Math.floor(rng.next() * 0xFFFF).toString(36),
    slot: slotId, classe: slotId === 'arma' ? playerClass : 'todas',
    base: slotId === 'arma' ? DATA.items.bases.arma[playerClass].nome : DATA.items.bases[slotId].todas.nome,
    icon: slotId === 'arma' ? DATA.items.bases.arma[playerClass].icon : DATA.items.bases[slotId].todas.icon,
    raridade: rar, ilvl: clamp(level, 1, 20), afixos: [], lead: null, nivel: 0, nome: '',
  };
  const rr = DATA.items.raridades[rar];
  const n = rng.int(rr.afixos[0], rr.afixos[1]);
  const pool = rng.shuffle(DATA.items.afixos.slice()).slice(0, n);
  for (const a of pool) item.afixos.push({ id: a.id, val: affixValue(a, item.ilvl) });
  item.nome = rr.pref + item.base;
  return item;
}

// Sorteia entre n lendários que o jogador ainda não possui (escolha garantida de chefe/missão)
export function rollLegendaryChoice(rng, playerClass, ownedLegendaries, n = 3) {
  const owned = new Set(ownedLegendaries);
  const pool = DATA.items.lendarios.filter((l) => (l.classe === playerClass || l.classe === 'neutro') && !owned.has(l.id));
  const src = pool.length ? pool : DATA.items.lendarios.filter((l) => l.classe === playerClass || l.classe === 'neutro');
  return rng.shuffle(src.slice()).slice(0, Math.min(n, src.length));
}

export function rollItem(rng, opts) {
  const { luckRolls = 0, minRarity = null, rarity: forced = null } = opts;
  let rarity = forced || rollRarity(rng, luckRolls);
  if (minRarity && RARITY_ORDER.indexOf(rarity) < RARITY_ORDER.indexOf(minRarity)) rarity = minRarity;
  return makeItem(rng, { ...opts, rarity });
}

export function rollLegendaryDrop(rng, playerClass, level, ownedLegendaries) {
  const owned = new Set(ownedLegendaries);
  const pool = DATA.items.lendarios.filter((l) => (l.classe === playerClass || l.classe === 'neutro') && !owned.has(l.id));
  if (!pool.length) return null;
  return makeLegendaryItem(rng, rng.pick(pool), level);
}

export function itemStats(item) {
  const st = { hpFlat: 0, dmgPct: 0, critPct: 0, atkSpeedPct: 0, lifestealPct: 0, resistPct: 0, areaPct: 0, resourceFlat: 0, weaponDmg: 0 };
  if (!item) return st;
  for (const af of item.afixos) {
    const def = DATA.affixById[af.id];
    if (def && def.stat in st) st[def.stat] += af.val;
  }
  if (item.slot === 'arma') st.weaponDmg = weaponDamage(item);
  return st;
}

export function sellValue(item) {
  const base = DATA.balance.sellMult[item.raridade] * item.ilvl;
  return Math.round(base * (1 + 0.25 * (item.nivel || 0)));
}
export function salvageValue(item) { return Math.round(sellValue(item) * DATA.balance.salvagePct); }
export function upgradeCost(item) { return item.nivel >= DATA.balance.upgrade.max ? null : DATA.balance.upgrade.costMult * item.ilvl; }

// Pontuação para comparar itens do mesmo slot (dano esperado aproximado + sobrevivência)
export function itemScore(item, skillCd = 0.65) {
  const st = itemStats(item);
  const dps = st.weaponDmg / skillCd * (1 + st.dmgPct / 100) * (1 + st.critPct / 100 * 0.5) * (1 + st.atkSpeedPct / 100);
  const surv = st.hpFlat * 0.35 + st.resistPct * 8 + st.lifestealPct * 12;
  const util = st.areaPct * 0.6 + st.resourceFlat * 0.4;
  return Math.round((dps + surv + util + (item.lead ? 45 : 0)) * 10) / 10;
}

export function formatAffix(af) {
  const def = DATA.affixById[af.id];
  if (!def) return '';
  return `+${af.val}${def.fmt === 'pct' ? '%' : ''} ${def.nome}`;
}
