// Simulação do jogo (sem DOM): jogador, inimigos, chefes, projéteis, loot, eventos e progressão.
import { DATA } from './core/data.js';
import { makeRng, randomSeed } from './core/rng.js';
import { clamp, dist, angleTo, angDiff, deg, TAU } from './core/math.js';
import { generateDungeon, computeFlow, flowDir, moveCircle, isWall } from './world/dungeon.js';
import { rollItem, rollLegendaryChoice, makeLegendaryItem, itemScore } from './loot/loot.js';
import * as CH from './progression/character.js';

const B = () => DATA.balance;

export class Game {
  constructor() {
    this.save = null; this.char = null; this.slotIdx = 0;
    this.mode = 'city';
    this.dungeon = null; this.area = null; this.areaId = 'cidade';
    this.isCovil = false; this.floor = 1; this.modifier = null;
    this.rng = makeRng(1);
    this.player = null; this.pstats = null; this.leads = new Set();
    this.enemies = []; this.projs = []; this.pickups = []; this.objects = [];
    this.zones = []; this.strikes = []; this.fx = []; this.floaters = [];
    this.flow = null; this.flowT = 0; this.flowTile = -1;
    this.pFlow = null; this.pFlowT = 0; this.pFlowTile = -1;
    this.time = 0; this.nextId = 1;
    this.events = [];
    this.choice = null; this.choiceQueue = [];
    this.cofre = null;
    this.banner = null; // {text, sub, kind, t}
    this.camShake = 0;
    this.bossFlash = 0; // clarão de impacto de ataque forte de chefe (respeita reduceFlashes no renderer)
    this.paused = false;
    this.cleared = false;
    this.stats = null;
  }

  // ---------- infraestrutura ----------
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  announce(text, sub = '', kind = 'info') { this.banner = { text, sub, kind, t: 3.2 }; this.emit('banner', { text, sub, kind }); }
  get diff() { return B().difficulty[this.char.dificuldade] || B().difficulty.cabra; }
  get mod() { return this.modifier || {}; }
  uid() { return this.nextId++; }

  bind(char, save, slotIdx = 0) {
    this.char = char; this.save = save; this.slotIdx = slotIdx;
    const area = char.progress && char.progress.areaId;
    if (area && area !== 'cidade' && DATA.areaById[area]) this.enterArea(area);
    else this.enterCity();
  }

  recalc() {
    const c = this.char;
    const s = CH.deriveStats(c);
    const p = this.player;
    s.atkSpeedPct += this.mod.atkSpeedPct || 0;
    let hpMax = s.hpMax;
    if (p && p.buffs) {
      const b = p.buffs;
      if (b.brado && b.brado.t > 0) {
        s.dmgPct += 0.3;
        s.lifestealPct += 0.1;
        s.atkSpeedPct += 0.2;
      }
      if (b.bencao && b.bencao.t > 0) {
        if (b.bencao.id === 'dano') s.dmgPct += B().events.altar.danoPct;
        if (b.bencao.id === 'vida') hpMax = Math.round(hpMax * (1 + B().events.altar.vidaPct));
        if (b.bencao.id === 'resistencia') s.resistPct = Math.min(B().resistCap, s.resistPct + B().events.altar.resistPct);
      }
      if (b.resist && b.resist.t > 0) s.resistPct = Math.min(B().resistCap, s.resistPct + b.resist.pct);
    }
    s.hpMax = hpMax;
    s.atkSpeedPct = Math.max(-0.7, s.atkSpeedPct);
    this.pstats = s;
    this.stats = s;
    this.leads = new Set();
    for (const sl of CH.SLOT_IDS) { const it = c.equip[sl]; if (it && it.lead) this.leads.add(it.lead); }
    if (p) {
      p.hp = Math.min(p.hp, s.hpMax);
      p.res = Math.min(p.res, s.resourceMax);
      this.char.hp = p.hp;
    }
  }
  hasLead(id) { return this.leads.has(id); }

  // ---------- entrada em áreas ----------
  enterCity() {
    this.mode = 'city';
    this.char.progress.areaId = 'cidade';
    this.dungeon = null; this.area = null; this.areaId = 'cidade';
    this.enemies = []; this.projs = []; this.pickups = []; this.objects = [];
    this.zones = []; this.strikes = []; this.fx = []; this.floaters = [];
    this.player = null; this.choice = null; this.choiceQueue = []; this.banner = null; this.cofre = null;
    this.recalc();
    this.char.hp = this.pstats.hpMax;
    this.emit('city');
    this.emit('save');
  }

  enterArea(areaId, opts = {}) {
    const area = DATA.areaById[areaId];
    if (!area) return;
    const b = B();
    const covil = !!opts.covil;
    this.mode = 'dungeon';
    this.areaId = areaId; this.area = area;
    this.isCovil = covil;
    this.floor = opts.floor || 1;
    this.cleared = false;
    this.cofre = null; this.choice = null; this.choiceQueue = []; this.banner = null;
    this.enemies = []; this.projs = []; this.pickups = []; this.objects = [];
    this.zones = []; this.strikes = []; this.fx = []; this.floaters = [];
    const levelIdx = clamp(this.char.nivel, area.levels[0], area.levels[1]);
    this.enemyLevel = clamp(levelIdx + Math.floor((this.floor - 1) / 2), 1, 20);
    if (covil) {
      this.enemyLevel = clamp(this.char.nivel + Math.floor((this.floor - 1) / 2), 1, 20);
      const savedMod = opts.modifier || null;
      const modRng = makeRng((opts.seed || randomSeed()) ^ (this.floor * 7919));
      this.modifier = savedMod && savedMod.id ? b.covil.modifiers.find((m) => m.id === savedMod.id) || savedMod : modRng.pick(b.covil.modifiers);
    } else {
      this.modifier = null;
    }
    const eliteChance = clamp(b.elite.chance * (1 + (this.mod.elitePct || 0)), 0, 1);
    const notes = covil ? [] : DATA.texts.notas.filter((n) => n.area === areaId).map((n) => n.id);
    const seed = opts.seed || randomSeed();
    const cfg = {
      seed, size: area.size,
      roomCount: covil ? b.covil.rooms : area.roomCount,
      enemiesPerRoom: covil ? b.covil.enemiesPerRoom : area.enemiesPerRoom,
      weights: area.weights, eliteChance,
      bossDef: covil ? null : DATA.bossById[area.boss] || null,
      areaId, covil, notesPerArea: notes,
    };
    const d = generateDungeon(cfg);
    this.dungeon = d;
    this.rng = makeRng((seed ^ 0x9e3779b9) >>> 0);
    this.flow = computeFlow(d, Math.floor(d.playerStart.x), Math.floor(d.playerStart.y));
    this.flowTile = -1; this.flowT = 0;
    this.time = 0;

    // Jogador
    this.recalc();
    const hpStart = opts.hpPct ? Math.round(this.pstats.hpMax * opts.hpPct) : this.pstats.hpMax;
    this.player = this.makePlayer(d.playerStart.x, d.playerStart.y, hpStart);
    this.char.hp = this.player.hp;
    if (opts.refill !== false) CH_SLOT_refill(this.char);

    // Inimigos e chefe
    for (const s of d.enemies) this.spawnEnemy(s.type, s.x, s.y, s.elite);
    if (d.boss) this.spawnBoss(d.boss.type, d.boss.x, d.boss.y);

    // Objetos
    const start = d.playerStart;
    this.objects.push({ id: this.uid(), kind: 'rest', x: start.x, y: start.y, used: false });
    this.objects.push({ id: this.uid(), kind: 'exit', x: start.x, y: start.y, active: false, used: false });
    for (const c of d.chests) {
      let tier = c.tier;
      if (covil && c.boss) tier = 'raro';
      this.objects.push({ id: this.uid(), kind: 'chest', x: c.x, y: c.y, tier, boss: !!c.boss, covilEnd: covil && !!c.boss, opened: false });
    }
    for (const a of d.altars) this.objects.push({ id: this.uid(), kind: 'altar', x: a.x, y: a.y, used: false });
    for (const c of d.cofres) this.objects.push({ id: this.uid(), kind: 'cofre', x: c.x, y: c.y, used: false });
    for (const n of d.notes) this.objects.push({ id: this.uid(), kind: 'note', x: n.x, y: n.y, noteId: n.noteId, used: false });
    if (covil && d.bossRoom) this.objects.push({ id: this.uid(), kind: 'covil_next', x: d.bossRoom.cx, y: d.bossRoom.cy, used: false });

    // Posição de saída deslocada dentro da sala inicial
    const ex = this.objects.find((o) => o.kind === 'exit');
    if (ex) { ex.x = clamp(start.x + 1.3, d.startRoom.x + 0.7, d.startRoom.x + d.startRoom.w - 0.7); ex.y = start.y; }
    if (covil) { const cx = this.objects.find((o) => o.kind === 'covil_next'); if (cx) { cx.x = d.bossRoom.x + 0.7; cx.y = d.bossRoom.y + 0.7; } }

    this.char.progress.areaId = areaId;
    this.emit('area', { areaId, covil, floor: this.floor, modifier: this.modifier });
    this.emit('save');
    this.announce(area.nome + (covil ? ` — Andar ${this.floor}` : ''), covil ? this.modifier.nome : area.sub);
  }

  // ---------- Covil Eterno ----------
  covilUnlocked() { return !!(this.char && (this.char.chefes || {}).mula_sem_cabeca); }
  startCovil(floor = 1) {
    if (!this.covilUnlocked()) return false;
    const c = this.save.covil || { andar: 1, melhor: 1, modificador: null, personagem: structuredClone(this.char) };
    c.andar = clamp(floor, 1, 10);
    c.personagem = structuredClone(this.char);
    this.save.covil = c;
    this.covilCampanha = this.char;
    this.char = c.personagem;
    const seed = randomSeed();
    this.enterArea('coracao', { covil: true, floor: c.andar, seed });
    // Guarda o modificador sorteado no save do Covil
    this.save.covil.modificador = this.modifier;
    this.save.covil.personagem = structuredClone(this.char);
    this.emit('save');
    return true;
  }
  nextCovilFloor() {
    if (!this.isCovil || !this.save.covil) return;
    const c = this.save.covil;
    c.andar++;
    c.personagem = structuredClone(this.char);
    c.personagem.nivel = this.char.nivel; c.personagem.xp = this.char.xp; c.personagem.cinzas = this.char.cinzas;
    const seed = randomSeed();
    this.enterArea('coracao', { covil: true, floor: c.andar, seed });
    c.melhor = Math.max(c.melhor || 1, Math.min(10, c.andar));
    c.modificador = this.modifier;
    c.personagem = structuredClone(this.char);
    this.emit('save');
  }
  finishCovil(alive) {
    if (!this.isCovil) return;
    const camp = this.covilCampanha || (this.save.slots[this.slotIdx]);
    const best = Math.max(camp.covilMelhor || 0, Math.min(10, this.floor));
    let out = camp;
    if (alive) {
      out = structuredClone(this.char);
      out.covilMelhor = best;
      out.progress = { areaId: 'cidade' };
      out.hp = null;
      this.save.slots[this.slotIdx] = out;
    } else {
      camp.covilMelhor = best;
      camp.progress = { areaId: 'cidade' };
      out = camp;
    }
    this.save.covil = null;
    this.isCovil = false; this.covilCampanha = null;
    this.char = out; this.slotIdx = this.slotIdx;
    this.char.progress.areaId = 'cidade';
    this.enterCity();
  }

  // ---------- criação de entidades ----------
  makePlayer(x, y, hp) {
    const st = this.pstats;
    const dgMax = B().dodge.charges + (this.hasLead('botina') ? 1 : 0);
    return {
      x, y, r: 0.32, dir: Math.PI / 4, hp: hp != null ? hp : st.hpMax, res: st.resourceMax,
      cds: {}, cdMax: {}, basicCd: 0, iframes: 0, dead: false, deadT: 0,
      dodge: { n: dgMax, max: dgMax, t: 0, active: 0, dx: 0, dy: 0 },
      dest: null, aim: { x: x + 1, y }, autoTarget: null, holdBasic: false,
      buffs: {}, heal: null, dots: [], rootT: 0, slowT: 0, slowPct: 0, speedBoostT: 0,
      walkT: 0, moving: false, basicHits: 0, hitFlash: 0,
    };
  }

  spawnEnemy(type, x, y, elite = false, opts = {}) {
    const def = DATA.enemyById[type] || DATA.bossById[type];
    if (!def) return null;
    const b = B(); const d = this.diff; const lvl = opts.level || this.enemyLevel;
    const covScale = this.isCovil ? 1 + b.covil.scalePerFloor * (this.floor - 1) : 1;
    const mod = this.mod;
    let hp = def.hp * (1 + b.enemy.hpGrowth * (lvl - 1)) * d.hpMul * covScale * (1 + (mod.hpPct || 0)) * (this.isCovil ? 1 : 1);
    let dmg = def.dmg * (1 + b.enemy.dmgGrowth * (lvl - 1)) * d.dmgMul * covScale * (1 + (mod.dmgPct || 0));
    if (elite) { hp *= b.elite.hpMul; dmg *= b.elite.dmgMul; }
    const e = {
      eid: this.uid(), type, def, kind: def.kind, x, y, r: def.radius * (elite ? b.elite.radius : 1),
      hp, hpMax: hp, dmg, speed: def.speed * (elite ? 1.08 : 1) * (1 + (mod.speedPct || 0)),
      level: lvl, elite: !!elite, isBoss: false, awake: false, dead: false, deadT: 0,
      cd: this.rng.range(0.2, def.cd || 1), windup: 0, state: 'idle', fuse: 0, stunT: 0, slowT: 0, slowPct: 0, markT: 0,
      dots: [], hitFlash: 0, facing: 0, moving: false, walkT: 0, cofre: !!opts.cofre, hitByBasic: 0,
    };
    this.enemies.push(e);
    return e;
  }

  spawnBoss(type, x, y) {
    const def = DATA.bossById[type];
    if (!def) return null;
    const b = B(); const d = this.diff; const lvl = this.enemyLevel;
    const hp = def.hp * (1 + b.enemy.hpGrowth * (lvl - 1)) * d.hpMul;
    const dmg = def.dmg * (1 + b.enemy.dmgGrowth * (lvl - 1)) * d.dmgMul;
    const e = {
      eid: this.uid(), type, def, kind: 'boss', x, y, r: def.radius, hp, hpMax: hp, dmg, speed: def.speed,
      level: lvl, elite: false, isBoss: true, awake: false, introShown: false, dead: false, deadT: 0,
      cd: 1.2, state: 'idle', stunT: 0, slowT: 0, slowPct: 0, markT: 0, dots: [], hitFlash: 0, facing: 0, moving: false, walkT: 0,
      phase: 1, debt: 0, enraged: false, dmgBonus: 1,
      attacks: def.attacks.map((a) => ({ ...a })), atkCds: def.attacks.map((a) => a.cd * 0.6), atkNext: 0, think: 0.6,
    };
    this.enemies.push(e);
    return e;
  }

  // ---------- comandos do jogador ----------
  setAim(x, y) { if (this.player) this.player.aim.x = x; this.player.aim.y = y; }
  clampToRange(px, py, tx, ty, range) {
    const dx = tx - px, dy = ty - py; const d = Math.hypot(dx, dy);
    if (d <= range || d === 0) return { x: tx, y: ty };
    return { x: px + dx / d * range, y: py + dy / d * range };
  }
  enemyAt(x, y, pad = 0.7) {
    let best = null, bd = pad;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.r;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  nearestEnemy(x, y, maxD = 99) {
    let best = null, bd = maxD;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.r;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  cmdMove(x, y) {
    const p = this.player; if (!p || p.dead) return;
    p.dest = { x, y }; p.autoTarget = null; p.holdBasic = false;
  }
  cmdBasic(x, y, hold = true) {
    const p = this.player; if (!p || p.dead) return;
    p.aim.x = x; p.aim.y = y;
    const e = this.enemyAt(x, y, 0.75);
    if (e) { p.autoTarget = e.eid; p.dest = null; }
    else { p.autoTarget = null; p.dest = { x, y }; }
    p.holdBasic = hold;
  }
  releaseBasic() { if (this.player) this.player.holdBasic = false; }
  cmdStop() { const p = this.player; if (p) { p.dest = null; p.autoTarget = null; p.holdBasic = false; } }

  cmdSkill(slot) {
    const p = this.player; if (!p || p.dead) return false;
    const cl = DATA.classById[this.char.classe];
    const idx = typeof slot === 'string' && slot[0] === 'h' ? parseInt(slot.slice(1), 10) - 1 : (Number.isInteger(slot) ? slot : -1);
    const def = slot === 'basic' ? cl.basic : cl.skills[idx];
    if (!def) return false;
    return this.castSkill(def, p.aim.x, p.aim.y);
  }
  cmdDodge() {
    const p = this.player; if (!p || p.dead || p.rootT > 0) return false;
    if (p.dodge.n <= 0 || p.dodge.active > 0) return false;
    p.dodge.n--; p.dodge.active = B().dodge.duration; p.iframes = Math.max(p.iframes, B().dodge.iframes);
    let dx = 0, dy = 0;
    if (p.dest) { dx = p.dest.x - p.x; dy = p.dest.y - p.y; }
    else if (p.autoTarget != null) { const t = this.enemies.find((e) => e.eid === p.autoTarget && !e.dead); if (t) { dx = t.x - p.x; dy = t.y - p.y; } }
    if ((!dx && !dy) || Math.hypot(dx, dy) < 0.2) { dx = p.aim.x - p.x; dy = p.aim.y - p.y; }
    if (!dx && !dy) { dx = Math.cos(p.dir); dy = Math.sin(p.dir); }
    const m = Math.hypot(dx, dy) || 1; p.dodge.dx = dx / m; p.dodge.dy = dy / m;
    p.dest = null; p.autoTarget = null;
    this.emit('sound', { id: 'dodge' });
    this.fx.push({ type: 'puff', x: p.x, y: p.y, t: 0, dur: 0.35, color: '#c9c2b0' });
    return true;
  }
  cmdPotion() {
    const p = this.player; if (!p || p.dead) return false;
    if (this.char.pocoes <= 0) { this.emit('sound', { id: 'error' }); return false; }
    if (p.hp >= this.pstats.hpMax) { this.emit('sound', { id: 'error' }); return false; }
    this.char.pocoes--;
    const bt = B().potion;
    const pct = bt.healPct + (this.hasLead('amuleto_padroeiro') ? B().legendary.amuletoPotionPct : 0);
    p.heal = { left: this.pstats.hpMax * pct, t: 0, dur: bt.duration };
    this.emit('sound', { id: 'potion' });
    this.fx.push({ type: 'heal', x: p.x, y: p.y, t: 0, dur: 0.5, color: '#6fb04a' });
    return true;
  }

  // ---------- habilidades ----------
  castSkill(def, ax, ay) {
    const p = this.player; const st = this.pstats; const b = B();
    if (p.dead) return false;
    if (!CH.skillUnlocked(this.char, def.id)) { this.emit('sound', { id: 'error' }); return false; }
    if ((p.cds[def.id] || 0) > 0) return false;
    const cost = def.cost || 0;
    if (cost > 0 && p.res < cost) { this.emit('sound', { id: 'error' }); this.floaters.push({ x: p.x, y: p.y - 1.2, text: 'Sem ' + DATA.classById[this.char.classe].resource.nome, color: '#9fb4d4', t: 0, dur: 0.8 }); return false; }
    let dir = angleTo(p.x, p.y, ax, ay);
    if (Math.hypot(ax - p.x, ay - p.y) < 0.05) dir = p.dir;
    p.dir = dir;
    const mult = CH.skillMult(this.char, def.id);
    const areaMul = 1 + st.areaPct;
    let cd = def.cd || 0;
    // Lendários que alteram recarga/duração
    let durBonus = 0;
    if (def.id === 'jag_3' && this.hasLead('bota_couro')) cd = Math.max(0.1, cd - b.legendary.botaRasteiraCd);
    if (def.id === 'jag_4' && this.hasLead('bruaca')) durBonus = b.legendary.bruacaDur;
    if (def.id === 'rez_1' && this.hasLead('rosario_osso')) durBonus = b.legendary.rosarioDur;
    const speedMul = 1 + Math.max(-0.9, st.atkSpeedPct);
    p.cds[def.id] = cd / speedMul;
    p.cdMax[def.id] = Math.max(0.05, cd / speedMul);
    if (cost > 0) p.res -= cost;

    const sx = p.x + Math.cos(dir) * 0.35, sy = p.y + Math.sin(dir) * 0.35;
    const kind = def.kind;
    if (kind === 'cone') {
      const range = def.range;
      this.hitCone(sx, sy, dir, range, def.angle, mult, { mark: !!def.mark, skillId: def.id, basic: !!def.basico, melee: true });
      this.fx.push({ type: 'cone', x: p.x, y: p.y, angle: dir, range, angleSpan: deg(def.angle), t: 0, dur: 0.22, color: this.char.cor || '#e0662a' });
      this.emit('sound', { id: def.basico ? 'slash' : 'slash_heavy' });
      this.camShake = Math.max(this.camShake, def.basico ? 0.06 : 0.14);
    } else if (kind === 'cone_shot') {
      this.hitCone(sx, sy, dir, def.range, def.angle, mult, { mark: false, skillId: def.id, melee: false, all: true });
      this.fx.push({ type: 'muzzle', x: sx, y: sy, angle: dir, range: def.range, angleSpan: deg(def.angle), t: 0, dur: 0.28, color: '#e6a52e' });
      this.emit('sound', { id: 'shotgun' });
      this.camShake = Math.max(this.camShake, 0.22);
      if (CH.talentSum(this.char, 'moveAfterShot') > 0) p.speedBoostT = 0.6;
    } else if (kind === 'nova') {
      const radius = def.radius * areaMul;
      const stun = (def.stun || 0) + (def.id === 'jag_3' && this.hasLead('bota_couro') ? b.legendary.botaRasteiraStun : 0);
      this.hitCircle(p.x, p.y, radius, mult, { skillId: def.id, stun, melee: true });
      this.fx.push({ type: 'ring', x: p.x, y: p.y, radius, t: 0, dur: 0.32, color: '#e0662a' });
      this.emit('sound', { id: 'sweep' });
      this.camShake = Math.max(this.camShake, 0.18);
    } else if (kind === 'buff') {
      const dur = (def.dur || 5) + durBonus;
      p.buffs.brado = { t: dur, dur };
      this.fx.push({ type: 'ring', x: p.x, y: p.y, radius: 2.2, t: 0, dur: 0.45, color: '#e0662a' });
      this.emit('sound', { id: 'roar' });
      this.recalc();
    } else if (kind === 'proj') {
      const speed = def.speed || 12;
      const life = (def.range || 8) / speed;
      let pierce = 0;
      let splash = def.splash || 0;
      if (def.pierce) { pierce = 2 + (this.hasLead('chapeu_rastejador') ? b.legendary.chapeuPierce : 0); }
      let dot = def.dot ? { dps: (st.weaponDmg * mult * (1 + st.dmgPct) * (1 + 0.04 * (this.char.nivel - 1)) * (def.dot.totalPct || 1) * (1 + CH.talentSum(this.char, 'dotDur') * 0.5)) / def.dot.time, time: def.dot.time * (1 + CH.talentSum(this.char, 'dotDur')) } : null;
      if (def.id === 'rez_1' && durBonus) { dot.time += durBonus; dot.dps *= def.dot.time / dot.time; }
      this.spawnPlayerProj(sx, sy, dir, speed, life, mult, {
        skillId: def.id, mark: !!def.mark, pierce, splash, dot, dotPct: def.dot ? def.dot.totalPct : 0, basic: !!def.basico,
        radius: 0.22, color: def.id === 'cac_basic' || def.id === 'cac_1' ? '#e8dcc0' : '#f2d98a', trail: def.id,
      });
      this.emit('sound', { id: def.basico ? (this.char.classe === 'cacador' ? 'bow' : 'pray') : (this.char.classe === 'cacador' ? 'shot' : 'pray') });
    } else if (kind === 'fan') {
      const speed = def.speed || 14; const life = (def.range || 7) / speed;
      const cego = def.id === 'cac_2' && this.hasLead('espingarda_cego');
      const count = cego ? 8 : def.count; const spread = cego ? TAU : deg(def.spread);
      const m = mult * (cego ? 1 + b.legendary.espingardaDanoPct : 1);
      for (let i = 0; i < count; i++) {
        const a = cego ? dir + (i / count) * TAU : dir - spread / 2 + (count > 1 ? (i / (count - 1)) * spread : spread / 2);
        this.spawnPlayerProj(sx, sy, a, speed, life, m, { skillId: def.id, radius: 0.2, color: '#e6a52e', basic: false, trail: 'pellet' });
      }
      this.fx.push({ type: 'muzzle', x: sx, y: sy, angle: dir, range: 1.6, angleSpan: cego ? TAU : spread, t: 0, dur: 0.22, color: '#e6a52e' });
      this.emit('sound', { id: 'shotgun' });
      this.camShake = Math.max(this.camShake, 0.18);
    } else if (kind === 'trap') {
      const pos = this.clampToRange(p.x, p.y, ax, ay, 6);
      if (this.zones.filter((z) => z.kind === 'trap').length >= (def.max || 2)) {
        const old = this.zones.find((z) => z.kind === 'trap'); if (old) this.zones.splice(this.zones.indexOf(old), 1);
      }
      const luvas = this.hasLead('luvas_polvora');
      const tr = def.radius * areaMul * (luvas ? b.legendary.luvasRaioMult : 1);
      this.zones.push({ kind: 'trap', x: pos.x, y: pos.y, r: tr, t: 0, dur: def.dur * (1 + CH.talentSum(this.char, 'trapDur')) * areaMul, mult, skillId: def.id, luvas, tick: 0 });
      this.emit('sound', { id: 'trap' });
    } else if (kind === 'rain') {
      const pos = this.clampToRange(p.x, p.y, ax, ay, 8);
      const r = def.radius * areaMul;
      this.zones.push({ kind: 'rain', x: pos.x, y: pos.y, r, t: 0, dur: def.dur, count: def.count, interval: def.dur / def.count, next: 0.05, mult, skillId: def.id, mark: !!def.mark, color: def.id === 'rez_4' ? '#f2c14a' : '#e6a52e' });
      this.emit('sound', { id: 'rain' });
      if (def.id === 'cac_4') this.fx.push({ type: 'circle', x: pos.x, y: pos.y, radius: r, t: 0, dur: def.dur, color: '#e0662a' });
    } else if (kind === 'heal') {
      const pct = def.healPct * (1 + b.skills.levelDmgPct * (CH.skillLevel(this.char, def.id) - 1));
      p.heal = { left: this.pstats.hpMax * pct, t: 0, dur: def.dur || 2 };
      if (this.hasLead('veu_benzedeira')) { p.buffs.resist = { t: b.legendary.veuDur, pct: b.legendary.veuResistPct }; this.recalc(); }
      this.fx.push({ type: 'heal', x: p.x, y: p.y, t: 0, dur: 0.9, color: '#f2d98a' });
      this.emit('sound', { id: 'heal' });
    } else if (kind === 'cone_push') {
      const range = def.range * Math.sqrt(areaMul);
      this.hitCone(sx, sy, dir, range, def.angle, mult, { skillId: def.id, melee: true, push: def.push * areaMul });
      this.fx.push({ type: 'cone', x: p.x, y: p.y, angle: dir, range, angleSpan: deg(def.angle), t: 0, dur: 0.35, color: '#e8f0d0' });
      this.emit('sound', { id: 'gust' });
      this.camShake = Math.max(this.camShake, 0.1);
    }
    return true;
  }

  spawnPlayerProj(x, y, angle, speed, life, mult, opts = {}) {
    this.projs.push({
      owner: 'p', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, speed, life, r: opts.radius || 0.2,
      mult, skillId: opts.skillId, mark: !!opts.mark, pierce: opts.pierce || 0, splash: opts.splash || 0,
      dot: opts.dot || null, dotPct: opts.dotPct || 0, basic: !!opts.basic, hit: new Set(),
      color: opts.color || '#e8dcc0', trail: opts.trail || '', dead: false,
    });
  }

  // ---------- cálculo de dano ----------
  calcPlayerDamage(mult, target, opts = {}) {
    const st = this.pstats; const b = B();
    let bonus = 1 + st.dmgPct;
    if (target && target.markT > 0) bonus += CH.talentSum(this.char, 'dmgMarked');
    if (opts.crowd && target && (target.slowT > 0 || target.stunT > 0)) bonus += CH.talentSum(this.char, 'dmgCrowd');
    const crit = this.rng.chance(st.critChance);
    const lvlMul = 1 + b.level.dmgPerLevelPct * (this.char.nivel - 1);
    let dmg = st.weaponDmg * mult * lvlMul * bonus * (crit ? st.critMult : 1);
    return { dmg: Math.max(1, dmg), crit };
  }

  hitCone(sx, sy, dir, range, angleDeg, mult, opts = {}) {
    const half = deg(angleDeg) / 2;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - sx, e.y - sy);
      if (d > range + e.r) continue;
      const a = angleTo(sx, sy, e.x, e.y);
      if (Math.abs(angDiff(a, dir)) > half && d > e.r * 0.8) continue;
      this.hitEnemyWithSkill(e, mult, opts);
      if (opts.push) {
        const nx = e.x + Math.cos(dir) * opts.push, ny = e.y + Math.sin(dir) * opts.push;
        if (!e.isBoss) { const np = moveCircle(this.dungeon, e.x, e.y, nx - e.x, ny - e.y, e.r); e.x = np.x; e.y = np.y; }
        else { const np = moveCircle(this.dungeon, e.x, e.y, Math.cos(dir) * opts.push * 0.35, Math.sin(dir) * opts.push * 0.35, e.r); e.x = np.x; e.y = np.y; }
      }
    }
  }
  hitCircle(x, y, radius, mult, opts = {}) {
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.r) this.hitEnemyWithSkill(e, mult, opts);
    }
  }

  // Aplica uma habilidade do jogador a um inimigo (dano + status + recursos + lendários)
  hitEnemyWithSkill(e, mult, opts = {}) {
    if (e.dead) return;
    if (!opts.basic) opts = { ...opts, crowd: true };
    const { dmg, crit } = this.calcPlayerDamage(mult, e, opts);
    const dealt = this.applyEnemyDamage(e, dmg, { crit, direct: true, melee: !!opts.melee, basic: !!opts.basic });
    if (opts.mark) { if (!e.dead) e.markT = B().mark.duration; else e.markedOnDeath = true; }
    if (opts.stun && !e.dead) { e.stunT = Math.max(e.stunT, opts.stun); if (e.isBoss) e.stunT = Math.max(e.stunT, opts.stun * 0.5); }
    // Lifesteal
    const ls = this.pstats.lifestealPct;
    if (ls > 0 && dealt > 0) this.healPlayer(dealt * ls);
    if (opts.basic && this.pstats.onBasicHit > 0) this.addResource(this.pstats.onBasicHit);
    if (opts.basic && CH.talentSum(this.char, 'lifeOnHit') > 0) this.healPlayer(this.pstats.hpMax * CH.talentSum(this.char, 'lifeOnHit'));
    // Lendário: Facão de Bilhete
    if (opts.basic && this.hasLead('facao_bilhete') && !e.dead) {
      this.player.basicHits = (this.player.basicHits || 0) + 1;
      const every = B().legendary.facaoBilheteEvery;
      if (this.player.basicHits % every === 0) {
        const r = B().legendary.facaoBilheteRadius;
        this.hitCircle(e.x, e.y, r, 1, { skillId: 'facao_bilhete', mark: true, noBasic: true, melee: true });
        this.addResource(B().legendary.facaoBilheteCost);
        this.fx.push({ type: 'ring', x: e.x, y: e.y, radius: r, t: 0, dur: 0.3, color: '#e6a52e' });
        this.emit('sound', { id: 'lead' });
      }
    }
  }

  addResource(v) {
    const p = this.player; if (!p) return;
    p.res = clamp(p.res + v, 0, this.pstats.resourceMax);
  }
  healPlayer(v) {
    const p = this.player; if (!p || p.dead || v <= 0) return;
    p.hp = Math.min(this.pstats.hpMax, p.hp + v); this.char.hp = p.hp;
  }

  applyEnemyDamage(e, dmg, opts = {}) {
    if (e.dead) return 0;
    const b = B();
    dmg = Math.max(1, dmg);
    e.hp -= dmg; e.hitFlash = 0.14; e.awake = true;
    this.floaters.push({ x: e.x + this.rng.range(-0.2, 0.2), y: e.y - (e.def.h || 1.2) * 0.8, text: String(Math.round(dmg)), color: opts.crit ? '#ffd24a' : '#f2ead4', crit: !!opts.crit, t: 0, dur: 0.75 });
    if (opts.crit) this.emit('sound', { id: 'crit' });
    if (e.isBoss) {
      const debt = b.debt;
      e.debt += (dmg / e.hpMax * 100) * debt.perPctHp;
      if (e.debt >= debt.max) {
        e.debt -= debt.max; e.stunT = Math.max(e.stunT, debt.stun);
        if (!e.enraged) { e.enraged = true; e.dmg *= 1 + debt.dmgBonusPct; }
        this.announce('DÍVIDA COBRADA', `${e.def.nome} atordoado por ${debt.stun} s e +${Math.round(debt.dmgBonusPct * 100)}% de dano`, 'debt');
        this.emit('sound', { id: 'debt' });
        this.camShake = Math.max(this.camShake, 0.4);
        if (this.hasLead('terco_promessa')) this.healPlayer(this.pstats.hpMax * b.legendary.tercoHealPct);
      }
      if (e.phase === 1 && e.hp <= e.hpMax * ((e.def.phase2 && e.def.phase2.at) || 0.5)) this.enterPhase2(e);
    }
    if (e.hp <= 0) { this.killEnemy(e, opts); return dmg; }
    return dmg;
  }

  enterPhase2(e) {
    const p2 = e.def.phase2 || {};
    e.phase = 2;
    const mul = 1 + (p2.atkSpeedPct || 0);
    for (const a of e.attacks) a.cd = a.cd / mul;
    if (p2.extra) { e.attacks.push({ ...p2.extra }); e.atkCds.push(p2.extra.cd * 0.5); }
    if (p2.wall) { e.attacks.push({ id: 'parede_fogo', nome: 'Parede de Fogo', kind: 'wall', cd: 8, delay: 1.0, mult: 1.1, radius: 1.4 }); e.atkCds.push(1.5); }
    if (p2.summon) {
      const def = DATA.enemyById[p2.summon.id];
      if (def) {
        for (let i = 0; i < p2.summon.count; i++) {
          const a = (i / p2.summon.count) * TAU + this.rng.next() * 0.6;
          let nx = e.x + Math.cos(a) * 2.2, ny = e.y + Math.sin(a) * 2.2;
          const np = moveCircle(this.dungeon, e.x, e.y, nx - e.x, ny - e.y, def.radius);
          const add = this.spawnEnemy(p2.summon.id, np.x, np.y, false);
          if (add) { add.awake = true; this.fx.push({ type: 'burst', x: add.x, y: add.y, t: 0, dur: 0.4, color: '#8c1c13' }); }
        }
      }
    }
    this.announce(`${e.def.nome} — FASE 2`, 'A fúria do sertão aumenta', 'boss');
    this.emit('sound', { id: 'boss_roar' });
    this.emit('bossPhase', { id: e.def.id });
    this.camShake = Math.max(this.camShake, 0.45);
  }

  killEnemy(e, opts = {}) {
    if (e.dead) return;
    const b = B();
    e.dead = true; e.deadT = 0; e.hp = 0;
    if (opts.noReward) { this.emit('sound', { id: 'enemy_die' }); return; }
    this.char.stats.abates = (this.char.stats.abates || 0) + 1;
    const d = this.diff; const mod = this.mod;
    const marked = e.markT > 0 || e.markedOnDeath;
    // XP
    let xp;
    if (e.isBoss) xp = e.def.id === 'cramulhao' && !this.isCovil ? b.enemyXp.finalBoss : b.enemyXp.bossBase + b.enemyXp.bossPerLevel * e.level;
    else xp = (b.enemyXp.base + b.enemyXp.perLevel * e.level) * (e.elite ? b.enemyXp.eliteMul : 1);
    xp *= d.xpMul * (1 + (mod.xpPct || 0));
    const ups = CH.addXp(this.char, xp);
    this.emit('float', { xp: Math.round(xp) });
    if (ups > 0) this.onLevelUp(ups);
    // Cinzas
    let gold = this.rng.int(b.mark.goldPerKill[0], b.mark.goldPerKill[1]) * (0.7 + 0.3 * e.level);
    if (e.elite) gold *= 2.5; if (e.isBoss) gold *= 14;
    let gmul = 1;
    if (marked) gmul += (this.hasLead('anel_cinzas') ? b.legendary.anelGoldPct : b.mark.goldBonusPct);
    if (this.hasLead('anel_cinzas')) gmul += 0.25;
    gmul += CH.talentSum(this.char, 'goldPct');
    gmul += mod.lootPct || 0;
    gold = Math.max(1, Math.round(gold * gmul));
    this.spawnPickup({ kind: 'gold', x: e.x, y: e.y, amount: gold });
    // Recurso por abate de marcado
    if (marked) this.addResource(b.mark.resourceOnKill[this.char.classe] || 0);
    // Drops
    const dropChance = b.itemDropChance + (e.elite ? b.eliteDropBonus : 0) + (mod.lootPct || 0) * 0.5;
    if (!e.isBoss && this.rng.chance(dropChance)) {
      const item = this.rollLootItem({ luckRolls: e.elite ? 1 : 0 });
      this.spawnItemPickup(item, e.x + this.rng.range(-0.3, 0.3), e.y + this.rng.range(-0.3, 0.3));
    }
    if (!e.isBoss && this.rng.chance(b.potionDropChance)) this.spawnPickup({ kind: 'potion', x: e.x + 0.4, y: e.y + 0.2 });
    // Luvas de Pólvora: +10 de Pólvora por abate
    if (this.hasLead('luvas_polvora')) this.addResource(B().legendary.luvasCostOnKill);
    // Contágio: marcados transmitem dano em área ao morrer
    const contagio = CH.talentSum(this.char, 'contagion');
    if (marked && contagio > 0) {
      const r = 1.6 * (1 + this.pstats.areaPct);
      const dmg = e.hpMax * 0.12 * contagio * (1 + this.pstats.dmgPct);
      for (const o of this.enemies) { if (o === e || o.dead) continue; if (Math.hypot(o.x - e.x, o.y - e.y) <= r + o.r) this.applyEnemyDamage(o, dmg, {}); }
      this.fx.push({ type: 'ring', x: e.x, y: e.y, radius: r, t: 0, dur: 0.3, color: '#9a6ad4' });
    }
    // Rosário de Osso: espalha maldição para 1 inimigo próximo
    if (e.markT > 0 && this.hasLead('rosario_osso')) {
      let best = null, bd = 4;
      for (const o of this.enemies) { if (o === e || o.dead) continue; const dd = Math.hypot(o.x - e.x, o.y - e.y); if (dd < bd) { bd = dd; best = o; } }
      if (best) {
        best.markT = B().mark.duration;
        const dps = e.hpMax * 0.08;
        best.dots.push({ dps, t: 3 + (this.hasLead('rosario_osso') ? B().legendary.rosarioDur : 0), tick: 0.5 });
        this.fx.push({ type: 'line', x: e.x, y: e.y, x2: best.x, y2: best.y, t: 0, dur: 0.35, color: '#b48ae0' });
      }
    }
    if (e.isBoss) {
      this.emit('sound', { id: 'boss_die' });
      this.camShake = Math.max(this.camShake, 0.6);
      const first = !(this.char.chefes && this.char.chefes[e.def.id]);
      this.char.chefes = this.char.chefes || {};
      this.char.chefes[e.def.id] = (this.char.chefes[e.def.id] || 0) + 1;
      if (first && !this.isCovil) {
        const opts3 = rollLegendaryChoice(this.rng, this.char.classe, CH.ownedLegendaries(this.char), b.boss.firstKillChoices);
        this.pushChoice({ kind: 'legendary', options: opts3, source: 'boss' });
      }
      if (e.def.id === 'cramulhao' && !this.isCovil) this.pushChoice({ kind: 'ending' });
      const ex = this.objects.find((o) => o.kind === 'exit'); if (ex) ex.active = true;
      this.announce(e.def.nome + ' DERROTADO', first ? 'Um lendário aguarda no baú' : 'O caminho de volta se abriu', 'boss');
      this.emit('bossDead', { id: e.def.id, final: e.def.id === 'cramulhao' && !this.isCovil });
      this.emit('save');
    } else {
      this.emit('sound', { id: 'enemy_die' });
    }
    if (e.cofre) this.tickCofre(e);
  }

  onLevelUp(ups) {
    const oldMax = this.pstats.hpMax;
    this.recalc();
    const diff = this.pstats.hpMax - oldMax;
    if (this.player && diff > 0) this.healPlayer(diff);
    this.emit('levelup', { level: this.char.nivel, ups });
    this.announce(`Nível ${this.char.nivel}`, `+10 vida, +4% dano, +1 ponto de talento`, 'levelup');
    this.emit('sound', { id: 'levelup' });
    this.fx.push({ type: 'levelup', x: this.player.x, y: this.player.y, t: 0, dur: 0.8 });
    this.emit('save');
  }

  rollLootItem(extra = {}) {
    const c = this.char;
    return rollItem(this.rng, {
      playerClass: c.classe, level: c.nivel, ownedLegendaries: CH.ownedLegendaries(c),
      luckRolls: extra.luckRolls || 0, minRarity: extra.minRarity || null, rarity: extra.rarity || null,
    });
  }
  spawnPickup(p) {
    const jitter = 0.4;
    p.x += this.rng.range(-jitter, jitter); p.y += this.rng.range(-jitter, jitter);
    p.id = this.uid(); p.t = 0; p.vy = 0;
    const np = moveCircle(this.dungeon, p.x, p.y, 0, 0, 0.1); p.x = np.x; p.y = np.y;
    this.pickups.push(p);
  }
  spawnItemPickup(item, x, y) {
    this.spawnPickup({ kind: 'item', item, x, y });
    this.emit('sound', { id: 'drop_' + item.raridade });
  }

  // ---------- dano no jogador ----------
  rawPlayerDamage(amount, src) {
    const p = this.player;
    if (!p || p.dead || p.iframes > 0) return 0;
    const dmg = Math.max(1, amount * (1 - this.pstats.resistPct));
    p.hp -= dmg; this.char.hp = Math.max(0, p.hp); p.hitFlash = 0.2;
    this.floaters.push({ x: p.x, y: p.y - 1.4, text: '-' + Math.round(dmg), color: '#ff6a5a', t: 0, dur: 0.7 });
    if (this.pstats.onHurt > 0) this.addResource(this.pstats.onHurt);
    if (p.hp <= 0) { p.hp = 0; this.killPlayer(); }
    return dmg;
  }
  hurtPlayer(amount, src = null, opts = {}) {
    const p = this.player;
    if (!p || p.dead) return 0;
    if (p.iframes > 0 && !opts.ignoreIframes) return 0;
    const dmg = this.rawPlayerDamage(amount, src);
    if (dmg > 0) {
      this.emit('sound', { id: 'hurt' });
      this.camShake = Math.max(this.camShake, 0.22);
      if (src && this.mod.siphonPct && !src.dead) src.hp = Math.min(src.hpMax, src.hp + dmg * this.mod.siphonPct);
      if (p.buffs.brado && p.buffs.brado.t > 0 && this.hasLead('bruaca') && src && !src.dead) {
        this.applyEnemyDamage(src, dmg * B().legendary.bruacaReflectPct, { direct: false });
      }
    }
    return dmg;
  }
  killPlayer() {
    const p = this.player;
    p.dead = true; p.deadT = 0; p.heal = null; p.dest = null; p.holdBasic = false;
    this.char.stats.mortes = (this.char.stats.mortes || 0) + 1;
    this.emit('sound', { id: 'player_die' });
    this.emit('death');
  }
  respawn() {
    if (this.mode !== 'dungeon' || !this.player) return;
    if (this.isCovil) { this.finishCovil(false); return; }
    const areaId = this.areaId;
    const b = B();
    this.char.cinzas = Math.max(0, Math.floor(this.char.cinzas * (1 - b.death.goldLossPct)));
    this.char.hp = null;
    this.enterArea(areaId, { hpPct: b.death.reviveHpPct, refill: true });
    this.emit('respawn');
  }

  // ---------- interação ----------
  objectAt(x, y, pad = 0.9) {
    let best = null, bd = pad;
    for (const o of this.objects) {
      if (o.used || o.opened) continue;
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  interactAt(x, y) {
    const p = this.player; if (!p || p.dead) return false;
    const o = this.objectAt(x, y, 1.0);
    if (!o) return false;
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d > 2.6) { p.dest = { x: o.x, y: o.y }; p.pendingObject = o.id; return true; }
    return this.interact(o);
  }
  interactNearest() {
    const p = this.player; if (!p || p.dead) return false;
    let best = null, bd = 2.4;
    for (const o of this.objects) {
      if (o.used || o.opened) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < bd) { bd = d; best = o; }
    }
    if (!best) {
      // pickup próximo
      for (const pk of this.pickups) { if (Math.hypot(pk.x - p.x, pk.y - p.y) < 1.4) { this.collectPickup(pk); return true; } }
      return false;
    }
    return this.interact(best);
  }
  interact(o) {
    const p = this.player;
    if (!p || Math.hypot(o.x - p.x, o.y - p.y) > 2.8) return false;
    if (o.kind === 'exit') {
      if (this.isCovil) { this.finishCovil(true); return true; }
      if (!o.active) { this.announce('O chefe ainda vive', 'Derrote o chefe para abrir a volta', 'info'); this.emit('sound', { id: 'error' }); return false; }
      this.enterCity(); return true;
    }
    if (o.kind === 'covil_next') { this.nextCovilFloor(); return true; }
    if (o.kind === 'rest') {
      if (p.dead) return false;
      if (p.hp < this.pstats.hpMax || this.char.pocoes < B().potion.charges) {
        p.hp = this.pstats.hpMax; this.char.hp = p.hp; CH_SLOT_refill(this.char);
        this.announce('Descanso', 'Vida e poções restauradas', 'info'); this.emit('sound', { id: 'heal' });
        this.emit('save');
      }
      o.used = false; // pode descansar de novo
      return true;
    }
    if (o.kind === 'chest') { this.openChest(o); return true; }
    if (o.kind === 'altar') {
      if (o.used) return false;
      this.pushChoice({ kind: 'blessing', options: B().events.altar.choices, objId: o.id });
      return true;
    }
    if (o.kind === 'note') {
      if (o.used) return false;
      o.used = true;
      if (this.save) { this.save.meta.notes = this.save.meta.notes || []; if (!this.save.meta.notes.includes(o.noteId)) this.save.meta.notes.push(o.noteId); }
      const note = DATA.texts.notas.find((n) => n.id === o.noteId);
      this.emit('sound', { id: 'paper' });
      this.emit('note', { noteId: o.noteId, titulo: note ? note.titulo : '', texto: note ? note.texto : '' });
      this.emit('save');
      return true;
    }
    if (o.kind === 'cofre') {
      if (o.used || this.cofre) return false;
      o.used = true;
      const cfg = B().events.cofre;
      this.cofre = { obj: o, wave: 0, total: cfg.waves, pending: 0, delay: 0 };
      this.announce('Cofre Amaldiçoado', 'Aguente 3 ondas do que está dentro', 'event');
      this.emit('sound', { id: 'cofre' });
      this.spawnCofreWave();
      return true;
    }
    return false;
  }

  spawnCofreWave() {
    const c = this.cofre; if (!c) return;
    c.wave++;
    const cfg = B().events.cofre;
    const n = this.rng.int(cfg.enemiesPerWave[0], cfg.enemiesPerWave[1]) + c.wave;
    const weights = Object.entries(this.area.weights);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + this.rng.next() * 0.5;
      const type = this.rng.weighted(weights);
      const rad = 2.1;
      const np = moveCircle(this.dungeon, c.obj.x, c.obj.y, Math.cos(a) * rad, Math.sin(a) * rad, 0.5);
      const e = this.spawnEnemy(type, np.x, np.y, this.rng.chance(B().elite.chance * 0.6), { cofre: true });
      if (e) { e.awake = true; this.fx.push({ type: 'burst', x: e.x, y: e.y, t: 0, dur: 0.4, color: '#8c1c13' }); }
    }
    this.announce(`Onda ${c.wave} de ${c.total}`, '', 'event');
    c.pending = n;
  }
  tickCofre(e) {
    const c = this.cofre; if (!c) return;
    c.pending--;
    if (c.pending <= 0) {
      if (c.wave < c.total) { c.delay = 1.1; }
      else {
        const cfg = B().events.cofre;
        for (let i = 0; i < cfg.items; i++) {
          const item = this.rollLootItem({ luckRolls: 1 });
          this.spawnItemPickup(item, c.obj.x + this.rng.range(-0.6, 0.6), c.obj.y + this.rng.range(0.4, 0.9));
        }
        const g = this.rng.int(cfg.gold[0], cfg.gold[1]) * (1 + 0.25 * (this.char.nivel - 1));
        this.spawnPickup({ kind: 'gold', x: c.obj.x, y: c.obj.y + 0.6, amount: Math.round(g) });
        this.announce('Cofre aberto', 'O que estava dentro agora é seu', 'event');
        this.emit('sound', { id: 'chest' });
        this.cofre = null;
      }
    }
  }

  openChest(o) {
    if (o.opened) return;
    o.opened = true;
    const b = B(); const mod = this.mod;
    let rl = 0, minR = null, gold = [6, 14];
    if (o.boss) { minR = 'raro'; rl = (this.isCovil ? 0 : b.boss.dropLuckRolls); gold = [25, 45]; }
    else if (o.tier === 'raro') { minR = 'raro'; gold = [12, 22]; }
    else if (o.tier === 'lendario') { minR = 'raro'; rl = 3; gold = [18, 30]; }
    this.emit('sound', { id: 'chest' });
    this.fx.push({ type: 'burst', x: o.x, y: o.y, t: 0, dur: 0.55, color: '#e6a52e' });
    const nItems = o.boss ? 2 : 1;
    for (let i = 0; i < nItems; i++) {
      const item = this.rollLootItem({ luckRolls: rl, minRarity: minR });
      const a = (i / nItems) * Math.PI + Math.PI / 2;
      this.spawnItemPickup(item, o.x + Math.cos(a) * 0.7, o.y + Math.sin(a) * 0.7);
    }
    const g = Math.round(this.rng.int(gold[0], gold[1]) * (0.7 + 0.3 * this.char.nivel) * (1 + (mod.lootPct || 0)) * (1 + this.diff.lootMul * 0.5 - 0.5));
    this.spawnPickup({ kind: 'gold', x: o.x, y: o.y + 0.5, amount: Math.max(1, g) });
    this.emit('save');
  }

  collectPickup(pk) {
    if (pk.taken) return;
    if (pk.kind === 'gold') { this.char.cinzas += pk.amount; pk.taken = true; this.emit('sound', { id: 'gold' }); this.floaters.push({ x: pk.x, y: pk.y - 0.5, text: '+' + pk.amount + ' Cinzas', color: '#e6a52e', t: 0, dur: 0.9 }); return; }
    if (pk.kind === 'potion') {
      if (this.char.pocoes < B().potion.charges) { this.char.pocoes++; pk.taken = true; this.emit('sound', { id: 'potion' }); this.floaters.push({ x: pk.x, y: pk.y - 0.5, text: '+1 Poção', color: '#6fb04a', t: 0, dur: 0.9 }); }
      return;
    }
    if (pk.kind === 'item') {
      if (CH.bagFull(this.char)) { if (!pk.warned) { pk.warned = true; this.announce('Mochila cheia', 'Venda ou desmonte itens na cidade', 'warn'); this.emit('sound', { id: 'error' }); } return; }
      CH.addToBag(this.char, pk.item); pk.taken = true;
      this.emit('sound', { id: 'pickup' });
      this.emit('loot', { item: pk.item });
      this.emit('save');
    }
  }

  // ---------- escolhas (modais) ----------
  pushChoice(c) {
    if (c.kind === 'ending') { const i = this.choiceQueue.findIndex((q) => q.kind === 'ending'); if (i >= 0) return; }
    this.choiceQueue.push(c);
  }
  popChoice() { if (!this.choice && this.choiceQueue.length) this.choice = this.choiceQueue.shift(); }
  pickLegendary(leadId) {
    const ch = this.choice; if (!ch || ch.kind !== 'legendary') return false;
    const def = DATA.leadById[leadId];
    if (!def || !ch.options.some((o) => o.id === leadId)) return false;
    const item = makeLegendaryItem(this.rng, def, this.char.nivel);
    const c = this.char;
    if (!c.equip[item.slot]) c.equip[item.slot] = item;
    else if (!CH.bagFull(c)) CH.addToBag(c, item);
    else {
      // mochila cheia: troca com o equipado e o antigo cai no chão
      const old = c.equip[item.slot]; c.equip[item.slot] = item;
      if (this.player) this.spawnItemPickup(old, this.player.x + 0.6, this.player.y + 0.4);
    }
    this.choice = null; this.emit('sound', { id: 'legendary' });
    this.emit('legendaryChosen', { item });
    this.emit('save');
    return item;
  }
  chooseBlessing(id) {
    const ch = this.choice; if (!ch || ch.kind !== 'blessing') return false;
    if (!ch.options.includes(id)) return false;
    const b = B(); const p = this.player;
    const dur = b.events.altar.dur * (this.hasLead('amuleto_padroeiro') ? b.events.bencaoAmuletoMult : 1);
    const oldMax = this.pstats.hpMax;
    p.buffs.bencao = { id, t: dur };
    this.recalc();
    if (this.pstats.hpMax > oldMax) this.healPlayer(this.pstats.hpMax - oldMax);
    const o = this.objects.find((ob) => ob.id === ch.objId); if (o) o.used = true;
    this.choice = null;
    this.emit('sound', { id: 'altar' });
    this.announce('Bênção recebida', (DATA.texts.bencaos.find((x) => x.id === id) || { nome: id }).nome, 'event');
    return true;
  }
  chooseEnding(id) {
    const ch = this.choice; if (!ch || ch.kind !== 'ending') return false;
    if (id !== 'quitar' && id !== 'tomar') return false;
    this.save.meta.endings = this.save.meta.endings || [];
    if (!this.save.meta.endings.includes(id)) this.save.meta.endings.push(id);
    this.char.final = id;
    this.choice = null;
    this.emit('ending', { id, campanha: this.save.meta.endings.length >= 2 });
    this.emit('save');
    return true;
  }
  cancelChoice() { /* escolhas de bênção podem ser adiadas */ if (this.choice && this.choice.kind === 'blessing') this.choice = null; }

  // ---------- atualização ----------
  update(dt) {
    if (!this.player || this.mode !== 'dungeon' || this.paused) return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.char.stats.tempo = (this.char.stats.tempo || 0) + dt;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    if (this.camShake > 0) this.camShake = Math.max(0, this.camShake - dt * 1.8);
    if (this.bossFlash > 0) this.bossFlash = Math.max(0, this.bossFlash - dt);
    this.recalc();
    this.updateFlow(dt);
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateStrikes(dt);
    this.updateZones(dt);
    this.updatePickups(dt);
    this.updateFx(dt);
    if (this.cofre && this.cofre.delay > 0) { this.cofre.delay -= dt; if (this.cofre.delay <= 0) { this.cofre.delay = 0; this.spawnCofreWave(); } }
    if (this.player && this.player.pendingObject != null) {
      const o = this.objects.find((ob) => ob.id === this.player.pendingObject);
      if (!o || o.used || o.opened || Math.hypot(o.x - this.player.x, o.y - this.player.y) > 2.2) this.player.pendingObject = null;
      else { this.player.pendingObject = null; this.interact(o); }
    }
    this.popChoice();
    // remove inimigos mortos após o fade
    if (this.enemies.length > 40 || this.time % 1 < dt) {
      this.enemies = this.enemies.filter((e) => !(e.dead && e.deadT >= B().enemy.deathFade));
    }
  }

  updateFlow(dt) {
    const p = this.player; const d = this.dungeon;
    const tx = Math.floor(p.x), ty = Math.floor(p.y);
    const key = ty * d.w + tx;
    this.flowT -= dt; this.pFlowT -= dt;
    if (key !== this.flowTile || this.flowT <= 0) { this.flow = computeFlow(d, tx, ty); this.flowTile = key; this.flowT = 0.25; }
    // fluxo do jogador até o alvo atual (inimigo perseguido ou destino)
    let gx = null, gy = null;
    if (p.autoTarget != null) {
      const t = this.enemies.find((e) => e.eid === p.autoTarget && !e.dead);
      if (t) { gx = Math.floor(t.x); gy = Math.floor(t.y); }
    }
    if (gx == null && p.dest) { gx = Math.floor(p.dest.x); gy = Math.floor(p.dest.y); }
    if (gx != null) {
      const gkey = gy * d.w + gx;
      if (gkey !== this.pFlowTile || this.pFlowT <= 0) { this.pFlow = computeFlow(d, gx, gy); this.pFlowTile = gkey; this.pFlowT = 0.25; }
    } else { this.pFlow = null; this.pFlowTile = -2; }
  }

  updatePlayer(dt) {
    const p = this.player; const st = this.pstats; const b = B();
    // timers
    if (p.iframes > 0) p.iframes -= dt;
    if (p.rootT > 0) p.rootT -= dt;
    if (p.slowT > 0) p.slowT -= dt;
    if (p.speedBoostT > 0) p.speedBoostT -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.basicCd > 0) p.basicCd -= dt;
    for (const k of Object.keys(p.cds)) if (p.cds[k] > 0) p.cds[k] = Math.max(0, p.cds[k] - dt);
    // dodge charges
    const maxCharges = b.dodge.charges + (this.hasLead('botina') ? b.legendary.botinaCharges : 0);
    if (p.dodge.n < maxCharges) { p.dodge.t += dt; if (p.dodge.t >= b.dodge.recharge) { p.dodge.t = 0; p.dodge.n++; } }
    // buffs
    let buffChanged = false;
    if (p.buffs.brado) { p.buffs.brado.t -= dt; if (p.buffs.brado.t <= 0) { delete p.buffs.brado; buffChanged = true; } }
    if (p.buffs.bencao) { p.buffs.bencao.t -= dt; if (p.buffs.bencao.t <= 0) { delete p.buffs.bencao; buffChanged = true; } }
    if (p.buffs.resist) { p.buffs.resist.t -= dt; if (p.buffs.resist.t <= 0) { delete p.buffs.resist; buffChanged = true; } }
    if (buffChanged) this.recalc();
    // recarga de recurso
    if (st.regen > 0 && p.res < st.resourceMax) p.res = Math.min(st.resourceMax, p.res + st.regen * dt);
    // cura ao longo do tempo
    if (p.heal) {
      const h = p.heal; h.t += dt;
      const part = Math.min(h.left, (h.left / Math.max(0.05, h.dur - (h.t - dt))) * Math.min(dt, h.dur - (h.t - dt)) || 0);
      const amt = Math.min(h.left, (p.heal.left / p.heal.dur) * dt);
      h.left -= amt; this.healPlayer(amt);
      if (h.t >= h.dur || h.left <= 0.01) p.heal = null;
    }
    // dano ao longo do tempo (veneno)
    if (p.dots.length) {
      for (const d of p.dots) { d.t -= dt; d.acc = (d.acc || 0) + d.dps * dt; if (d.acc >= 2) { const dm = Math.floor(d.acc); d.acc -= dm; this.hurtPlayer(dm, null, { ignoreIframes: false }); } }
      p.dots = p.dots.filter((d) => d.t > 0);
      if (p.dead) return;
    }
    if (p.dead) { p.deadT += dt; return; }
    p.moving = false;
    // esquiva
    if (p.dodge.active > 0) {
      p.dodge.active -= dt;
      const sp = b.dodge.speed;
      const np = moveCircle(this.dungeon, p.x, p.y, p.dodge.dx * sp * dt, p.dodge.dy * sp * dt, p.r);
      p.x = np.x; p.y = np.y; p.dir = Math.atan2(p.dodge.dy, p.dodge.dx); p.moving = true; p.walkT += dt * 2;
    } else if (p.rootT <= 0) {
      // alvo automático / ataque contínuo
      let target = null;
      if (p.autoTarget != null) {
        target = this.enemies.find((e) => e.eid === p.autoTarget && !e.dead) || null;
        if (!target) p.autoTarget = null;
      }
      const cl = DATA.classById[this.char.classe]; const basicDef = cl.basic;
      const basicRange = basicDef.range || 1.6;
      if (!target && p.holdBasic) {
        target = this.nearestEnemy(p.x, p.y, basicRange + 0.5);
      }
      if (target) {
        p.aim.x = target.x; p.aim.y = target.y;
        const d = Math.hypot(target.x - p.x, target.y - p.y);
        let inRange = d <= basicRange + target.r * 0.6 + (basicDef.kind === 'cone' ? 0.15 : 0);
        if (inRange && basicDef.kind !== 'cone' && !this.los(p.x, p.y, target.x, target.y)) inRange = false;
        if (!inRange) {
          this.movePlayerToward(target.x, target.y, dt);
        } else {
          p.dir = angleTo(p.x, p.y, target.x, target.y);
          if (p.basicCd <= 0) {
            this.castSkill(basicDef, target.x, target.y);
            if (!p.holdBasic) p.autoTarget = null; // sem "segurar para atacar": um golpe por clique
          }
        }
      } else if (p.dest) {
        const d = Math.hypot(p.dest.x - p.x, p.dest.y - p.y);
        if (d < 0.12) p.dest = null; else this.movePlayerToward(p.dest.x, p.dest.y, dt);
      }
    }
    if (p.moving) p.walkT += dt * 6;
  }

  // linha de visão livre entre dois pontos (amostra o grid)
  los(x1, y1, x2, y2) {
    const d = Math.hypot(x2 - x1, y2 - y1); const n = Math.max(1, Math.ceil(d / 0.3));
    for (let i = 1; i < n; i++) { const t = i / n; if (isWall(this.dungeon, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false; }
    return true;
  }

  movePlayerToward(tx, ty, dt) {
    const p = this.player; const st = this.pstats;
    let dx = tx - p.x, dy = ty - p.y; const d = Math.hypot(dx, dy);
    if (d < 1e-4) return;
    dx /= d; dy /= d;
    let speed = st.moveSpeed;
    if (p.slowT > 0) speed *= 1 - p.slowPct;
    if (p.speedBoostT > 0) speed *= 1 + CH.talentSum(this.char, 'moveAfterShot');
    // segue o campo de fluxo até o objetivo quando ele existe
    const step = this.pFlow ? flowDir(this.dungeon, this.pFlow, p.x, p.y) : null;
    if (step) {
      const ttx = Math.floor(p.x) + step[0] + 0.5, tty = Math.floor(p.y) + step[1] + 0.5;
      const fdx = ttx - p.x, fdy = tty - p.y; const fl = Math.hypot(fdx, fdy) || 1;
      dx = fdx / fl; dy = fdy / fl;
    }
    const np = moveCircle(this.dungeon, p.x, p.y, dx * speed * dt, dy * speed * dt, p.r);
    if (np.x !== p.x || np.y !== p.y) { p.x = np.x; p.y = np.y; p.dir = angleTo(p.x, p.y, p.x + dx, p.y + dy); p.moving = true; }
  }

  chaseMove(e, speed, dt, away = false) {
    const p = this.player; let dx = p.x - e.x, dy = p.y - e.y; const d = Math.hypot(dx, dy);
    if (d < 1e-4) return;
    if (away) { dx = -dx; dy = -dy; }
    else {
      const step = flowDir(this.dungeon, this.flow, e.x, e.y);
      if (step && d > 2.2) { dx = Math.floor(e.x) + step[0] + 0.5 - e.x; dy = Math.floor(e.y) + step[1] + 0.5 - e.y; }
    }
    const l = Math.hypot(dx, dy) || 1;
    let sp = speed * (e.slowT > 0 ? 1 - e.slowPct : 1);
    const np = moveCircle(this.dungeon, e.x, e.y, dx / l * sp * dt, dy / l * sp * dt, e.r);
    e.moving = np.x !== e.x || np.y !== e.y;
    e.x = np.x; e.y = np.y;
    if (e.moving) e.walkT += dt * 6;
  }

  updateEnemies(dt) {
    const p = this.player; const b = B(); const aggro = b.enemy.aggroRange;
    for (const e of this.enemies) {
      if (e.dead) { e.deadT += dt; continue; }
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.markT > 0) e.markT -= dt;
      if (e.slowT > 0) e.slowT -= dt;
      if (e.cd > 0) e.cd -= dt;
      // dano ao longo do tempo
      if (e.dots.length) {
        for (const d of e.dots) {
          d.t -= dt; d.tick -= dt;
          if (d.tick <= 0) { d.tick = 0.5; this.applyEnemyDamage(e, d.dps * 0.5, { direct: false, dot: true }); if (e.dead) break; }
        }
        if (e.dead) continue;
        e.dots = e.dots.filter((d) => d.t > 0);
      }
      if (e.stunT > 0) { e.stunT -= dt; continue; }
      if (!p || p.dead) { e.moving = false; continue; }
      const d = Math.hypot(p.x - e.x, p.y - e.y);
      if (!e.awake) {
        const rng = e.isBoss ? b.boss.awakeRange : aggro;
        if (d < rng) {
          // só desperta se houver caminho livre (sem parede no meio)
          const fd = this.flow ? this.flow[Math.floor(e.y) * this.dungeon.w + Math.floor(e.x)] : -1;
          if (fd >= 0 && fd <= d * 1.9 + 3.5) {
            e.awake = true;
            if (e.isBoss && !e.introShown) {
              e.introShown = true;
              this.emit('bossIntro', { id: e.def.id, nome: e.def.nome, texto: DATA.texts.chefes[e.def.id] || '' });
            }
          } else { e.moving = false; continue; }
        } else { e.moving = false; continue; }
      }
      if (!e.isBoss && d > 15) { e.awake = false; e.moving = false; e.state = 'idle'; e.windup = 0; continue; }
      if (e.windup > 0) { e.windup -= dt; e.moving = false; continue; }
      e.moving = false;
      if (e.isBoss) { this.updateBoss(e, dt, d); continue; }
      const def = e.def; const kind = e.kind;
      if (kind === 'melee' || kind === 'fast') {
        if (e.cd > 0) { if (d > def.range * 0.9) this.chaseMove(e, e.speed, dt); }
        else if (d <= def.range + p.r + 0.25) {
          e.cd = def.cd; e.facing = angleTo(e.x, e.y, p.x, p.y); e.windup = 0.36;
          this.strikes.push({ from: 'enemy', shape: 'cone', x: e.x, y: e.y, angle: e.facing, length: def.range + 0.45, angleSpan: deg(110), delay: 0.36, t: 0, dmg: e.dmg, color: '#ff7a5a', src: e, small: true });
        } else this.chaseMove(e, e.speed, dt);
      } else if (kind === 'ranged') {
        const range = def.range;
        if (d < range * 0.55) this.chaseMove(e, e.speed * 0.9, dt, true);
        else if (d > range * 0.92) this.chaseMove(e, e.speed, dt);
        if (d <= range && e.cd <= 0) {
          e.cd = def.cd; const a = angleTo(e.x, e.y, p.x, p.y); e.facing = a;
          const fan = def.fan || 1; const spread = deg(18);
          for (let i = 0; i < fan; i++) {
            const aa = a + (fan > 1 ? (i - (fan - 1) / 2) * spread : 0);
            this.projs.push({ owner: 'e', x: e.x, y: e.y, vx: Math.cos(aa) * (def.projSpeed || 7), vy: Math.sin(aa) * (def.projSpeed || 7), speed: def.projSpeed || 7, life: range / (def.projSpeed || 7) + 0.4, r: 0.22, dmg: e.dmg, dot: def.dot || null, slow: def.slow || 0, color: def.eye || '#e0662a', dead: false });
          }
          this.emit('sound', { id: 'enemy_shot' });
        }
      } else if (kind === 'charger') {
        if (e.cd <= 0 && d <= def.range) {
          e.cd = def.cd;
          const a = angleTo(e.x, e.y, p.x, p.y); e.facing = a;
          this.strikes.push({ from: 'enemy', shape: 'line', x: e.x, y: e.y, angle: a, length: def.range, width: 1.5, delay: 0.75, t: 0, dmg: e.dmg * 1.3, color: '#e0662a', src: e });
          this.emit('sound', { id: 'telegraph' });
        } else if (d > 1.4) this.chaseMove(e, e.speed, dt);
      } else if (kind === 'root') {
        if (e.cd <= 0 && d <= def.range) {
          e.cd = def.cd; e.windup = 0.5; e.facing = angleTo(e.x, e.y, p.x, p.y);
          this.strikes.push({ from: 'enemy', shape: 'circle', x: p.x, y: p.y, radius: 1.6, delay: 0.9, t: 0, dmg: e.dmg, root: 0.8, color: '#7a5a2a', src: e });
          this.emit('sound', { id: 'telegraph' });
        }
        if (d > def.range * 0.85) this.chaseMove(e, e.speed, dt);
        else if (d < 2.2) this.chaseMove(e, e.speed * 0.6, dt, true);
      } else if (kind === 'bomber') {
        if (e.state === 'fuse') {
          e.fuse -= dt;
          if (e.fuse <= 0) {
            const r = def.explodeRadius;
            this.strikes.push({ from: 'enemy', shape: 'circle', x: e.x, y: e.y, radius: r, delay: 0.01, t: 0, dmg: e.dmg, color: '#e6a52e', src: e, boom: true });
            this.killEnemy(e, { noReward: true });
          }
        } else if (d <= def.range + p.r * 0.5) {
          e.state = 'fuse'; e.fuse = 0.45;
          this.emit('sound', { id: 'fuse' });
        } else this.chaseMove(e, e.speed, dt);
      }
    }
  }

  updateBoss(e, dt, d) {
    const p = this.player;
    for (let i = 0; i < e.atkCds.length; i++) if (e.atkCds[i] > 0) e.atkCds[i] -= dt;
    e.think -= dt;
    if (d > 2.0) this.chaseMove(e, e.speed, dt);
    if (e.think > 0) return;
    e.think = 0.35;
    const n = e.attacks.length;
    for (let k = 0; k < n; k++) {
      const i = (e.atkNext + k) % n;
      if (e.atkCds[i] > 0) continue;
      const atk = e.attacks[i];
      e.atkCds[i] = atk.cd; e.atkNext = (i + 1) % n;
      if (atk.kind === 'nova' && d > atk.radius + 1.0 && d > 4.5) continue; // não desperdiça longe
      this.bossAttack(e, atk, d);
      break;
    }
  }

  bossAttack(e, atk, d) {
    const p = this.player;
    const dmg = e.dmg * (atk.mult || 1);
    const a = angleTo(e.x, e.y, p.x, p.y); e.facing = a;
    const push = (s) => { this.strikes.push({ from: 'enemy', shape: 'circle', x: p.x, y: p.y, t: 0, delay: atk.delay || 0.9, dmg, color: '#ff5a3a', src: e, boss: true, ...s }); };
    if (atk.kind === 'charge') {
      const len = atk.range; const ang = a;
      this.strikes.push({ from: 'enemy', shape: 'line', x: e.x, y: e.y, angle: ang, length: len, width: atk.width, delay: atk.delay || 0.8, t: 0, dmg, color: '#ff5a3a', src: e, boss: true, label: atk.nome, fireTrail: !!atk.fireTrail, fireDmg: e.dmg * 0.3 });
    } else if (atk.kind === 'nova') {
      this.strikes.push({ from: 'enemy', shape: 'circle', x: e.x, y: e.y, radius: atk.radius, delay: atk.delay || 0.9, t: 0, dmg, color: '#ff5a3a', src: e, boss: true, label: atk.nome });
    } else if (atk.kind === 'cone') {
      this.strikes.push({ from: 'enemy', shape: 'cone', x: e.x, y: e.y, angle: a, length: atk.range, angleSpan: deg(atk.angle), delay: atk.delay || 0.9, t: 0, dmg, color: '#ff5a3a', src: e, boss: true, label: atk.nome });
    } else if (atk.kind === 'roots' || atk.kind === 'rain') {
      const count = atk.count || 3;
      for (let i = 0; i < count; i++) {
        let x = p.x + (i === 0 ? 0 : this.rng.range(-3.5, 3.5)), y = p.y + (i === 0 ? 0 : this.rng.range(-3.5, 3.5));
        if (!this.isFloorPos(x, y)) { x = p.x; y = p.y; }
        this.strikes.push({ from: 'enemy', shape: 'circle', x, y, radius: atk.radius, delay: (atk.delay || 1) + i * 0.12, t: 0, dmg, root: atk.kind === 'roots' ? atk.root || 0.8 : 0, color: atk.kind === 'roots' ? '#8a5a2a' : '#ff7a2a', src: e, boss: true, label: i === 0 ? atk.nome : '' });
      }
    } else if (atk.kind === 'circle') {
      push({ radius: atk.radius, label: atk.nome });
    } else if (atk.kind === 'wall') {
      // linha de fogo perpendicular à direção chefe→jogador, passando pelo jogador
      const perp = a + Math.PI / 2; const r = atk.radius || 1.3; const count = 7;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * 1.9;
        let x = p.x + Math.cos(perp) * off, y = p.y + Math.sin(perp) * off;
        if (!this.isFloorPos(x, y)) continue;
        this.strikes.push({ from: 'enemy', shape: 'circle', x, y, radius: r, delay: (atk.delay || 1) + i * 0.05, t: 0, dmg: 0, color: '#ff7a2a', src: e, boss: true, fireTrail: 'patch', fireDmg: e.dmg * (atk.mult || 1) * 0.5, label: i === 0 ? atk.nome : '' });
      }
    }
    this.emit('sound', { id: 'boss_attack' });
  }
  isFloorPos(x, y) { const d = this.dungeon; const tx = Math.floor(x), ty = Math.floor(y); return tx >= 0 && ty >= 0 && tx < d.w && ty < d.h && d.grid[ty * d.w + tx] === 1; }

  updateProjectiles(dt) {
    const p = this.player;
    for (const pr of this.projs) {
      if (pr.dead) continue;
      pr.life -= dt;
      if (pr.life <= 0) { pr.dead = true; if (pr.owner === 'p' && pr.splash) this.projExplode(pr); continue; }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (!this.isFloorPos(pr.x, pr.y)) { pr.dead = true; if (pr.owner === 'p' && pr.splash) this.projExplode(pr); continue; }
      if (pr.owner === 'p') {
        for (const e of this.enemies) {
          if (e.dead || pr.hit.has(e.eid)) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.r + pr.r) {
            pr.hit.add(e.eid);
            const opts = { skillId: pr.skillId, mark: pr.mark, basic: pr.basic, melee: false };
            this.hitEnemyWithSkill(e, pr.mult, opts);
            if (pr.mark && !pr.basic) e.markT = B().mark.duration;
            if (pr.mark && this.hasLead('chapeu_rastejador') && pr.skillId === 'cac_1') {
              // Chapéu do Rastejador: marca em área ao acertar
              for (const o of this.enemies) if (!o.dead && Math.hypot(o.x - e.x, o.y - e.y) <= 1.8 + o.r) o.markT = B().mark.duration;
              this.fx.push({ type: 'ring', x: e.x, y: e.y, radius: 1.8, t: 0, dur: 0.3, color: '#e6a52e' });
            }
            if (pr.dot && !e.dead) {
              const dps = (pr.dot.dps) * (1 + this.pstats.dmgPct);
              e.dots.push({ dps, t: pr.dot.time, tick: 0.5 });
            }
            if (pr.splash) { this.projExplode(pr); pr.dead = true; break; }
            if (pr.pierce > 0) { pr.pierce--; continue; }
            pr.dead = true; break;
          }
        }
      } else {
        if (!p.dead && Math.hypot(p.x - pr.x, p.y - pr.y) <= p.r + pr.r) {
          const dealt = this.hurtPlayer(pr.dmg, null);
          if (dealt > 0 || p.iframes <= 0) {
            if (pr.slow) { p.slowT = 2; p.slowPct = pr.slow; }
            if (pr.dot) p.dots.push({ dps: pr.dmg * pr.dot.totalPct / pr.dot.time, t: pr.dot.time });
          }
          pr.dead = true;
        }
      }
    }
    if (this.projs.length > 60 || this.time % 0.5 < dt) this.projs = this.projs.filter((pr) => !pr.dead);
  }
  projExplode(pr) {
    const r = pr.splash;
    this.fx.push({ type: 'burst', x: pr.x, y: pr.y, radius: r, t: 0, dur: 0.3, color: pr.color });
    for (const e of this.enemies) {
      if (e.dead || pr.hit.has(e.eid)) continue;
      if (Math.hypot(e.x - pr.x, e.y - pr.y) <= r + e.r) {
        this.hitEnemyWithSkill(e, pr.mult, { skillId: pr.skillId, mark: pr.mark, melee: false });
        if (pr.dot) e.dots.push({ dps: pr.dot.dps * (1 + this.pstats.dmgPct) * 0.5, t: pr.dot.time, tick: 0.5 });
      }
    }
    if (pr.skillId === 'rez_1') this.emit('sound', { id: 'cast' });
  }

  updateStrikes(dt) {
    const p = this.player;
    for (const s of this.strikes) {
      if (s.done) continue;
      s.t += dt;
      if (s.t < s.delay) continue;
      s.done = true;
      if (s.from === 'player') {
        let any = false;
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - s.x, e.y - s.y) <= s.radius + e.r) {
            this.hitEnemyWithSkill(e, s.mult, { skillId: s.skillId, mark: s.mark, melee: false });
            any = true;
          }
        }
        this.fx.push({ type: 'burst', x: s.x, y: s.y, radius: s.radius, t: 0, dur: 0.28, color: s.color || '#e6a52e' });
        if (s.skillId === 'cac_4') this.emit('sound', { id: 'shot' });
        if (s.skillId === 'rez_4') this.emit('sound', { id: 'pray' });
        continue;
      }
      // inimigo/chefe
      if (s.boss && s.label && s.dmg > 0) this.bossFlash = 0.3;
      const hitP = this.strikeHitsPlayer(s);
      if (s.dmg > 0 && hitP) {
        const dealt = this.hurtPlayer(s.dmg, s.src || null);
        if (s.root && dealt > 0) { p.rootT = Math.max(p.rootT, s.root); p.dest = null; }
      }
      if (s.shape === 'line') {
        this.fx.push({ type: 'line', x: s.x, y: s.y, x2: s.x + Math.cos(s.angle) * s.length, y2: s.y + Math.sin(s.angle) * s.length, width: s.width, t: 0, dur: 0.35, color: s.color || '#ff5a3a' });
        if (s.fireTrail) {
          const steps = Math.ceil(s.length / 1.6);
          for (let i = 1; i <= steps; i++) {
            const fx = s.x + Math.cos(s.angle) * (i * 1.6), fy = s.y + Math.sin(s.angle) * (i * 1.6);
            if (this.isFloorPos(fx, fy)) this.zones.push({ kind: 'fire', x: fx, y: fy, r: (s.width || 1.8) * 0.6, t: 0, dur: 4, tick: 0, dmg: (s.fireDmg || s.dmg * 0.3) });
          }
        }
        this.camShake = Math.max(this.camShake, 0.25);
      } else if (s.shape === 'circle' || s.shape === 'cone') {
        this.fx.push({ type: 'burst', x: s.x, y: s.y, radius: s.radius || 1.2, angle: s.angle, length: s.length, angleSpan: s.angleSpan, shape: s.shape, t: 0, dur: 0.35, color: s.color || '#ff5a3a' });
        if (s.fireTrail === 'patch') this.zones.push({ kind: 'fire', x: s.x, y: s.y, r: s.radius, t: 0, dur: 5, tick: 0, dmg: s.fireDmg || 0 });
        if (s.boom) this.camShake = Math.max(this.camShake, 0.2);
      }
    }
    if (this.strikes.length > 12 || this.time % 0.5 < dt) this.strikes = this.strikes.filter((s) => !s.done);
  }
  strikeHitsPlayer(s) {
    const p = this.player;
    const dx = p.x - s.x, dy = p.y - s.y;
    if (s.shape === 'circle') return Math.hypot(dx, dy) <= s.radius + p.r * 0.5;
    if (s.shape === 'cone') {
      const d = Math.hypot(dx, dy);
      if (d > s.length + p.r) return false;
      if (d < 0.8) return true;
      return Math.abs(angDiff(angleTo(s.x, s.y, p.x, p.y), s.angle)) <= s.angleSpan / 2 + 0.05;
    }
    if (s.shape === 'line') {
      // distância do jogador ao segmento
      const lx = Math.cos(s.angle) * s.length, ly = Math.sin(s.angle) * s.length;
      const t = clamp(((p.x - s.x) * lx + (p.y - s.y) * ly) / (lx * lx + ly * ly), 0, 1);
      const cx = s.x + lx * t, cy = s.y + ly * t;
      return Math.hypot(p.x - cx, p.y - cy) <= s.width / 2 + p.r * 0.5;
    }
    return false;
  }

  updateZones(dt) {
    const p = this.player;
    for (const z of this.zones) {
      z.t += dt;
      if (z.kind === 'trap') {
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.r + e.r) {
            z.t = z.dur + 1;
            const r = z.r * (z.luvas ? 1 : 1.35);
            const slowDef = DATA.skillById[z.skillId]; const slowPct = (slowDef && slowDef.slow) || 0.3;
            for (const o of this.enemies) if (!o.dead && Math.hypot(o.x - z.x, o.y - z.y) <= r + o.r) {
              this.hitEnemyWithSkill(o, z.mult, { skillId: z.skillId, melee: false });
              if (!o.dead) { o.slowT = 2; o.slowPct = slowPct; }
            }
            this.fx.push({ type: 'burst', x: z.x, y: z.y, radius: r, t: 0, dur: 0.3, color: '#c9c2b0' });
            this.emit('sound', { id: 'trap_hit' });
            break;
          }
        }
      } else if (z.kind === 'rain') {
        z.next -= dt;
        while (z.next <= 0 && z.count > 0) {
          z.count--; z.next += z.interval;
          const a = this.rng.next() * TAU, rr = Math.sqrt(this.rng.next()) * z.r;
          let sx = z.x + Math.cos(a) * rr, sy = z.y + Math.sin(a) * rr;
          if (!this.isFloorPos(sx, sy)) { sx = z.x; sy = z.y; }
          this.strikes.push({ from: 'player', shape: 'circle', x: sx, y: sy, radius: 1.15 * (1 + this.pstats.areaPct * 0.5), delay: 0.25, t: 0, mult: z.mult, skillId: z.skillId, mark: z.mark, color: z.color });
        }
        if (z.count <= 0 && z.next <= 0) z.t = z.dur + 1;
      } else if (z.kind === 'fire') {
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = 0.5;
          if (!p.dead && Math.hypot(p.x - z.x, p.y - z.y) <= z.r + 0.1 && z.dmg > 0) this.hurtPlayer(z.dmg * 0.5, null);
        }
      }
    }
    if (this.zones.length) {
      this.zones = this.zones.filter((z) => z.t < z.dur);
    }
  }

  updatePickups(dt) {
    const p = this.player; if (!p || p.dead) return;
    for (const pk of this.pickups) {
      if (pk.taken) continue;
      pk.t += dt;
      const d = Math.hypot(pk.x - p.x, pk.y - p.y);
      if (d < 1.1) { pk.x += (p.x - pk.x) * Math.min(1, dt * 10); pk.y += (p.y - pk.y) * Math.min(1, dt * 10); }
      if (d < 0.62) this.collectPickup(pk);
    }
    if (this.pickups.length > 30 || this.time % 0.5 < dt) this.pickups = this.pickups.filter((pk) => !pk.taken);
  }

  updateFx(dt) {
    for (const f of this.fx) f.t += dt;
    if (this.fx.length > 20 || this.time % 0.5 < dt) this.fx = this.fx.filter((f) => f.t < f.dur);
    for (const f of this.floaters) f.t += dt;
    if (this.floaters.length > 20) this.floaters = this.floaters.filter((f) => f.t < f.dur);
  }
}

function CH_SLOT_refill(c) {
  c.pocoes = DATA.balance.potion.charges;
}
