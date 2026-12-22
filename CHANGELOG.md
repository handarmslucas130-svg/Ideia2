# Changelog — Cinzas do Sertão

Formato baseado em Keep a Changelog. Versão do jogo = marco entregue (0.x); `version` de `data/balance.json` é a versão do esquema de dados (1).

## [0.1.0] — M0 (estrutura) — 2026-12-21
### Adicionado
- Dados de conteúdo e balanceamento em `data/`: `balance.json`, `classes.json` (3 classes, 12 habilidades, 6 ramos), `enemies.json` (12 inimigos, 4 chefes com ataques e fase 2), `items.json` (7 slots, 8 afixos, 12 lendários), `areas.json` (4 áreas), `texts.json` (diálogos, 8 bilhetes, 2 finais, tutorial, créditos).
- Núcleo: PRNG determinístico (`rng.js`), matemática isométrica (`math.js`), carregador de dados browser/Node (`data.js`).
- Gerador de masmorras determinístico com salas, corredores, eventos, baús, bilhetes e campo de fluxo para IA (`world/dungeon.js`).
- Loot: raridades com sorte extra, afixos escalonados por nível, lendários únicos por pool de classe, economia de venda/desmonte/melhoria (`loot/loot.js`).
- Save `save_v1`: 3 espaços + Covil, validação/saneamento, exportar/importar (`save/save.js`).
- Ferramentas: `tools/build.mjs` (valida e monta `dist/`), `tools/servidor.mjs` (porta 3000), `iniciar.sh`, `iniciar.bat`.
- Testes de lógica (`tests/`): 9 testes, incluindo 200 sementes de masmorra e 10.000 rolagens de item.
- Documentos: GDD, TASKS, DECISIONS, CREDITS, README, licenças MIT/CC BY 4.0/OFL.
- Recursos: fontes Rye e Bitter (OFL) e 94 ícones SVG do Game-icons.net (CC BY 3.0).

### Decidido
- Áudio será sintetizado por código (download da Kenney bloqueado) — D7.
- Cidade como tela; escala de inimigos/armas ajustada; economia em `balance.json`; regras de sorte de raridade e afixos — D8 a D13 em `DECISIONS.md`.

## [0.6.0] — M5 (balanceamento, desempenho e acessibilidade) — 2026-12-21
### Mudado
- Balanceamento em `data/balance.json`: `level.dmgPerLevelPct` 0,04 → 0,45, `weaponGrowth` 1,12 → 1,022, `upgrade.bonusPct` 0,08 → 0,04. Divisão de poder no nv 20: 56,5% de equipamento em média (54,8% / 55,1% / 57,3%), antes 93,2%; TTK de inimigo comum 18–49 s; DPS de fim de jogo ~630. `tests/loot.test.mjs` ajustado à nova curva.
- Ajustes → Acessibilidade: fonte em 3 níveis discretos (Pequeno 90%, Normal 100%, Grande 125%), com migração de saves antigos.
- Raridade deixa de depender só de cor: símbolos ● ◆ ★ ♛ no texto de raridade (detalhe do item, loja, toasts) e, no novo modo daltonismo, paleta Okabe-Ito em toda a interface e nos itens no chão.

### Adicionado
- Opção "Modo daltonismo" nos Ajustes (`settings.colorblind`).
- Aviso de ataque forte de chefe: faixa `⚠ {nome} — ataque forte!` na HUD, som `warn` (dois bipes) e clarão no impacto, atenuado por "Reduzir flashes".
- `docs/RELATORIO-M5.md` com medições de balanceamento, desempenho (59,5–59,9 FPS com 150 inimigos a 1280×720) e acessibilidade; decisões D24–D26.
- Teste de save para a fonte em 3 níveis e o modo daltonismo.

## [0.5.0] — M4 (arte e áudio finais) — 2026-12-21
### Adicionado
- Arte em “cordel sombrio” gerada por `tools/gen_art.py` (Pillow + NumPy, sem IA): `assets/img/capa.png` (1600×900), 3 retratos de classe (192×192), 4 telas de chefe (720×360), `ui_brasao.png` e `ui_ornato.png`.
- Integração da arte: abertura e menu com capa, brasão e ornato; retratos em seleção de save, criar personagem, HUD e inventário; tela de chefe com arte no modal de introdução.
- Áudio: camada de percussão extra (`layerBus`) para chefe e andares do Covil (`setLayer`), limite de 16 vozes por janela de 160 ms, efeitos novos `click`, `tick`, `victory` e `defeat`; clique global em botões/cartões, tique ao abrir bilhete, vitória ao derrotar chefe e ao escolher o final.

### Decidido
- Áudio 100% WebAudio sintetizado (revisão do D7): `tools/gen_audio.py` descartado, `assets/audio/` vazio — D23.

### Verificado
- No navegador: todas as imagens carregam (capa, retratos, chefes, brasão, ornato) e o áudio roda sem erros de console.

## [0.4.0] — M3 (menus, UI, save e ajustes) — 2026-12-21
### Corrigido
- Ajustes: a opção de acessibilidade "segurar para atacar" (`holdToAttack`, padrão ligado) agora controla o ataque contínuo; desligada, cada clique no inimigo dá um golpe só (`cmdBasic(x, y, hold)` no motor). Saves anteriores com `holdToMove` são migrados.
- Ajustes organizados em Áudio, Vídeo (tela cheia opcional), Acessibilidade, Teclas e Save.

### Verificado
- As 12 telas da especificação (§3.2) + morte, epílogo e Covil Eterno conferidas no navegador, com exportar/importar save, remapeamento de teclas e ataque por clique/segurando.

## [0.3.0] — M2 (todo o conteúdo) — 2026-12-21
### Adicionado
- Recurso por abate de inimigo marcado por classe (`mark.resourceOnKill` em `data/balance.json`: Jagunço 20, Caçador 25, Rezadeira 20), inclusive no Covil.
- Passivas: `dmgCrowd` (Isca, +10% dano contra inimigos lentos ou atordoados por ponto) aplicada automaticamente nas habilidades; `lifeOnHit` (Sangue-Frio) cura 1% da vida máxima por acerto básico, sem curar em dobro.
- Modal de introdução de chefe (`bossIntro`): overlay travado com o texto do chefe e botão "Lutar", uma vez por chefe ao despertar.
- Escolha final do Cramulhão (`ending`) com o texto `cramulhao_derrota` e os dois finais (Quitar a Dívida / Tomar o Lugar).
- `tools/sim.mjs`: simulação de balanceamento (poder por origem, luta contra chefe com bot, `--poder`, `--classe`, `--boss`, `--dif`, `--secs`).
- `tests/m2.test.mjs`: 9 testes de conteúdo (total 18).

### Decidido
- D17 a D21 em `DECISIONS.md` (passivas, recurso de marcado, intro de chefe, final, bot de simulação).

## [0.2.0] — M1 (protótipo jogável) — 2026-12-21
### Adicionado
- Motor de jogo DOM-free (`src/game.js`): áreas, fluxo de masmorra, IA por campo de fluxo (aggro 9 com linha de visão, leash 15), ataque básico e habilidades, projéteis, status, loot no chão, XP/nível, Cinzas, Dívida do chefe, morte/renascimento, Covil Eterno, eventos de jogo e save/load automático.
- Render em canvas isométrico (`src/render/`): tiles em offscreen, sprites procedurais, animações, partículas, câmera com tremor, feixes de loot, minimapa, telas de morte e de escolha de lendário; respeita `reduceShake`/`reduceFlashes`.
- Áudio 100% WebAudio (`src/audio/audio.js`): música por camada, efeitos e barramentos de volume.
- UI completa (`src/ui/`): abertura, menu, seleção de save, criação de personagem, cidade (Ferreiro, Boticário, Benzedeira, Portal do Sertão, Bilhetes, Descansar), HUD, inventário, personagem/talentos, mapa, pausa, ajustes (áudio/vídeo/acessibilidade/teclas/exportar-importar), créditos, escolha de lendário, epílogo e telas de chefe.
- Dados: 3 classes jogáveis, 12 inimigos, 4 chefes, 4 áreas, 12 lendários, 8 bilhetes, 2 finais.
- Testes de lógica: 9/9 verdes; build em `dist/` ok.

### Corrigido
- Tela presa ao voltar da masmorra para a cidade pelo portal (`App.tick` reestruturado).
- `app.toast` ausente que abortava o `rerender` das lojas (mostrava Cinzas antigas).

### Decidido
- D7 revisado (WebAudio em tempo real, sem WAVs); D14 (combate M1), D15 (derrota/renascimento), D16 (cidade e consertos) em `DECISIONS.md`.
