import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA } from '../src/core/data.js';
import { newSave, validateSave, exportSave, importSave, normalizeSlot, SAVE_VERSION } from '../src/save/save.js';
import { makeRng } from '../src/core/rng.js';
import { makeItem } from '../src/loot/loot.js';

function fakeChar() {
  const rng = makeRng(5);
  const arma = makeItem(rng, { playerClass: 'jagunco', level: 3, rarity: 'incomum', slot: 'arma' });
  return {
    nome: 'Zé da Rua', classe: 'jagunco', dificuldade: 'cabra', nivel: 3, xp: 120, cinzas: 50, talentos: { pontos: 0, habilidades: {}, passivas: {} },
    equip: { arma, cabeca: null, peito: null, maos: null, pes: null, anel: null, amuleto: null }, mochila: [arma],
    pocoes: 3, areaId: 'vila_seca', areasConcluidas: [], semente: 123, covil: { melhorAndar: 0 },
  };
}

test('save: roundtrip completo com 3 espaços + covil e ajustes', () => {
  const s = newSave();
  assert.equal(s.version, SAVE_VERSION);
  assert.equal(s.slots.length, 3);
  assert.equal(s.covil, null);
  s.slots[0] = fakeChar();
  s.slots[2] = fakeChar();
  s.covil = { ...fakeChar(), covil: { melhorAndar: 4 } };
  s.meta.notes.push('n1');
  s.settings.music = 40;
  const v = validateSave(JSON.parse(JSON.stringify(s)));
  assert.ok(v);
  assert.equal(v.slots[0].nome, 'Zé da Rua');
  assert.equal(v.slots[1], null);
  assert.equal(v.slots[0].equip.arma.raridade, 'incomum');
  assert.equal(v.covil.covil.melhorAndar, 4);
  assert.equal(v.settings.music, 40);
  assert.deepEqual(v.meta.notes, ['n1']);
  // exportar / importar
  const code = exportSave(v);
  const back = importSave(code);
  assert.deepEqual(back, v);
});

test('save: entradas inválidas são rejeitadas ou saneadas, nunca quebram', () => {
  assert.equal(validateSave(null), null);
  assert.equal(validateSave({}), null);
  assert.equal(validateSave({ version: 99, slots: [null, null, null] }), null);
  assert.equal(validateSave({ version: 1, slots: [null, null] }), null);
  assert.equal(normalizeSlot({ nome: 'X', classe: 'mago' }), null);
  assert.equal(normalizeSlot(null), null);
  const s = newSave();
  s.slots[0] = fakeChar();
  s.slots[0].nivel = 999; s.slots[0].cinzas = -50; s.slots[0].mochila.push({ slot: 'arma', raridade: 'mitico', ilvl: 3 });
  s.slots[0].equip.arma.nivel = 99;
  const v = validateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(v.slots[0].nivel, 20);
  assert.equal(v.slots[0].cinzas, 0);
  assert.equal(v.slots[0].mochila.length, 1);
  assert.equal(v.slots[0].equip.arma.nivel, DATA.balance.upgrade.max);
  assert.throws(() => importSave('lixo'));
  assert.throws(() => importSave('CINZAS1:@@@'));
  assert.throws(() => importSave('CINZAS1:' + Buffer.from('{"version":2}').toString('base64')));
});
