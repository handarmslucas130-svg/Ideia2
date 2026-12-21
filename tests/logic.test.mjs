import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA } from '../src/core/data.js';
import { generateDungeon, isFloorTile, computeFlow, circleBlocked } from '../src/world/dungeon.js';

test('dungeon: 200 sementes conectadas, chefe na sala mais distante, contagens dentro do contrato', () => {
  for (const area of DATA.areas.areas) {
    const w = area.weights; let wn = 0; for (const k in w) wn += w[k];
    for (let s = 0; s < 50; s++) {
      const seed = 1000 + s * 7919 + area.levelBase * 13;
      const d = generateDungeon({ seed, size: area.size, roomCount: area.roomCount, enemiesPerRoom: area.enemiesPerRoom, weights: area.weights, bossDef: DATA.bossById[area.boss], areaId: area.id, notesPerArea: DATA.texts.notas.filter((n) => n.area === area.id).map((n) => n.id) });
      assert.ok(d.rooms.length >= area.roomCount[0] && d.rooms.length <= Math.max(area.roomCount[1], area.roomCount[0] + 1), 'salas ' + d.rooms.length);
      // BFS alcança todos os pisos
      const sx = Math.floor(d.playerStart.x), sy = Math.floor(d.playerStart.y);
      assert.ok(isFloorTile(d, sx, sy), 'início em piso');
      const flow = computeFlow(d, sx, sy);
      let floors = 0, reached = 0;
      for (let i = 0; i < d.grid.length; i++) { if (d.grid[i] === 1) { floors++; if (flow[i] >= 0) reached++; } }
      assert.equal(reached, floors, 'todos os pisos alcançáveis');
      // Chefe na sala mais distante da inicial
      const c0 = { x: d.rooms[0].cx, y: d.rooms[0].cy };
      let far = -1, farIdx = -1;
      d.rooms.forEach((r, i) => { if (i === 0) return; const dd = Math.hypot(r.cx - c0.x, r.cy - c0.y); if (dd > far) { far = dd; farIdx = i; } });
      assert.equal(d.bossIdx, farIdx, 'chefe na sala mais distante');
      assert.ok(d.boss && d.bossRoom);
      // Eventos, baús, bilhetes, inimigos
      assert.equal(d.altars.length, 1, 'altar');
      assert.equal(d.cofres.length, 1, 'cofre');
      assert.ok(d.chests.length >= DATA.balance.economy.chests[0] && d.chests.length <= DATA.balance.economy.chests[1] + 1, 'baús ' + d.chests.length);
      assert.equal(d.notes.length, 2, 'bilhetes');
      assert.equal(new Set(d.notes.map((n) => n.noteId)).size, 2, 'bilhetes distintos');
      assert.ok(d.enemies.length >= area.enemiesPerRoom[0] * (d.rooms.length - 2), 'inimigos suficientes');
      for (const e of d.enemies) assert.ok(isFloorTile(d, Math.floor(e.x), Math.floor(e.y)), 'inimigo em piso');
      for (const p of [d.playerStart, d.rest, ...d.altars, ...d.cofres, ...d.chests, ...d.notes]) {
        assert.ok(!circleBlocked(d, p.x, p.y, 0.3), 'objeto livre de parede');
      }
      // determinismo
      const d2 = generateDungeon({ seed, size: area.size, roomCount: area.roomCount, enemiesPerRoom: area.enemiesPerRoom, weights: area.weights, bossDef: DATA.bossById[area.boss], areaId: area.id, notesPerArea: DATA.texts.notas.filter((n) => n.area === area.id).map((n) => n.id) });
      assert.deepEqual(Array.from(d.grid), Array.from(d2.grid), 'mesma semente = mesma grade');
      assert.equal(wn > 0, true);
    }
  }
});

test('dungeon: pool de cada bioma só usa inimigos daquele bioma', () => {
  for (const area of DATA.areas.areas) {
    for (const id of Object.keys(area.weights)) assert.equal(DATA.enemyById[id].bioma, area.id, id);
  }
  assert.equal(DATA.enemies.enemies.length, 12);
  assert.equal(DATA.enemies.bosses.length, 4);
});

test('dungeon: Covil sem chefe e com baú lendário no fim', () => {
  const d = generateDungeon({ seed: 42, size: 34, roomCount: DATA.balance.covil.rooms, enemiesPerRoom: DATA.balance.covil.enemiesPerRoom, weights: { corpo_seco: 1, saci: 1 }, bossDef: null, covil: true });
  assert.equal(d.boss, null);
  assert.equal(d.notes.length, 0);
  assert.ok(d.chests.some((c) => c.tier === 'lendario'));
});
