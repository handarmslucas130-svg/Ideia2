// Itens: cartão, tooltip com comparação e janela de Inventário / Personagem / Talentos.
import { DATA } from '../core/data.js';
import { el, clear, icon, modal, RARITY_NAME, RARITY_COLOR, RARITY_SYM, rarityLabel } from './dom.js';
import { itemStats, itemScore, sellValue, salvageValue, upgradeCost, weaponDamage, formatAffix } from '../loot/loot.js';
import * as CH from '../progression/character.js';
import * as EC from '../progression/economy.js';

export function itemFullName(it) { return it.nome + (it.nivel ? ` +${it.nivel}` : ''); }

function itemClassNote(it, classe) {
  if (it.classe && it.classe !== 'neutro' && it.classe !== classe) return DATA.classById[it.classe].nome;
  return null;
}

// Retorna o elemento de detalhe do item, com comparação opcional contra o item equipado no mesmo slot.
export function itemDetail(it, char, compareTo, opts = {}) {
  const slotDef = DATA.items.slots.find((s) => s.id === it.slot);
  const wrap = el('div', { class: 'item-detail r-' + it.raridade });
  wrap.appendChild(el('div', { class: 'tt-head' },
    el('div', { class: 'tt-ico' }, icon(it.icon)),
    el('div', {},
      el('div', { class: 'tt-name', text: itemFullName(it) }),
      el('div', { class: 'tt-sub', text: `${(slotDef && slotDef.nome) || it.slot} · ${rarityLabel(it.raridade)} · nível do item ${it.ilvl}` }))));
  const lead = it.lead ? DATA.leadById[it.lead] : null;
  if (lead) wrap.appendChild(el('div', { class: 'tt-lead' }, el('b', {}, 'Lendário: '), lead.desc));
  const note = itemClassNote(it, char.classe);
  if (note) wrap.appendChild(el('div', { class: 'tt-warn', text: `Feito para ${note} — outra classe não recebe o efeito especial.` }));
  if (it.raridade === 'lendario' && !lead) wrap.appendChild(el('div', { class: 'tt-warn', text: 'Lendário de outra classe: use na classe certa para o efeito especial.' }));
  if (it.slot === 'arma') {
    const wd = weaponDamage(it);
    wrap.appendChild(el('div', { class: 'tt-line tt-dmg', text: `Dano da arma: ${wd}  (DPS base ≈ ${(wd / (DATA.classById[char.classe].basic.cd || 0.65)).toFixed(1)})` }));
  }
  if (it.afixos && it.afixos.length) {
    const ul = el('ul', { class: 'tt-affixes' });
    for (const af of it.afixos) ul.appendChild(el('li', { text: formatAffix(af) }));
    wrap.appendChild(ul);
  } else if (it.raridade === 'comum') {
    wrap.appendChild(el('div', { class: 'tt-muted', text: 'Sem afixos. Itens de raridade maior trazem bônus.' }));
  }
  const sc = itemScore(it, DATA.classById[char.classe].basic.cd || 0.65);
  const cmp = compareTo && compareTo !== it ? itemScore(compareTo, DATA.classById[char.classe].basic.cd || 0.65) : null;
  const scoreRow = el('div', { class: 'tt-score' }, el('span', {}, `Poder: ${sc}`));
  if (cmp != null) {
    const d = Math.round((sc - cmp) * 10) / 10;
    scoreRow.appendChild(el('span', { class: d > 0 ? 'up' : d < 0 ? 'down' : 'eq', text: d > 0 ? ` ▲ +${d} melhor que o equipado` : d < 0 ? ` ▼ ${d} pior que o equipado` : ' = igual ao equipado' }));
  }
  wrap.appendChild(scoreRow);
  if (opts.extra) wrap.appendChild(opts.extra);
  return wrap;
}

// Tooltip flutuante (segue o mouse) para hover em células
function attachTip(node, it, char) {
  if (!it) return node;
  let tip = null;
  const show = (e) => {
    if (tip) return;
    tip = el('div', { class: 'floating-tip' }, itemDetail(it, char, char.equip[it.slot]));
    document.body.appendChild(tip);
    move(e);
  };
  const move = (e) => {
    if (!tip) return;
    const w = tip.offsetWidth || 280, h = tip.offsetHeight || 160;
    let x = e.clientX + 16, y = e.clientY + 14;
    if (x + w > window.innerWidth - 8) x = e.clientX - w - 12;
    if (y + h > window.innerHeight - 8) y = Math.max(8, window.innerHeight - h - 8);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  const hide = () => { if (tip) { tip.remove(); tip = null; } };
  node.addEventListener('mouseenter', show);
  node.addEventListener('mousemove', move);
  node.addEventListener('mouseleave', hide);
  node.addEventListener('mousedown', hide);
  return node;
}

// ---------- janela de inventário / personagem ----------
export function openInventory(app, startTab = 'equip') {
  const c = app.game.char;
  const b = DATA.balance;
  let tab = startTab;
  let sel = null; // { where: 'bag'|'equip', idx|slot }
  let confirmSellAll = null;

  let rootBox, body, foot;

  function selectedItem() {
    if (!sel) return null;
    return sel.where === 'bag' ? c.mochila[sel.idx] : c.equip[sel.slot];
  }

  const close = () => app.ui.popOverlay();
  function changed(msg) {
    app.commit();
    render();
    if (msg) app.toast(msg, 'info');
  }

  function doEquipBag(idx) {
    const it = c.mochila[idx];
    if (!it) return;
    if (CH.equipFromBag(c, idx)) { sel = { where: 'equip', slot: it.slot }; changed(`Equipado: ${it.nome}`); }
  }
  function doUnequip(slot) {
    if (CH.unequip(c, slot)) { sel = { where: 'bag', idx: c.mochila.length - 1 }; changed('Item guardado na mochila'); }
    else app.toast('Mochila cheia.', 'warn');
  }

  function render() {
    const pts = CH.freeTalentPoints(c);
    const tabs = el('div', { class: 'tabs' },
      tabBtn('equip', 'Equipamento', () => { tab = 'equip'; render(); }),
      tabBtn('bag', `Mochila (${c.mochila.length}/${b.bagSize})`, () => { tab = 'bag'; render(); }),
      tabBtn('talents', `Talentos${pts ? ` (${pts})` : ''}`, () => { tab = 'talents'; render(); }));
    body = el('div', { class: 'inv-body' });
    if (tab === 'equip') renderEquip();
    else if (tab === 'bag') renderBag();
    else renderTalents();
    clear(rootBox).appendChild(el('div', { class: 'modal-head' },
      el('div', {},
        el('div', { class: 'modal-title', text: `${c.nome} — ${DATA.classById[c.classe].nome}` }),
        el('div', { class: 'modal-sub', text: `Nível ${c.nivel} · ${DATA.balance.difficulty[c.dificuldade].nome} · Cinzas: ${c.cinzas}` })),
      el('button', { class: 'xbtn', title: 'Fechar (Esc)', onclick: close }, '✕')));
    rootBox.appendChild(tabs);
    rootBox.appendChild(body);
    rootBox.appendChild(foot);
  }
  function tabBtn(id, label, fn) {
    return el('button', { class: 'tab' + (tab === id ? ' active' : ''), onclick: fn }, label);
  }

  // ----- aba Equipamento -----
  function renderEquip() {
    const sheet = CH.characterSheet(c);
    const slotsCol = el('div', { class: 'slots-col' });
    for (const sd of DATA.items.slots) {
      const it = c.equip[sd.id];
      const cell = el('button', { class: 'slot-row' + (sel && sel.where === 'equip' && sel.slot === sd.id ? ' sel' : '') + (it ? ' r-' + it.raridade : ' empty'), onclick: () => { if (it) { if (sel && sel.where === 'equip' && sel.slot === sd.id) doUnequip(sd.id); else { sel = { where: 'equip', slot: sd.id }; render(); } } } },
        el('span', { class: 'slot-ico' }, icon(it ? it.icon : sd.icon)),
        el('span', { class: 'slot-txt' },
          el('span', { class: 'slot-name', text: sd.nome }),
          el('span', { class: 'slot-item', text: it ? itemFullName(it) : '— vazio —' })));
      slotsCol.appendChild(cell);
    }
    const statsCol = el('div', { class: 'stats-col' },
      el('div', { class: 'sec-title', text: 'Atributos' }),
      el('div', { class: 'stats-grid' }, sheet.map((s) => el('div', { class: 'stat' }, el('span', { text: s.nome }), el('b', { text: s.valor })))));
    const detailCol = el('div', { class: 'detail-col' });
    const it = selectedItem();
    if (it) {
      detailCol.appendChild(itemDetail(it, c, c.equip[it.slot]));
      if (sel.where === 'equip') {
        detailCol.appendChild(el('div', { class: 'row-btns' },
          el('button', { class: 'btn', onclick: () => doUnequip(it.slot) }, 'Guardar na mochila')));
        detailCol.appendChild(el('div', { class: 'hint', text: 'Clique de novo no slot para guardar. Para vender ou desmontar, use a mochila.' }));
      }
    } else {
      const cl0 = DATA.classById[c.classe];
      detailCol.appendChild(el('div', { class: 'equip-portrait' },
        el('img', { src: 'assets/img/retrato_' + c.classe + '.png', alt: 'Retrato de ' + cl0.nome }),
        el('div', {}, el('b', { class: 'slot-name', text: c.nome }), el('div', { class: 'hint', text: `${cl0.nome} · Nível ${c.nivel}` }))));
      detailCol.appendChild(el('div', { class: 'hint', text: 'Clique num slot equipado para ver os detalhes e guardar o item. Clique num item da Mochila para equipar.' }));
      const cl = DATA.classById[c.classe];
      detailCol.appendChild(el('div', { class: 'class-note' },
        el('div', { class: 'sec-title', text: `Classe: ${cl.nome} — ${cl.resource.nome}` }),
        el('p', { text: cl.origem }),
        el('p', { class: 'hint', text: `Ataque básico: ${cl.basic.nome}. Habilidades: ${cl.skills.map((s) => `${s.nome} (nível ${s.unlock})`).join(', ')}.` })));
    }
    body.appendChild(el('div', { class: 'inv-grid equip' }, slotsCol, statsCol, detailCol));
  }

  // ----- aba Mochila -----
  function renderBag() {
    const bar = el('div', { class: 'bag-bar' },
      el('button', { class: 'btn small', onclick: () => { sortBag(); changed('Mochila ordenada'); } }, 'Ordenar'),
      confirmSellAll === 'sell'
        ? el('span', { class: 'confirm' }, 'Vender todos os comuns? ', el('button', { class: 'btn small danger', onclick: () => { bulk('sell'); } }, 'Sim'), el('button', { class: 'btn small', onclick: () => { confirmSellAll = null; render(); } }, 'Não'))
        : el('button', { class: 'btn small', onclick: () => { confirmSellAll = 'sell'; render(); } }, 'Vender todos os comuns'),
      confirmSellAll === 'salv'
        ? el('span', { class: 'confirm' }, 'Desmontar todos os comuns? ', el('button', { class: 'btn small danger', onclick: () => { bulk('salv'); } }, 'Sim'), el('button', { class: 'btn small', onclick: () => { confirmSellAll = null; render(); } }, 'Não'))
        : el('button', { class: 'btn small', onclick: () => { confirmSellAll = 'salv'; render(); } }, 'Desmontar todos os comuns'),
      el('span', { class: 'hint', text: 'Clique esquerdo equipa · clique direito vende/desmonta/trava' }));
    const grid = el('div', { class: 'bag-grid' });
    for (let i = 0; i < b.bagSize; i++) {
      const it = c.mochila[i];
      if (!it) { grid.appendChild(el('div', { class: 'cell empty' })); continue; }
      const cell = el('button', {
        class: 'cell r-' + it.raridade + (sel && sel.where === 'bag' && sel.idx === i ? ' sel' : '') + (it.travado ? ' locked' : ''),
        onclick: () => { if (sel && sel.where === 'bag' && sel.idx === i) doEquipBag(i); else { sel = { where: 'bag', idx: i }; render(); } },
        oncontextmenu: (e) => { e.preventDefault(); sel = { where: 'bag', idx: i }; confirmSellAll = null; render(); },
      }, icon(it.icon), el('span', { class: 'cell-rc', title: RARITY_NAME[it.raridade], text: RARITY_SYM[it.raridade] }), it.nivel ? el('span', { class: 'cell-plus', text: '+' + it.nivel }) : null, it.travado ? el('span', { class: 'cell-lock', text: '🔒' }) : null);
      attachTip(cell, it, c);
      grid.appendChild(cell);
    }
    const detailCol = el('div', { class: 'detail-col' });
    const it = selectedItem();
    if (it) {
      detailCol.appendChild(itemDetail(it, c, c.equip[it.slot]));
      const up = upgradeCost(it);
      const btns = el('div', { class: 'row-btns wrap' },
        el('button', { class: 'btn primary', onclick: () => doEquipBag(sel.idx) }, 'Equipar'),
        el('button', { class: 'btn', onclick: () => { const v = EC.sellBagItem(c, sel.idx); sel = null; changed(`Vendido por ${v} Cinzas`); app.audio.play('gold'); } }, `Vender (+${sellValue(it)})`),
        el('button', { class: 'btn', onclick: () => { const v = EC.salvageBagItem(c, sel.idx); sel = null; changed(`Desmontado por ${v} Cinzas`); app.audio.play('gold'); } }, `Desmontar (+${salvageValue(it)})`),
        up != null ? el('button', { class: 'btn', onclick: () => { const r = EC.upgradeBagItem(c, sel.idx); if (r.ok) { app.audio.play('chest'); changed(`Melhorado para +${c.mochila[sel.idx].nivel}`); } else app.toast(r.msg, 'warn'); } }, `Melhorar (+${up} Cinzas)`) : el('span', { class: 'hint', text: 'Melhoria máxima (+5)' }),
        el('button', { class: 'btn', onclick: () => { it.travado = !it.travado; changed(it.travado ? 'Item travado' : 'Item destravado'); } }, it.travado ? 'Destravar' : 'Travar'));
      detailCol.appendChild(btns);
    } else detailCol.appendChild(el('div', { class: 'hint', text: 'Escolha um item da mochila. Clique de novo no item selecionado para equipar. Itens travados não entram em "vender/desmontar todos os comuns".' }));
    body.appendChild(bar);
    body.appendChild(el('div', { class: 'inv-grid bag' }, grid, detailCol));
  }

  function sortBag() {
    const order = Object.fromEntries(DATA.items.slots.map((s, i) => [s.id, i]));
    const rr = { comum: 0, incomum: 1, raro: 2, lendario: 3 };
    c.mochila.sort((a, x) => (order[a.slot] - order[x.slot]) || (rr[x.raridade] - rr[a.raridade]) || (x.ilvl - a.ilvl));
    sel = null;
  }
  function bulk(kind) {
    let total = 0, n = 0;
    for (let i = c.mochila.length - 1; i >= 0; i--) {
      const it = c.mochila[i];
      if (it.raridade !== 'comum' || it.travado) continue;
      total += kind === 'sell' ? EC.sellBagItem(c, i) : EC.salvageBagItem(c, i); n++;
    }
    sel = null; confirmSellAll = null;
    app.commit(); render();
    app.toast(n ? `${n} itens ${kind === 'sell' ? 'vendidos' : 'desmontados'} por ${total} Cinzas` : 'Nenhum item comum para ' + (kind === 'sell' ? 'vender' : 'desmontar'), n ? 'info' : 'warn');
    if (n) app.audio.play('gold');
  }

  // ----- aba Talentos -----
  function renderTalents() {
    const pts = CH.freeTalentPoints(c);
    const cl = DATA.classById[c.classe];
    const head = el('div', { class: 'tal-head' },
      el('div', {}, el('b', { text: `Pontos livres: ${pts}` }), el('span', { class: 'hint', text: ` (1 por nível; total ${CH.totalTalentPoints(c)}, gastos ${CH.spentTalentPoints(c)})` })),
      (() => {
        const cost = CH.respecCost(c);
        return el('button', { class: 'btn small' + (c.cinzas < cost ? ' disabled' : ''), title: 'Devolve todos os pontos de talento', onclick: () => { if (CH.respecTalents(c)) { app.audio.play('altar'); changed('Talentos redistribuídos'); } else app.toast('Cinzas insuficientes para o respec.', 'warn'); } }, cost === 0 ? 'Respec (grátis)' : `Respec (${cost} Cinzas)`);
      })());
    const skills = el('div', { class: 'tal-sec' }, el('div', { class: 'sec-title', text: 'Habilidades' }));
    for (const s of cl.skills) {
      const unlock = CH.skillUnlocked(c, s.id);
      const lvl = CH.skillLevel(c, s.id);
      const row = el('div', { class: 'tal-row' + (unlock ? '' : ' locked') },
        el('div', { class: 'tal-ico' }, icon(s.icon)),
        el('div', { class: 'tal-info' },
          el('div', { class: 'tal-name' }, `${s.nome} `, el('span', { class: 'tal-lvl', text: unlock ? `Nível ${lvl}/${b.skills.maxLevel}` : `Desbloqueia no nível ${s.unlock}` })),
          el('div', { class: 'tal-desc', text: s.desc }),
          el('div', { class: 'tal-meta', text: `Custo: ${s.cost} · Recarga: ${s.cd}s${s.mult ? ` · Multiplicador: ${Math.round(s.mult * 100)}%` : ''}` })),
        el('button', { class: 'btn small plus', disabled: !unlock || lvl >= b.skills.maxLevel || pts <= 0, onclick: () => { if (CH.learnSkillPoint(c, s.id)) { app.audio.play('levelup'); changed(); } } }, '+'));
      skills.appendChild(row);
    }
    const branches = el('div', { class: 'tal-sec' }, el('div', { class: 'sec-title', text: 'Ramos passivos' }));
    for (const br of cl.branches) {
      const col = el('div', { class: 'tal-branch' }, el('div', { class: 'branch-title', text: br.nome }));
      for (const p of br.passivas) {
        const pl = CH.passivePoints(c, p.id);
        col.appendChild(el('div', { class: 'tal-row small' },
          el('div', { class: 'tal-info' },
            el('div', { class: 'tal-name' }, `${p.nome} `, el('span', { class: 'tal-lvl', text: `${pl}/${b.skills.branches.maxPoints}` })),
            el('div', { class: 'tal-desc', text: p.desc })),
          el('button', { class: 'btn small plus', disabled: pl >= b.skills.branches.maxPoints || pts <= 0, onclick: () => { if (CH.learnPassive(c, p.id)) { app.audio.play('levelup'); changed(); } } }, '+')));
      }
      branches.appendChild(col);
    }
    body.appendChild(el('div', { class: 'talents' }, head, skills, branches,
      el('div', { class: 'hint', text: 'Respec: o primeiro é grátis; cada respec depois custa 150 × o número de respecs já feitos. Também disponível na Benzedeira, na cidade.' })));
  }

  rootBox = el('div', { class: 'panel modal inv-modal' });
  foot = el('div', { class: 'modal-foot' }, el('button', { class: 'btn', onclick: close }, 'Fechar (Esc)'));
  render();
  app.ui.pushOverlay(el('div', { class: 'modal-back wide' }, rootBox), () => app.commit());
}
