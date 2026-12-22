// Desenho procedural em canvas 2D: vista isométrica 2:1 (tile 64x32), estilo "cordel sombrio".
// Tudo é gerado por código: tiles pré-renderizados em canvas fora da tela, sprites em silhueta
// com contorno grosso e ponto de brasa (olhos), telegrafias, partículas, feixes de loot e vinheta.

export const TW = 64, TH = 32, WALL_H = 30;
export const RARITY_COLOR = { comum: '#b9b2a0', incomum: '#6fb04a', raro: '#4a9be6', lendario: '#e6a52e' };
// paleta segura para daltonismo (Okabe-Ito): azul, amarelo, laranja e cinza claro
export const RARITY_COLOR_CB = { comum: '#d8d2c2', incomum: '#56b4e9', raro: '#f0e442', lendario: '#e69f00' };

export function isoX(x, y) { return (x - y) * (TW / 2); }
export function isoY(x, y) { return (x + y) * (TH / 2); }

// Paletas por bioma: chão, chão alternativo, parede topo, parede face A/B, contorno, névoa
const BIOMES = {
  vila_seca: { f1: '#6b5236', f2: '#5f4930', f3: '#7a6040', wt: '#3a2c20', wa: '#2a2018', wb: '#1e1712', line: '#140e0a', fog: 'rgba(160,130,90,0.10)', ash: '#d9b98a' },
  mata_fechada: { f1: '#33432c', f2: '#2c3b27', f3: '#3d4f33', wt: '#1f2a1c', wa: '#162014', wb: '#10180f', line: '#0a100a', fog: 'rgba(110,150,110,0.10)', ash: '#b7d39a' },
  lagoa_preta: { f1: '#233c3c', f2: '#1e3434', f3: '#2b4846', wt: '#142424', wa: '#0e1b1c', wb: '#0a1414', line: '#060e0e', fog: 'rgba(90,150,160,0.13)', ash: '#9fd3d0' },
  coracao: { f1: '#3b2622', f2: '#331f1c', f3: '#4a2d26', wt: '#241412', wa: '#1a0e0c', wb: '#120908', line: '#0b0505', fog: 'rgba(190,90,50,0.10)', ash: '#f0a060' },
  covil: { f1: '#2e2638', f2: '#282033', f3: '#3a3046', wt: '#1b1624', wa: '#14101b', wb: '#0e0b13', line: '#08060c', fog: 'rgba(140,100,180,0.12)', ash: '#c9a6f0' },
};

function biomeOf(game) {
  if (game.isCovil) return BIOMES.covil;
  return BIOMES[game.areaId] || BIOMES.vila_seca;
}

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177 | 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function diamond(ctx, cx, cy, hw, hh) {
  ctx.beginPath(); ctx.moveTo(cx, cy - hh); ctx.lineTo(cx + hw, cy); ctx.lineTo(cx, cy + hh); ctx.lineTo(cx - hw, cy); ctx.closePath();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.dpr = 1; this.w = 1280; this.h = 720;
    this.zoom = 1; this.camX = 0; this.camY = 0; this.camInit = false;
    this.tileCache = new WeakMap();
    this.minimapCache = new WeakMap();
    this.shake = 0; this.time = 0;
    this.particles = [];
    this.resize();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth));
    const h = Math.max(240, Math.round(rect.height || window.innerHeight));
    this.dpr = dpr; this.w = w; this.h = h;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.zoom = Math.max(0.72, Math.min(1.45, h / 640));
  }

  // ---------- pré-render da masmorra ----------
  buildDungeonLayer(d) {
    const W = (d.w + d.h) * (TW / 2), H = (d.w + d.h) * (TH / 2) + WALL_H + 8;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); const ox = d.h * (TW / 2), bi = this._biome;
    const px = (x, y) => ox + isoX(x, y), py = (x, y) => isoY(x, y);
    const isFloor = (x, y) => x >= 0 && y >= 0 && x < d.w && y < d.h && d.grid[y * d.w + x] === 1;
    const nearFloor = (x, y) => isFloor(x + 1, y) || isFloor(x - 1, y) || isFloor(x, y + 1) || isFloor(x, y - 1) || isFloor(x + 1, y + 1) || isFloor(x - 1, y - 1) || isFloor(x + 1, y - 1) || isFloor(x - 1, y + 1);
    g.lineJoin = 'round';
    for (let s = 0; s <= d.w + d.h - 2; s++) {
      for (let x = Math.max(0, s - d.h + 1); x <= Math.min(d.w - 1, s); x++) {
        const y = s - x; const cx = px(x, y), cy = py(x, y);
        if (isFloor(x, y)) {
          const r = hash2(x, y);
          g.fillStyle = r < 0.45 ? bi.f1 : r < 0.8 ? bi.f2 : bi.f3;
          diamond(g, cx, cy, TW / 2, TH / 2); g.fill();
          // hachura de xilogravura
          g.strokeStyle = 'rgba(0,0,0,0.20)'; g.lineWidth = 1;
          const n = 2 + Math.floor(r * 3);
          g.beginPath();
          for (let k = 0; k < n; k++) {
            const t = 0.2 + 0.6 * hash2(x * 7 + k, y * 3 + k), u = 0.15 + 0.5 * hash2(x + k * 5, y * 9 + k);
            const ax = cx + (t - 0.5) * TW * 0.7, ay = cy + (u - 0.35) * TH * 0.7;
            g.moveTo(ax - 5, ay + 2); g.lineTo(ax + 5, ay - 2);
          }
          g.stroke();
          // borda do tile
          g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1;
          diamond(g, cx, cy, TW / 2, TH / 2); g.stroke();
          g.strokeStyle = 'rgba(255,220,160,0.05)'; diamond(g, cx, cy, TW / 2 - 2, TH / 2 - 1); g.stroke();
        } else if (nearFloor(x, y)) {
          const r = hash2(x, y);
          // faces da parede (bloco)
          g.fillStyle = bi.wa; g.beginPath(); g.moveTo(cx - TW / 2, cy); g.lineTo(cx, cy + TH / 2); g.lineTo(cx, cy + TH / 2 + WALL_H); g.lineTo(cx - TW / 2, cy + WALL_H); g.closePath(); g.fill();
          g.fillStyle = bi.wb; g.beginPath(); g.moveTo(cx + TW / 2, cy); g.lineTo(cx, cy + TH / 2); g.lineTo(cx, cy + TH / 2 + WALL_H); g.lineTo(cx + TW / 2, cy + WALL_H); g.closePath(); g.fill();
          // topo
          g.fillStyle = bi.wt; diamond(g, cx, cy, TW / 2, TH / 2); g.fill();
          // hachura nas faces
          g.strokeStyle = 'rgba(0,0,0,0.30)'; g.lineWidth = 1; g.beginPath();
          for (let k = 1; k <= 3; k++) { const yy = cy + (k / 4) * TH / 2 + (k / 4) * WALL_H; g.moveTo(cx - TW / 2 + 3, yy + 1); g.lineTo(cx - 2, yy + 1); g.moveTo(cx + 2, yy + 1); g.lineTo(cx + TW / 2 - 3, yy - 6); }
          g.stroke();
          // contorno grosso
          g.strokeStyle = bi.line; g.lineWidth = 2.2;
          diamond(g, cx, cy, TW / 2, TH / 2); g.stroke();
          g.beginPath(); g.moveTo(cx - TW / 2, cy); g.lineTo(cx - TW / 2, cy + WALL_H); g.lineTo(cx, cy + TH / 2 + WALL_H); g.lineTo(cx + TW / 2, cy + WALL_H); g.lineTo(cx + TW / 2, cy); g.stroke();
          g.beginPath(); g.moveTo(cx, cy + TH / 2); g.lineTo(cx, cy + TH / 2 + WALL_H); g.stroke();
          if (r > 0.6) { g.fillStyle = 'rgba(255,200,140,0.07)'; g.beginPath(); g.ellipse(cx - 8, cy + 4, 10, 5, 0, 0, 6.3); g.fill(); }
        }
      }
    }
    return { canvas: c, ox, oy: 0 };
  }

  buildMinimap(d) {
    const S = 150; const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d'); const sc = Math.min(S / d.w, S / d.h); const ox = (S - d.w * sc) / 2, oy = (S - d.h * sc) / 2;
    g.fillStyle = 'rgba(10,8,8,0.72)'; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(190,160,110,0.55)';
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (d.grid[y * d.w + x] === 1) g.fillRect(ox + x * sc, oy + y * sc, Math.ceil(sc), Math.ceil(sc));
    return { canvas: c, ox, oy, sc };
  }

  drawMinimap(ctx, game) {
    const d = game.dungeon; if (!d) return;
    let mm = this.minimapCache.get(d); if (!mm) { mm = this.buildMinimap(d); this.minimapCache.set(d, mm); }
    ctx.drawImage(mm.canvas, 0, 0);
    const P = (x, y) => [mm.ox + x * mm.sc, mm.oy + y * mm.sc];
    for (const o of game.objects) {
      if (o.kind === 'exit' || o.kind === 'covil_next') { const [x, y] = P(o.x, o.y); ctx.fillStyle = o.kind === 'covil_next' ? '#b48ae0' : (o.active ? '#6fb04a' : '#7a7060'); ctx.fillRect(x - 2, y - 2, 4, 4); }
      else if (o.kind === 'rest') { const [x, y] = P(o.x, o.y); ctx.fillStyle = '#e6a52e'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); }
      else if (o.kind === 'chest' && !o.opened) { const [x, y] = P(o.x, o.y); ctx.fillStyle = '#ffd24a'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); }
    }
    for (const e of game.enemies) {
      if (e.dead) continue; const [x, y] = P(e.x, e.y);
      ctx.fillStyle = e.isBoss ? '#ff4a3a' : e.awake ? '#e0662a' : 'rgba(200,80,50,0.45)';
      const r = e.isBoss ? 3 : 1.6; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
    }
    const p = game.player;
    if (p) { const [x, y] = P(p.x, p.y); ctx.fillStyle = '#f2ead4'; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 6.3); ctx.fill(); ctx.strokeStyle = '#140e0a'; ctx.lineWidth = 1; ctx.stroke(); }
  }

  // ---------- desenho principal ----------
  draw(game, dt) {
    const ctx = this.ctx; const W = this.w, H = this.h;
    this.time += dt; this._biome = biomeOf(game);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#0b0807'; ctx.fillRect(0, 0, W, H);
    if (!game || !game.dungeon) return;

    let layer = this.tileCache.get(game.dungeon);
    if (!layer) { layer = this.buildDungeonLayer(game.dungeon); this.tileCache.set(game.dungeon, layer); }

    const p = game.player;
    const tx = p ? isoX(p.x, p.y) : layer.canvas.width / 2 - layer.ox; const ty = p ? isoY(p.x, p.y) : 200;
    if (!this.camInit) { this.camX = tx; this.camY = ty; this.camInit = true; }
    const k = 1 - Math.exp(-6 * dt);
    this.camX += (tx - this.camX) * k; this.camY += (ty - 26 - this.camY) * k;
    this.shake = Math.max(0, (game.camShake || 0)) * (this.settings && this.settings.reduceShake ? 0.2 : 1);
    const shx = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 10 : 0, shy = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 10 : 0;
    const z = this.zoom;
    ctx.save();
    ctx.translate(W / 2 + shx, H * 0.56 + shy); ctx.scale(z, z); ctx.translate(-this.camX + layer.ox, -this.camY);
    // canvas da masmorra foi desenhado com ox embutido: compensar
    ctx.translate(-layer.ox, 0);
    ctx.drawImage(layer.canvas, 0, 0);
    ctx.restore();

    // viewport em coordenadas de mundo (para culling)
    const viewHW = W / 2 / z + 80, viewHH = H / 2 / z + 80;
    const inView = (x, y) => { const ix = isoX(x, y) - this.camX, iy = isoY(x, y) - this.camY; return Math.abs(ix) < viewHW && Math.abs(iy) < viewHH; };

    ctx.save();
    ctx.translate(W / 2 + shx, H * 0.56 + shy); ctx.scale(z, z); ctx.translate(-this.camX, -this.camY);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    this.drawZones(ctx, game);
    this.drawStrikes(ctx, game);

    // lista ordenada por y (isométrico: y do mundo)
    const list = [];
    for (const o of game.objects) if (inView(o.x, o.y)) list.push({ y: o.y, kind: 'obj', o });
    for (const pk of game.pickups) if (!pk.taken && inView(pk.x, pk.y)) list.push({ y: pk.y, kind: 'pk', pk });
    for (const e of game.enemies) if (!e.dead && inView(e.x, e.y)) list.push({ y: e.y, kind: 'en', e });
    if (p) list.push({ y: p.y, kind: 'pl' });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      const ix = isoX(it.y === it.y ? (it.o ? it.o.x : it.pk ? it.pk.x : it.e ? it.e.x : p.x) : 0, it.y);
      if (it.kind === 'obj') this.drawObject(ctx, game, it.o);
      else if (it.kind === 'pk') this.drawPickup(ctx, it.pk);
      else if (it.kind === 'en') this.drawEnemy(ctx, it.e);
      else if (it.kind === 'pl') this.drawPlayer(ctx, game);
    }
    for (const pr of game.projs) this.drawProj(ctx, pr);
    this.drawFx(ctx, game);
    this.drawFloaters(ctx, game);
    if (game.modifier && game.modifier.id === 'nevoa') this.drawNeblina(ctx, game);
    ctx.restore();

    this.drawScreenOverlay(ctx, game);

    // jogador em tela (para vinheta/luz)
    if (p) {
      const sx = (isoX(p.x, p.y) - this.camX) * z + W / 2 + shx, sy = (isoY(p.x, p.y) - this.camY) * z + H * 0.56 + shy;
      const g = ctx.createRadialGradient(sx, sy, 90 * z, sx, sy, 560 * z);
      g.addColorStop(0, 'rgba(8,5,8,0)'); g.addColorStop(0.55, 'rgba(8,5,8,0.30)'); g.addColorStop(1, 'rgba(8,5,8,0.78)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
    this.drawParticles(ctx, dt, game);
    this.drawBanner(ctx, game, z, shx, shy);
  }

  // ---------- objetos ----------
  drawObject(ctx, game, o) {
    const x = isoX(o.x, o.y), y = isoY(o.x, o.y); const t = this.time;
    ctx.save(); ctx.translate(x, y);
    // sombra
    const shadow = (rx) => { ctx.fillStyle = 'rgba(0,0,0,0.40)'; ctx.beginPath(); ctx.ellipse(0, 2, rx, rx * 0.5, 0, 0, 6.3); ctx.fill(); };
    if (o.kind === 'rest') {
      // fogueira: pedras, lenha, chama animada
      shadow(26);
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.3; ctx.fillStyle = i % 2 ? '#5c5650' : '#47423d'; ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 17, Math.sin(a) * 8, 5.5, 4, 0, 0, 6.3); ctx.fill(); ctx.stroke(); }
      ctx.strokeStyle = '#3a2515'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, -4); ctx.moveTo(-9, -4); ctx.lineTo(10, 1); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const f = (t * 3.1 + i * 1.7) % 1; const hh = 26 + Math.sin(t * 9 + i) * 5 - i * 6;
        ctx.fillStyle = i === 0 ? 'rgba(255,90,30,0.85)' : i === 1 ? 'rgba(255,160,40,0.85)' : 'rgba(255,230,120,0.9)';
        ctx.beginPath(); ctx.moveTo(-9 + i * 3, -2); ctx.quadraticCurveTo(-10 + i * 3 + Math.sin(t * 7 + i) * 4, -hh * 0.6, Math.sin(t * 6 + i * 2) * 3, -hh); ctx.quadraticCurveTo(10 - i * 3 + Math.sin(t * 7 + i) * 4, -hh * 0.6, 9 - i * 3, -2); ctx.closePath(); ctx.fill();
      }
      if (!o.used) { ctx.fillStyle = 'rgba(255,170,60,0.20)'; ctx.beginPath(); ctx.arc(0, -8, 34 + Math.sin(t * 4) * 3, 0, 6.3); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(120,110,100,0.35)'; ctx.beginPath(); ctx.arc(0, -4, 16, 0, 6.3); ctx.fill(); }
    } else if (o.kind === 'exit') {
      // arco de saída (escada para a vila) — brilha quando a área está limpa
      const on = !!o.active;
      shadow(28);
      ctx.fillStyle = '#2a211b'; ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-22, 4); ctx.lineTo(-22, -44); ctx.quadraticCurveTo(0, -70, 22, -44); ctx.lineTo(22, 4); ctx.lineTo(12, 4); ctx.lineTo(12, -40); ctx.quadraticCurveTo(0, -56, -12, -40); ctx.lineTo(-12, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = on ? 'rgba(111,176,74,0.55)' : 'rgba(25,20,18,0.92)';
      ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(-12, -40); ctx.quadraticCurveTo(0, -56, 12, -40); ctx.lineTo(12, 4); ctx.closePath(); ctx.fill();
      if (on) { ctx.strokeStyle = `rgba(180,255,140,${0.5 + Math.sin(t * 4) * 0.25})`; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.fillStyle = '#e6a52e'; ctx.beginPath(); ctx.arc(0, -50, 3.5, 0, 6.3); ctx.fill();
    } else if (o.kind === 'covil_next') {
      // portal do Covil: escadaria em espiral roxa
      shadow(28);
      const pulse = 0.55 + Math.sin(t * 3.5) * 0.25;
      ctx.fillStyle = `rgba(150,100,220,${pulse * 0.5})`; ctx.beginPath(); ctx.ellipse(0, -12, 26, 20, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#0d0914'; ctx.strokeStyle = '#b48ae0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-20, 6); ctx.lineTo(-20, -36); ctx.quadraticCurveTo(0, -64, 20, -36); ctx.lineTo(20, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = `rgba(180,138,224,${pulse})`; ctx.beginPath(); ctx.moveTo(-14, 4); ctx.lineTo(-14, -34); ctx.quadraticCurveTo(0, -52, 14, -34); ctx.lineTo(14, 4); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 4; i++) { const yy = 2 - i * 9 - ((t * 14) % 9); ctx.strokeStyle = 'rgba(20,10,30,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-13 + i * 2, yy); ctx.lineTo(13 - i * 2, yy); ctx.stroke(); }
    } else if (o.kind === 'chest') {
      const col = o.boss ? '#e6a52e' : o.tier === 'raro' ? '#4a9be6' : '#b9b2a0';
      shadow(22);
      if (!o.opened) { ctx.fillStyle = 'rgba(255,210,74,0.12)'; ctx.beginPath(); ctx.ellipse(0, -6, 30, 18, 0, 0, 6.3); ctx.fill(); }
      // corpo
      ctx.fillStyle = o.opened ? '#3a2a1a' : '#6a4a26'; ctx.strokeStyle = '#140e0a'; ctx.lineWidth = 2.4;
      roundRect(ctx, -18, -20, 36, 22, 3); ctx.fill(); ctx.stroke();
      // tampa
      ctx.fillStyle = o.opened ? '#2e2114' : '#805a2e';
      if (o.opened) { ctx.save(); ctx.translate(-18, -20); ctx.rotate(-0.9); roundRect(ctx, 0, -12, 36, 13, 4); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-16, -19, 32, 5); }
      else { roundRect(ctx, -18, -32, 36, 14, 5); ctx.fill(); ctx.stroke(); }
      // cintas de metal e fecho
      ctx.fillStyle = '#c9a04a'; ctx.strokeStyle = '#140e0a'; ctx.lineWidth = 1.4;
      ctx.fillRect(-14, -32, 4, 34); ctx.strokeRect(-14, -32, 4, 34); ctx.fillRect(10, -32, 4, 34); ctx.strokeRect(10, -32, 4, 34);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -17, 4, 0, 6.3); ctx.fill(); ctx.stroke();
      if (!o.opened) { ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.sin(t * 3 + o.x) * 0.2})`; ctx.fillRect(-3, -30, 3, 8); }
    } else if (o.kind === 'altar') {
      shadow(24);
      ctx.fillStyle = '#57504a'; ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-20, 4); ctx.lineTo(-16, -24); ctx.lineTo(16, -24); ctx.lineTo(20, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6d655c'; roundRect(ctx, -22, -32, 44, 9, 2); ctx.fill(); ctx.stroke();
      // cruz de madeira e vela
      ctx.strokeStyle = '#3a2414'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(0, -62); ctx.moveTo(-11, -51); ctx.lineTo(11, -51); ctx.stroke();
      ctx.fillStyle = '#e8dcc0'; roundRect(ctx, 8, -40, 6, 9, 1.5); ctx.fill();
      const fl = 0.7 + Math.sin(t * 11 + o.y) * 0.3;
      ctx.fillStyle = `rgba(255,190,80,${fl})`; ctx.beginPath(); ctx.ellipse(11, -45, 3.2, 5, 0, 0, 6.3); ctx.fill();
      if (!o.used) { ctx.fillStyle = 'rgba(255,200,90,0.12)'; ctx.beginPath(); ctx.arc(0, -30, 34, 0, 6.3); ctx.fill(); }
    } else if (o.kind === 'cofre') {
      shadow(22);
      ctx.fillStyle = '#3d4448'; ctx.strokeStyle = '#0e0b0a'; ctx.lineWidth = 2.4;
      roundRect(ctx, -18, -30, 36, 32, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = o.used ? '#565e62' : '#4c5458'; roundRect(ctx, -18, -36, 36, 12, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c9a04a'; ctx.beginPath(); ctx.arc(0, -18, 5, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#c9a04a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, -12); ctx.stroke();
    } else if (o.kind === 'note') {
      if (o.used) { ctx.fillStyle = 'rgba(120,110,90,0.5)'; ctx.fillRect(-6, -4, 12, 5); }
      else {
        const bob = Math.sin(t * 3 + o.x) * 2;
        ctx.fillStyle = 'rgba(255,230,150,0.16)'; ctx.beginPath(); ctx.arc(0, -10, 18, 0, 6.3); ctx.fill();
        ctx.save(); ctx.translate(0, -10 + bob); ctx.rotate(-0.15);
        ctx.fillStyle = '#e8dcc0'; ctx.strokeStyle = '#140e0a'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(8, -10); ctx.lineTo(8, 8); ctx.lineTo(2, 4); ctx.lineTo(-2, 9); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(60,40,20,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(-5, -6 + i * 4); ctx.lineTo(5, -6 + i * 4); } ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // ---------- loot ----------
  drawPickup(ctx, pk) {
    const x = isoX(pk.x, pk.y), y = isoY(pk.x, pk.y); const t = this.time; const bob = Math.sin(t * 4 + pk.x * 3) * 2;
    ctx.save(); ctx.translate(x, y);
    if (pk.kind === 'gold') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 1, 8, 4, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#e6b52e'; ctx.strokeStyle = '#3a260a'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-4 + i * 4, -2 + bob * 0.3 - (i === 1 ? 3 : 0), 4, 2.4, 0, 0, 6.3); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,240,160,0.85)'; ctx.fillRect(-2, -8 + bob * 0.3, 1.5, 4);
    } else if (pk.kind === 'potion') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 1, 7, 3.5, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#c23b2e'; ctx.strokeStyle = '#140e0a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-2, -12 + bob); ctx.lineTo(2, -12 + bob); ctx.lineTo(2, -8 + bob); ctx.quadraticCurveTo(8, -5 + bob, 6, 0 + bob); ctx.lineTo(-6, 0 + bob); ctx.quadraticCurveTo(-8, -5 + bob, -2, -8 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c9a04a'; ctx.fillRect(-2.5, -15 + bob, 5, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-3, -6 + bob, 2, 4);
    } else if (pk.kind === 'item' && pk.item) {
      const pal = (this.settings && this.settings.colorblind) ? RARITY_COLOR_CB : RARITY_COLOR;
      const col = pal[pk.item.raridade] || pal.comum;
      const beam = pk.item.raridade === 'lendario' ? 120 : pk.item.raridade === 'raro' ? 84 : pk.item.raridade === 'incomum' ? 58 : 30;
      const g = ctx.createLinearGradient(0, 0, 0, -beam);
      g.addColorStop(0, col + 'cc'); g.addColorStop(0.4, col + '44'); g.addColorStop(1, col + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.lineTo(9, -beam); ctx.lineTo(-9, -beam); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 1, 9, 4.5, 0, 0, 6.3); ctx.fill();
      ctx.save(); ctx.translate(0, -10 + bob); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = col; ctx.strokeStyle = '#140e0a'; ctx.lineWidth = 2;
      ctx.fillRect(-6, -6, 12, 12); ctx.strokeRect(-6, -6, 12, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(-4, -4, 4, 4);
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- sprites de criaturas ----------
  silhouette(ctx, def, opts = {}) {
    // desenha uma criatura em silhueta com contorno; unidade: 1 tile = 64px
    const w = (def.w || 0.9) * 46, h = (def.h || 1.4) * 46; const shape = def.shape || 'humanoid'; const t = this.time;
    const body = opts.flash ? '#fff6e0' : (def.color || '#7a6a52');
    const dark = shade(def.color || '#7a6a52', -0.35); const eye = def.eye || '#ff7a2a';
    ctx.strokeStyle = '#120c0a'; ctx.lineWidth = Math.max(2, w * 0.055);
    const breathe = opts.static ? 0 : Math.sin(t * 2.2 + (opts.seed || 0)) * 0.02;
    ctx.save(); ctx.scale(1 + breathe, 1 - breathe);
    if (shape === 'humanoid') {
      // pernas
      ctx.fillStyle = dark; roundRect(ctx, -w * 0.32, -h * 0.34, w * 0.24, h * 0.34, 3); ctx.fill(); ctx.stroke();
      roundRect(ctx, w * 0.08, -h * 0.34, w * 0.24, h * 0.34, 3); ctx.fill(); ctx.stroke();
      // tronco
      ctx.fillStyle = body; roundRect(ctx, -w * 0.42, -h * 0.78, w * 0.84, h * 0.5, w * 0.2); ctx.fill(); ctx.stroke();
      // braços
      ctx.fillStyle = dark; roundRect(ctx, -w * 0.62, -h * 0.72, w * 0.2, h * 0.42, 3); ctx.fill(); ctx.stroke();
      roundRect(ctx, w * 0.42, -h * 0.72, w * 0.2, h * 0.42, 3); ctx.fill(); ctx.stroke();
      // cabeça
      ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -h * 0.92, w * 0.3, h * 0.22, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      // olhos de brasa
      ctx.fillStyle = opts.flash ? '#fff' : eye; ctx.beginPath(); ctx.arc(-w * 0.11, -h * 0.94, w * 0.055, 0, 6.3); ctx.arc(w * 0.11, -h * 0.94, w * 0.055, 0, 6.3); ctx.fill();
    } else if (shape === 'beast') {
      // quadrúpede: corpo, patas, pescoço, cabeça e chifres
      ctx.fillStyle = dark; for (const lx of [-w * 0.34, -w * 0.16, w * 0.12, w * 0.3]) { roundRect(ctx, lx, -h * 0.4, w * 0.13, h * 0.4, 2); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = body; roundRect(ctx, -w * 0.48, -h * 0.82, w * 0.96, h * 0.46, h * 0.2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-w * 0.34, -h * 0.7); ctx.lineTo(-w * 0.1, -h * 1.02); ctx.lineTo(w * 0.06, -h * 0.98); ctx.lineTo(-w * 0.12, -h * 0.62); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-w * 0.14, -h * 1.02, w * 0.17, h * 0.13, -0.25, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = opts.flash ? '#fff' : eye; ctx.beginPath(); ctx.arc(-w * 0.2, -h * 1.04, w * 0.05, 0, 6.3); ctx.fill();
      if (def.horns) { ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-w * 0.12, -h * 1.1); ctx.quadraticCurveTo(-w * 0.02, -h * 1.32, -w * 0.14, -h * 1.4); ctx.moveTo(-w * 0.2, -h * 1.1); ctx.quadraticCurveTo(-w * 0.3, -h * 1.3, -w * 0.2, -h * 1.38); ctx.stroke(); }
      // cauda
      ctx.strokeStyle = body; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(w * 0.44, -h * 0.7); ctx.quadraticCurveTo(w * 0.66, -h * 0.76, w * 0.6, -h * 0.94); ctx.stroke();
      if (def.fire) { ctx.fillStyle = `rgba(255,120,40,${0.6 + Math.sin(t * 12) * 0.3})`; ctx.beginPath(); ctx.ellipse(-w * 0.14, -h * 1.18, w * 0.12, h * 0.12, 0, 0, 6.3); ctx.fill(); }
    } else if (shape === 'bird') {
      const flap = opts.static ? 0 : Math.sin(t * 14 + (opts.seed || 0)) * h * 0.12;
      ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-w * 0.1, -h * 0.6); ctx.quadraticCurveTo(-w * 0.9, -h * 0.95 - flap, -w * 1.0, -h * 0.5 - flap); ctx.quadraticCurveTo(-w * 0.5, -h * 0.45, -w * 0.15, -h * 0.42); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.1, -h * 0.6); ctx.quadraticCurveTo(w * 0.9, -h * 0.95 - flap, w * 1.0, -h * 0.5 - flap); ctx.quadraticCurveTo(w * 0.5, -h * 0.45, w * 0.15, -h * 0.42); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -h * 0.5, w * 0.32, h * 0.36, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -h * 0.86, w * 0.2, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = opts.flash ? '#fff' : eye; ctx.beginPath(); ctx.arc(-w * 0.08, -h * 0.88, w * 0.045, 0, 6.3); ctx.arc(w * 0.08, -h * 0.88, w * 0.045, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#c9a04a'; ctx.beginPath(); ctx.moveTo(-w * 0.06, -h * 0.8); ctx.lineTo(w * 0.06, -h * 0.8); ctx.lineTo(0, -h * 0.66); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-w * 0.12, -h * 0.2); ctx.lineTo(-w * 0.14, 0); ctx.moveTo(w * 0.12, -h * 0.2); ctx.lineTo(w * 0.14, 0); ctx.stroke();
    } else if (shape === 'snake') {
      ctx.strokeStyle = '#120c0a'; ctx.lineWidth = w * 0.42 + 5;
      ctx.beginPath(); ctx.moveTo(-w * 0.6, 0); ctx.bezierCurveTo(-w * 0.2, -h * 0.2, -w * 0.7, -h * 0.6, 0, -h * 0.68); ctx.bezierCurveTo(w * 0.5, -h * 0.74, w * 0.5, -h * 0.3, w * 0.46, -h * 0.9); ctx.stroke();
      ctx.strokeStyle = body; ctx.lineWidth = w * 0.42;
      ctx.beginPath(); ctx.moveTo(-w * 0.6, 0); ctx.bezierCurveTo(-w * 0.2, -h * 0.2, -w * 0.7, -h * 0.6, 0, -h * 0.68); ctx.bezierCurveTo(w * 0.5, -h * 0.74, w * 0.5, -h * 0.3, w * 0.46, -h * 0.9); ctx.stroke();
      ctx.fillStyle = body; ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(w * 0.46, -h * 0.98, w * 0.22, h * 0.13, 0.2, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = opts.flash ? '#fff' : eye; ctx.beginPath(); ctx.arc(w * 0.52, -h * 1.02, w * 0.05, 0, 6.3); ctx.fill();
      ctx.strokeStyle = '#c23b2e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w * 0.66, -h * 0.96); ctx.lineTo(w * 0.84, -h * 0.93); ctx.moveTo(w * 0.66, -h * 0.96); ctx.lineTo(w * 0.82, -h * 1.04); ctx.stroke();
    } else if (shape === 'spirit') {
      // alma/flutuante: manto esvoaçante
      const wav = opts.static ? 0 : Math.sin(t * 4 + (opts.seed || 0)) * 6;
      ctx.fillStyle = body; ctx.globalAlpha = 0.88;
      ctx.beginPath(); ctx.moveTo(-w * 0.44, -h * 0.5); ctx.quadraticCurveTo(-w * 0.5, -h * 1.0, 0, -h * 1.04); ctx.quadraticCurveTo(w * 0.5, -h * 1.0, w * 0.44, -h * 0.5);
      ctx.quadraticCurveTo(w * 0.3, -h * 0.1 + wav * 0.4, w * 0.16, -h * 0.22 + wav * 0.3); ctx.quadraticCurveTo(w * 0.05, -h * 0.02 + wav * 0.5, -w * 0.08, -h * 0.2 + wav * 0.3); ctx.quadraticCurveTo(-w * 0.24, 0 + wav, -w * 0.44, -h * 0.5); ctx.closePath();
      ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.fillStyle = opts.flash ? '#fff' : eye; ctx.beginPath(); ctx.ellipse(-w * 0.14, -h * 0.78, w * 0.07, h * 0.05, 0, 0, 6.3); ctx.ellipse(w * 0.14, -h * 0.78, w * 0.07, h * 0.05, 0, 0, 6.3); ctx.fill();
    } else if (shape === 'plant') {
      ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h * 0.6); ctx.stroke();
      ctx.strokeStyle = dark; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h * 0.6); ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(0, -h * 0.42); ctx.quadraticCurveTo(s * w * 0.9, -h * 0.7, s * w * 1.1, -h * 1.0); ctx.quadraticCurveTo(s * w * 0.4, -h * 0.82, 0, -h * 0.56); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -h * 0.84, w * 0.3, h * 0.2, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = opts.flash ? '#fff' : eye; ctx.beginPath(); ctx.arc(-w * 0.12, -h * 0.86, w * 0.06, 0, 6.3); ctx.arc(w * 0.12, -h * 0.86, w * 0.06, 0, 6.3); ctx.fill();
    } else {
      // 'small' e outros: bolha com olhos
      ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -h * 0.45, w * 0.5, h * 0.42, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = opts.flash ? '#fff' : eye; ctx.beginPath(); ctx.arc(-w * 0.16, -h * 0.52, w * 0.08, 0, 6.3); ctx.arc(w * 0.16, -h * 0.52, w * 0.08, 0, 6.3); ctx.fill();
    }
    if (def.horns && shape === 'humanoid') {
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-w * 0.2, -h * 1.08); ctx.quadraticCurveTo(-w * 0.34, -h * 1.28, -w * 0.18, -h * 1.34); ctx.moveTo(w * 0.2, -h * 1.08); ctx.quadraticCurveTo(w * 0.34, -h * 1.28, w * 0.18, -h * 1.34); ctx.stroke();
    }
    ctx.restore();
  }

  drawEnemy(ctx, e) {
    const x = isoX(e.x, e.y), y = isoY(e.x, e.y); const def = e.def;
    const sc = (e.isBoss ? 2.35 : e.elite ? 1.22 : 1) * (e.spawnScale || 1);
    ctx.save(); ctx.translate(x, y);
    // sombra
    const rw = (def.w || 0.9) * 23 * sc;
    ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.beginPath(); ctx.ellipse(0, 2, rw, rw * 0.5, 0, 0, 6.3); ctx.fill();
    if (e.elite || e.isBoss) {
      ctx.strokeStyle = e.isBoss ? `rgba(255,90,50,${0.5 + Math.sin(this.time * 4) * 0.2})` : 'rgba(230,165,46,0.65)'; ctx.lineWidth = e.isBoss ? 3 : 2.2;
      ctx.beginPath(); ctx.ellipse(0, 2, rw + 8, rw * 0.5 + 5, 0, 0, 6.3); ctx.stroke();
    }
    if (e.markT > 0) { ctx.strokeStyle = 'rgba(255,70,50,0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 2, rw + 4, rw * 0.5 + 3, 0, 0, 6.3); ctx.stroke(); }
    if (e.stunT > 0) { for (let i = 0; i < 3; i++) { const a = this.time * 5 + i * 2.1; ctx.fillStyle = '#ffe28a'; ctx.beginPath(); ctx.arc(Math.cos(a) * 14, -((def.h || 1.4) * 46) - 8 + Math.sin(a) * 4, 2.6, 0, 6.3); ctx.fill(); } }
    const hop = e.windup > 0 ? Math.sin(this.time * 40) * 1.5 : 0;
    ctx.translate(0, hop);
    ctx.rotate(Math.sin(this.time * 7 + e.x) * 0.03 * (e.moving ? 1 : 0.3));
    ctx.scale(sc, sc);
    if (e.frozen) { ctx.globalAlpha = 0.85; }
    this.silhouette(ctx, def, { flash: e.hitFlash > 0, seed: e.x * 3 + e.y, static: e.stunT > 0 });
    if (e.fuse > 0) { ctx.fillStyle = `rgba(255,${Math.floor(80 + 150 * (1 - e.fuse / 1.2))},40,0.8)`; ctx.beginPath(); ctx.arc(0, -(def.h || 1.2) * 23, 9, 0, 6.3); ctx.fill(); }
    ctx.restore();
    // barra de vida (elites, chefes e inimigos feridos recentemente)
    if (((e.elite || e.isBoss) || (e.hp < e.hpMax && e.hitFlash > 0)) && e.hpMax > 0) {
      const bw = e.isBoss ? 0 : 34 * sc; if (bw > 0) {
        const by = -((def.h || 1.4) * 46) * sc - 12;
        ctx.fillStyle = 'rgba(10,8,8,0.8)'; ctx.fillRect(x - bw / 2, y + by, bw, 4);
        ctx.fillStyle = e.elite ? '#e6a52e' : '#c23b2e'; ctx.fillRect(x - bw / 2 + 1, y + by + 1, (bw - 2) * Math.max(0, e.hp / e.hpMax), 2);
      }
    }
  }

  drawPlayer(ctx, game) {
    const p = game.player; const cl = game.char.classe; const cdef = CLASS_LOOK[cl] || CLASS_LOOK.jagunco;
    const x = isoX(p.x, p.y), y = isoY(p.x, p.y);
    ctx.save(); ctx.translate(x, y);
    // aura de esquiva / i-frames
    const bob = p.moving ? Math.abs(Math.sin(p.walkT)) * 2.2 : Math.sin(this.time * 2.2) * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,0.46)'; ctx.beginPath(); ctx.ellipse(0, 2, 21, 10.5, 0, 0, 6.3); ctx.fill();
    if (p.dodge.active > 0) { ctx.fillStyle = 'rgba(255,240,200,0.20)'; ctx.beginPath(); ctx.ellipse(-p.dodge.dx * 18, -p.dodge.dy * 9, 22, 11, 0, 0, 6.3); ctx.fill(); }
    if (p.buffs.brado) { ctx.strokeStyle = `rgba(255,120,50,${0.55 + Math.sin(this.time * 8) * 0.25})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(0, 0, 30 + Math.sin(this.time * 6) * 3, 15, 0, 0, 6.3); ctx.stroke(); }
    if (p.buffs.resist) { ctx.strokeStyle = 'rgba(120,200,255,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -10, 26, 30, 0, 0, 6.3); ctx.stroke(); }
    if (p.buffs.bencao) { ctx.fillStyle = 'rgba(255,210,110,0.14)'; ctx.beginPath(); ctx.ellipse(0, -8, 28, 32, 0, 0, 6.3); ctx.fill(); }
    if (p.heal) { ctx.fillStyle = 'rgba(111,176,74,0.18)'; ctx.beginPath(); ctx.ellipse(0, -8, 26, 30, 0, 0, 6.3); ctx.fill(); }
    if (p.iframes > 0 && p.dodge.active > 0) ctx.globalAlpha = 0.65;
    ctx.translate(0, -bob);
    const flip = Math.cos(p.dir) < -0.05 ? -1 : 1;
    ctx.save(); ctx.scale(flip, 1);
    // corpo: jagunço (chapéu de couro, facão), caçador (chapéu e besta), rezadeira (manto e rosário)
    const look = cdef;
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#120c0a';
    // pernas
    ctx.fillStyle = look.dark; roundRect(ctx, -9, -20, 7, 20, 3); ctx.fill(); ctx.stroke(); roundRect(ctx, 2, -20, 7, 20, 3); ctx.fill(); ctx.stroke();
    // tronco / manto
    ctx.fillStyle = p.hitFlash > 0 ? '#fff6e0' : look.body; roundRect(ctx, -13, -48, 26, 31, 7); ctx.fill(); ctx.stroke();
    // detalhe do peito
    ctx.fillStyle = look.trim; ctx.fillRect(-3, -46, 6, 26); ctx.strokeRect(-3, -46, 6, 26);
    // cabeça
    ctx.fillStyle = p.hitFlash > 0 ? '#fff6e0' : look.skin; ctx.beginPath(); ctx.ellipse(0, -56, 9, 9.5, 0, 0, 6.3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#120c0a'; ctx.beginPath(); ctx.arc(3.5, -57, 1.6, 0, 6.3); ctx.fill();
    if (look.hat === 'couro') {
      ctx.fillStyle = look.trim; ctx.beginPath(); ctx.ellipse(0, -63, 19, 5, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10, -63); ctx.quadraticCurveTo(-8, -76, 0, -77); ctx.quadraticCurveTo(8, -76, 10, -63); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c23b2e'; ctx.fillRect(-10, -66, 20, 3);
    } else if (look.hat === 'banda') {
      ctx.fillStyle = look.trim; ctx.beginPath(); ctx.ellipse(0, -63, 10, 4, 0, 0, 6.3); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = look.dark; ctx.beginPath(); ctx.moveTo(-12, -58); ctx.quadraticCurveTo(-13, -74, 0, -76); ctx.quadraticCurveTo(13, -74, 12, -58); ctx.quadraticCurveTo(8, -64, 0, -64); ctx.quadraticCurveTo(-8, -64, -12, -58); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = look.trim; ctx.beginPath(); ctx.arc(0, -76, 3, 0, 6.3); ctx.fill();
    }
    // braço + arma animada pelo cooldown básico
    const atkP = Math.max(0, 1 - (p.basicCd || 0) / 0.65);
    const swing = p.basicCd > 0.3 ? Math.sin(atkP * Math.PI) : 0;
    if (look.weapon === 'facao') {
      ctx.save(); ctx.translate(11, -34); ctx.rotate(-0.9 + swing * 2.0);
      ctx.fillStyle = '#b8b2a4'; ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(5, -32); ctx.quadraticCurveTo(12, -34, 10, -26); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5a3a1e'; roundRect(ctx, -2, 0, 6, 8, 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (look.weapon === 'besta') {
      ctx.save(); ctx.translate(10, -32); ctx.rotate(swing * 0.25);
      ctx.fillStyle = '#6a4a26'; ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 2;
      roundRect(ctx, 0, -3, 26, 5, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#d8c9a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, -14); ctx.quadraticCurveTo(10, -3, 4, 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, -14); ctx.lineTo(4, 8); ctx.strokeStyle = 'rgba(240,230,200,0.7)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    } else {
      // rezadeira: bastão com cruz e conta de rosário
      ctx.save(); ctx.translate(11, -34); ctx.rotate(-0.5 + swing * 0.8);
      ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -28); ctx.stroke();
      ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -28); ctx.stroke();
      ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(6, -22); ctx.stroke();
      ctx.strokeStyle = '#d9c07a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(6, -22); ctx.stroke();
      ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(0, -29, 3.4, 0, 6.3); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#d9c07a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-6 + i * 3.5, -36 + i * 2.5, 1.8, 0, 6.3); ctx.fill(); }
    }
    ctx.restore();
    ctx.restore();
  }

  drawProj(ctx, pr) {
    const x = isoX(pr.x, pr.y), y = isoY(pr.x, pr.y) - 26;
    ctx.save();
    if (pr.trail) { ctx.strokeStyle = pr.color + '66'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - pr.vx * 0.05 * 40, y - pr.vy * 0.05 * 40); ctx.lineTo(x, y); ctx.stroke(); }
    if (pr.owner === 'e') {
      ctx.fillStyle = pr.color || '#c25a2e'; ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, 6 + (pr.r || 0.2) * 6, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(x - 2, y - 2, 2, 0, 6.3); ctx.fill();
    } else {
      const a = Math.atan2(pr.vy, pr.vx);
      ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = pr.color || '#f2ead4'; ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 1.6;
      if (pr.basic && (pr.trail === 'bolt' || pr.speed > 13)) {
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(2, -3.5); ctx.lineTo(10, 0); ctx.lineTo(2, 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,230,170,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-26, 0); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(0, 0, 6 + (pr.r || 0.2) * 6, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(-1.5, -1.5, 2, 0, 6.3); ctx.fill();
      }
      if (pr.mark) { ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.3); ctx.stroke(); }
    }
    ctx.restore();
  }

  // ---------- telegrafias, zonas e efeitos ----------
  drawStrikes(ctx, game) {
    for (const s of game.strikes) {
      const prog = Math.max(0, Math.min(1, s.t / Math.max(0.01, s.delay))); const x = isoX(s.x, s.y), y = isoY(s.x, s.y);
      const col = s.from === 'player' ? '#8fe06a' : (s.color || '#ff5a3a'); const warn = s.from === 'enemy';
      ctx.save(); ctx.translate(x, y); ctx.globalAlpha = warn ? 0.30 + prog * 0.5 : 0.28 + prog * 0.5;
      if (s.shape === 'circle') {
        const rx = s.radius * 32, ry = s.radius * 16;
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.3); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = s.from === 'player' ? 'rgba(255,255,220,0.35)' : 'rgba(255,240,210,0.35)';
        ctx.beginPath(); ctx.ellipse(0, 0, rx * prog, ry * prog, 0, 0, 6.3); ctx.fill();
      } else if (s.shape === 'line') {
        // retângulo orientado no plano do mundo, projetado em iso
        ctx.transform(1, 0.5, -1, 0.5, 0, 0); // base iso a partir do mundo local (x ao longo, y lateral)
        ctx.rotate(s.angle);
        const L = s.length * 64, Wd = (s.width || 1.4) * 64;
        ctx.fillStyle = col; ctx.fillRect(0, -Wd / 2, L, Wd);
        ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.strokeRect(0, -Wd / 2, L, Wd);
        ctx.fillStyle = 'rgba(255,245,220,0.38)'; ctx.fillRect(0, -Wd / 2, L * prog, Wd);
      } else if (s.shape === 'cone') {
        ctx.transform(1, 0.5, -1, 0.5, 0, 0); ctx.rotate(s.angle);
        const L = s.length * 64, sp = (s.angleSpan || 1) / 2;
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, L, -sp, sp); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = 'rgba(255,245,220,0.32)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, L * prog, -sp, sp); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      if (s.label) {
        ctx.save(); ctx.font = 'bold 15px Bitter, serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#120c0a';
        ctx.strokeText(s.label, x, y - 4); ctx.fillStyle = '#ffe2c0'; ctx.fillText(s.label, x, y - 4); ctx.restore();
      }
    }
    // clarão do impacto de ataque forte de chefe: o aviso na HUD e o som vêm antes; aqui só o clarão, atenuado por reduceFlashes
    if (game.bossFlash > 0) {
      const a = Math.min(0.35, game.bossFlash * (this.settings && this.settings.reduceFlashes ? 0.6 : 2.0));
      ctx.fillStyle = `rgba(255,150,80,${a.toFixed(3)})`; ctx.fillRect(0, 0, W, H);
    }
  }

  drawZones(ctx, game) {
    const t = this.time;
    for (const z of game.zones) {
      const x = isoX(z.x, z.y), y = isoY(z.x, z.y); const rx = z.r * 32, ry = z.r * 16;
      ctx.save(); ctx.translate(x, y);
      if (z.kind === 'trap') {
        ctx.fillStyle = 'rgba(60,50,40,0.55)'; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.3); ctx.fill();
        ctx.strokeStyle = '#c9a04a'; ctx.lineWidth = 2.5; ctx.stroke();
        // lâminas girando
        for (let i = 0; i < 6; i++) {
          const a = t * 5 + i * 1.047; const px = Math.cos(a) * rx * 0.72, py = Math.sin(a) * ry * 0.72;
          ctx.save(); ctx.translate(px, py); ctx.rotate(a);
          ctx.fillStyle = '#d8d2c4'; ctx.strokeStyle = '#120c0a'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, -3); ctx.lineTo(6, 3); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
        }
      } else if (z.kind === 'rain') {
        const c = z.color || '#ffd24a';
        ctx.fillStyle = c + '26'; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.3); ctx.fill();
        ctx.strokeStyle = c; ctx.lineWidth = 2.2; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
        if (z.active !== false) for (let i = 0; i < 5; i++) {
          const ph = ((t * 3.2 + i * 0.37 + z.x) % 1); const px = (hash2(i, z.x) - 0.5) * rx * 1.6, py = (hash2(z.x, i + 3) - 0.5) * ry * 1.4;
          const yy = -60 + ph * 60;
          ctx.strokeStyle = c; ctx.globalAlpha = 1 - ph * 0.5; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(px + 5, yy - 14); ctx.lineTo(px, yy); ctx.stroke();
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px, yy, 2.4, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1;
        }
      } else if (z.kind === 'fire') {
        const fade = Math.min(1, (z.dur - z.t) / 0.6);
        ctx.globalAlpha = Math.max(0, fade);
        ctx.fillStyle = 'rgba(200,60,20,0.30)'; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.3); ctx.fill();
        for (let i = 0; i < 4; i++) {
          const a = i * 1.57 + z.x; const px = Math.cos(a) * rx * 0.45, py = Math.sin(a) * ry * 0.4;
          const hh = 16 + Math.sin(t * 10 + i + z.x) * 6;
          ctx.fillStyle = i % 2 ? 'rgba(255,140,40,0.8)' : 'rgba(255,80,30,0.85)';
          ctx.beginPath(); ctx.moveTo(px - 6, py); ctx.quadraticCurveTo(px - 7, py - hh * 0.6, px + Math.sin(t * 9 + i) * 3, py - hh); ctx.quadraticCurveTo(px + 7, py - hh * 0.6, px + 6, py); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  drawFx(ctx, game) {
    for (const f of game.fx) {
      const p = Math.max(0, Math.min(1, f.t / Math.max(0.01, f.dur))); const a = 1 - p;
      const x = isoX(f.x, f.y), y = isoY(f.x, f.y); const col = f.color || '#e6a52e';
      ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
      if (f.type === 'ring') {
        const rx = (f.radius || 1) * 32 * (0.35 + p * 0.65), ry = rx * 0.5;
        ctx.strokeStyle = col; ctx.lineWidth = 3.5 * a + 1; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.3); ctx.stroke();
      } else if (f.type === 'circle') {
        ctx.fillStyle = col + '22'; ctx.beginPath(); ctx.ellipse(0, 0, f.radius * 32, f.radius * 16, 0, 0, 6.3); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      } else if (f.type === 'burst') {
        const r = (f.radius || 0.6) * 46 * (0.5 + p * 0.7);
        ctx.fillStyle = col;
        for (let i = 0; i < 7; i++) { const ang = i * 0.9 + f.x; const d = r * (0.5 + 0.5 * hash2(i, f.y)); ctx.beginPath(); ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d * 0.55, 3.5 * a + 1, 0, 6.3); ctx.fill(); }
        ctx.globalAlpha = a * 0.4; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.5, 0, 0, 6.3); ctx.fill();
      } else if (f.type === 'line') {
        ctx.strokeStyle = col; ctx.lineWidth = 3.5 * a + 1; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(isoX(f.x2, f.y2) - x, isoY(f.x2, f.y2) - y - 26); ctx.stroke();
      } else if (f.type === 'cone' || f.type === 'muzzle') {
        ctx.transform(1, 0.5, -1, 0.5, 0, 0); ctx.rotate(f.angle || 0);
        const L = (f.range || 2) * 64, sp = (f.angleSpan || 1) / 2;
        ctx.fillStyle = col; ctx.globalAlpha = a * 0.55; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, L * (0.55 + p * 0.45), -sp, sp); ctx.closePath(); ctx.fill();
        if (f.type === 'muzzle') { ctx.globalAlpha = a * 0.9; for (let i = 0; i < 6; i++) { const ang = -sp + (i / 5) * sp * 2; ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(Math.cos(ang) * L * (0.5 + p * 0.5), Math.sin(ang) * L * (0.5 + p * 0.5), 3, 0, 6.3); ctx.fill(); } }
      } else if (f.type === 'heal') {
        for (let i = 0; i < 4; i++) { const yy = -10 - p * 36 - i * 8; ctx.fillStyle = '#8fe06a'; ctx.fillRect(-2 - i * 5 + 8, yy, 4, 12); ctx.fillRect(-6 - i * 5 + 8, yy + 4, 12, 4); }
      } else if (f.type === 'levelup') {
        ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4 * a + 1;
        for (let i = 0; i < 3; i++) { const rr = (30 + i * 22) * (0.4 + p); ctx.beginPath(); ctx.ellipse(0, -20, rr, rr * 0.5, 0, 0, 6.3); ctx.stroke(); }
        for (let i = 0; i < 8; i++) { const ang = i * 0.785; ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(Math.cos(ang) * 34 * p, -20 - p * 50 + Math.sin(ang) * 12 * p, 3, 0, 6.3); ctx.fill(); }
      } else if (f.type === 'puff') {
        ctx.fillStyle = col; ctx.globalAlpha = a * 0.5;
        for (let i = 0; i < 5; i++) { const ang = i * 1.25; const d = 8 + p * 22; ctx.beginPath(); ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d * 0.5 - p * 10, 6 - p * 4, 0, 6.3); ctx.fill(); }
      } else if (f.type === 'slash') {
        ctx.transform(1, 0.5, -1, 0.5, 0, 0); ctx.rotate(f.angle || 0);
        ctx.strokeStyle = '#ffd9c0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(10, 0, 34, -0.8, 0.8); ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawFloaters(ctx, game) {
    ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 15px Bitter, Georgia, serif';
    for (const fl of game.floaters) {
      const p = Math.max(0, Math.min(1, fl.t / Math.max(0.01, fl.dur)));
      const x = isoX(fl.x, fl.y), y = isoY(fl.x, fl.y) - 36 - p * 26;
      ctx.globalAlpha = 1 - p * p;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(14,9,8,0.92)'; ctx.strokeText(fl.text, x, y);
      ctx.fillStyle = fl.color || '#f2ead4'; ctx.fillText(fl.text, x, y);
    }
    ctx.restore();
  }

  drawNeblina(ctx, game) {
    const t = this.time; const p = game.player;
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const px = p.x + Math.cos(i * 1.9 + t * 0.13 + i) * (2.5 + i * 0.6), py = p.y + Math.sin(i * 2.7 + t * 0.11) * (2.5 + i * 0.6);
      const x = isoX(px, py), y = isoY(px, py); const rr = 90 + i * 10;
      const g = ctx.createRadialGradient(x, y, 10, x, y, rr);
      g.addColorStop(0, 'rgba(200,205,210,0.20)'); g.addColorStop(1, 'rgba(200,205,210,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.55, 0, 0, 6.3); ctx.fill();
    }
    ctx.restore();
  }

  // partículas de cinza/fagulha em coordenadas de tela
  drawParticles(ctx, dt, game) {
    const bi = this._biome; const W = this.w, H = this.h;
    ctx.save();
    while (this.particles.length < 34) this.particles.push({ x: Math.random() * W, y: Math.random() * H, s: 0.6 + Math.random() * 1.8, v: 8 + Math.random() * 22, ph: Math.random() * 6.3, ember: Math.random() < 0.22 });
    for (const q of this.particles) {
      q.y -= q.v * dt; q.x += Math.sin(this.time * 0.8 + q.ph) * 14 * dt;
      if (q.y < -6) { q.y = H + 6; q.x = Math.random() * W; }
      ctx.globalAlpha = q.ember ? 0.55 + Math.sin(this.time * 6 + q.ph) * 0.3 : 0.28;
      ctx.fillStyle = q.ember ? '#ff9a3a' : bi.ash;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.s, 0, 6.3); ctx.fill();
    }
    ctx.restore();
  }

  drawScreenOverlay(ctx, game) {
    const W = this.w, H = this.h; const p = game.player; const t = this.time;
    if (p && !p.dead) {
      // sangue nas bordas quando a vida está baixa
      const frac = p.hp / Math.max(1, game.pstats.hpMax);
      if (frac < 0.35) {
        const a = (0.35 - frac) / 0.35 * (0.35 + Math.sin(t * 5) * 0.08);
        const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.30, W / 2, H / 2, Math.max(W, H) * 0.62);
        g.addColorStop(0, 'rgba(140,20,12,0)'); g.addColorStop(1, `rgba(140,20,12,${a.toFixed(3)})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      // flash de dano
      if (p.hitFlash > 0.08) { const fa = (this.settings && this.settings.reduceFlashes ? 0.3 : 0.9); ctx.fillStyle = `rgba(200,40,30,${(p.hitFlash - 0.08) * fa})`; ctx.fillRect(0, 0, W, H); }
    }
    // névoa por bioma (camada bem leve)
    const b = this._biome; if (b.fog && !(game.modifier && game.modifier.id === 'nevoa')) { ctx.fillStyle = b.fog; ctx.fillRect(0, 0, W * 0.45, H); }
    // tela de morte
    if (p && p.dead) {
      const a = Math.min(0.78, p.deadT * 1.6);
      ctx.fillStyle = `rgba(20,4,3,${a})`; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.font = 'bold 56px Rye, Georgia, serif'; ctx.lineWidth = 8; ctx.strokeStyle = '#120c0a';
      ctx.strokeText('MORTO', W / 2, H * 0.42); ctx.fillStyle = '#c23b2e'; ctx.fillText('MORTO', W / 2, H * 0.42);
      ctx.font = '18px Bitter, Georgia, serif'; ctx.fillStyle = '#e8dcc0';
      ctx.fillText(game.isCovil ? 'A cópia do Covil se desfaz em cinzas…' : 'Você acorda na fogueira, com metade da vida.', W / 2, H * 0.42 + 40);
      const bob = 0.6 + Math.sin(t * 4) * 0.3;
      ctx.globalAlpha = bob; ctx.font = 'bold 20px Bitter, Georgia, serif'; ctx.fillStyle = '#ffd24a';
      ctx.fillText('Pressione ESPAÇO ou clique para renascer', W / 2, H * 0.42 + 86);
      ctx.globalAlpha = 1;
    }
  }

  drawBanner(ctx, game, z, shx, shy) {
    const b = game.banner; if (!b) return;
    const W = this.w; const p = Math.max(0, Math.min(1, b.t / 3.2)); const a = p > 0.82 ? (1 - p) / 0.18 : Math.min(1, (1 - p) * 8);
    ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = 'center';
    const y = this.h * 0.16;
    const g = ctx.createLinearGradient(W / 2 - 300, 0, W / 2 + 300, 0);
    const c = b.kind === 'boss' ? '160,40,30' : b.kind === 'legendary' ? '180,120,20' : b.kind === 'levelup' ? '150,120,20' : '40,30,26';
    g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.2, `rgba(${c},0.82)`); g.addColorStop(0.8, `rgba(${c},0.82)`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.fillRect(W / 2 - 300, y - 38, 600, b.sub ? 82 : 56);
    ctx.strokeStyle = 'rgba(230,165,46,0.65)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(W / 2 - 240, y - 38); ctx.lineTo(W / 2 + 240, y - 38); ctx.moveTo(W / 2 - 240, y + (b.sub ? 44 : 18)); ctx.lineTo(W / 2 + 240, y + (b.sub ? 44 : 18)); ctx.stroke();
    ctx.font = '34px Rye, Georgia, serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#120c0a';
    ctx.strokeText(b.text, W / 2, y + 2); ctx.fillStyle = '#f6ead0'; ctx.fillText(b.text, W / 2, y + 2);
    if (b.sub) { ctx.font = '16px Bitter, Georgia, serif'; ctx.lineWidth = 4; ctx.strokeText(b.sub, W / 2, y + 30); ctx.fillStyle = '#e8d0a0'; ctx.fillText(b.sub, W / 2, y + 30); }
    ctx.restore();
  }
}

// ---------- utilidades ----------
function shade(hex, amt) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#4a3a2a';
  let n = parseInt(m[1], 16); let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return '#' + [f(r), f(g), f(b)].map((c) => c.toString(16).padStart(2, '0')).join('');
}

const CLASS_LOOK = {
  jagunco: { body: '#7a4a24', dark: '#4e2e16', trim: '#c28a3a', skin: '#b9875a', hat: 'couro', weapon: 'facao' },
  cacador: { body: '#4a5a34', dark: '#2e3a20', trim: '#c28a3a', skin: '#b9875a', hat: 'couro', weapon: 'besta' },
  rezadeira: { body: '#3e3a5c', dark: '#282442', trim: '#d9c07a', skin: '#c79a70', hat: 'manto', weapon: 'reza' },
};

// Converte coordenada de tela para tile do mundo (para clique/interação)
export function screenToWorld(renderer, sx, sy) {
  const z = renderer.zoom; const W = renderer.w, H = renderer.h;
  const ix = (sx - W / 2) / z + renderer.camX, iy = (sy - H * 0.56) / z + renderer.camY;
  // inversa de isoX/isoY
  const x = (ix / (TW / 2) + iy / (TH / 2)) / 2, y = (iy / (TH / 2) - ix / (TW / 2)) / 2;
  return { x, y };
}
