// Gerador determinístico de masmorras: salas retangulares + corredores em L.
import { makeRng } from '../core/rng.js';

const FLOOR = 1, WALL = 0;

function carveRect(g, w, h, x, y, rw, rh) {
  for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) if (i > 0 && j > 0 && i < w - 1 && j < h - 1) g[j * w + i] = FLOOR;
}
function carveCorridor(g, w, h, ax, ay, bx, by, wide, rng) {
  const horizFirst = rng.chance(0.5);
  const stepX = () => { const lo = Math.min(ax, bx), hi = Math.max(ax, bx); for (let x = lo; x <= hi; x++) for (let k = 0; k < wide; k++) { const yy = ay + k; if (x > 0 && yy > 0 && x < w - 1 && yy < h - 1) g[yy * w + x] = FLOOR; } };
  const stepY = () => { const lo = Math.min(ay, by), hi = Math.max(ay, by); for (let y = lo; y <= hi; y++) for (let k = 0; k < wide; k++) { const xx = bx + k; if (xx > 0 && y > 0 && xx < w - 1 && y < h - 1) g[y * w + xx] = FLOOR; } };
  if (horizFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
}
function overlaps(r, rooms, pad) {
  return rooms.some((o) => r.x - pad < o.x + o.w && r.x + r.w + pad > o.x && r.y - pad < o.y + o.h && r.y + r.h + pad > o.y);
}
function tryRoom(rng, size, rw, rh, rooms, pad) {
  for (let t = 0; t < 300; t++) {
    const x = rng.int(2, size - 2 - rw), y = rng.int(2, size - 2 - rh);
    const r = { x, y, w: rw, h: rh };
    if (!overlaps(r, rooms, pad)) return r;
  }
  return null;
}

export function generateDungeon(cfg) {
  const { seed, size = 44, roomCount = [10, 12], enemiesPerRoom = [3, 5], weights = {}, eliteChance = 0.12, bossDef = null, areaId = '', covil = false, notesPerArea = [] } = cfg;
  const rng = makeRng(seed);
  const w = size, h = size;
  const g = new Uint8Array(w * h);
  const rooms = [];

  // Sala inicial
  const sw = rng.int(6, 8), sh = rng.int(6, 8);
  const start = { x: rng.int(2, Math.max(3, Math.floor(size * 0.25))), y: rng.int(2, Math.max(3, Math.floor(size * 0.25))), w: sw, h: sh };
  rooms.push(start);

  // Sala do chefe / fim (maior) antes das demais, num canto oposto
  let bossRoom = null;
  const needEndRoom = !!bossDef || covil;
  if (needEndRoom) {
    const bw = rng.int(11, 13), bh = rng.int(9, 12);
    for (let t = 0; t < 300 && !bossRoom; t++) {
      const x = rng.int(Math.floor(size * 0.45), size - 2 - bw), y = rng.int(Math.floor(size * 0.45), size - 2 - bh);
      const r = { x, y, w: bw, h: bh };
      if (!overlaps(r, rooms, 4)) bossRoom = r;
    }
    if (!bossRoom) bossRoom = { x: size - 2 - bw, y: size - 2 - bh, w: bw, h: bh };
  }

  const target = Math.max(roomCount[0], Math.min(roomCount[1], rng.int(roomCount[0], roomCount[1])));
  const total = target - 1 - (needEndRoom ? 1 : 0);
  let guard = 0;
  while (rooms.length - 1 < total && guard++ < 2000) {
    const rw = rng.int(5, 8), rh = rng.int(5, 8);
    const r = tryRoom(rng, size, rw, rh, rooms, 2);
    if (r) rooms.push(r);
  }
  if (bossRoom) rooms.push(bossRoom);
  // Boss deve ser a última sala (mais distante); se não for, reordena
  const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const c0 = center(rooms[0]);
  let bossIdx = rooms.length - 1;
  if (bossRoom) {
    let best = -1;
    rooms.forEach((r, i) => { if (i === 0) return; const c = center(r); const d = Math.hypot(c.x - c0.x, c.y - c0.y); if (d > best) { best = d; bossIdx = i; } });
    const [b] = rooms.splice(bossIdx, 1); rooms.push(b); bossIdx = rooms.length - 1;
  }

  // Escava salas e corredores
  for (const r of rooms) carveRect(g, w, h, r.x, r.y, r.w, r.h);
  const wide = 2;
  for (let i = 1; i < rooms.length; i++) {
    const a = center(rooms[i - 1]), b = center(rooms[i]);
    const ax = Math.floor(a.x), ay = Math.floor(a.y), bx = Math.floor(b.x), by = Math.floor(b.y);
    carveCorridor(g, w, h, ax, ay, bx, by, wide, rng);
  }

  // Tipos das salas
  rooms[0].type = 'start';
  if (bossRoom) rooms[bossIdx].type = bossDef ? 'boss' : 'end';
  const mid = rooms.slice(1, bossRoom ? rooms.length - 1 : rooms.length);
  rng.shuffle(mid);
  const events = { altar: null, cofre: null };
  if (mid.length >= 2) { events.altar = mid[0]; events.altar.type = 'altar'; }
  if (mid.length >= 3) { events.cofre = mid[1]; events.cofre.type = 'cofre'; }
  for (const r of rooms) { r.cx = r.x + r.w / 2; r.cy = r.y + r.h / 2; r.id = rooms.indexOf(r); }

  const floorTiles = (r) => { const out = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.push({ x, y }); return out; };
  const takeSpot = (r, used, minD = 1.1) => {
    const tiles = floorTiles(r);
    for (let t = 0; t < 60; t++) {
      const p = rng.pick(tiles);
      const px = p.x + 0.5, py = p.y + 0.5;
      if (used.every((u) => Math.hypot(u.x - px, u.y - py) >= minD)) { used.push({ x: px, y: py }); return { x: px, y: py }; }
    }
    const p = rng.pick(tiles); const px = p.x + 0.5, py = p.y + 0.5; used.push({ x: px, y: py }); return { x: px, y: py };
  };
  const used = [];

  // Jogador nasce no centro da sala inicial
  const playerStart = { x: c0.x, y: c0.y };
  used.push(playerStart);
  const rest = { x: c0.x, y: c0.y };

  // Eventos
  const altars = [], cofres = [];
  if (events.altar) altars.push(takeSpot(events.altar, used));
  if (events.cofre) cofres.push(takeSpot(events.cofre, used));

  // Baús
  const chests = [];
  const chestCount = covil ? 2 : rng.int(3, 5);
  const chestRooms = rng.shuffle(mid.filter((r) => r !== events.altar && r !== events.cofre));
  for (let i = 0; i < chestCount; i++) {
    const r = chestRooms[i % Math.max(1, chestRooms.length)] || (bossRoom || rooms[1]);
    const p = takeSpot(r, used, 1.4);
    const roll = rng.next();
    chests.push({ x: p.x, y: p.y, tier: roll < 0.55 ? 'comum' : roll < 0.88 ? 'raro' : 'lendario' });
  }
  if (bossRoom) {
    // baú do chefe (garantido) no canto da sala
    const bx = bossRoom.cx + rng.range(-2.5, 2.5), by = bossRoom.y + 1.6;
    used.push({ x: bx, y: by });
    const roll = rng.next();
    chests.push({ x: Math.round(bx) + 0.5, y: Math.round(by) + 0.5, tier: covil ? 'lendario' : (roll < 0.5 ? 'raro' : 'lendario'), boss: true });
  }

  // Notas (bilhetes)
  const notes = [];
  if (!covil) {
    const noteRooms = rng.shuffle(mid.filter((r) => r.type !== 'altar' && r.type !== 'cofre'));
    for (let i = 0; i < Math.min(2, notesPerArea.length); i++) {
      const r = noteRooms[i % Math.max(1, noteRooms.length)] || rooms[1];
      const p = takeSpot(r, used, 1.2);
      notes.push({ x: p.x, y: p.y, noteId: notesPerArea[i] });
    }
  }

  // Inimigos
  const enemies = [];
  const wpairs = Object.entries(weights);
  const kinds = wpairs.length ? wpairs : [['corpo_seco', 1]];
  const roomList = rooms.filter((r) => r.type !== 'start');
  for (const r of roomList) {
    let count = rng.int(enemiesPerRoom[0], enemiesPerRoom[1]);
    if (r.type === 'boss' || r.type === 'end') count = Math.min(count, 2);
    if (r.type === 'altar' || r.type === 'cofre') count = Math.max(1, count - 1);
    for (let i = 0; i < count; i++) {
      const type = rng.weighted(kinds);
      const p = takeSpot(r, used, 0.8);
      enemies.push({ type, x: p.x, y: p.y, elite: rng.chance(eliteChance) });
    }
  }

  const boss = bossRoom && bossDef ? { type: bossDef.id, x: bossRoom.cx, y: Math.min(bossRoom.cy + 1.5, bossRoom.y + bossRoom.h - 2) } : null;

  return {
    w, h, grid: g, rooms, startRoom: rooms[0], bossRoom: bossRoom ? rooms[bossIdx] : null, bossIdx: bossRoom ? bossIdx : -1,
    areaId, covil, playerStart, rest, altars, cofres, chests, notes, enemies, boss, seed,
  };
}

export const isFloorTile = (d, tx, ty) => tx >= 0 && ty >= 0 && tx < d.w && ty < d.h && d.grid[ty * d.w + tx] === FLOOR;

export function isWall(d, x, y) { return !isFloorTile(d, Math.floor(x), Math.floor(y)); }

// Colisão de círculo (raio r) contra paredes
export function circleBlocked(d, x, y, r) {
  return isWall(d, x - r, y - r) || isWall(d, x + r, y - r) || isWall(d, x - r, y + r) || isWall(d, x + r, y + r) || isWall(d, x - r, y) || isWall(d, x + r, y) || isWall(d, x, y - r) || isWall(d, x, y + r);
}

// Move um círculo com deslize em paredes
export function moveCircle(d, x, y, dx, dy, r) {
  let nx = x + dx, ny = y + dy;
  if (!circleBlocked(d, nx, y, r)) x = nx;
  if (!circleBlocked(d, x, ny, r)) y = ny;
  return { x, y };
}

// Campo de distância (BFS 4-vizinhos) a partir de um tile — usado pela IA para seguir o jogador
export function computeFlow(d, tx, ty) {
  const { w, h, grid } = d;
  const dist = new Int16Array(w * h).fill(-1);
  if (!isFloorTile(d, tx, ty)) return dist;
  const q = new Int32Array(w * h); let head = 0, tail = 0;
  const s = ty * w + tx; dist[s] = 0; q[tail++] = s;
  while (head < tail) {
    const cur = q[head++]; const cx = cur % w, cy = (cur - cx) / w; const nd = dist[cur] + 1;
    if (cx > 0) { const n = cur - 1; if (grid[n] === FLOOR && dist[n] < 0) { dist[n] = nd; q[tail++] = n; } }
    if (cx < w - 1) { const n = cur + 1; if (grid[n] === FLOOR && dist[n] < 0) { dist[n] = nd; q[tail++] = n; } }
    if (cy > 0) { const n = cur - w; if (grid[n] === FLOOR && dist[n] < 0) { dist[n] = nd; q[tail++] = n; } }
    if (cy < h - 1) { const n = cur + w; if (grid[n] === FLOOR && dist[n] < 0) { dist[n] = nd; q[tail++] = n; } }
  }
  return dist;
}

// Direção de descida do campo (do ponto x,y até o alvo do BFS)
export function flowDir(d, flow, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  const cur = flow[ty * d.w + tx];
  if (cur < 0) return null;
  let best = null, bestD = cur;
  for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = tx + ox, ny = ty + oy;
    if (!isFloorTile(d, nx, ny)) continue;
    const nd = flow[ny * d.w + nx];
    if (nd >= 0 && nd < bestD) { bestD = nd; best = [ox, oy]; }
  }
  return best;
}
