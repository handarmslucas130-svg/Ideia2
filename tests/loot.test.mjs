import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA } from '../src/core/data.js';
import { makeRng } from '../src/core/rng.js';
import { rollItem, rollRarity, itemStats, sellValue, salvageValue, upgradeCost, weaponDamage, rollLegendaryChoice, makeLegendaryItem, itemLevel } from '../src/loot/loot.js';

test('loot: 10.000 rolagens — raridades dentro da faixa, afixos por raridade, todos os slots', () => {
  const rng = makeRng(12345);
  const counts = { comum: 0, incomum: 0, raro: 0, lendario: 0 };
  const slots = {};
  const N = 10000;
  for (let i = 0; i < N; i++) {
    const it = rollItem(rng, { playerClass: 'jagunco', level: 10, ownedLegendaries: [] });
    counts[it.raridade]++;
    slots[it.slot] = (slots[it.slot] || 0) + 1;
    const r = DATA.items.raridades[it.raridade];
    const n = it.afixos.length;
    if (it.raridade === 'lendario') assert.equal(n, 3); else assert.ok(n >= r.afixos[0] && n <= r.afixos[1], 'afixos ' + it.raridade + ' ' + n);
    assert.equal(new Set(it.afixos.map((a) => a.id)).size, n, 'afixos distintos');
    assert.ok(it.ilvl >= 8 && it.ilvl <= 12);
    if (it.slot === 'arma') assert.equal(it.classe, 'jagunco');
    for (const a of it.afixos) { const d = DATA.affixById[a.id]; assert.ok(a.val >= d.min1 - 0.01 && a.val <= d.max20 + 0.01, 'faixa ' + a.id + ' nv' + it.ilvl + ' = ' + a.val); }
  }
  assert.ok(Math.abs(counts.comum / N - 0.55) < 0.02, 'comum ' + counts.comum);
  assert.ok(Math.abs(counts.incomum / N - 0.30) < 0.02, 'incomum ' + counts.incomum);
  assert.ok(Math.abs(counts.raro / N - 0.13) < 0.015, 'raro ' + counts.raro);
  assert.ok(counts.lendario / N > 0.005 && counts.lendario / N < 0.04, 'lendario ' + counts.lendario);
  assert.equal(Object.keys(slots).length, 7, 'todos os slots aparecem');
  for (const s of DATA.items.slots) assert.ok(slots[s.id] > 300, s.id + ' ' + slots[s.id]);
});

test('loot: lendário só do pool da classe/neutro do slot; nunca repete possuído; escolha sem duplicados', () => {
  const rng = makeRng(777);
  const owned = [];
  // obtém lendários até esgotar o pool do jagunço (6: 3 classe + 3 neutros)
  const seq = [];
  for (let i = 0; i < 400 && seq.length < 6; i++) {
    const it = rollItem(rng, { playerClass: 'jagunco', level: 20, rarity: 'lendario', ownedLegendaries: owned });
    if (it.lead && !owned.includes(it.lead)) { owned.push(it.lead); seq.push(it.lead); }
  }
  assert.equal(seq.length, 6, '6 lendários únicos do jagunço');
  for (const id of owned) { const l = DATA.leadById[id]; assert.ok(l.classe === 'jagunco' || l.classe === 'neutro'); }
  const depois = rollItem(rng, { playerClass: 'jagunco', level: 20, rarity: 'lendario', ownedLegendaries: owned });
  assert.equal(depois.lead, null, 'pool esgotado cai para raro');
  assert.equal(depois.raridade, 'raro');
  const choice = rollLegendaryChoice(rng, 'cacador', [], 3);
  assert.equal(choice.length, 3);
  assert.equal(new Set(choice.map((c) => c.id)).size, 3);
  for (const c of choice) assert.ok(c.classe === 'cacador' || c.classe === 'neutro');
  assert.equal(DATA.items.lendarios.length, 12);
  let gotLucky = false;
  for (let i = 0; i < 2000; i++) if (rollRarity(rng, 3) === 'lendario') { gotLucky = true; break; }
  assert.ok(gotLucky, 'rolagens extras aumentam raridade');
});

test('loot: economia — venda 4/6/9/12×nível, desmonte 60%, melhoria 40×nível até +5, arma cresce 2,2%/nível e +4% por melhoria', () => {
  const mk = (rar, ilvl, nivel = 0) => ({ uid: 'x', slot: 'arma', raridade: rar, ilvl, nivel, afixos: [], classe: 'jagunco', base: 'Facão', nome: 'Facão', icon: 'machete', lead: null });
  assert.deepEqual(['comum', 'incomum', 'raro', 'lendario'].map((r) => sellValue(mk(r, 10))), [40, 60, 90, 120]);
  assert.equal(salvageValue(mk('raro', 10)), 54);
  assert.equal(upgradeCost(mk('comum', 10, 0)), 400);
  assert.equal(upgradeCost(mk('comum', 10, 4)), 400);
  assert.equal(upgradeCost(mk('comum', 10, 5)), null);
  const w1 = weaponDamage(mk('comum', 1)); const w10 = weaponDamage(mk('comum', 10)); const w20 = weaponDamage(mk('comum', 20));
  assert.equal(w1, 12);
  assert.ok(w10 > 13.5 && w10 < 16, 'arma nv10 ' + w10);
  assert.ok(w20 > 16.5 && w20 < 20, 'arma nv20 ' + w20);
  assert.ok(Math.abs(weaponDamage(mk('comum', 10, 1)) - w10 * 1.04) < 0.2, '+4% por melhoria');
  assert.equal(itemLevel(makeRng(1), 1) <= 3, true);
  assert.equal(itemLevel(makeRng(1), 20) <= 20, true);
});

test('loot: stats somam afixos e lendário aplica bônus de arma', () => {
  const rng = makeRng(99);
  const item = makeLegendaryItem(rng, DATA.leadById.espingarda_cego, 15);
  assert.equal(item.raridade, 'lendario'); assert.equal(item.slot, 'arma'); assert.equal(item.classe, 'cacador'); assert.equal(item.afixos.length, 3);
  const st = itemStats(item);
  assert.ok(st.weaponDmg > 15);
  const total = item.afixos.reduce((s, a) => s + a.val, 0);
  assert.ok(total > 0);
  assert.equal(itemStats(null).weaponDmg, 0);
});
