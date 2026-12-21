// Progressão do personagem: criação, XP/nível, talentos, atributos derivados e troca de equipamento.
import { DATA } from '../core/data.js';
import { clamp } from '../core/math.js';
import { itemStats, weaponDamage, itemScore, upgradeCost } from '../loot/loot.js';

export const SLOT_IDS = ['arma', 'cabeca', 'peito', 'maos', 'pes', 'anel', 'amuleto'];

export function classSkills(classe) {
  const cl = DATA.classById[classe];
  return [cl.basic, ...cl.skills];
}
export function classPassives(classe) {
  const cl = DATA.classById[classe];
  return cl.branches.flatMap((b) => b.passivas.map((p) => ({ ...p, ramo: b.id, ramoNome: b.nome })));
}

function startingWeapon(classe) {
  const base = DATA.items.bases.arma[classe];
  return { uid: 'start_arma', slot: 'arma', classe, base: base.nome, icon: base.icon, raridade: 'comum', ilvl: 1, afixos: [], lead: null, nivel: 0, nome: base.nome };
}

export function createCharacter({ nome, classe, dificuldade }) {
  const cl = DATA.classById[classe];
  const b = DATA.balance;
  const pts = b.difficulty[dificuldade] ? dificuldade : 'cabra';
  const c = {
    nome: String(nome || 'Sem Nome').slice(0, 16),
    classe, dificuldade: pts,
    nivel: 1, xp: 0, cinzas: 0, respecs: 0,
    talentos: {},
    equip: Object.fromEntries(SLOT_IDS.map((s) => [s, null])),
    mochila: [],
    pocoes: b.potion.charges,
    hp: null, // vida atual (preenchida ao entrar em jogo)
    progress: { areaId: 'cidade' },
    chefes: {}, // bossId -> vezes derrotado
    covilMelhor: 0,
    stats: { abates: 0, mortes: 0, tempo: 0 },
  };
  c.equip.arma = startingWeapon(classe);
  c.hp = baseMaxHp(c);
  return c;
}

// ---------- Talentos ----------
export function totalTalentPoints(c) { return c.nivel; }
export function spentTalentPoints(c) { return Object.values(c.talentos || {}).reduce((a, v) => a + (v || 0), 0); }
export function freeTalentPoints(c) { return Math.max(0, totalTalentPoints(c) - spentTalentPoints(c)); }
export function skillUnlocked(c, skillId) {
  const def = DATA.skillById[skillId];
  if (!def || def.classe !== c.classe) return false;
  if (def.basico) return true;
  return c.nivel >= def.unlock;
}
export function skillLevel(c, skillId) {
  if (!DATA.skillById[skillId] || !DATA.skillById[skillId].basico && !skillUnlocked(c, skillId)) return 0;
  return 1 + ((c.talentos && c.talentos[skillId]) || 0);
}
export function passivePoints(c, passiveId) { return (c.talentos && c.talentos[passiveId]) || 0; }
export function talentSum(c, stat) {
  let s = 0;
  for (const p of classPassives(c.classe)) if (p.stat === stat) s += p.val * passivePoints(c, p.id);
  return s;
}
export function learnSkillPoint(c, skillId) {
  const def = DATA.skillById[skillId];
  if (!def || def.classe !== c.classe || !skillUnlocked(c, skillId)) return false;
  if (skillLevel(c, skillId) >= DATA.balance.skills.maxLevel || freeTalentPoints(c) <= 0) return false;
  c.talentos[skillId] = (c.talentos[skillId] || 0) + 1;
  return true;
}
export function learnPassive(c, passiveId) {
  const def = DATA.passiveById[passiveId];
  if (!def || def.classe !== c.classe) return false;
  if (passivePoints(c, passiveId) >= DATA.balance.skills.branches.maxPoints || freeTalentPoints(c) <= 0) return false;
  c.talentos[passiveId] = (c.talentos[passiveId] || 0) + 1;
  return true;
}
export function respecCost(c) { return DATA.balance.respec.base * (c.respecs || 0); }
export function respecTalents(c) {
  const cost = respecCost(c);
  if (c.cinzas < cost) return false;
  c.cinzas -= cost;
  c.talentos = {};
  c.respecs = (c.respecs || 0) + 1;
  return true;
}

// ---------- Atributos derivados ----------
export function gearStats(c) {
  const st = { hpFlat: 0, dmgPct: 0, critPct: 0, atkSpeedPct: 0, lifestealPct: 0, resistPct: 0, areaPct: 0, resourceFlat: 0, weaponDmg: 0 };
  for (const s of SLOT_IDS) {
    const it = c.equip && c.equip[s];
    if (!it) continue;
    const is = itemStats(it);
    for (const k of Object.keys(st)) st[k] += is[k] || 0;
  }
  return st;
}

export function baseMaxHp(c) {
  const b = DATA.balance;
  const cl = DATA.classById[c.classe];
  return Math.round(cl.hp + (c.nivel - 1) * b.level.hpPerLevel + gearStats(c).hpFlat);
}

export function deriveStats(c) {
  const b = DATA.balance;
  const cl = DATA.classById[c.classe];
  const g = gearStats(c);
  const weapon = c.equip && c.equip.arma;
  return {
    hpMax: baseMaxHp(c),
    resourceMax: cl.resource.max + g.resourceFlat,
    regen: cl.resource.regen * (1 + talentSum(c, 'regenPct')),
    weaponDmg: weapon ? weaponDamage(weapon) : b.weaponBase,
    dmgPct: g.dmgPct / 100 + talentSum(c, 'dmgAll'),
    critChance: b.crit.chance + g.critPct / 100 + talentSum(c, 'critChance'),
    critMult: b.crit.mult,
    atkSpeedPct: g.atkSpeedPct / 100 + talentSum(c, 'atkSpeed'),
    lifestealPct: g.lifestealPct / 100,
    resistPct: Math.min(b.resistCap, g.resistPct / 100 + talentSum(c, 'resist')),
    areaPct: g.areaPct / 100,
    moveSpeed: b.moveSpeed[c.classe],
    gear: g,
    onBasicHit: cl.resource.onBasicHit || 0,
    onHurt: cl.resource.onHurt || 0,
  };
}

// Multiplicador final de uma habilidade (já com nível da habilidade e talentos fixos de dano)
export function skillMult(c, skillId) {
  const def = DATA.skillById[skillId];
  const b = DATA.balance;
  const lvl = skillLevel(c, skillId) || 1;
  let m = (def.mult || 0) * (1 + b.skills.levelDmgPct * (lvl - 1));
  if (skillId === 'jag_2') m *= 1 + talentSum(c, 'dmgBacamarte');
  if (skillId === 'cac_3') m *= 1 + talentSum(c, 'dmgTrap');
  if (def.kind === 'cone' || def.kind === 'cone_push' || def.kind === 'nova' || def.kind === 'buff') m *= 1 + talentSum(c, 'dmgMelee');
  if (def.kind === 'proj' || def.kind === 'fan' || def.kind === 'cone_shot' || def.kind === 'rain') {
    if (skillId !== 'jag_2') m *= 1 + talentSum(c, 'dmgRanged');
  }
  return m;
}

// ---------- XP e nível ----------
export function xpToNext(c) {
  const t = DATA.balance.xpTable;
  if (c.nivel >= DATA.balance.level.max) return null;
  return t[Math.min(c.nivel - 1, t.length - 1)];
}
export function addXp(c, amount) {
  const b = DATA.balance;
  let ups = 0;
  c.xp += Math.max(0, Math.round(amount));
  while (c.nivel < b.level.max) {
    const need = DATA.balance.xpTable[Math.min(c.nivel - 1, DATA.balance.xpTable.length - 1)];
    if (c.xp < need) break;
    c.xp -= need;
    c.nivel++;
    ups++;
  }
  if (c.nivel >= b.level.max) c.xp = 0;
  return ups;
}

// ---------- Inventário ----------
export function ownedLegendaries(c) {
  const out = [];
  for (const s of SLOT_IDS) { const it = c.equip && c.equip[s]; if (it && it.lead) out.push(it.lead); }
  for (const it of c.mochila || []) if (it && it.lead) out.push(it.lead);
  return out;
}
export function bagFull(c) { return (c.mochila || []).length >= DATA.balance.bagSize; }
export function addToBag(c, item) {
  if (!item || bagFull(c)) return false;
  c.mochila.push(item);
  return true;
}
// Equipa item da mochila (índice) ou item novo (item direto); o antigo volta para a mochila
export function equipFromBag(c, bagIndex) {
  const item = c.mochila[bagIndex];
  if (!item) return false;
  const old = c.equip[item.slot] || null;
  c.equip[item.slot] = item;
  c.mochila.splice(bagIndex, 1);
  if (old) c.mochila.push(old);
  return true;
}
export function equipItem(c, item) {
  if (!item) return false;
  const old = c.equip[item.slot] || null;
  if (old && bagFull(c)) return false;
  c.equip[item.slot] = item;
  if (old) c.mochila.push(old);
  return true;
}
export function unequip(c, slotId) {
  const old = c.equip[slotId];
  if (!old || bagFull(c)) return false;
  c.equip[slotId] = null;
  c.mochila.push(old);
  return true;
}

export function hasLead(c, leadId) {
  for (const s of SLOT_IDS) { const it = c.equip && c.equip[s]; if (it && it.lead === leadId) return true; }
  return (c.mochila || []).some((it) => it.lead === leadId);
}

// Resumo de atributos para a tela de personagem
export function characterSheet(c) {
  const st = deriveStats(c);
  return [
    { id: 'dano', nome: 'Dano da arma', valor: `${st.weaponDmg}` },
    { id: 'vida', nome: 'Vida máxima', valor: `${st.hpMax}` },
    { id: 'recurso', nome: 'Recurso máximo', valor: `${st.resourceMax}` },
    { id: 'dmgpct', nome: 'Bônus de dano', valor: `${Math.round(st.dmgPct * 100)}%` },
    { id: 'crit', nome: 'Chance de crítico', valor: `${(st.critChance * 100).toFixed(1)}%` },
    { id: 'atkspd', nome: 'Velocidade de ataque', valor: `+${Math.round(st.atkSpeedPct * 100)}%` },
    { id: 'ls', nome: 'Roubo de vida', valor: `${st.lifestealPct.toFixed(1)}%` },
    { id: 'res', nome: 'Resistência', valor: `${Math.round(st.resistPct * 100)}%` },
    { id: 'area', nome: 'Área de efeito', valor: `+${Math.round(st.areaPct * 100)}%` },
  ];
}

export { upgradeCost, itemScore };
