// Serviços da cidade: Ferreiro, Boticário, Benzedeira, Portal, Covil Eterno e Dívida do Velho.
import { DATA } from '../core/data.js';
import { el, clear, icon, modal, newUid, RARITY_COLOR, RARITY_NAME, rarityLabel } from './dom.js';
import { sellValue, salvageValue, upgradeCost, weaponDamage } from '../loot/loot.js';
import * as CH from '../progression/character.js';
import * as EC from '../progression/economy.js';
import { itemDetail } from './items.js';

function shopModal(app, build) {
  const box = el('div', { class: 'panel modal shop' });
  const back = el('div', { class: 'modal-back wide' }, box);
  const rerender = () => { clear(box); build({ box, rerender, close: () => app.ui.popOverlay() }); };
  back.addEventListener('mousedown', (e) => { if (e.target === back) app.ui.popOverlay(); });
  rerender();
  app.ui.pushOverlay(back);
}

function head(close, title, sub) {
  return el('div', { class: 'modal-head' },
    el('div', {}, el('div', { class: 'modal-title', text: title }), sub ? el('div', { class: 'modal-sub', text: sub }) : null),
    el('button', { class: 'xbtn', title: 'Fechar (Esc)', onclick: close }, '✕'));
}

function pickFala(key) {
  const f = DATA.texts[key] && DATA.texts[key].falas;
  return f && f.length ? f[Math.floor(Math.random() * f.length)] : '';
}

// ---------- Ferreiro ----------
export function openFerreiro(app) {
  const u = () => DATA.texts.ferreiro;
  let selected = []; // uids de itens raros escolhidos para a Dívida do Velho
  shopModal(app, ({ box, rerender, close }) => {
    const c = app.game.char;
    const b = DATA.balance;
    box.appendChild(head(close, `${u().nome} — ${u().titulo}`, `Cinzas: ${c.cinzas}`));
    box.appendChild(el('p', { class: 'fala', text: pickFala('ferreiro') }));
    const body = el('div', { class: 'shop-body' });

    // --- Comprar arma ---
    const base = DATA.items.bases.arma[c.classe];
    const price = Math.round(80 * c.nivel * (b.economy ? 1 : 1));
    const weapon = { uid: newUid('s'), slot: 'arma', classe: c.classe, base: base.nome, icon: base.icon, raridade: 'comum', ilvl: c.nivel, afixos: [], lead: null, nivel: 0, nome: base.nome };
    const buySec = el('div', { class: 'shop-sec' },
      el('div', { class: 'sec-title', text: 'Arma à venda' }),
      el('div', { class: 'shop-row' },
        el('div', { class: 'shop-ico' }, icon(base.icon)),
        el('div', { class: 'shop-info' },
          el('b', { text: `${base.nome} (${DATA.classById[c.classe].nome})` }),
          el('span', { class: 'hint', text: ` Comum · nível do item ${c.nivel} · dano ${weaponDamage(weapon)}` })),
        el('button', { class: 'btn small' + (c.cinzas < price || CH.bagFull(c) ? ' disabled' : ''), onclick: () => {
          if (CH.bagFull(c)) return app.toast('Mochila cheia.', 'warn');
          if (c.cinzas < price) return app.toast('Cinzas insuficientes.', 'warn');
          c.cinzas -= price; CH.addToBag(c, weapon); app.audio.play('gold'); app.commit(); app.toast(`Comprado: ${base.nome}`, 'info'); rerender();
        } }, `Comprar (${price})`)));

    // --- Melhorias ---
    const upSec = el('div', { class: 'shop-sec' }, el('div', { class: 'sec-title', text: 'Melhorar equipamento (+8% de dano/vida por nível, até +5)' }));
    const rows = [];
    for (const sd of DATA.items.slots) if (c.equip[sd.id]) rows.push({ it: c.equip[sd.id], equipped: sd.id });
    c.mochila.forEach((it, i) => rows.push({ it, bag: i }));
    if (!rows.length) upSec.appendChild(el('div', { class: 'hint', text: 'Nenhum item para melhorar.' }));
    for (const r of rows) {
      const cost = upgradeCost(r.it);
      upSec.appendChild(el('div', { class: 'shop-row' },
        el('div', { class: 'shop-ico', style: { color: RARITY_COLOR[r.it.raridade] } }, icon(r.it.icon)),
        el('div', { class: 'shop-info' },
          el('b', { style: { color: RARITY_COLOR[r.it.raridade] }, text: `${r.it.nome}${r.it.nivel ? ' +' + r.it.nivel : ''}` }),
          el('span', { class: 'hint', text: ` ${r.equipped ? 'equipado' : 'mochila'} · ${rarityLabel(r.it.raridade)} · nível do item ${r.it.ilvl}${r.it.slot === 'arma' ? ` · dano ${weaponDamage(r.it)}` : ''}` })),
        cost == null
          ? el('span', { class: 'hint', text: 'Máximo +5' })
          : el('button', { class: 'btn small' + (c.cinzas < cost ? ' disabled' : ''), onclick: () => {
            const res = r.equipped ? EC.upgradeEquipped(c, r.equipped) : EC.upgradeBagItem(c, r.bag);
            if (res.ok) { app.audio.play('chest'); app.commit(); app.toast(`${r.it.nome} agora é +${r.it.nivel}`, 'info'); rerender(); } else app.toast(res.msg, 'warn');
          } }, `Melhorar (${cost})`)));
    }

    // --- Dívida do Velho ---
    const need = DATA.balance.economy.missionRareCount;
    const rares = c.mochila.map((it, i) => ({ it, i })).filter((x) => x.it.raridade === 'raro' || x.it.raridade === 'lendario');
    selected = selected.filter((uid) => rares.some((r) => r.it.uid === uid));
    const debtSec = el('div', { class: 'shop-sec' },
      el('div', { class: 'sec-title', text: `Dívida do Velho — entregue ${need} itens raros ou melhores` }),
      el('div', { class: 'hint', text: `Recompensa: 1 lendário à sua escolha entre ${DATA.balance.economy.missionChoices} + ${DATA.balance.economy.missionGold} Cinzas. É preciso ter espaço livre na mochila.` }));
    if (rares.length < need) debtSec.appendChild(el('div', { class: 'hint', text: `Você tem ${rares.length} item(ns) raro(s) ou melhor(es) na mochila. Faltam ${need - rares.length}.` }));
    else {
      const list = el('div', { class: 'debt-list' });
      for (const r of rares) {
        const on = selected.includes(r.it.uid);
        list.appendChild(el('button', { class: 'debt-item' + (on ? ' on' : ''), style: { color: RARITY_COLOR[r.it.raridade] }, onclick: () => {
          if (selected.includes(r.it.uid)) selected = selected.filter((x) => x !== r.it.uid);
          else if (selected.length < need) selected.push(r.it.uid);
          rerender();
        } }, icon(r.it.icon), el('span', {}, `${r.it.nome}${r.it.nivel ? ' +' + r.it.nivel : ''}`)));
      }
      debtSec.appendChild(list);
      const ready = selected.length === need && !CH.bagFull(c);
      debtSec.appendChild(el('button', { class: 'btn' + (ready ? ' primary' : ' disabled'), onclick: () => {
        const res = EC.doDebtMission(c, app.game.rng, selected);
        if (!res.ok) return app.toast(res.msg, 'warn');
        selected = []; app.commit(); app.audio.play('lead');
        openLegendaryPick(app, res.choices, (item) => { app.commit(); app.toast(item ? `Lendário recebido: ${item.nome}` : 'Sem espaço para o lendário', item ? 'info' : 'warn'); rerender(); }, `Dívida do Velho — +${res.gold} Cinzas`);
      } }, `Entregar ${need} itens raros (${selected.length}/${need})`));
    }

    body.appendChild(buySec); body.appendChild(upSec); body.appendChild(debtSec);
    box.appendChild(body);
    box.appendChild(el('div', { class: 'modal-foot' }, el('button', { class: 'btn', onclick: close }, 'Fechar (Esc)')));
  });
}

// ---------- Boticário ----------
export function openBoticario(app) {
  shopModal(app, ({ box, rerender, close }) => {
    const c = app.game.char;
    const b = DATA.balance.potion;
    const faltam = b.charges - c.pocoes;
    box.appendChild(head(close, `${DATA.texts.boticario.nome} — ${DATA.texts.boticario.titulo}`, `Cinzas: ${c.cinzas}`));
    box.appendChild(el('p', { class: 'fala', text: pickFala('boticario') }));
    box.appendChild(el('div', { class: 'shop-row' },
      el('div', { class: 'shop-ico' }, icon('round-bottom-flask')),
      el('div', { class: 'shop-info' },
        el('b', { text: `Poção de vida — ${c.pocoes}/${b.charges} no cinto` }),
        el('span', { class: 'hint', text: ` Cura ${Math.round(b.healPct * 100)}% da vida em ${b.duration}s. Preço: ${b.price} Cinzas cada.` })),
      el('button', { class: 'btn small' + (faltam <= 0 || c.cinzas < b.price ? ' disabled' : ''), onclick: () => {
        const r = EC.buyPotion(c);
        if (r.ok) { app.audio.play('potion'); app.commit(); rerender(); } else app.toast(r.msg, 'warn');
      } }, `Comprar 1 (${b.price})`)));
    box.appendChild(el('div', { class: 'shop-row' },
      el('div', { class: 'shop-ico' }, icon('belt')),
      el('div', { class: 'shop-info' }, el('b', { text: 'Encher o cinto' }), el('span', { class: 'hint', text: ` Completa as ${b.charges} cargas. Custo: ${faltam * b.price} Cinzas.` })),
      el('button', { class: 'btn small' + (faltam <= 0 || c.cinzas < faltam * b.price ? ' disabled' : ''), onclick: () => {
        if (faltam <= 0) return;
        if (c.cinzas < faltam * b.price) return app.toast('Cinzas insuficientes.', 'warn');
        c.cinzas -= faltam * b.price; EC.refillPotions(c); app.audio.play('potion'); app.commit(); rerender();
      } }, `Encher (${faltam * b.price})`)));
    box.appendChild(el('div', { class: 'modal-foot' }, el('button', { class: 'btn', onclick: close }, 'Fechar (Esc)')));
  });
}

// ---------- Benzedeira ----------
export function openBenzedeira(app) {
  shopModal(app, ({ box, rerender, close }) => {
    const c = app.game.char;
    box.appendChild(head(close, `${DATA.texts.benzedeira.nome} — ${DATA.texts.benzedeira.titulo}`, `Cinzas: ${c.cinzas}`));
    box.appendChild(el('p', { class: 'fala', text: pickFala('benzedeira') }));
    // respec
    const cost = CH.respecCost(c);
    box.appendChild(el('div', { class: 'shop-row' },
      el('div', { class: 'shop-ico' }, icon('candle-light')),
      el('div', { class: 'shop-info' }, el('b', { text: 'Rezar para trocar os talentos (respec)' }), el('span', { class: 'hint', text: ` Devolve todos os pontos de talento. Custo: ${cost === 0 ? 'grátis (primeira vez)' : cost + ' Cinzas'}.` })),
      el('button', { class: 'btn small' + (c.cinzas < cost ? ' disabled' : ''), onclick: () => {
        if (CH.respecTalents(c)) { app.audio.play('altar'); app.commit(); app.toast('Talentos devolvidos. Redistribua em Personagem (C).', 'info'); rerender(); } else app.toast('Cinzas insuficientes.', 'warn');
      } }, cost === 0 ? 'Respec (grátis)' : `Respec (${cost})`)));
    // covil
    const sec = el('div', { class: 'shop-sec' }, el('div', { class: 'sec-title', text: 'Covil Eterno' }));
    if (!app.game.covilUnlocked()) {
      sec.appendChild(el('div', { class: 'hint', text: 'Dona Santinha ainda não abre o Covil: derrote a Mula-sem-Cabeça na Vila Seca e volte para a cidade.' }));
    } else {
      const best = Math.max(1, Math.min(10, c.covilMelhor || 1));
      sec.appendChild(el('div', { class: 'hint', text: `10 andares, 1 modificador aleatório por andar, baú raro no fim. Se sair vivo, o que ganhou fica seu; se cair, o Covil leva. Melhor andar alcançado: ${c.covilMelhor || 0}.` }));
      if (app.save.covil) {
        const cv = app.save.covil;
        sec.appendChild(el('button', { class: 'btn primary', onclick: () => { app.ui.clearOverlays(); app.resumeCovil(); } }, `Continuar Covil salvo — Andar ${cv.andar}${cv.modificador ? ' · ' + cv.modificador.nome : ''}`));
      }
      sec.appendChild(el('button', { class: 'btn', onclick: () => { app.ui.clearOverlays(); app.newCovil(1); } }, 'Entrar no andar 1'));
      if (best > 1) sec.appendChild(el('button', { class: 'btn', onclick: () => { app.ui.clearOverlays(); app.newCovil(best); } }, `Entrar no andar ${best} (melhor)`));
    }
    box.appendChild(sec);
    box.appendChild(el('div', { class: 'modal-foot' }, el('button', { class: 'btn', onclick: close }, 'Fechar (Esc)')));
  });
}

// ---------- Portal para as áreas ----------
export function openPortal(app) {
  shopModal(app, ({ box, close }) => {
    const c = app.game.char;
    const areas = DATA.areas.areas;
    box.appendChild(head(close, 'Portal do Sertão', 'A estrada segue para onde a dívida aperta.'));
    box.appendChild(el('p', { class: 'fala', text: DATA.texts.cidade.portal.replace('{area}', 'a próxima vila') }));
    areas.forEach((a, i) => {
      const prev = i > 0 ? areas[i - 1] : null;
      const unlocked = !prev || !!c.chefes[prev.boss];
      const done = !!c.chefes[a.boss];
      const rec = c.nivel < a.levels[0] ? ` (recomendado: nível ${a.levels[0]}–${a.levels[1]})` : '';
      box.appendChild(el('div', { class: 'area-card' + (unlocked ? '' : ' locked') },
        el('div', { class: 'area-head' },
          el('b', { text: a.nome }),
          el('span', { class: 'hint', text: ` · nível ${a.levels[0]}–${a.levels[1]}${done ? ' · chefe derrotado' : ''}` })),
        el('div', { class: 'area-sub', text: `${a.sub}${rec}` }),
        el('p', { class: 'area-intro', text: a.intro }),
        unlocked
          ? el('button', { class: 'btn primary', onclick: () => { app.ui.clearOverlays(); app.travel(a.id); } }, `Viajar para ${a.nome}`)
          : el('div', { class: 'hint', text: `Bloqueado: derrote ${DATA.enemies.bosses.find((b) => b.id === prev.boss).nome} em ${prev.nome}.` })));
    });
    box.appendChild(el('div', { class: 'modal-foot' }, el('button', { class: 'btn', onclick: close }, 'Fechar (Esc)')));
  });
}

// ---------- Escolha de lendário (recompensas: Dívida do Velho) ----------
export function openLegendaryPick(app, defs, onDone, sub = '') {
  const c = app.game.char;
  const box = el('div', { class: 'panel modal legendary' });
  box.appendChild(el('div', { class: 'modal-head' },
    el('div', {}, el('div', { class: 'modal-title', text: 'Escolha um lendário' }), el('div', { class: 'modal-sub', text: sub || 'Um só. Escolha com cuidado.' }))));
  const opts = el('div', { class: 'lead-options' });
  for (const d of defs) {
    const slot = DATA.items.slots.find((s) => s.id === d.slot);
    opts.appendChild(el('button', { class: 'lead-option', onclick: () => {
      app.ui.popOverlay();
      const item = EC.claimLegendary(c, d.id, app.game.rng);
      if (item) app.audio.play('legendary');
      onDone && onDone(item);
    } },
      el('div', { class: 'lead-ico' }, icon(d.icon)),
      el('div', { class: 'lead-name', text: d.nome }),
      el('div', { class: 'lead-sub', text: `${(slot && slot.nome) || d.slot} · ${d.classe === 'neutro' ? 'qualquer classe' : DATA.classById[d.classe].nome}` }),
      el('div', { class: 'lead-desc', text: d.desc })));
  }
  box.appendChild(opts);
  app.ui.pushOverlay(el('div', { class: 'modal-back wide' }, box));
}

// ---------- Bilhetes (Lore) ----------
export function openLore(app) {
  shopModal(app, ({ box, close }) => {
    const found = app.save.meta.notes || [];
    box.appendChild(head(close, 'Bilhetes do Sertão', `${found.length} de ${DATA.texts.notas.length} encontrados`));
    for (const n of DATA.texts.notas) {
      const has = found.includes(n.id);
      const area = DATA.areaById[n.area];
      box.appendChild(el('div', { class: 'lore-item' + (has ? '' : ' locked') },
        el('div', { class: 'lore-title', text: has ? n.titulo : '???' }),
        el('div', { class: 'hint', text: (area ? area.nome : n.area) }),
        el('p', { text: has ? n.texto : 'Bilhete ainda não encontrado.' })));
    }
    box.appendChild(el('div', { class: 'modal-foot' }, el('button', { class: 'btn', onclick: close }, 'Fechar (Esc)')));
  });
}

export { modal };
