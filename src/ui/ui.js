// Interface completa: abertura, menu, criação de personagem, cidade (DOM), HUD, modais e ajustes.
import { DATA } from '../core/data.js';
import { el, clear, icon, modal, fmtTime, RARITY_COLOR, RARITY_NAME, rarityLabel } from './dom.js';
import { openInventory } from './items.js';
import { openFerreiro, openBoticario, openBenzedeira, openPortal, openLore, openLegendaryPick } from './shop.js';
import * as CH from '../progression/character.js';
import * as EC from '../progression/economy.js';

const KEY_LABEL = { Space: 'Espaço', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Shift: 'Shift', Control: 'Ctrl', Enter: 'Enter' };
export function keyLabel(k) { return KEY_LABEL[k] || (k && k.length === 1 ? k.toUpperCase() : k); }

const KEY_ACTIONS = [
  ['h1', 'Habilidade 1'], ['h2', 'Habilidade 2'], ['h3', 'Habilidade 3'], ['h4', 'Habilidade 4'],
  ['potion', 'Poção'], ['dodge', 'Esquiva'], ['interact', 'Interagir'], ['inv', 'Inventário'], ['char', 'Personagem'], ['map', 'Mapa'], ['pause', 'Pausa'],
];

const CLASS_INTRO_BTN = { jagunco: 'machete', cacador: 'crossbow', rezadeira: 'holy-symbol' };

export class UI {
  constructor(app) {
    this.app = app;
    this.root = document.getElementById('ui-root') || document.body;
    this.overlayRoot = el('div', { id: 'overlay-root' });
    this.toastRoot = el('div', { id: 'toast-root' });
    document.body.appendChild(this.overlayRoot);
    document.body.appendChild(this.toastRoot);
    this.overlays = [];
    this.screen = 'none';
    this.hud = null;
    this.hudAcc = 0;
    this.miniAcc = 0;
    this.capturingKey = null;
    this.choiceOpen = null;
    this.noteOpen = false;
    this.hoverEnemy = null;
    this.miniCtx = null;
  }

  // ---------- overlays ----------
  pushOverlay(node, onClose = null, opts = {}) {
    this.overlays.push({ node, onClose, locked: !!opts.locked });
    this.overlayRoot.appendChild(node);
    return node;
  }
  popOverlay() {
    const o = this.overlays.pop();
    if (!o) return false;
    o.node.remove();
    if (o.onClose) { try { o.onClose(); } catch (e) { console.error(e); } }
    return true;
  }
  clearOverlays() { while (this.overlays.length) this.popOverlay(); }

  toast(msg, kind = 'info', ms = 3200) {
    const t = el('div', { class: 'toast ' + kind, text: msg });
    this.toastRoot.appendChild(t);
    while (this.toastRoot.children.length > 5) this.toastRoot.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, ms);
  }

  // ---------- telas ----------
  setScreen(name) { this.screen = name; this.root.className = 'screen-' + name; document.body.dataset.screen = name; clear(this.root); if (name !== 'game') this.hud = null; }

  showOpening() {
    this.setScreen('opening');
    this.root.appendChild(el('div', { class: 'opening' },
      el('div', { class: 'title-wrap' },
        el('img', { class: 'ui-brasao', src: 'assets/img/ui_brasao.png', alt: '' }),
        el('div', { class: 'game-title', text: 'CINZAS DO SERTÃO' }),
        el('img', { class: 'ui-ornato', src: 'assets/img/ui_ornato.png', alt: '' }),
        el('div', { class: 'game-sub', text: 'Um conto de cordel sombrio' })),
      el('div', { class: 'aviso panel' },
        el('h3', {}, 'Aviso — 16+'),
        el('p', { text: DATA.texts.aviso }),
        el('p', { class: 'hint', text: 'Jogo de navegador, um jogador, teclado e mouse.' })),
      el('button', { class: 'btn primary big start-btn', onclick: () => this.app.onStart() }, 'Clique para começar')));
  }

  showMenu() {
    this.setScreen('menu');
    const app = this.app;
    const hasAny = app.save.slots.some(Boolean);
    const hasCovil = app.save.slots.some((c) => c && app.covilUnlockedFor(c));
    this.root.appendChild(el('div', { class: 'menu' },
      el('div', { class: 'title-wrap' },
        el('img', { class: 'ui-brasao', src: 'assets/img/ui_brasao.png', alt: '' }),
        el('div', { class: 'game-title', text: 'CINZAS DO SERTÃO' }),
        el('img', { class: 'ui-ornato', src: 'assets/img/ui_ornato.png', alt: '' }),
        el('div', { class: 'game-sub', text: 'Um conto de cordel sombrio' })),
      el('div', { class: 'menu-btns' },
        el('button', { class: 'btn primary big' + (hasAny ? '' : ' disabled'), onclick: () => hasAny && this.showSlots('continue') }, 'Continuar'),
        el('button', { class: 'btn big', onclick: () => this.showSlots('new') }, 'Novo jogo'),
        el('button', { class: 'btn big' + (hasCovil ? '' : ' disabled'), title: hasCovil ? '' : 'Derrote a Mula-sem-Cabeça e desbloqueie o Covil', onclick: () => hasCovil && this.showCovilSlots() }, 'Covil Eterno'),
        el('button', { class: 'btn', onclick: () => this.showCredits() }, 'Créditos'),
        el('button', { class: 'btn', onclick: () => this.openSettings() }, 'Ajustes'),
        el('button', { class: 'btn', onclick: () => { try { window.close(); } catch (e) { /* ignora */ } this.toast('O navegador bloqueou fechar a aba. Feche a aba ou a janela manualmente.', 'info', 4000); } }, 'Sair')),
      el('div', { class: 'menu-foot', text: 'v1.0 · Jogue com teclado e mouse · 16+' })));
  }

  slotCard(c, idx, onPick, extra) {
    if (!c) {
      return el('button', { class: 'slot-card empty', onclick: () => onPick(idx, null) },
        el('div', { class: 'slot-num', text: `Espaço ${idx + 1}` }), el('div', { class: 'slot-empty', text: 'Vazio — criar personagem' }));
    }
    const cl = DATA.classById[c.classe];
    return el('div', { class: 'slot-card' + (extra && extra.highlight ? ' hl' : '') },
      el('div', { class: 'slot-ico' }, el('img', { class: 'slot-portrait', src: 'assets/img/retrato_' + c.classe + '.png', alt: '' })),
      el('div', { class: 'slot-info' },
        el('div', { class: 'slot-name', text: c.nome }),
        el('div', { class: 'slot-sub', text: `${cl.nome} · Nível ${c.nivel} · ${DATA.balance.difficulty[c.dificuldade].nome}` }),
        el('div', { class: 'slot-sub', text: `Chefes: ${Object.keys(c.chefes || {}).length}/4 · Covil: andar ${c.covilMelhor || 0} · Tempo: ${fmtTime(c.stats && c.stats.tempo)}` })),
      el('div', { class: 'slot-btns' },
        el('button', { class: 'btn primary', onclick: () => onPick(idx, 'play') }, 'Jogar'),
        extra && extra.showNew ? el('button', { class: 'btn small', onclick: () => onPick(idx, 'replace') }, 'Novo jogo') : null));
  }

  showSlots(mode) {
    this.setScreen('slots');
    const app = this.app;
    const back = () => this.showMenu();
    clear(this.root).appendChild(el('div', { class: 'slots' },
      el('h2', { text: mode === 'new' ? 'Novo jogo — escolha um espaço' : 'Continuar' }),
      el('div', { class: 'slot-list' }, [0, 1, 2].map((i) => this.slotCard(app.save.slots[i], i, (idx, act) => {
        if (act === 'play') return app.continueSlot(idx);
        if (act === 'replace') { if (window.confirm('Substituir o personagem deste espaço por um novo? O progresso antigo será perdido.')) this.showCreate(idx); return; }
        this.showCreate(idx);
      }, { showNew: mode === 'continue' }))),
      el('button', { class: 'btn', onclick: back }, 'Voltar')));
  }

  showCovilSlots() {
    this.setScreen('slots');
    const app = this.app;
    clear(this.root).appendChild(el('div', { class: 'slots' },
      el('h2', { text: 'Covil Eterno — escolha o personagem' }),
      el('p', { class: 'hint center', text: 'Masmorra infinita de 10 andares com modificadores. Só o que sair vivo permanece.' }),
      el('div', { class: 'slot-list' }, app.save.slots.map((c, i) => c && app.covilUnlockedFor(c) ? this.slotCard(c, i, (idx) => app.openCovilSelect(idx)) : null)),
      el('button', { class: 'btn', onclick: () => this.showMenu() }, 'Voltar')));
  }

  showCreate(slotIdx) {
    this.setScreen('create');
    const app = this.app;
    const names = ['Zé Coragem', 'Cida Rasteira', 'Capitão Bento', 'Rita do Fogo', 'Tonho Valente', 'Dona Luzia', 'Joca Faro', 'Nena Braba'];
    const st = { nome: names[Math.floor(Math.random() * names.length)], classe: app.save.meta.lastClass || 'jagunco', dificuldade: app.save.meta.lastDifficulty || 'vaqueiro' };
    let lastFocus = null;
    const render = () => {
      const cl = DATA.classById[st.classe];
      const box = el('div', { class: 'create' },
        el('h2', { text: `Novo personagem — espaço ${slotIdx + 1}` }),
        el('label', { class: 'field' }, el('span', {}, 'Nome'), el('input', { type: 'text', maxlength: '18', value: st.nome, placeholder: 'Até 18 letras', oninput: (e) => { st.nome = e.target.value; } })),
        el('div', { class: 'sec-title', text: 'Classe' }),
        el('div', { class: 'class-row' }, DATA.classes.classes.map((c) => el('button', { class: 'card pick' + (st.classe === c.id ? ' sel' : ''), onclick: () => { st.classe = c.id; render(); } },
          el('div', { class: 'card-ico' }, icon(CLASS_INTRO_BTN[c.id])),
          el('b', { text: c.nome }),
          el('span', { class: 'hint', text: `Recurso: ${c.resource.nome}` }),
          el('span', { class: 'hint', text: `Arma: ${(DATA.items.bases.arma[c.id] || {}).nome || c.arma}` })))),
        el('div', { class: 'class-detail panel' },
          el('img', { class: 'class-portrait', src: 'assets/img/retrato_' + st.classe + '.png', alt: 'Retrato de ' + cl.nome }),
          el('p', {}, el('b', {}, 'Origem: '), cl.origem),
          ...cl.abertura.map((p) => el('p', { class: 'hint', text: p })),
          el('div', { class: 'skills-line' }, cl.skills.map((s) => el('span', { class: 'chip' }, icon(s.icon), ` ${s.nome}`)))),
        el('div', { class: 'sec-title', text: 'Dificuldade' }),
        el('div', { class: 'diff-row' }, Object.entries(DATA.balance.difficulty).map(([id, d]) => el('button', { class: 'card pick small' + (st.dificuldade === id ? ' sel' : ''), onclick: () => { st.dificuldade = id; render(); } },
          el('b', { text: d.nome }), el('span', { class: 'hint', text: d.desc })))),
        el('div', { class: 'row-btns' },
          el('button', { class: 'btn primary big', onclick: () => {
            const nome = st.nome.trim() || names[0];
            app.newGame(slotIdx, { nome, classe: st.classe, dificuldade: st.dificuldade });
          } }, 'Começar'),
          el('button', { class: 'btn', onclick: () => this.showSlots('new') }, 'Voltar')));
      clear(this.root).appendChild(box);
      const inp = box.querySelector('input'); if (inp) lastFocus = inp;
    };
    render();
    if (lastFocus) lastFocus.focus();
  }

  // ---------- cidade ----------
  showCity() {
    this.setScreen('city');
    const app = this.app, g = app.game, c = g.char;
    const svc = [
      ['Ferreiro', 'Seu Brandino — melhorias, armas e a Dívida do Velho', 'anvil-impact', () => openFerreiro(app)],
      ['Boticário', 'Bento — poções de vida', 'round-bottom-flask', () => openBoticario(app)],
      ['Benzedeira', 'Dona Santinha — talentos e o Covil Eterno', 'candle-light', () => openBenzedeira(app)],
      ['Descansar', 'Recupera toda a vida e o cinto de poções', 'campfire', () => { EC.healFull(c); EC.refillPotions(c); app.audio.play('heal'); app.commit(); this.toast('Você descansou: vida cheia e cinto de poções completo.', 'info'); this.showCity(); }],
      ['Portal do Sertão', 'Viajar para as áreas além da vila', 'portal', () => openPortal(app)],
      ['Bilhetes', `Textos achados pelo caminho (${(app.save.meta.notes || []).length}/${DATA.texts.notas.length})`, 'scroll-unfurled', () => openLore(app)],
    ];
    const node = el('div', { class: 'city' },
      el('header', { class: 'city-top' },
        el('div', {}, el('div', { class: 'city-name', text: DATA.texts.cidade.nome }), el('div', { class: 'hint', text: DATA.texts.cidade.sub })),
        el('div', { class: 'city-char' },
          el('span', {}, `${c.nome} · ${DATA.classById[c.classe].nome} · Nível ${c.nivel}`),
          el('span', { class: 'coin' }, icon('two-coins'), ` ${c.cinzas} Cinzas`),
          el('span', {}, icon('round-bottom-flask'), ` ${c.pocoes}/${DATA.balance.potion.charges}`)),
        el('div', { class: 'city-actions' },
          el('button', { class: 'btn small', onclick: () => openInventory(app, 'equip') }, 'Personagem (C)'),
          el('button', { class: 'btn small', onclick: () => openInventory(app, 'bag') }, 'Mochila (I)'),
          el('button', { class: 'btn small', onclick: () => openInventory(app, 'talents') }, `Talentos${CH.freeTalentPoints(c) ? ` (${CH.freeTalentPoints(c)})` : ''}`),
          el('button', { class: 'btn small', onclick: () => this.openSettings() }, 'Ajustes'),
          el('button', { class: 'btn small', onclick: () => this.showMenu() }, 'Menu'))),
      el('div', { class: 'city-grid' }, svc.map(([nome, desc, ic, fn]) => el('button', { class: 'svc-card', onclick: fn },
        el('div', { class: 'svc-ico' }, icon(ic)), el('b', { text: nome }), el('span', { class: 'hint', text: desc })))),
      el('div', { class: 'city-foot', text: 'A vila é segura. Entre no Portal para caçar, ganhar experiência e enfrentar os chefes.' }));
    clear(this.root).appendChild(el('div', { class: 'city-wrap' }, node));
    if (!app.save.meta.tutorialSeen) {
      app.save.meta.tutorialSeen = true; app.persist();
      this.pushOverlay(modal({ title: 'Bem-vindo ao sertão', wide: true, closeLabel: 'Entendi', onClose: () => this.popOverlay(),
        body: [el('p', { text: DATA.texts.tutorial }), el('div', { class: 'row-btns' }, el('button', { class: 'btn primary', onclick: () => this.popOverlay() }, 'Entendi'))] }));
    }
  }

  // ---------- HUD e jogo ----------
  showGame() {
    this.setScreen('game');
    const app = this.app, g = app.game, c = g.char, cl = DATA.classById[c.classe];
    const km = app.save.settings.keymap;
    const skills = CH.classSkills(c.classe);
    const mkOrb = (cls) => el('div', { class: 'orb ' + cls }, el('div', { class: 'orb-fill' }), el('div', { class: 'orb-rim' }), el('div', { class: 'orb-txt' }), el('div', { class: 'orb-name' }));
    const lifeOrb = mkOrb('life'), resOrb = mkOrb('res');
    const potRow = el('div', { class: 'pot-row' });
    const skillBtns = [];
    const basicBtn = el('div', { class: 'skill basic', title: cl.basic.nome },
      el('div', { class: 'skill-ico' }, icon(cl.basic.icon)), el('span', { class: 'skill-key', text: 'Clique' }), el('div', { class: 'skill-cd' }), el('div', { class: 'skill-cdtxt' }), el('div', { class: 'skill-name', text: cl.basic.nome }));
    const bar = el('div', { class: 'skillbar' }, basicBtn);
    skills.forEach((s, i) => {
      const key = ['h1', 'h2', 'h3', 'h4'][i];
      const b = el('div', { class: 'skill', title: s.nome, onclick: () => app.castSlot(key) },
        el('div', { class: 'skill-ico' }, icon(s.icon)), el('span', { class: 'skill-key', text: keyLabel(km[key]) }), el('div', { class: 'skill-cd' }), el('div', { class: 'skill-cdtxt' }), el('div', { class: 'skill-name', text: s.nome }), el('div', { class: 'skill-lock' }));
      skillBtns.push({ el: b, def: s, key });
      bar.appendChild(b);
    });
    const dodgeBtn = el('div', { class: 'skill small extra', onclick: () => app.dodge() },
      el('div', { class: 'skill-ico' }, icon('boot-kick')), el('span', { class: 'skill-key', text: keyLabel(km.dodge) }), el('div', { class: 'skill-cd' }), el('div', { class: 'skill-name', text: 'Esquiva' }), el('div', { class: 'dodge-pips' }));
    const potBtn = el('div', { class: 'skill small extra', onclick: () => app.drink() },
      el('div', { class: 'skill-ico' }, icon('round-bottom-flask')), el('span', { class: 'skill-key', text: keyLabel(km.potion) }), el('div', { class: 'skill-name', text: 'Poção' }));
    bar.appendChild(dodgeBtn); bar.appendChild(potBtn);

    const xpFill = el('div', { class: 'xp-fill' });
    const topLeft = el('div', { class: 'hud-topleft' },
      el('div', { class: 'portrait panel' }, el('img', { class: 'p-portrait', src: 'assets/img/retrato_' + c.classe + '.png', alt: '' }), el('div', { class: 'portrait-txt' }, el('b', { class: 'p-name', text: c.nome }), el('span', { class: 'p-lvl', text: `Nível ${c.nivel}` }))),
      el('div', { class: 'xpbar' }, xpFill, el('span', { class: 'xp-txt' })));
    const topRight = el('div', { class: 'hud-topright' },
      el('div', { class: 'area-line' }, el('span', { class: 'area-name' }), el('span', { class: 'area-floor' })),
      el('div', { class: 'coin panel' }, icon('two-coins'), el('span', { class: 'coin-txt' }), el('span', { class: 'bag-txt' })),
      el('div', { class: 'minimap panel' }, el('canvas', { width: 172, height: 172 }), el('div', { class: 'mini-hint', text: keyLabel(km.map) + ' — mapa' })));
    const objBox = el('div', { class: 'objectives panel' });
    const targetBox = el('div', { class: 'target panel' });
    const orbBox = el('div', { class: 'orb-wrap' }, lifeOrb, el('div', { class: 'center-col' }, potRow, bar), resOrb);
    const btns = el('div', { class: 'hud-btns' },
      el('button', { class: 'hbtn', title: 'Inventário', onclick: () => openInventory(app, 'bag') }, icon('knapsack'), el('kbd', {}, keyLabel(km.inv))),
      el('button', { class: 'hbtn', title: 'Personagem', onclick: () => openInventory(app, 'equip') }, icon('breastplate'), el('kbd', {}, keyLabel(km.char))),
      el('button', { class: 'hbtn', title: 'Mapa', onclick: () => this.toggleMap() }, icon('treasure-map'), el('kbd', {}, keyLabel(km.map))),
      el('button', { class: 'hbtn', title: 'Pausa', onclick: () => this.openPause() }, el('span', { class: 'pause-ico', text: '⏸' }), el('kbd', {}, 'Esc')));
    const bossWarn = el('div', { class: 'boss-warn', role: 'status', 'aria-live': 'assertive' });
    const hud = el('div', { class: 'hud' }, topLeft, topRight, objBox, targetBox, btns, orbBox, bossWarn, el('div', { class: 'hud-hints', text: `Clique esq.: mover/atacar · Clique dir.: habilidade 1 · ${keyLabel(km.interact)}: interagir` }));
    this.root.appendChild(hud);
    this.hud = {
      hud, lifeOrb, resOrb, potRow, skillBtns, basicBtn, dodgeBtn, potBtn, xpFill, topLeft, topRight, objBox, targetBox,
      miniCanvas: topRight.querySelector('canvas'),
      miniCtx: topRight.querySelector('canvas').getContext('2d'),
      pName: hud.querySelector('.p-name'), pLvl: hud.querySelector('.p-lvl'), xpTxt: hud.querySelector('.xp-txt'),
      areaName: hud.querySelector('.area-name'), areaFloor: hud.querySelector('.area-floor'), coinTxt: hud.querySelector('.coin-txt'), bagTxt: hud.querySelector('.bag-txt'),
      bossWarn, hintKey: km.interact,
    };
    this._warnSeen = new WeakSet(); this._warnT = null;
    this.choiceOpen = null; this.noteOpen = false;
    const st = app.save.settings;
    this.hud.hud.classList.toggle('no-shake', !!st.reduceShake);
    this.updateHUD(0, true);
  }

  updateHUD(dt, force = false) {
    const h = this.hud; if (!h) return;
    this.hudAcc += dt; this.miniAcc += dt;
    if (!force && this.hudAcc < 0.08) return;
    this.hudAcc = 0;
    const g = this.app.game, c = g.char, p = g.player;
    if (!p || !g.dungeon && g.mode !== 'dungeon') return;
    const st = g.pstats;
    // aviso antes de ataque forte de chefe: faixa na HUD + som (o clarão do impacto vem depois)
    for (const s of g.strikes) {
      if (s.boss && s.label && s.dmg > 0 && !this._warnSeen.has(s)) {
        this._warnSeen.add(s);
        h.bossWarn.textContent = `⚠ ${s.label} — ataque forte!`;
        h.bossWarn.classList.add('show');
        if (this._warnT) clearTimeout(this._warnT);
        this._warnT = setTimeout(() => h.bossWarn.classList.remove('show'), Math.max(500, (s.delay || 0.9) * 1000));
        this.app.audio.play('warn');
      }
    }
    // orbes
    const hpPct = Math.max(0, Math.min(1, p.hp / st.hpMax));
    h.lifeOrb.querySelector('.orb-fill').style.height = (hpPct * 100) + '%';
    h.lifeOrb.querySelector('.orb-txt').textContent = `${Math.max(0, Math.ceil(p.hp))} / ${st.hpMax}`;
    h.lifeOrb.querySelector('.orb-name').textContent = 'Vida';
    h.lifeOrb.classList.toggle('low', hpPct < 0.3);
    const rPct = Math.max(0, Math.min(1, p.res / st.resourceMax));
    const cl = DATA.classById[c.classe];
    const rf = h.resOrb.querySelector('.orb-fill');
    rf.style.height = (rPct * 100) + '%'; rf.style.background = `linear-gradient(to top, ${cl.resource.cor}, ${cl.resource.cor}88)`;
    h.resOrb.querySelector('.orb-txt').textContent = `${Math.floor(p.res)} / ${Math.round(st.resourceMax)}`;
    h.resOrb.querySelector('.orb-name').textContent = cl.resource.nome;
    // potions
    const maxP = DATA.balance.potion.charges;
    if (h._potN !== c.pocoes || force) {
      h._potN = c.pocoes; clear(h.potRow);
      for (let i = 0; i < maxP; i++) h.potRow.appendChild(el('span', { class: 'pot-pip' + (i < c.pocoes ? ' on' : '') }));
      h.potRow.appendChild(el('span', { class: 'pot-lbl', text: 'Poções' }));
    }
    // skills
    const fmtCd = (v) => v >= 10 ? String(Math.ceil(v)) : v.toFixed(1);
    for (const s of h.skillBtns) {
      const unlocked = CH.skillUnlocked(c, s.def.id);
      const cd = p.cds[s.def.id] || 0, cdMax = p.cdMax[s.def.id] || s.def.cd || 1;
      s.el.classList.toggle('locked', !unlocked);
      s.el.classList.toggle('nomana', unlocked && p.res < (s.def.cost || 0));
      s.el.classList.toggle('ready', unlocked && cd <= 0 && p.res >= (s.def.cost || 0));
      s.el.querySelector('.skill-lock').textContent = unlocked ? '' : `Nv. ${s.def.unlock}`;
      s.el.querySelector('.skill-cd').style.height = cd > 0 ? Math.min(100, (cd / cdMax) * 100) + '%' : '0%';
      s.el.querySelector('.skill-cdtxt').textContent = cd > 0 ? fmtCd(cd) : ((s.def.cost || 0) > 0 ? String(s.def.cost) : '');
    }
    h.basicBtn.querySelector('.skill-cd').style.height = p.basicCd > 0 ? Math.min(100, (p.basicCd / (cl.basic.cd || 0.65)) * 100) + '%' : '0%';
    // esquiva
    const dg = p.dodge;
    h.dodgeBtn.classList.toggle('nomana', dg.n <= 0);
    h.dodgeBtn.querySelector('.skill-cd').style.height = dg.n > 0 ? '0%' : Math.min(100, (1 - Math.min(1, dg.t / (DATA.balance.dodge.recharge || 2))) * 100) + '%';
    const pips = h.dodgeBtn.querySelector('.dodge-pips');
    if (h._dgN !== dg.n + '/' + dg.max) { h._dgN = dg.n + '/' + dg.max; clear(pips); for (let i = 0; i < dg.max; i++) pips.appendChild(el('span', { class: 'dpip' + (i < dg.n ? ' on' : '') })); }
    h.potBtn.classList.toggle('nomana', c.pocoes <= 0);
    // xp
    const need = CH.xpToNext(c);
    h.xpFill.style.width = Math.min(100, (c.xp / need) * 100) + '%';
    h.xpTxt.textContent = `${c.nome} · Nv. ${c.nivel} · XP ${c.xp}/${need}`;
    h.pName.textContent = c.nome; h.pLvl.textContent = `Nível ${c.nivel}`;
    // topo
    const area = g.area;
    let an = '—', af = '';
    if (area) {
      an = area.nome + (g.isCovil ? ' — Covil Eterno' : '');
      af = g.isCovil ? `Andar ${g.floor}/${DATA.balance.covil.floors}${g.modifier ? ' · ' + g.modifier.nome : ''}` : `Nível dos inimigos ${g.enemyLevel} · ${DATA.balance.difficulty[c.dificuldade].nome}`;
    }
    h.areaName.textContent = an; h.areaFloor.textContent = af;
    h.coinTxt.textContent = `${c.cinzas} Cinzas`; h.bagTxt.textContent = `Mochila ${c.mochila.length}/${DATA.balance.bagSize}`;
    // objetivos
    const objs = this.buildObjectives(g);
    const key = objs.join('|');
    if (h._objKey !== key) { h._objKey = key; clear(h.objBox); h.objBox.appendChild(el('div', { class: 'sec-title', text: 'Objetivos' })); for (const o of objs) h.objBox.appendChild(el('div', { class: 'obj', text: o })); }
    // alvo
    const e = this.hoverEnemy && !this.hoverEnemy.dead ? this.hoverEnemy : this.pickTarget(g);
    if (e) {
      const pct = Math.max(0, Math.min(1, e.hp / e.hpMax));
      const key2 = e.uid || e.def.id;
      if (h._tgtKey !== key2) {
        h._tgtKey = key2; clear(h.targetBox);
        h.targetBox.appendChild(el('div', { class: 'tgt-name' }, (e.isBoss ? '☠ ' : '') + e.def.nome + (e.elite ? ' (elite)' : '') + (e.awake ? '' : ' — dormindo')));
        h.targetBox.appendChild(el('div', { class: 'tgt-bar' }, el('div', { class: 'tgt-fill' })));
        if (e.isBoss || e.debt > 0) { h.targetBox.appendChild(el('div', { class: 'tgt-debt-lbl', text: 'Dívida' })); }
        h.targetBox.appendChild(el('div', { class: 'tgt-bar debt' }, el('div', { class: 'tgt-debt-fill' })));
        h._tgtEls = { fill: h.targetBox.querySelector('.tgt-fill'), debtFill: h.targetBox.querySelector('.tgt-debt-fill'), debtLbl: h.targetBox.querySelector('.tgt-debt-lbl'), bar2: h.targetBox.querySelector('.tgt-bar.debt') };
      }
      if (h._tgtEls) {
        h._tgtEls.fill.style.width = (pct * 100) + '%';
        const hasDebt = e.isBoss || e.debt > 0;
        const dv = e.isBoss ? (e.def.debt != null ? e.def.debt : 0) : (e.debt || 0);
        h._tgtEls.bar2.style.display = hasDebt ? '' : 'none';
        if (h._tgtEls.debtLbl) h._tgtEls.debtLbl.style.display = hasDebt ? '' : 'none';
        h._tgtEls.debtFill.style.width = Math.max(0, Math.min(100, dv * 100)) + '%';
      }
      h.targetBox.style.display = '';
    } else { h.targetBox.style.display = 'none'; h._tgtKey = null; }
    // minimapa
    if (g.dungeon && h.miniCtx && (force || this.miniAcc > 0.2)) {
      this.miniAcc = 0;
      try { this.app.renderer.drawMinimap(h.miniCtx, g); } catch (err) { console.error(err); }
    }
  }

  pickTarget(g) {
    const p = g.player; if (!p) return null;
    if (p.autoTarget && !p.autoTarget.dead) return p.autoTarget;
    let best = null, bd = 9;
    for (const e of g.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd && (e.isBoss || e.awake || e.hp < e.hpMax)) { bd = d; best = e; } }
    return best;
  }

  buildObjectives(g) {
    const c = g.char, out = [];
    if (g.mode !== 'dungeon' || !g.area) return out;
    const area = g.area, boss = DATA.enemies.bosses.find((b) => b.id === area.boss);
    if (g.isCovil) {
      out.push(`Andar ${g.floor}/${DATA.balance.covil.floors}: limpe e ache a saída`);
      if (g.modifier) out.push('Modificador: ' + g.modifier.nome);
    } else {
      if (!c.chefes[area.boss]) out.push(`Derrote ${boss ? boss.nome : 'o chefe'} — ${area.nome}`);
      else out.push(`Chefe derrotado. Volte ao portal (${keyLabel(this.app.save.settings.keymap.interact)}) para a cidade`);
      const n = DATA.texts.notas.filter((x) => x.area === g.areaId && (this.app.save.meta.notes || []).includes(x.id)).length;
      const tot = DATA.texts.notas.filter((x) => x.area === g.areaId).length;
      if (tot) out.push(`Bilhetes desta área: ${n}/${tot}`);
    }
    const pr = (c.mochila || []).length;
    if (pr >= DATA.balance.bagSize - 3) out.push(`Mochila quase cheia (${pr}/${DATA.balance.bagSize}) — venda ou desmonte na cidade`);
    if (c.cinzas > 0) out.push(`Cinzas: ${c.cinzas}`);
    return out;
  }

  // ---------- mapa (M) ----------
  toggleMap() {
    if (this.overlays.length && this.overlays[this.overlays.length - 1].kind === 'map') return this.popOverlay();
    const g = this.app.game;
    if (g.mode !== 'dungeon' || !g.dungeon) return this.toast('Mapa só dentro das áreas.', 'info', 1500);
    const cv = el('canvas', { class: 'bigmap', width: 560, height: 560 });
    const box = el('div', { class: 'panel modal map-modal' },
      el('div', { class: 'modal-head' }, el('div', {}, el('div', { class: 'modal-title', text: g.area.nome }), el('div', { class: 'modal-sub', text: 'Mapa da masmorra' })), el('button', { class: 'xbtn', onclick: () => this.popOverlay() }, '✕')),
      el('div', { class: 'map-wrap' }, cv),
      el('div', { class: 'hint center', text: 'Você (verde) · inimigos (vermelho) · objetos (amarelo) · saída (azul)' }));
    const back = el('div', { class: 'modal-back' }, box);
    back.addEventListener('mousedown', (e) => { if (e.target === back) this.popOverlay(); });
    this.pushOverlay(back);
    this.overlays[this.overlays.length - 1].kind = 'map';
    const ctx = cv.getContext('2d');
    try { this.app.renderer.drawMinimap(ctx, g); } catch (err) { console.error(err); }
  }

  // ---------- pausa ----------
  openPause() {
    const app = this.app, g = app.game;
    if (this.overlays.length) return;
    const inDungeon = g.mode === 'dungeon';
    const box = modal({
      title: 'Pausa', cls: 'pause', onClose: () => this.popOverlay(),
      body: [
        el('div', { class: 'pause-area', text: inDungeon ? `${g.area.nome}${g.isCovil ? ` — Covil, andar ${g.floor}/10` : ''}` : DATA.texts.cidade.nome }),
        el('div', { class: 'pause-btns' },
          el('button', { class: 'btn primary big', onclick: () => this.popOverlay() }, 'Continuar'),
          el('button', { class: 'btn', onclick: () => { this.popOverlay(); this.openSettings(); } }, 'Abrir ajustes'),
          el('button', { class: 'btn', onclick: () => { this.popOverlay(); this.showControls(); } }, 'Controles'),
          inDungeon ? el('button', { class: 'btn danger', onclick: () => { this.popOverlay(); app.abandon(); } }, g.isCovil ? 'Abandonar o Covil (volta à cidade)' : 'Voltar à cidade (abandona a área)') : null,
          el('button', { class: 'btn', onclick: () => { this.popOverlay(); app.toMenu(); } }, 'Menu principal'),
          el('div', { class: 'hint center', text: 'O jogo salva automaticamente ao voltar à cidade, ao derrotar um chefe e ao sair para o menu.' })),
      ],
    });
    this.pushOverlay(box);
  }

  showControls() {
    const km = this.app.save.settings.keymap;
    const rows = [['Mover', 'W A S D ou setas'], ['Atacar / mover até o ponto', 'Clique esquerdo'], ...KEY_ACTIONS.map(([k, label]) => [label, keyLabel(km[k])]), ['Mapa', keyLabel(km.map) + ' ou Tab']];
    const box = el('div', { class: 'panel modal' },
      el('div', { class: 'modal-head' }, el('div', {}, el('div', { class: 'modal-title', text: 'Controles' })), el('button', { class: 'xbtn', onclick: () => this.popOverlay() }, '✕')),
      el('div', { class: 'modal-body' }, el('table', { class: 'keys-table' }, rows.map(([a, b]) => el('tr', {}, el('td', { text: a }), el('td', {}, el('kbd', {}, b))))), el('p', { class: 'hint', text: 'As teclas podem ser trocadas em Ajustes.' })),
      el('div', { class: 'modal-foot' }, el('button', { class: 'btn', onclick: () => this.popOverlay() }, 'Fechar')));
    const back = el('div', { class: 'modal-back' }, box);
    back.addEventListener('mousedown', (e) => { if (e.target === back) this.popOverlay(); });
    this.pushOverlay(back);
  }

  // ---------- escolhas do jogo (lendário, bênção, final) ----------
  syncChoice() {
    const g = this.app.game, ch = g.choice;
    if (!ch) { this.choiceOpen = null; return; }
    const key = ch.kind + ':' + (ch.source || '') + ':' + (ch.serial || ch.options && ch.options.length) + ':' + this.overlays.length;
    if (this.choiceOpen === ch) return;
    this.choiceOpen = ch;
    if (ch.kind === 'legendary') {
      const box = el('div', { class: 'panel modal legendary' });
      box.appendChild(el('div', { class: 'modal-head' }, el('div', {}, el('div', { class: 'modal-title', text: 'Escolha um lendário' }), el('div', { class: 'modal-sub', text: ch.source === 'boss' ? 'Primeira vitória sobre o chefe. Um só — escolha bem.' : 'Recompensa rara. Um só.' }))));
      const opts = el('div', { class: 'lead-options' });
      for (const d of ch.options) {
        const slot = DATA.items.slots.find((s) => s.id === d.slot);
        opts.appendChild(el('button', { class: 'lead-option', onclick: () => { g.pickLegendary(d.id); this.clearChoiceModal(); } },
          el('div', { class: 'lead-ico' }, icon(d.icon)), el('div', { class: 'lead-name', text: d.nome }),
          el('div', { class: 'lead-sub', text: `${(slot && slot.nome) || d.slot} · ${d.classe === 'neutro' ? 'qualquer classe' : DATA.classById[d.classe].nome}` }),
          el('div', { class: 'lead-desc', text: d.desc })));
      }
      box.appendChild(opts);
      box.appendChild(el('div', { class: 'hint center', text: 'Se a mochila estiver cheia, o lendário vai para o chão.' }));
      this.pushOverlay(el('div', { class: 'modal-back wide choice-back' }, box), null, { locked: true });
    } else if (ch.kind === 'blessing') {
      const names = Object.fromEntries(DATA.texts.bencaos.map((b) => [b.id, b.nome]));
      const icons = { dano: 'crossed-swords', vida: 'charm', resistencia: 'checked-shield' };
      const descs = { dano: 'Aumenta o dano causado por todas as fontes.', vida: 'Aumenta a vida máxima e cura você.', resistencia: 'Aumenta a resistência a dano.' };
      const box = el('div', { class: 'panel modal blessing' });
      box.appendChild(el('div', { class: 'modal-head' }, el('div', {}, el('div', { class: 'modal-title', text: 'Bênção do altar' }), el('div', { class: 'modal-sub', text: 'Escolha uma bênção. Vale só nesta expedição.' }))));
      const opts = el('div', { class: 'lead-options' });
      for (const id of ch.options) {
        opts.appendChild(el('button', { class: 'lead-option', onclick: () => { g.chooseBlessing(id); this.clearChoiceModal(); } },
          el('div', { class: 'lead-ico' }, icon(icons[id] || 'sparkles')), el('div', { class: 'lead-name', text: names[id] || id }), el('div', { class: 'lead-desc', text: descs[id] || '' })));
      }
      box.appendChild(opts);
      this.pushOverlay(el('div', { class: 'modal-back wide choice-back' }, box), null, { locked: true });
    } else if (ch.kind === 'ending') {
      const f = DATA.texts.final;
      const box = el('div', { class: 'panel modal ending' });
      box.appendChild(el('div', { class: 'modal-head' }, el('div', {}, el('div', { class: 'modal-title', text: 'O Cramulhão caiu' }), el('div', { class: 'modal-sub', text: 'O que você faz com a herança do Velho?' }))));
      if (DATA.texts.cramulhao_derrota) box.appendChild(el('div', { class: 'modal-body' }, el('p', { class: 'note-text', text: DATA.texts.cramulhao_derrota })));
      const opts = el('div', { class: 'lead-options two' });
      for (const id of ['quitar', 'tomar']) {
        opts.appendChild(el('button', { class: 'lead-option', onclick: () => { this.clearChoiceModal(); g.chooseEnding(id); } },
          el('div', { class: 'lead-name', text: f[id].titulo }), el('div', { class: 'lead-desc', text: f[id].escolha })));
      }
      box.appendChild(opts);
      this.pushOverlay(el('div', { class: 'modal-back wide choice-back' }, box), null, { locked: true });
    }
  }
  clearChoiceModal() {
    const top = this.overlays[this.overlays.length - 1];
    if (top && top.locked) this.popOverlay();
    this.choiceOpen = null;
  }

  showEnding(id) {
    const f = DATA.texts.final[id];
    if (!f) return;
    const box = el('div', { class: 'panel modal ending epilogue' });
    box.appendChild(el('div', { class: 'modal-head' }, el('div', {}, el('div', { class: 'modal-title', text: f.titulo }), el('div', { class: 'modal-sub', text: 'Fim da campanha — Cinzas do Sertão' }))));
    box.appendChild(el('div', { class: 'modal-body ep-body' }, el('p', { class: 'ep-choose', text: f.escolha }), ...f.texto.map((p) => el('p', { text: p }))));
    box.appendChild(el('div', { class: 'modal-foot' },
      el('button', { class: 'btn', onclick: () => { this.clearOverlays(); this.app.toMenu(); } }, 'Voltar ao menu'),
      el('button', { class: 'btn primary', onclick: () => { this.clearOverlays(); this.app.toMenu(); this.showCredits(); } }, 'Créditos')));
    this.pushOverlay(el('div', { class: 'modal-back wide' }, box), null, { locked: true });
  }

  openNote(ev) {
    this.app.audio.play('tick');
    const box = modal({ title: ev.titulo || 'Bilhete', cls: 'note', body: [el('p', { class: 'note-text', text: ev.texto })], onClose: () => this.popOverlay() });
    this.pushOverlay(box);
  }
  openNoteById(noteId) {
    const n = DATA.texts.notas.find((x) => x.id === noteId);
    if (n) this.openNote({ titulo: n.titulo, texto: n.texto });
  }

  // ---------- eventos do jogo ligados à UI ----------
  handleEvent(ev) {
    const app = this.app;
    switch (ev.type) {
      case 'note': {
        const notes = app.save.meta.notes;
        if (!notes.includes(ev.noteId)) notes.push(ev.noteId);
        app.persist();
        if (this.screen === 'game') this.openNote(ev);
        break;
      }
      case 'loot': {
        const it = ev.item;
        if (it) this.toast(`${rarityLabel(it.raridade)}: ${it.nome}${it.nivel ? ' +' + it.nivel : ''}`, it.raridade === 'lendario' ? 'legend' : it.raridade === 'raro' ? 'raro' : it.raridade === 'incomum' ? 'incomum' : 'info');
        break;
      }
      case 'levelup': {
        const ups = ev.ups && ev.ups.length ? ` Aprenda talentos em Personagem (${keyLabel(app.save.settings.keymap.char)}).` : '';
        this.toast(`Subiu para o nível ${ev.level}!${ups}`, 'levelup', 4200);
        break;
      }
      case 'bossIntro': {
        if (this.screen !== 'game') break;
        const box = modal({ title: ev.nome, sub: 'Chefe', cls: 'note boss-intro', closeLabel: 'Fechar', onClose: () => this.popOverlay(), body: [
          el('img', { class: 'boss-art', src: 'assets/img/chefe_' + ev.id + '.png', alt: 'Arte de ' + ev.nome }),
          el('p', { class: 'note-text', text: ev.texto }),
          el('div', { class: 'modal-foot' }, el('button', { class: 'btn primary', onclick: () => this.popOverlay() }, 'Lutar')),
        ] });
        this.pushOverlay(box, null, { locked: true });
        break;
      }
      case 'bossPhase': this.toast('O chefe se enfureceu!', 'warn', 2600); break;
      case 'bossDead': if (ev.id !== 'cramulhao') { app.audio.play('victory'); this.toast('Chefe derrotado! O caminho de volta se abriu.', 'legend', 4000); } break;
      case 'legendaryChosen': if (ev.item) this.toast(`Lendário: ${ev.item.nome}`, 'legend', 3800); break;
      case 'legendary': if (ev.item) this.toast(`Lendário: ${ev.item.nome}`, 'legend', 3800); break;
      case 'ending': if (this.screen === 'game' || this.screen === 'city') { app.audio.play('victory'); this.showEnding(ev.id); } break;
      case 'death': break;
      default: break;
    }
  }

  // ---------- créditos ----------
  showCredits() {
    const cr = DATA.texts['créditos'] || DATA.texts.creditos;
    const para = (t) => (Array.isArray(t) ? t : [t]).filter(Boolean).map((p) => el('p', { text: p }));
    const box = modal({ title: 'Créditos', wide: true, cls: 'credits', onClose: () => this.popOverlay(), body: [
      el('div', { class: 'cred-block' }, el('h4', {}, 'Projeto'), ...para(cr.projeto)),
      el('div', { class: 'cred-block' }, el('h4', {}, 'Arte'), ...para(cr.arte)),
      el('div', { class: 'cred-block' }, el('h4', {}, 'Ícones'), ...para(cr.icones)),
      el('div', { class: 'cred-block' }, el('h4', {}, 'Fontes'), ...para(cr.fontes)),
      el('div', { class: 'cred-block' }, el('h4', {}, 'Código e documentação'), el('p', { text: 'Código-fonte sob licença MIT. Documentação sob CC BY 4.0. Detalhes em CREDITS.md e LICENSE.' })),
    ] });
    this.pushOverlay(box);
  }

  // ---------- ajustes ----------
  // Fonte em 3 níveis discretos (Pequeno 90%, Normal 100%, Grande 125%).
  fontRow(s) {
    const app = this.app;
    const opts = [[90, 'Pequeno'], [100, 'Normal'], [125, 'Grande']];
    const btns = opts.map(([v, lbl]) => el('button', {
      class: 'btn small' + (s.fontSize === v ? ' active' : ''), 'aria-pressed': s.fontSize === v ? 'true' : 'false',
      onclick: (e) => { s.fontSize = v; app.applySettings(); app.persist(); for (const b of btns) { const on = b.dataset.v === String(v); b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } },
    }, lbl));
    btns.forEach((b, i) => { b.dataset.v = String(opts[i][0]); });
    return el('div', { class: 'font-row', role: 'group', 'aria-label': 'Tamanho da fonte' }, el('span', { class: 's-lbl', text: 'Tamanho da fonte' }), ...btns);
  }

  openSettings() {
    const app = this.app, s = app.save.settings;
    const apply = () => { app.applySettings(); app.persist(); };
    const slider = (label, key, min, max, unit = '') => {
      const val = el('span', { class: 's-val', text: s[key] + unit });
      return el('label', { class: 's-row' }, el('span', { class: 's-lbl', text: label }),
        el('input', { type: 'range', min, max, step: 5, value: s[key], oninput: (e) => { s[key] = +e.target.value; val.textContent = s[key] + unit; apply(); } }), val);
    };
    const check = (label, key) => el('label', { class: 's-row check' },
      el('input', { type: 'checkbox', checked: s[key], onchange: (e) => { s[key] = e.target.checked; apply(); } }), el('span', { class: 's-lbl', text: label }));
    // exportar / importar
    const ta = el('textarea', { class: 'save-ta', rows: '3', placeholder: 'Cole aqui um save exportado para importar…' });
    const io = el('div', { class: 's-io' },
      el('button', { class: 'btn small', onclick: () => { ta.value = app.exportSave(); ta.select(); try { document.execCommand('copy'); } catch (e) { /* ignora */ } this.toast('Save exportado (copiado para a área de transferência).', 'info'); } }, 'Exportar save'),
      el('button', { class: 'btn small', onclick: () => { const r = app.importSave(ta.value); this.toast(r.msg, r.ok ? 'info' : 'warn', 4000); if (r.ok) { this.clearOverlays(); } } }, 'Importar save'),
      el('button', { class: 'btn small danger', onclick: () => { if (window.confirm('Apagar TODOS os saves, ajustes e progresso? Não dá para desfazer.')) { app.resetAll(); this.clearOverlays(); this.toast('Save apagado.', 'info'); } } }, 'Apagar tudo'));
    const box = el('div', { class: 'panel modal settings' },
      el('div', { class: 'modal-head' }, el('div', {}, el('div', { class: 'modal-title', text: 'Ajustes' }), el('div', { class: 'modal-sub', text: 'Salvos automaticamente neste navegador' })), el('button', { class: 'xbtn', onclick: () => { apply(); this.popOverlay(); } }, '✕')),
      el('div', { class: 'modal-body set-body' },
        el('div', { class: 'set-col' },
          el('div', { class: 'sec-title', text: 'Áudio' }),
          slider('Música', 'music', 0, 100, '%'), slider('Efeitos', 'sfx', 0, 100, '%'), slider('Ambiente', 'amb', 0, 100, '%'),
          el('div', { class: 'sec-title', text: 'Vídeo' }),
          el('label', { class: 's-row' }, el('span', { class: 's-lbl', text: 'Tela cheia (opcional)' }),
            el('button', { class: 'btn small', onclick: () => {
              if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen(); }
              else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => this.toast('O navegador não permitiu tela cheia.', 'warn'));
              else this.toast('Tela cheia não é suportada neste navegador.', 'warn');
            } }, 'Alternar')),
          el('div', { class: 'sec-title', text: 'Acessibilidade' }),
          this.fontRow(s),
          check('Reduzir tremor de câmera', 'reduceShake'),
          check('Reduzir flashes', 'reduceFlashes'),
          check('Modo daltonismo (paleta alternativa e símbolos de raridade)', 'colorblind'),
          check('Segurar o botão para atacar continuamente (desmarque para clicar a cada golpe)', 'holdToAttack'),
          check('Silenciar quando a janela perde foco', 'muteOnBlur')),
        el('div', { class: 'set-col' },
          el('div', { class: 'sec-title', text: 'Teclas (clique e aperte a nova tecla)' }),
          el('div', { class: 'keys-grid' }, KEY_ACTIONS.map(([k, label]) => {
            const b = el('button', { class: 'key-btn' }, el('span', { text: label }), el('kbd', { text: keyLabel(s.keymap[k]) }));
            b.addEventListener('click', () => {
              if (this.capturingKey) return;
              this.capturingKey = { action: k, btn: b };
              b.classList.add('capturing'); b.querySelector('kbd').textContent = '…';
            });
            return b;
          })))),
      el('div', { class: 'modal-body io-body' },
        el('div', { class: 'sec-title', text: 'Save' }), io, ta,
        el('div', { class: 'hint', text: 'Exportar gera um código com todos os espaços. Guarde-o ou importe em outro navegador.' })),
      el('div', { class: 'modal-foot' }, el('button', { class: 'btn primary', onclick: () => { apply(); this.popOverlay(); } }, 'Pronto')));
    this.capturingKey = null;
    app.settingsRefresh = () => { /* nada: sliders já aplicam ao vivo */ };
    const back = el('div', { class: 'modal-back wide' }, box);
    back.addEventListener('mousedown', (e) => { if (e.target === back) { apply(); this.popOverlay(); } });
    this.pushOverlay(back, () => { const inp = document.querySelector('.save-ta'); if (inp) { /* nada */ } });
  }

  // captura de tecla para redefinir controles; retorna true se consumiu
  captureKey(e) {
    const ck = this.capturingKey; if (!ck) return false;
    e.preventDefault(); e.stopPropagation();
    const b = ck.btn;
    if (e.key === 'Escape') { ck.btn.classList.remove('capturing'); b.querySelector('kbd').textContent = keyLabel(this.app.save.settings.keymap[ck.action]); this.capturingKey = null; return true; }
    const key = e.key === ' ' ? 'Space' : e.key;
    if (key.length > 12) return true;
    // remove conflito com outra ação
    const km = this.app.save.settings.keymap;
    for (const k of Object.keys(km)) if (k !== ck.action && String(km[k]).toLowerCase() === String(key).toLowerCase()) km[k] = '';
    km[ck.action] = key;
    this.app.applySettings(); this.app.persist();
    ck.btn.classList.remove('capturing'); b.querySelector('kbd').textContent = keyLabel(key);
    this.capturingKey = null;
    return true;
  }

  handleEscape() {
    if (this.capturingKey) { this.capturingKey = null; return true; }
    if (this.screen === 'game' || this.screen === 'city') {
      if (this.overlays.length) { const top = this.overlays[this.overlays.length - 1]; if (top.locked) return true; this.popOverlay(); return true; }
      this.openPause(); return true;
    }
    if (this.screen === 'create' || this.screen === 'slots') { this.clearOverlays(); this.showMenu(); return true; }
    if (this.overlays.length) { const top = this.overlays[this.overlays.length - 1]; if (!top.locked) this.popOverlay(); return true; }
    return false;
  }
}
