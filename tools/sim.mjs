#!/usr/bin/env node
// Simulação de balanceamento (DOM-free): luta contra chefes com bot e mede a divisão de poder 55/45.
// Uso:
//   node tools/sim.mjs                 # 3 classes × 4 chefes na dificuldade Cabra
//   node tools/sim.mjs --poder         # divisão equipamento × nível/talentos (alvo 55/45)
//   node tools/sim.mjs --dif inferno   # outra dificuldade (vaqueiro | cabra | inferno)
//   node tools/sim.mjs --classe cacador --boss curupira --secs 120
import { DATA } from '../src/core/data.js';
import { makeRng } from '../src/core/rng.js';
import { Game } from '../src/game.js';
import * as CH from '../src/progression/character.js';
import { newSave } from '../src/save/save.js';
import { makeItem, itemScore, weaponDamage } from '../src/loot/loot.js';

const argv = process.argv.slice(2);
function arg(name, def = null) {
  const i = argv.indexOf('--' + name);
  if (i < 0) return def;
  const v = argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

// ---------- equipamento típico do nível ----------
export function autoGear(c, seed = 7) {
  let guard = 0;
  while (CH.freeTalentPoints(c) > 0 && guard++ < 40) {
    const cl = CH.classSkills(c.classe);
    const ids = ['basic', ...cl.map((s) => s.id)];
    let did = false;
    for (const id of ids) {
      if (CH.skillUnlocked(c, id) && (c.talentos[id] || 0) < 5) { CH.learnSkillPoint(c, id); did = true; break; }
    }
    if (!did) {
      for (const p of CH.classPassives(c)) {
        if ((c.talentos[p.id] || 0) < 5) { CH.learnPassive(c, p.id); did = true; break; }
      }
    }
    if (!did) break;
  }
  for (let i = c.mochila.length - 1; i >= 0; i--) {
    const it = c.mochila[i]; const cur = c.equip[it.slot];
    if (!cur || itemScore(it) > itemScore(cur) * 1.02) CH.equipFromBag(c, i);
  }
}

// ---------- bot simples: esquiva de telegrafias, poção, recuo, habilidades e básico ----------
function inStrike(s, x, y, margin) {
  const dx = x - s.x, dy = y - s.y;
  if (s.shape === 'circle') return Math.hypot(dx, dy) <= s.radius + margin;
  if (s.shape === 'cone') {
    const d = Math.hypot(dx, dy);
    if (d > s.length + margin) return false;
    if (d < 0.8) return true;
    let da = Math.atan2(dy, dx) - s.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    return Math.abs(da) <= s.angleSpan / 2 + 0.05 + margin / Math.max(0.8, d);
  }
  if (s.shape === 'line') {
    const lx = Math.cos(s.angle) * s.length, ly = Math.sin(s.angle) * s.length;
    const t = Math.max(0, Math.min(1, (dx * lx + dy * ly) / (lx * lx + ly * ly)));
    return Math.hypot(dx - lx * t, dy - ly * t) <= (s.width || 1) / 2 + margin;
  }
  return false;
}
function threat(g, x, y, margin = 0.55) {
  let worst = null;
  for (const s of g.strikes) {
    if (s.from !== 'enemy' || !(s.dmg > 0) || s.done) continue;
    if (inStrike(s, x, y, margin)) { if (!worst) worst = { s, left: s.delay - s.t }; }
  }
  for (const z of g.zones) {
    if (z.kind === 'fire' && Math.hypot(x - z.x, y - z.y) <= z.r + margin) { if (!worst) worst = { s: { x: z.x, y: z.y, shape: 'circle', radius: z.r }, left: 0.4 }; }
  }
  return worst;
}
function escape(g, p) {
  let best = null, bestScore = -1e9;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const nx = p.x + Math.cos(a) * 2.6, ny = p.y + Math.sin(a) * 2.6;
    if (!g.isFloorPos(nx, ny)) continue;
    let score = -threat(g, nx, ny, 0.4) ? 0 : 3;
    if (threat(g, nx, ny, 0.4)) continue;
    // prefere ficar perto do alvo/chefe para continuar atacando
    const e = g.nearestEnemy(nx, ny, 30);
    if (e) score -= Math.hypot(e.x - nx, e.y - ny) * 0.15;
    score -= Math.hypot(nx - p.x, ny - p.y) * 0.05;
    if (score > bestScore) { bestScore = score; best = { x: nx, y: ny }; }
  }
  return best;
}
export function bot(g) {
  const p = g.player; if (!p || p.dead) return;
  const cl = DATA.classById[g.char.classe];
  if (p.hp < g.pstats.hpMax * 0.65) g.cmdPotion();
  // esquiva: sai da telegrafia antes de ela cair
  const th = threat(g, p.x, p.y);
  if (th) {
    const dest = escape(g, p);
    if (dest) g.cmdMove(dest.x, dest.y);
    if (th.left <= 0.22 && p.dodge.n > 0 && !p.dest) {
      const dx = dest ? dest.x - p.x : p.x - th.s.x, dy = dest ? dest.y - p.y : p.y - th.s.y;
      g.setAim(p.x + dx, p.y + dy); g.cmdDodge();
    }
    return;
  }
  // kiting: afasta-se de inimigos colados (corpo a corpo) mantendo o ataque à distância
  const close = g.enemies.filter((x) => !x.dead && x.awake && Math.hypot(x.x - p.x, x.y - p.y) < 1.9);
  const rangedK = cl.basic.kind === 'proj';
  if (close.length && (rangedK || p.hp < g.pstats.hpMax * 0.55)) {
    let cx = 0, cy = 0; for (const n of close) { cx += n.x; cy += n.y; } cx /= close.length; cy /= close.length;
    const ax = p.x + (p.x - cx) * 4, ay = p.y + (p.y - cy) * 4;
    if (g.isFloorPos(ax, ay)) g.cmdMove(ax, ay);
    const tg = g.nearestEnemy(p.x, p.y, 12);
    if (tg) {
      g.setAim(tg.x, tg.y);
      for (const k of ['h4', 'h3', 'h2', 'h1']) {
        const sk = cl.skills[Number(k.slice(1)) - 1]; if (!sk || sk.kind === 'cone' || sk.kind === 'cone_push' || sk.kind === 'nova' || sk.kind === 'buff') continue;
        if (!CH.skillUnlocked(g.char, sk.id) || (p.cds[sk.id] || 0) > 0 || p.res < (sk.cost || 0)) continue;
        if (sk.kind === 'heal' && p.hp >= g.pstats.hpMax * 0.6) continue;
        g.cmdSkill(k);
      }
    }
    return;
  }
  const near = g.enemies.filter((x) => !x.dead && x.awake && Math.hypot(x.x - p.x, x.y - p.y) < 3.2);
  const e = g.nearestEnemy(p.x, p.y, 7) || g.enemies.find((x) => !x.dead && x.awake && Math.hypot(x.x - p.x, x.y - p.y) < 12);
  if (!e) {
    if (!p.dest) { const t = g.nearestEnemy(p.x, p.y, 99); if (t) g.cmdMove(t.x, t.y); }
    return;
  }
  const d = Math.hypot(e.x - p.x, e.y - p.y);
  // posicionamento: à distância com projéteis, perto com corpo a corpo
  const ranged = cl.basic.kind === 'proj';
  const want = ranged ? 4.6 : 2.2;
  if ((d > want + 1.2 || d < want - 0.9) && !p.dest) {
    const ux = (p.x - e.x) / (d || 1), uy = (p.y - e.y) / (d || 1);
    const tx = e.x + ux * want, ty = e.y + uy * want;
    if (g.isFloorPos(tx, ty)) g.cmdMove(tx + (ranged ? 0 : 0), ty);
  }
  if ((near.length >= 4 || p.hp < g.pstats.hpMax * 0.4) && p.hp < g.pstats.hpMax * 0.8) {
    let cx = 0, cy = 0; for (const n of near) { cx += n.x; cy += n.y; } cx /= near.length; cy /= near.length;
    g.cmdMove(p.x + (p.x - cx) * 3, p.y + (p.y - cy) * 3);
    if (near.some((n) => Math.hypot(n.x - p.x, n.y - p.y) < 1.8)) g.cmdDodge();
    return;
  }
  g.setAim(e.x, e.y);
  for (const k of ['h4', 'h3', 'h2', 'h1']) {
    const sk = cl.skills[Number(k.slice(1)) - 1]; if (!sk) continue;
    if (!CH.skillUnlocked(g.char, sk.id) || (p.cds[sk.id] || 0) > 0 || p.res < (sk.cost || 0)) continue;
    if (sk.kind === 'heal') { if (p.hp < g.pstats.hpMax * 0.6) g.cmdSkill(k); continue; }
    if (sk.kind === 'buff') { if (d < 3 && !p.buffs.brado) g.cmdSkill(k); continue; }
    if (sk.kind === 'proj' && d > sk.range * 0.9) continue;
    if (sk.kind === 'fan' && d > sk.range * 0.8) continue;
    if ((sk.kind === 'cone' || sk.kind === 'cone_push' || sk.kind === 'nova') && d > 2.2) continue;
    if (sk.kind === 'trap' || sk.kind === 'rain') { if (d < 6) g.cmdSkill(k); continue; }
    g.cmdSkill(k);
  }
  g.cmdBasic(e.x, e.y);
}

// equipa um conjunto típico do nível (como o que cairia numa masmorra): 7 slots, raridade da tabela
export function typicalGear(c, seed = 11) {
  const rng = makeRng(seed + c.nivel * 977 + c.classe.length * 31);
  const rar = ['comum', 'comum', 'comum', 'incomum', 'incomum', 'incomum', 'raro', 'raro', 'raro', 'raro', 'lendario'];
  for (const slot of CH.SLOT_IDS) {
    const it = makeItem(rng, { playerClass: c.classe, level: c.nivel, rarity: rng.pick(rar), slot });
    it.nivel = Math.min(5, Math.floor(c.nivel / 5));
    c.equip[slot] = it;
  }
}

// ---------- luta contra chefe ----------
const BOSS_LEVEL = { mula_sem_cabeca: 5, curupira: 9, boitata: 14, cramulhao: 18 };
const BOSS_AREA = { mula_sem_cabeca: 'vila_seca', curupira: 'mata_fechada', boitata: 'lagoa_preta', cramulhao: 'coracao' };

export function runBoss(classe, dif, bossId, lvl = BOSS_LEVEL[bossId], secs = 90, seed = 1) {
  const areaId = BOSS_AREA[bossId];
  const save = newSave(); const c = CH.createCharacter({ nome: 'Sim', classe, dificuldade: dif });
  c.nivel = lvl; c.xp = 0; c.progress.areaId = areaId;
  if (!arg('sem-equipo', false)) typicalGear(c, seed);
  autoGear(c);
  save.slots[0] = c;
  const g = new Game(); g.bind(c, save, 0);
  let t = 0, deaths = 0, bossT = null, phase = 0, dmgTaken = 0, potions = 0;
  const bossAt = () => g.enemies.find((e) => e.isBoss);
  const tp = (force) => { const p = g.player, b = bossAt(); if (!p || !b) return; const d = Math.hypot(p.x - b.x, p.y - b.y); if (force || d > 9) { p.x = b.x + 2.6; p.y = b.y + 1.8; } b.awake = true; };
  for (let i = 0; i < 60 * secs; i++) {
    if (!g.player) break;
    if (g.player.dead) { deaths++; g.respawn(); tp(); continue; }
    if (i === 1) tp(true); else if (i % 60 === 1) tp(false);
    autoGear(c);
    bot(g); g.update(1 / 60); t += 1 / 60;
    for (const ev of g.drainEvents()) {
      if (ev.type === 'bossDead') bossT = t;
      if (ev.type === 'bossPhase') phase++;
      if (ev.type === 'playerHurt') dmgTaken += ev.amount || 0;
    }
    if (g.choice) {
      if (g.choice.kind === 'legendary') g.pickLegendary(g.choice.options[0].id);
      else if (g.choice.kind === 'ending') g.chooseEnding('quitar');
      else if (g.choice.kind === 'blessing') g.chooseBlessing(g.choice.options[0]);
      g.drainEvents();
    }
    if (bossT != null && t > bossT + 2) break;
  }
  const b = bossAt();
  return { classe, dif, bossId, lvl, t, bossT, deaths, phase, hpBoss: b ? b.hp / b.hpMax : 0, dmgTaken, seed };
}

// ---------- divisão de poder: equipamento × nível/talentos ----------
export function powerShare(classe, lvl, trials = 40) {
  const rng = makeRng(9001 + lvl * 131 + classe.length);
  const rar = ['comum', 'comum', 'comum', 'comum', 'comum', 'incomum', 'incomum', 'incomum', 'raro', 'raro', 'lendario'];
  let full = 0, noGear = 0, noLevel = 0;
  for (let k = 0; k < trials; k++) {
    const c = CH.createCharacter({ nome: 'P', classe, dificuldade: 'cabra' });
    c.nivel = lvl; c.xp = 0;
    const c0 = structuredClone(c);
    // equipamento típico do nível: arma melhorada +1 a cada 4 níveis, demais slots com raridade da tabela
    for (const slot of CH.SLOT_IDS) {
      const it = makeItem(rng, { playerClass: classe, level: lvl, rarity: rng.pick(rar), slot });
      it.nivel = slot === 'arma' ? Math.min(5, Math.floor(lvl / 4)) : Math.min(5, Math.floor(lvl / 6));
      c.equip[slot] = it;
    }
    autoGear(c);
    const lvlMul = 1 + DATA.balance.level.dmgPerLevelPct * (lvl - 1);
    const st = CH.deriveStats(c);
    full += st.weaponDmg * lvlMul * (1 + st.dmgPct);
    // sem equipamento (arma inicial sem afixos/melhoria, demais slots vazios), mesmos talentos
    const bare = structuredClone(c);
    for (const slot of CH.SLOT_IDS) bare.equip[slot] = null;
    bare.equip.arma = structuredClone(c0.equip.arma);
    const sb = CH.deriveStats(bare);
    noGear += sb.weaponDmg * lvlMul * (1 + sb.dmgPct);
    // nível 1 e sem talentos, com o equipamento típico
    const low = structuredClone(c);
    low.nivel = 1; low.talentos = {};
    const sl = CH.deriveStats(low);
    noLevel += sl.weaponDmg * 1 * (1 + sl.dmgPct);
  }
  return { gearPct: 100 * (1 - noGear / full), levelPct: 100 * (noGear / full), levelRawPct: 100 * (1 - noLevel / full) };
}

// ---------- CLI ----------
if (process.argv[1] && process.argv[1].endsWith('sim.mjs')) {
  const dif = arg('dif', 'cabra');
  const secs = Number(arg('secs', 90));
  if (arg('poder')) {
    console.log('Divisão de poder (alvo: equipamento ~55% / nível+talentos ~45%)');
    console.log('classe      nível  equipamento  nível+talentos');
    for (const cl of DATA.classes.classes) {
      for (const lvl of [5, 10, 15, 20]) {
        const r = powerShare(cl.id, lvl);
        console.log(cl.id.padEnd(11), String(lvl).padEnd(6), (r.gearPct.toFixed(1) + '%').padEnd(12), r.levelPct.toFixed(1) + '%');
      }
    }
  } else {
    const classes = arg('classe') ? [arg('classe')] : DATA.classes.classes.map((c) => c.id);
    const bosses = arg('boss') ? [arg('boss')] : Object.keys(BOSS_LEVEL);
    console.log(`Simulação de chefes — dificuldade ${dif} — limite ${secs}s por luta`);
    console.log('classe     chefe            nível  TTK(s)  mortes  fase2  vida chefe restante');
    let ok = 0, total = 0;
    for (const classe of classes) {
      for (const bossId of bosses) {
        const r = runBoss(classe, dif, bossId, BOSS_LEVEL[bossId], secs);
        total++;
        if (r.bossT != null) ok++;
        console.log(
          classe.padEnd(10), bossId.padEnd(17), String(r.lvl).padEnd(6),
          (r.bossT != null ? r.bossT.toFixed(1) : '—').padEnd(7),
          String(r.deaths).padEnd(7), String(r.phase).padEnd(6),
          Math.round(r.hpBoss * 100) + '%',
        );
      }
    }
    console.log(`Chefes derrotados: ${ok}/${total}`);
  }
}
