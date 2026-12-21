// Economia e serviços da cidade: venda, desmonte, melhoria, poções, Dívida do Velho e respec.
import { DATA } from '../core/data.js';
import { sellValue, salvageValue, upgradeCost, rollLegendaryChoice, makeLegendaryItem, itemScore } from '../loot/loot.js';
import { bagFull, addToBag, equipItem, baseMaxHp } from './character.js';

export function sellBagItem(c, idx) {
  const it = c.mochila[idx];
  if (!it) return 0;
  const v = sellValue(it);
  c.mochila.splice(idx, 1);
  c.cinzas += v;
  return v;
}
export function sellEquipped(c, slotId) {
  const it = c.equip[slotId];
  if (!it) return 0;
  const v = sellValue(it);
  c.equip[slotId] = null;
  c.cinzas += v;
  return v;
}
export function salvageBagItem(c, idx) {
  const it = c.mochila[idx];
  if (!it) return 0;
  const v = salvageValue(it);
  c.mochila.splice(idx, 1);
  c.cinzas += v;
  return v;
}
export function upgradeBagItem(c, idx) {
  const it = c.mochila[idx];
  if (!it) return { ok: false, msg: 'Item não encontrado.' };
  const cost = upgradeCost(it);
  if (cost == null) return { ok: false, msg: 'Já está no nível máximo (+5).' };
  if (c.cinzas < cost) return { ok: false, msg: 'Cinzas insuficientes.' };
  c.cinzas -= cost;
  it.nivel = (it.nivel || 0) + 1;
  return { ok: true, cost };
}
export function upgradeEquipped(c, slotId) {
  const it = c.equip[slotId];
  if (!it) return { ok: false, msg: 'Nada equipado.' };
  const cost = upgradeCost(it);
  if (cost == null) return { ok: false, msg: 'Já está no nível máximo (+5).' };
  if (c.cinzas < cost) return { ok: false, msg: 'Cinzas insuficientes.' };
  c.cinzas -= cost;
  it.nivel = (it.nivel || 0) + 1;
  return { ok: true, cost };
}
export function buyPotion(c) {
  const b = DATA.balance.potion;
  if (c.pocoes >= b.charges) return { ok: false, msg: 'O cinto já está cheio.' };
  if (c.cinzas < b.price) return { ok: false, msg: 'Cinzas insuficientes.' };
  c.cinzas -= b.price;
  c.pocoes++;
  return { ok: true };
}
export function refillPotions(c) { c.pocoes = DATA.balance.potion.charges; }

// Dívida do Velho: entregar 3 itens raros ou melhores → lendário à escolha entre 3 + 200 Cinzas
export function canDebt(c) {
  return c.mochila.filter((it) => it.raridade === 'raro' || it.raridade === 'lendario').length >= DATA.balance.economy.missionRareCount && !bagFull(c);
}
export function doDebtMission(c, rng, uids) {
  const need = DATA.balance.economy.missionRareCount;
  if (!Array.isArray(uids) || new Set(uids).size !== need) return { ok: false, msg: `Escolha ${need} itens raros ou melhores.` };
  const idxs = [];
  for (const uid of uids) {
    const i = c.mochila.findIndex((it) => it.uid === uid && (it.raridade === 'raro' || it.raridade === 'lendario'));
    if (i < 0) return { ok: false, msg: 'Item inválido para a missão.' };
    idxs.push(i);
  }
  idxs.sort((a, b) => b - a).forEach((i) => c.mochila.splice(i, 1));
  c.cinzas += DATA.balance.economy.missionGold;
  const owned = ownedIds(c);
  const choices = rollLegendaryChoice(rng, c.classe, owned, DATA.balance.economy.missionChoices);
  return { ok: true, choices, gold: DATA.balance.economy.missionGold };
}
export function ownedIds(c) {
  const out = [];
  for (const s of Object.keys(c.equip)) { const it = c.equip[s]; if (it && it.lead) out.push(it.lead); }
  for (const it of c.mochila) if (it && it.lead) out.push(it.lead);
  return out;
}
export function claimLegendary(c, leadId, rng) {
  const def = DATA.leadById[leadId];
  if (!def) return null;
  const item = makeLegendaryItem(rng, def, c.nivel);
  if (def.slot === 'arma' && def.classe !== 'neutro' && def.classe !== c.classe) return null;
  // Guarda no espaço do slot se estiver vazio, senão na mochila (ou troca)
  if (!c.equip[item.slot]) { c.equip[item.slot] = item; return item; }
  if (bagFull(c)) {
    // troca direto com o equipado (o antigo não se perde se houver espaço; senão fica no lugar)
    return null;
  }
  addToBag(c, item);
  return item;
}

// Loja do Boticário: poções
export function potionPrice() { return DATA.balance.potion.price; }

// Benzedeira: cura total (grátis) e bênção do altar
export function healFull(c) { c.hp = baseMaxHp(c); }

// Comparação para a UI de loja
export { itemScore };
