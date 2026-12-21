# Tarefas — Cinzas do Sertão

Status: `[ ]` a fazer · `[~]` em andamento · `[x]` feito e verificado.

## M0 — Estrutura
- [x] Especificação aprovada (`docs/ESPECIFICACAO.md`)
- [x] Pastas do projeto e fontes OFL (Rye, Bitter) com `OFL-*.txt`
- [x] Ícones SVG CC BY 3.0 (94 slugs do Game-icons.net)
- [x] Áudio: download da Kenney bloqueado → plano B (síntese própria) em `DECISIONS.md`
- [x] `data/balance.json`, `data/classes.json`, `data/enemies.json`, `data/items.json`, `data/areas.json`, `data/texts.json`
- [x] `src/core/{rng,math,data}.js`
- [x] `src/world/dungeon.js` (gerador, colisão, campo de fluxo) + testes (200 sementes)
- [x] `src/loot/loot.js` (raridades, afixos, lendários, economia) + testes (10.000 rolagens)
- [x] `src/save/save.js` (save_v1, 3 espaços + Covil, exportar/importar) + testes
- [x] `tools/build.mjs` (valida dados e monta `dist/`), `tools/servidor.mjs`, `iniciar.sh`, `iniciar.bat`
- [x] `index.html`, `styles.css`, `src/main.js` (esqueleto de boot)
- [x] `node --test`: 9/9 verdes
- [x] Build e servidor na porta 3000 respondendo (HTTP 200)
- [x] Docs: `TASKS.md`, `DECISIONS.md`, `CHANGELOG.md`, `CREDITS.md`, `README.md`, `LICENSE`, `LICENSE-DOCS`, `docs/GDD.md`

## M1 — Protótipo jogável (1 classe, Vila Seca → Mula-sem-Cabeça)
- [x] Simulação DOM-free (`src/game.js`): estados cidade/masmorra, movimento e colisão, básico + habilidades, inimigos e IA, projéteis, loot no chão, XP/nível, Cinzas, morte/renascer, save/load
- [x] Render em canvas: tiles iso offscreen, sprites, partículas, câmera, feixes de loot
- [x] UI: HUD, criar personagem, cidade, inventário básico, morte
- [x] Teste de fumaça do laço completo no navegador

Evidência do M1 (navegador, Chromium via preview): chefe Mula-sem-Cabeça morto em 39,7 s → baú → escolha de lendário → item equipado; portal E → cidade; Ferreiro/Boticário/Benzedeira/Portal/Bilhetes; Dívida do Velho; respec; Covil Eterno (entrar, abandonar); Ajustes (sliders, teclas, exportar/importar); Créditos; final (Quitar a Dívida → epílogo → menu); morte → MORTO → Espaço → renascido (50% vida, −10% Cinzas, área recriada); nota, altar (+15% dano), descanso e Cofre (3 ondas, 5 pendentes).

## M2 — Todo o conteúdo
- [x] 3 classes e 15 habilidades, 2 ramos × 3 passivas, respec
- [x] 12 inimigos, 4 chefes (2 fases, Dívida), 4 áreas e 2 finais
- [x] 12 lendários, 8 afixos, 7 slots, baús, bilhetes, Altar, Cofre, Dívida do Velho
- [x] Covil Eterno (10 andares, 6 modificadores), 3 dificuldades, lojas do Ferreiro e Boticário
- [x] Testes de lógica completos + simulação de balanceamento

Evidência do M2: `node --test tests/*.test.mjs` → 18/18 verdes (9 novos em `tests/m2.test.mjs`: passivas `dmgCrowd`/`lifeOnHit`, recurso por abate de marcado com `mark.resourceOnKill`, Dívida, fases de chefe, 2 finais, Covil); `node tools/build.mjs` ok; `tools/sim.mjs` criado e rodado (`--poder`, `--boss`, `--secs`). No navegador (1280×720): intro do chefe (modal travado, "Lutar", 1× por chefe), escolha final do Cramulhão (texto `cramulhao_derrota`, Quitar/Tomar), epílogo do final `quitar` salvo em `meta.endings`, sem erros no console. O bot do `sim.mjs` não vence chefes na faixa de nível — calibragem de TTK/poder fica no M5 (ver DECISIONS D21).

## M3 — Menus, UI, save e ajustes
- [x] 12 telas da especificação (título, seleção de save, criar personagem, cidade, masmorra/HUD, inventário, personagem/talentos, mapa, ferreiro, boticário, benzedeira, fim/créditos)
- [x] Ajustes (áudio, vídeo, acessibilidade, teclas, exportar/importar save)

Evidência do M3: revisão das 12 telas + tela de morte + epílogo + Covil contra a §3.2 da especificação. Corrigido: opção de acessibilidade "segurar para atacar" agora funciona de verdade (`holdToAttack`, `game.cmdBasic(x, y, hold)`; desmarcada = um golpe por clique), Ajustes separados em Áudio, Vídeo (botão "Alternar" tela cheia opcional), Acessibilidade, Teclas e Save; saves antigos com `holdToMove` são migrados (`validateSave`). No navegador (1280×720, host de preview): abertura 16+, menu (Continuar/Novo jogo/Covil Eterno/Créditos/Ajustes/Sair), seleção de espaço, criar personagem (classe, nome, origem em cordel, dificuldade, Começar), cidade com tutorial e cartões (Ferreiro, Boticário, Benzedeira, Portal, Bilhetes), HUD na Vila Seca, inventário com abas Equipamento/Mochila/Talentos, mapa (M), pausa (Esc), Ajustes (exportar → importar válido ok, importar lixo recusado com aviso, remapear Poção Q→R→Q, alternar `holdToAttack`), Créditos, Covil Eterno (seleção de personagem e modal da Benzedeira). Combate: com `holdToAttack` desligado, 1 golpe por clique (`Facão` 1×, alvo automático limpo); ligado, ataque contínuo até o alvo cair (41 golpes). Testes `node --test tests/*.test.mjs` 18/18; `node tools/build.mjs` ok.

## M4 — Arte e áudio finais
- [x] `tools/gen_art.py` (capa, retratos, telas de chefe, ícones de UI) e integração
- [x] Áudio WebAudio sintetizado em tempo real (7 faixas + ~25 efeitos) com 3 barramentos (master, música, efeitos) e camada de percussão extra para chefe/Covil

Evidência do M4: `python3 tools/gen_art.py` (Pillow 13.0.0 + NumPy 2.5.5) gerou 10 PNGs em `assets/img/`: `capa.png` (1600×900), 3 retratos de classe (192×192), 4 telas de chefe (720×360), `ui_brasao.png` e `ui_ornato.png`. Integração: abertura e menu com capa + brasão + ornato, seleção de save e criar personagem com retrato, HUD com retrato, inventário com retrato na aba Equipamento (vazio), modal de chefe com arte. No navegador (host de preview): imagens carregadas (`naturalWidth > 0`) em todas as telas; Console sem erros; ÁudioContext em `running`, `setLayer(0.6)` altera `layerBus.gain`, `play('click'|'tick'|'victory'|'defeat'|'legendary'|'drop_lendario')` sem exceção; limite de 16 vozes/160 ms; som de clique global em botões/cartões, tique ao abrir bilhete, vitória ao matar chefe e ao escolher final. `node --test tests/*.test.mjs` 18/18; `node tools/build.mjs` ok (10 PNGs copiados para `dist/assets/img/`).

## M5 — Balanceamento, desempenho, acessibilidade
- [x] Simulação de balanceamento dentro das faixas (poder 55/45, TTK, economia)
- [x] Medição de desempenho com 150 inimigos
- [x] Revisão de acessibilidade (daltonismo, redução de flash/tremor, escala de fonte)

Evidência do M5: ver `docs/RELATORIO-M5.md`. Balanceamento só em `data/balance.json` (`level.dmgPerLevelPct` 0,45; `weaponGrowth` 1,022; `upgrade.bonusPct` 0,04): `node tools/sim.mjs --poder` dá nv 20 = 54,8% / 55,1% / 57,3% (jagunço/caçador/rezadeira; antes 93,2%), TTK comum 18–49 s, DPS de fim ~630; bot de chefes 1/12 vs 0/12 (D21 — não confiável). Desempenho no navegador a 1280×720 com 140–150 inimigos e combate ativo: 59,5–59,9 FPS (p50 16,7 / p95 16,8 ms; `draw` médio 1,28 ms), heap 7–9 MB oscilando com GC em ~2 min de teste, DOM 145 nós estável, listas transitórias drenadas (10 min contínuos não foram rodados: o harness corta em 60 s; ver limitações no relatório). Acessibilidade: fonte em 3 níveis (90/100/125%, migração em `validateSave`), modo daltonismo (paleta Okabe-Ito + símbolos ● ◆ ★ ♛ no detalhe, mochila, loja e toasts) e aviso `⚠ {nome} — ataque forte!` com som e clarão (atenuado por "Reduzir flashes"), tudo verificado no navegador; `node --test tests/*.test.mjs` 19/19; `node tools/build.mjs` ok.

## M6 — Testes finais, build, entrega
- [x] Testes finais (unitários + fumaça no navegador), build em `dist/`
- [x] ZIP `< 25 MB`, README/CREDITS/CHANGELOG finais
- [x] Commit, push da branch e PR para `main` via `cloud_git`
- [x] Preview na porta 3000 e relatório final

Evidência do M6: `node --test tests/*.test.mjs` 19/19; `node tools/build.mjs` ok (`dist/` com 10 PNGs, fontes, ícones, `src/`, `data/`). Fumaça no navegador (host de preview, janela 1280×720): abertura → clique em "Clique para começar" → menu → Novo jogo → espaço 2 → nome "Fumo", Caçador, Cabra → Começar → cidade (Almas Novas) → Portal do Sertão → "Viajar para Vila Seca" → andar com D/S, ataque com o mouse, habilidade `1`, inventário com `I` → `Esc`; **0 erros** de console/página. ZIP `cinzas-do-sertao.zip` com **8,3 MB** (331 arquivos, inclui `dist/`, exclui `.git/` e `tmp/`). Branch `freebuff/559df1629b5f43e459e17a9c` enviada e PR #1 aberto para `main` em `handarmslucas130-svg/Ideia2` (https://github.com/handarmslucas130-svg/Ideia2/pull/1). Preview na porta 3000 via `node tools/servidor.mjs 3000` / `cloud_show_dev_server(3000)`. Limitações conhecidas no `docs/RELATORIO-M5.md` (vazamento medido por ~2 min, não 10 min; FPS em navegador na nuvem).
