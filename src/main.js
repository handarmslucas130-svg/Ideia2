// Ponto de entrada: liga Game, Renderer, AudioSys, UI, save e entrada (teclado/mouse).
import { DATA } from './core/data.js';
import { Game } from './game.js';
import { Renderer, screenToWorld } from './render/renderer.js';
import { AudioSys } from './audio/audio.js';
import { UI, keyLabel } from './ui/ui.js';
import { openInventory } from './ui/items.js';
import * as CH from './progression/character.js';
import { loadSave, persistSave, resetSave, exportSave, importSave } from './save/save.js';

class App {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new Renderer(this.canvas);
    this.game = new Game();
    this.audio = new AudioSys();
    this.save = loadSave();
    this.ui = new UI(this);
    this.keys = new Set();
    this.mouse = { sx: 0, sy: 0, wx: 0, wy: 0, down: false, rightDown: false };
    this.blurred = false;
    this.raf = 0;
    this.bindInput();
    window.addEventListener('resize', () => this.renderer.resize());
    this.applySettings();
    this.ui.showOpening();
    this.last = performance.now();
    const loop = (t) => { this.raf = requestAnimationFrame(loop); this.tick(t); };
    this.raf = requestAnimationFrame(loop);
  }

  // ---------- utilidades ----------
  get char() { return this.game.char; }

  toast(msg, kind = 'info', ms = 3200) { this.ui.toast(msg, kind, ms); }

  covilUnlockedFor(c) { return !!(c && (c.chefes || {}).mula_sem_cabeca); }

  persist() {
    try { persistSave(this.save); } catch (e) { console.error('Falha ao salvar', e); }
  }

  commit() {
    const g = this.game;
    if (!g.char) return;
    g.recalc();
    if (g.mode === 'city' && g.char.hp != null) g.char.hp = Math.min(g.char.hp, g.pstats.hpMax);
    this.persist();
    if (this.ui.screen === 'city') this.ui.showCity();
    else if (this.ui.screen === 'game') this.ui.updateHUD(0, true);
  }

  applySettings() {
    const s = this.save.settings;
    this.renderer.settings = s;
    this.audio.setVolumes({ music: s.music, sfx: s.sfx, amb: s.amb });
    this.audio.setMuted(!!(s.muteOnBlur && this.blurred));
    document.documentElement.style.fontSize = (16 * (s.fontSize || 100) / 100) + 'px';
    if (document.body) document.body.classList.toggle('cb', !!s.colorblind);
    const hud = this.ui.hud && this.ui.hud.hud;
    if (hud) {
      hud.classList.toggle('reduce-shake', !!s.reduceShake);
      hud.classList.toggle('reduce-flash', !!s.reduceFlashes);
    }
  }

  exportSave() { this.persist(); return exportSave(this.save); }

  importSave(text) {
    try {
      const v = importSave(text);
      this.save = v;
      this.game.save = v;
      this.applySettings();
      this.persist();
      this.ui.showMenu();
      return { ok: true, msg: 'Save importado com sucesso.' };
    } catch (e) { return { ok: false, msg: 'Não foi possível importar: ' + (e && e.message ? e.message : 'código inválido') }; }
  }

  resetAll() {
    this.save = resetSave();
    this.game = new Game();
    this.applySettings();
    this.ui.clearOverlays();
    this.ui.showMenu();
  }

  // ---------- fluxo ----------
  onStart() {
    this.audio.init();
    this.ui.showMenu();
  }

  toMenu() {
    this.game.paused = true;
    if (this.game.char && this.game.mode === 'dungeon' && !this.game.isCovil && this.game.player) this.game.char.hp = this.game.player.hp;
    this.persist();
    this.ui.clearOverlays();
    this.keys.clear();
    this.ui.showMenu();
  }

  continueSlot(idx) {
    const c = this.save.slots[idx];
    if (!c) return;
    this.audio.init();
    this.game.bind(c, this.save, idx);
    if (this.save.covil && this.game.covilUnlocked()) { this.resumeCovil(); return; }
    this.processEvents();
  }

  newGame(slotIdx, data) {
    this.audio.init();
    this.audio.play('click');
    const c = CH.createCharacter(data);
    this.save.slots[slotIdx] = c;
    this.save.meta.lastClass = c.classe;
    this.save.meta.lastDifficulty = c.dificuldade;
    this.game.save = this.save;
    this.game.bind(c, this.save, slotIdx);
    this.processEvents();
    this.ui.toast(`Bem-vindo, ${c.nome}. Fale com o povo da vila e siga pelo Portal.`, 'info', 4500);
  }

  openCovilSelect(idx) {
    const c = this.save.slots[idx];
    if (!c || !this.covilUnlockedFor(c)) return;
    this.audio.init();
    this.game.save = this.save;
    this.game.char = c; this.game.slotIdx = idx;
    this.ui.clearOverlays();
    this.ui.showCity();
  }

  newCovil(floor) {
    const g = this.game;
    if (!g.covilUnlocked()) { this.ui.toast('Derrote a Mula-sem-Cabeça para abrir o Covil.', 'warn'); return; }
    this.audio.init();
    if (!g.startCovil(floor)) { this.ui.toast('Não foi possível abrir o Covil.', 'warn'); return; }
    this.processEvents();
  }

  resumeCovil() {
    const g = this.game, cv = this.save.covil;
    if (!cv || !cv.personagem) return;
    this.audio.init();
    g.save = this.save;
    g.covilCampanha = this.save.slots[g.slotIdx] || g.char;
    g.char = cv.personagem;
    g.enterArea('coracao', { covil: true, floor: cv.andar, modifier: cv.modificador, seed: ((Date.now() & 0x7fffffff) ^ (cv.andar * 7919)) >>> 0 });
    cv.personagem = structuredClone(g.char); cv.modificador = g.modificador;
    this.processEvents();
    this.ui.toast(`Covil Eterno retomado — andar ${cv.andar}.`, 'info');
  }

  travel(areaId) {
    this.game.enterArea(areaId);
    this.processEvents();
  }

  abandon() {
    const g = this.game;
    if (g.mode !== 'dungeon') { this.toMenu(); return; }
    if (g.isCovil) { g.finishCovil(false); this.ui.toast('Você abandonou o Covil. O que levou ficou com ele.', 'warn', 4000); return; }
    g.char.hp = null;
    g.enterCity();
    this.processEvents();
  }

  castSlot(slot) { if (this.ui.screen === 'game' && !this.ui.overlays.length) this.game.cmdSkill(slot); }
  dodge() { if (this.ui.screen === 'game' && !this.ui.overlays.length) this.game.cmdDodge(); }
  drink() { if (this.ui.screen === 'game' && !this.ui.overlays.length) this.game.cmdPotion(); }

  // ---------- eventos ----------
  processEvents() {
    const g = this.game, ui = this.ui;
    const evs = g.drainEvents();
    for (const ev of evs) {
      switch (ev.type) {
        case 'sound': this.audio.play(ev.id); break;
        case 'save': this.persist(); break;
        case 'city':
          this.keys.clear();
          ui.clearOverlays();
          if (g.isCovil) break;
          ui.showCity();
          break;
        case 'area':
          this.keys.clear();
          ui.clearOverlays();
          ui.showGame();
          break;
        case 'respawn':
          ui.toast('Você acordou no descanso da área, com parte da vida e algumas Cinzas a menos.', 'warn', 4200);
          break;
        default: ui.handleEvent(ev);
      }
    }
    return evs;
  }

  updateMusic(dt) {
    const ui = this.ui, g = this.game;
    let name = 'menu';
    if (ui.screen === 'game') {
      const boss = g.enemies.some((e) => e.isBoss && !e.dead && (e.awake || e.hp < e.hpMax));
      name = boss ? 'boss' : ((g.area && g.area.music) || 'vila_seca');
    } else if (ui.screen === 'city') name = 'cidade';
    if (name !== this.musicName) { this.musicName = name; this.audio.setMusic(name); }
    // camada de percussão: Covil proporcional ao andar; chefe com tambor fixo
    let layer = 0;
    if (ui.screen === 'game') {
      if (name === 'boss') layer = 0.75;
      else if (g.isCovil) layer = Math.max(0.1, Math.min(1, (g.floor || 1) / 10));
    }
    this.audio.setLayer(layer);
    if (this.audio.ready) this.audio.update(dt);
  }

  // ---------- laço principal ----------
  tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const ui = this.ui, g = this.game;
    if ((ui.screen === 'game' || ui.screen === 'city') && g.char) {
      if (ui.screen === 'game' && g.player) {
        g.paused = ui.overlays.length > 0 || this.blurred;
        g.update(dt);
      }
      this.processEvents();
      if (ui.screen === 'game' && g.player) {
        ui.syncChoice();
        ui.updateHUD(dt);
        this.renderer.draw(g, dt);
      }
    }
    this.updateMusic(dt);
  }

  // ---------- entrada ----------
  worldMouse(e) {
    const r = this.canvas.getBoundingClientRect();
    this.mouse.sx = e.clientX - r.left; this.mouse.sy = e.clientY - r.top;
    const w = screenToWorld(this.renderer, this.mouse.sx, this.mouse.sy);
    this.mouse.wx = w.x; this.mouse.wy = w.y;
  }

  overUi(e) {
    return !!(e.target && e.target.closest && e.target.closest('.hud, .panel, .modal-back, button, input, textarea, select, #overlay-root'));
  }

  bindInput() {
    const ui = this.ui, g = this.game;
    // som de clique em botões, cartões de serviço e escolhas
    document.addEventListener('click', (e) => {
      const t = e.target && e.target.closest ? e.target.closest('button, .svc-card, .card.pick') : null;
      if (t && !t.classList.contains('disabled') && !t.disabled) this.audio.play('click');
    }, true);
    window.addEventListener('keydown', (e) => {
      if (ui.captureKey(e)) return;
      if (e.key === 'Tab') { e.preventDefault(); const top = ui.overlays[ui.overlays.length - 1]; if (ui.screen === 'game' && (!ui.overlays.length || (top && top.kind === 'map'))) ui.toggleMap(); return; }
      if (e.key === 'Escape') { if (ui.handleEscape()) { e.preventDefault(); } return; }
      const k = e.key === ' ' ? 'Space' : e.key;
      const kl = String(k).toLowerCase();
      // morte: Espaço renasce
      if (ui.screen === 'game' && g.player && g.player.dead && !ui.overlays.length) {
        if (e.code === 'Space' || kl === 'space') { e.preventDefault(); g.respawn(); return; }
      }
      if (e.repeat) { if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(kl)) this.keys.add(kl); return; }
      this.keys.add(kl);
      const km = this.save.settings.keymap;
      const match = (action) => km[action] && String(km[action]).toLowerCase() === kl;
      if (ui.screen === 'game' && !ui.overlays.length) {
        if (match('h1')) return this.castSlot('h1');
        if (match('h2')) return this.castSlot('h2');
        if (match('h3')) return this.castSlot('h3');
        if (match('h4')) return this.castSlot('h4');
        if (match('potion')) return this.drink();
        if (match('dodge')) { e.preventDefault(); return this.dodge(); }
        if (match('interact')) { g.interactNearest(); return; }
      }
      if (ui.screen === 'game' || ui.screen === 'city') {
        if (match('inv') && !ui.overlays.length) { openInventory(this, 'bag'); return; }
        if (match('char') && !ui.overlays.length) { openInventory(this, 'equip'); return; }
        if (match('map') && !ui.overlays.length) { if (ui.screen === 'game') ui.toggleMap(); return; }
        if (match('pause') && !ui.overlays.length) { ui.openPause(); return; }
      }
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key === ' ' ? 'Space' : e.key;
      this.keys.delete(String(k).toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear(); this.blurred = true; this.releaseMouse();
      this.applySettings();
      if (ui.screen === 'game' && g.player && !g.player.dead && !ui.overlays.length && g.mode === 'dungeon') ui.openPause();
    });
    window.addEventListener('focus', () => { this.blurred = false; this.applySettings(); });

    const cv = this.canvas;
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('mousemove', (e) => { this.worldMouse(e); if (ui.screen === 'game' && g.player) g.setAim(this.mouse.wx, this.mouse.wy); });
    cv.addEventListener('mousedown', (e) => {
      this.worldMouse(e);
      if (ui.screen !== 'game' || ui.overlays.length || !g.player) return;
      if (g.player.dead) { if (e.button === 0) g.respawn(); return; }
      g.setAim(this.mouse.wx, this.mouse.wy);
      if (e.button === 0) { this.mouse.down = true; g.cmdBasic(this.mouse.wx, this.mouse.wy, this.save.settings.holdToAttack !== false); }
      else if (e.button === 2) { g.cmdSkill('h1'); }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) { this.mouse.down = false; if (ui.screen === 'game') g.releaseBasic(); }
    });
    // solta o ataque ao sair do canvas
    cv.addEventListener('mouseleave', () => { if (ui.screen === 'game') { g.releaseBasic(); this.mouse.down = false; } });

    // clique no cenário DOM: pickup/objetos pelo HUD não passam pelo canvas
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.keys.clear(); g.releaseBasic(); if (ui.screen === 'game' && g.player && !g.player.dead && !ui.overlays.length && g.mode === 'dungeon') ui.openPause(); }
    });
  }

  releaseMouse() { this.mouse.down = false; if (this.game && this.game.player) this.game.releaseBasic(); }
}

// ---------- inicialização ----------
function boot() {
  try {
    window.__app = new App();
  } catch (err) {
    console.error(err);
    const b = document.getElementById('boot');
    if (b) { b.classList.add('show'); b.innerHTML = '<h1>Cinzas do Sertão</h1><p>Não foi possível iniciar o jogo neste navegador.</p><pre style="white-space:pre-wrap;font-size:12px;opacity:.7"></pre>'; b.querySelector('pre').textContent = String(err && err.stack || err); }
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
