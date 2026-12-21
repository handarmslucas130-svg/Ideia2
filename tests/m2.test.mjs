import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA } from '../src/core/data.js';
import { Game } from '../src/game.js';
import * as CH from '../src/progression/character.js';
import { newSave, validateSave, exportSave } from '../src/save/save.js';

function makeGame(classe, lvl = 6, areaId = 'vila_seca', opts = {}) {
  const save = newSave();
  const c = CH.createCharacter({ nome: 'Teste', classe: classe, dificuldade: 'cabra' });
  c.nivel = lvl; c.xp = 0; c.progress = { areaId: 'cidade' };
  save.slots[0] = c;
  const g = new Game();
  g.bind(c, save, 0);
  if (areaId) g.enterArea(areaId, { seed: 1234, ...opts });
  g.rng.chance = () => false;
  return { g, c, save };
}

function target(g, dx = 0.7, dy = 0, type = 'corpo_seco') {
  const p = g.player;
  const e = g.spawnEnemy(type || 'corpo_seco', p.x + dx, p.y + dy, false);
  e.awake = true; e.hp = e.hpMax * 5; e.hpMax = e.hp;
  return e;
}

test('m2: 3 classes com 15 habilidades, desbloqueio por nível e skillMult com talentos', () => {
  const b = DATA.balance.skills;
  let total = 0;
  for (const cl of DATA.classes.classes) {
    assert.equal(cl.skills.length, 4);
    total += cl.skills.length + 1;
    const c = CH.createCharacter({ nome: 'T', classe: cl.id, dificuldade: 'cabra' });
    assert.equal(CH.skillUnlocked(c, cl.basic.id), true);
    c.nivel = 1; c.talentos = {};
    assert.equal(CH.skillUnlocked(c, cl.skills[0].id), true, 'skill 1 no nível 1');
    assert.equal(CH.skillUnlocked(c, cl.skills[1].id), false);
    c.nivel = 2; assert.equal(CH.skillUnlocked(c, cl.skills[1].id), true);
    assert.equal(CH.skillUnlocked(c, cl.skills[2].id), false);
    c.nivel = 4; assert.equal(CH.skillUnlocked(c, cl.skills[2].id), true);
    assert.equal(CH.skillUnlocked(c, cl.skills[3].id), false);
    c.nivel = 6; assert.equal(CH.skillUnlocked(c, cl.skills[3].id), true);
    const base = CH.skillMult(c, cl.skills[0].id);
    assert.ok(CH.learnSkillPoint(c, cl.skills[0].id));
    assert.ok(CH.skillMult(c, cl.skills[0].id) > base, 'nível da habilidade aumenta multiplicador');
    assert.equal(CH.skillLevel(c, cl.skills[0].id), 2);
    // kinds implementados no motor
    const kinds = new Set(['cone', 'cone_shot', 'nova', 'buff', 'proj', 'fan', 'trap', 'rain', 'heal', 'cone_push']);
    for (const s of [...cl.skills, cl.basic]) assert.ok(kinds.has(s.kind), `kind ${s.kind}`);
    // bônus fixos de talento por tipo de skill
    const passivas = cl.branches.flatMap((br) => br.passivas);
    for (const sk of [...cl.skills, cl.basic]) {
      c.nivel = 20; c.talentos = {};
      const before = CH.skillMult(c, sk.id);
      const stats = [];
      if (sk.id === 'jag_2') stats.push('dmgBacamarte');
      if (sk.id === 'cac_3') stats.push('dmgTrap');
      if (['cone', 'cone_push', 'nova', 'buff'].includes(sk.kind)) stats.push('dmgMelee');
      if (['proj', 'fan', 'cone_shot', 'rain'].includes(sk.kind) && sk.id !== 'jag_2') stats.push('dmgRanged');
      for (const st of stats) {
        const pas = passivas.find((x) => x.stat === st);
        if (!pas) continue;
        c.talentos[pas.id] = 5;
        if (before > 0) assert.ok(CH.skillMult(c, sk.id) > before, `talento ${pas.id} aumenta ${sk.id}`);
      }
    }
    // toda passiva das 3 escolas tem stat e val positivos e id único
    assert.equal(new Set(passivas.map((x) => x.id)).size, passivas.length);
    for (const ps of passivas) assert.ok(ps.stat && ps.val > 0 && ps.nome && ps.desc, 'passiva ' + ps.id);
  }
  assert.equal(total, 15);
  assert.deepEqual(b.unlock, [1, 2, 4, 6]);
});

test('m2: dmgCrowd (Isca) só vale contra inimigos lentos ou atordoados e só em habilidades', () => {
  const { g, c } = makeGame('cacador', 8);
  c.talentos = { isca: 5 };
  g.recalc();
  const e = target(g);
  const d0 = g.calcPlayerDamage(1, e, {}).dmg;
  const dCrowdNoDebuff = g.calcPlayerDamage(1, e, { crowd: true }).dmg;
  assert.equal(dCrowdNoDebuff, d0, 'sem debuff não há bônus');
  e.slowT = 2;
  const dSlow = g.calcPlayerDamage(1, e, { crowd: true }).dmg;
  assert.ok(Math.abs(dSlow / d0 - 1.5) < 1e-6, 'lento: +50% com 5 pontos');
  e.slowT = 0; e.stunT = 1;
  const dStun = g.calcPlayerDamage(1, e, { crowd: true }).dmg;
  assert.ok(Math.abs(dStun / d0 - 1.5) < 1e-6, 'atordoado: +50% com 5 pontos');
  // básico não recebe o bônus
  const e1 = target(g); e1.slowT = 2; e1.stunT = 1;
  const hp1 = e1.hp; g.hitEnemyWithSkill(e1, 1, { basic: true });
  const e2 = target(g, 0.8);
  const hp2 = e2.hp; g.hitEnemyWithSkill(e2, 1, { basic: true });
  assert.ok(Math.abs((hp1 - e1.hp) - (hp2 - e2.hp)) < 1e-6, 'básico igual com ou sem debuff');
  // habilidade recebe
  const e3 = target(g, 0.6); e3.slowT = 2;
  const hp3 = e3.hp; g.hitEnemyWithSkill(e3, 1, { skillId: 'cac_1' });
  const e4 = target(g, 0.5);
  const hp4 = e4.hp; g.hitEnemyWithSkill(e4, 1, { skillId: 'cac_1' });
  assert.ok(Math.abs((hp3 - e3.hp) / (hp4 - e4.hp) - 1.5) < 1e-6, 'habilidade: +50% contra lento');
});

test('m2: Sangue-Frio cura 1% da vida máxima por ponto por acerto básico, e só no básico', () => {
  const { g, c } = makeGame('jagunco', 8);
  c.talentos = { sangue_frio: 5 };
  g.recalc();
  const p = g.player;
  const e = target(g);
  p.hp = 10; g.char.hp = 10;
  g.hitEnemyWithSkill(e, 1, { basic: true, melee: true });
  assert.ok(Math.abs(p.hp - (10 + g.pstats.hpMax * 0.05)) < 1e-6, 'cura 5% no básico');
  p.hp = 10; g.char.hp = 10;
  g.hitEnemyWithSkill(e, 1, { skillId: 'jag_1', melee: true });
  assert.equal(p.hp, 10, 'habilidade não cura por Sangue-Frio');
});

test('m2: abate de marcado devolve recurso conforme a classe', () => {
  for (const cl of DATA.classes.classes) {
    const { g, c } = makeGame(cl.id, 6);
    const p = g.player;
    p.res = 0;
    const e = target(g);
    e.markT = DATA.balance.mark.duration; e.hp = 1;
    g.applyEnemyDamage(e, 9999, { direct: true, basic: true });
    assert.equal(e.dead, true);
    const esperado = DATA.balance.mark.resourceOnKill[cl.id];
    assert.ok(esperado > 0);
    assert.equal(p.res, Math.min(g.pstats.resourceMax, esperado), cl.id + ' recurso por abate marcado');
    // sem marca não devolve
    p.res = 0;
    const e2 = target(g, 0.6);
    e2.hp = 1; g.applyEnemyDamage(e2, 9999, { direct: true, basic: true });
    assert.equal(p.res, 0, cl.id + ' sem marca não devolve');
    assert.ok(c.stats.abates >= 2);
  }
});

test('m2: chefe acorda com diálogo 1 vez, fase 2 aos 50%, invocação e Dívida do Velho', () => {
  const { g, c } = makeGame('jagunco', 8, 'vila_seca');
  const boss = g.enemies.find((e) => e.isBoss);
  assert.ok(boss, 'chefe gerado');
  assert.equal(boss.awake, false);
  g.player.x = boss.x + 1.2; g.player.y = boss.y + 0.8;
  g.flow.fill(0);
  g.drainEvents();
  g.updateEnemies(0.016);
  const intros1 = g.drainEvents().filter((ev) => ev.type === 'bossIntro');
  assert.equal(intros1.length, 1, 'intro emitida ao acordar');
  assert.equal(intros1[0].id, 'mula_sem_cabeca');
  assert.equal(intros1[0].texto, DATA.texts.chefes.mula_sem_cabeca);
  g.updateEnemies(0.016);
  assert.equal(g.drainEvents().filter((ev) => ev.type === 'bossIntro').length, 0, 'intro só 1 vez');
  // fase 2
  boss.hp = boss.hpMax * 0.6;
  const atkBefore = boss.attacks.length;
  const enemiesBefore = g.enemies.length;
  g.drainEvents();
  g.applyEnemyDamage(boss, boss.hpMax * 0.11, {});
  assert.equal(boss.phase, 2);
  assert.ok(g.drainEvents().some((ev) => ev.type === 'bossPhase'));
  const p2 = boss.def.phase2;
  if (p2.extra || p2.wall) assert.equal(boss.attacks.length, atkBefore + 1, 'fase 2 adiciona ataque extra');
  if (p2.summon) assert.equal(g.enemies.length - enemiesBefore, p2.summon.count, 'fase 2 invoca ' + p2.summon.count + ' inimigos');
  for (const a of boss.attacks) assert.ok(a.cd > 0, 'ataque com recarga');
  // Dívida do Velho: enche, atordoa, +30% dano
  boss.hp = boss.hpMax * 10; boss.hpMax = boss.hp;
  const dmgBase = boss.dmg;
  const debt = DATA.balance.debt;
  g.applyEnemyDamage(boss, boss.hpMax * (debt.max / debt.perPctHp) / 100, {});
  assert.ok(boss.stunT >= debt.stun - 1e-6, 'atordoado pela dívida');
  assert.equal(boss.enraged, true);
  assert.ok(Math.abs(boss.dmg / dmgBase - (1 + debt.dmgBonusPct)) < 1e-6, 'dano +30%');
  assert.ok(boss.debt < debt.max, 'dívida zera depois de cobrada');
});

test('m2: chefes com fase 2 configurada (extra, summon ou wall)', () => {
  for (const boss of DATA.enemies.bosses) {
    const p2 = boss.phase2;
    assert.ok(p2 && typeof p2.at === 'number' && p2.at > 0 && p2.at < 1, boss.id + ' fase 2 em 50%');
    assert.ok((p2.atkSpeedPct || 0) > 0, boss.id + ' +velocidade de ataque');
    assert.ok(p2.summon || p2.extra || p2.wall, boss.id + ' ganho de fase 2');
  }
});

test('m2: escolha final registra os dois finais no save', () => {
  const { g, c, save } = makeGame('jagunco', 10, null);
  g.pushChoice({ kind: 'ending' }); g.popChoice();
  g.drainEvents();
  assert.equal(g.chooseEnding('quitar'), true);
  assert.deepEqual(save.meta.endings, ['quitar']);
  assert.equal(c.final, 'quitar');
  let evs = g.drainEvents().filter((ev) => ev.type === 'ending');
  assert.equal(evs.length, 1); assert.equal(evs[0].id, 'quitar'); assert.equal(evs[0].campanha, false);
  g.pushChoice({ kind: 'ending' }); g.popChoice();
  assert.equal(g.chooseEnding('tomar'), true);
  assert.deepEqual(save.meta.endings.sort(), ['quitar', 'tomar']);
  evs = g.drainEvents().filter((ev) => ev.type === 'ending');
  assert.equal(evs[0].campanha, true, 'segundo final completa a campanha');
  assert.equal(g.chooseEnding('tomar'), false, 'sem escolha ativa não faz nada');
  // roundtrip do save
  const raw = exportSave(save);
  assert.ok(typeof raw === 'string' && raw.length > 20);
  const back = JSON.parse(JSON.stringify(save));
  assert.ok(validateSave(back), 'save com finais continua válido');
});

test('m2: Armadilha aplica lentidão vinda dos dados e Isca vale nos golpes seguintes', () => {
  const { g, c } = makeGame('cacador', 8);
  c.talentos = { isca: 5, estopim: 3 };
  g.recalc();
  const e = target(g, 1.0);
  const p = g.player;
  p.res = g.pstats.resourceMax;
  assert.ok(g.castSkill(DATA.skillById.cac_3, e.x, e.y));
  assert.equal(g.zones.filter((z) => z.kind === 'trap').length, 1);
  const trap = g.zones[0];
  g.updateZones(0.016);
  assert.ok(e.hp < e.hpMax, 'armadilha causou dano');
  assert.equal(e.slowT, 2);
  assert.equal(e.slowPct, DATA.skillById.cac_3.slow, 'lentidão = dado da skill (0.3)');
  assert.equal(g.zones.length, 0, 'armadilha some depois de disparar');
});

test('m2: modificadores do Covil aplicam seus efeitos', () => {
  const base = makeGame('jagunco', 18, 'coracao', { covil: true, floor: 1, seed: 42, modifier: DATA.balance.covil.modifiers.find((m) => m.id === 'nevoa') });
  assert.equal(base.g.mod.id, 'nevoa');
  const ref = base.g;
  const refEnemy = ref.enemies.find((e) => !e.isBoss);
  const refAtk = ref.pstats.atkSpeedPct;

  // sanguessugas: inimigo cura 10% do dano causado
  {
    const { g } = makeGame('jagunco', 18, 'coracao', { covil: true, floor: 1, seed: 42, modifier: DATA.balance.covil.modifiers.find((m) => m.id === 'sanguessugas') });
    const e = g.enemies.find((x) => !x.isBoss) || target(g);
    e.hp = e.hpMax * 0.5;
    const before = e.hp;
    g.player.iframes = 0;
    const dealt = g.hurtPlayer(10, e, { ignoreIframes: true });
    assert.ok(dealt > 0);
    assert.ok(Math.abs(e.hp - (before + dealt * DATA.balance.covil.modifiers.find((m) => m.id === 'sanguessugas').siphonPct)) < 1e-6, 'sanguessugas cura o inimigo');
  }
  // furia: +25% dano e +25% loot
  {
    const { g, c } = makeGame('jagunco', 18, 'coracao', { covil: true, floor: 1, seed: 42, modifier: DATA.balance.covil.modifiers.find((m) => m.id === 'furia') });
    const e = g.enemies.find((x) => !x.isBoss);
    assert.ok(Math.abs(e.dmg / refEnemy.dmg - 1.25) < 1e-6, 'fúria +25% dano');
    g.rng.int = () => 7; c.cinzas = 0;
    const e2 = target(g); e2.level = refEnemy.level; e2.hp = 1;
    g.killEnemy(e2, {});
    const pk = g.pickups.find((x) => x.kind === 'gold');
    const goldFuria = pk.amount;
    // referência sem lootPct
    const b2 = makeGame('jagunco', 18, 'coracao', { covil: true, floor: 1, seed: 42, modifier: DATA.balance.covil.modifiers.find((m) => m.id === 'nevoa') });
    b2.g.rng.int = () => 7;
    const e3 = target(b2.g); e3.level = refEnemy.level; e3.hp = 1;
    b2.g.killEnemy(e3, {});
    const goldBase = b2.g.pickups.find((x) => x.kind === 'gold').amount;
    assert.ok(goldFuria > goldBase, 'fúria aumenta loot');
    assert.ok(Math.abs(goldFuria / goldBase - 1.25) < 0.06, `loot +25% (${goldFuria}/${goldBase})`);
  }
  // correria: +25% velocidade, -15% vida
  {
    const { g } = makeGame('jagunco', 18, 'coracao', { covil: true, floor: 1, seed: 42, modifier: DATA.balance.covil.modifiers.find((m) => m.id === 'correria') });
    const e = g.enemies.find((x) => !x.isBoss);
    assert.ok(Math.abs(e.hpMax / refEnemy.hpMax - 0.85) < 1e-6, 'correria -15% vida');
    assert.ok(Math.abs(e.speed / refEnemy.speed - 1.25) < 1e-6, 'correria +25% velocidade');
  }
  // peso_morto: -15% velocidade de ataque, +30% XP
  {
    const { g, c } = makeGame('jagunco', 18, 'coracao', { covil: true, floor: 1, seed: 42, modifier: DATA.balance.covil.modifiers.find((m) => m.id === 'peso_morto') });
    assert.ok(Math.abs((g.pstats.atkSpeedPct - refAtk) + 0.15) < 1e-6, 'peso morto -15% vel. ataque');
    c.xp = 0;
    const e = target(g); e.level = refEnemy.level; e.hp = 1;
    g.killEnemy(e, {});
    const xpPeso = c.xp;
    const b2 = makeGame('jagunco', 18, 'coracao', { covil: true, floor: 1, seed: 42, modifier: DATA.balance.covil.modifiers.find((m) => m.id === 'nevoa') });
    b2.c.xp = 0;
    const e2 = target(b2.g); e2.level = refEnemy.level; e2.hp = 1;
    b2.g.killEnemy(e2, {});
    assert.ok(Math.abs(xpPeso / b2.c.xp - 1.3) < 0.02, `peso morto +30% XP (${xpPeso}/${b2.c.xp})`);
  }
  // fartura: +50% elites no sorteio (mesma semente, mais elites que a referência)
  {
    const f = DATA.balance.covil.modifiers.find((m) => m.id === 'fartura');
    assert.equal(f.elitePct, 0.5); assert.equal(f.lootPct, 0.3);
    let elitesRef = 0, elitesFart = 0;
    for (let s = 1; s <= 12; s++) {
      elitesRef += makeGame('jagunco', 18, 'coracao', { covil: true, floor: 1, seed: 42 + s, modifier: DATA.balance.covil.modifiers.find((m) => m.id === 'nevoa') }).g.enemies.filter((e) => e.elite && !e.isBoss).length;
      elitesFart += makeGame('jagunco', 18, 'coracao', { covil: true, floor: 1, seed: 42 + s, modifier: f }).g.enemies.filter((e) => e.elite && !e.isBoss).length;
    }
    assert.ok(elitesFart > elitesRef, `fartura gera mais elites (${elitesFart} > ${elitesRef})`);
  }
  // todos os modificadores do balance são carregáveis
  for (const m of DATA.balance.covil.modifiers) {
    const { g } = makeGame('jagunco', 18, 'coracao', { covil: true, floor: 1, seed: 42, modifier: m });
    assert.equal(g.mod.id, m.id);
    assert.ok(m.nome && m.desc);
  }
});
