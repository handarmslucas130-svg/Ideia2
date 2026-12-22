# Decisões — Cinzas do Sertão

Decisões tomadas durante a execução autônoma (Fase 2), além das D1–D6 da especificação.

## D7 — Áudio sintetizado por código (plano B da Kenney)
- **Contexto:** M0. O download dos pacotes da Kenney (RPG Audio, Impact Sounds, Interface Sounds) falhou: o site responde 403 sem sessão de navegador e os links diretos devolvem HTML, não ZIP. Não há `ffmpeg` no ambiente.
- **Decisão:** aplicar o plano B do BLOCO 8 — todos os ~25 efeitos e as 7 músicas serão sintetizados por código (`tools/gen_audio.py`, NumPy → WAV 22.050 Hz mono/estéreo). Sem voz.
- **Consequência:** nenhum crédito à Kenney é necessário; os áudios entram em `CREDITS.md` como criação própria (MIT). Tamanho controlado pelo formato WAV 22.050 Hz.

## D8 — Cidade como tela (não masmorra explorável)
- **Contexto:** a especificação lista a Cidade/Acampamento como tela com 3 NPCs, portal e serviços. Fazer a cidade como cena de canvas andável adicionaria custo sem requisito de jogo.
- **Decisão:** a cidade é uma tela própria (DOM sobre arte de fundo) com os três NPCs (Benzedeira, Ferreiro, Boticário), portal para a próxima área, Covil Eterno e ajustes. A masmorra é a parte em canvas isométrico.
- **Consequência:** o save guarda `areaId = "cidade"` quando o personagem está na cidade; ao carregar, volta para a cidade.

## D9 — Escala de inimigos e arma
- **Contexto:** `weaponGrowth` 1,18 do rascunho inicial do balanceamento fazia a arma de nível 20 causar ~16× o dano inicial, enquanto inimigos escalavam por vida/dano linear por nível — o jogador mataria qualquer inimigo em 1 golpe no fim.
- **Decisão:** `weaponGrowth = 1,12` (arma nv 20 ≈ 8,6× nv 1, ~103 de dano base); inimigos: `hp = hpBase × (1 + 0,45 × (nível − 1))`, `dano = dmgBase × (1 + 0,18 × (nível − 1))` (parâmetros em `data/balance.json`).
- **Ajuste fino:** feito na simulação do M5, registrado no CHANGELOG.

## D10 — Economia em `data/balance.json`
- A especificação cita `data/economy.json` para a escala de melhoria; para manter **todos** os números de balanceamento em um único lugar, a economia fica em `data/balance.json` (chaves `sellMult`, `salvagePct`, `upgrade`, `economy`, `events`, `legendary`).

## D11 — Sorte de raridade
- Raridade rolada por faixas 55/30/13/2%; `luckRolls` extras (elite +1, chefe +1, baú raro +1, baú lendário +2, Cofre +1) repetem a rolagem e ficam com a **melhor** raridade. `minRarity` eleva o piso (chefe garante raro ou melhor; baú do Covil garante raro ou melhor).
- Lendário só sai do pool da classe do jogador + neutros e nunca repete um lendário já possuído; com o pool esgotado, cai para raro. Primeiro abate de chefe e Dívida do Velho usam escolha garantida entre 3 (`rollLegendaryChoice`).

## D12 — Rolagem de afixos
- O valor do afixo é o ponto médio da faixa interpolada entre nível 1 e nível 20 (`affixValue`); lendários ficam no quartil superior (75%) da faixa. Acessórios usam +vida 10–20 → 80–160 (em vez de 200–400 do rascunho) para não inflar a vida máxima em ~1.800 no nível 20; ajuste validado na simulação do M5.

## D13 — Covil no save
- `save_v1.slots` guarda os 3 espaços da campanha; `save_v1.covil` guarda um retrato do personagem em expedição no Covil Eterno (andar atual, melhor andar, modificador). Ao entrar no Covil a partir da campanha, o personagem é copiado para `covil`; ao sair, o andar atual é zerado e o melhor andar fica registrado no personagem.
- O Covil não tem chefe: a última sala é a "sala do fim" (`type: "end"`), com baú raro ou melhor garantido.

## D7 (revisado) — Áudio sintetizado em tempo real (WebAudio)
- **Contexto:** os WAVs gerados por script ocupariam dezenas de MB e não se adaptariam ao ritmo do jogo (música por área, fases de chefe).
- **Decisão:** todo o áudio é sintetizado em tempo real com WebAudio (`src/audio/audio.js`), sem arquivos de som; `assets/audio/` fica vazio. Três barramentos (música, efeitos, ambiente) com volumes de `save.settings`; música gerada por padrão de notas por área e camada extra na fase 2 de chefe.
- **Consequência:** nenhum crédito de terceiros para som; tamanho do build fica pequeno; o áudio só existe com o jogo aberto no navegador.

## D14 — Combate do M1 (telegrafia, aggro, leash, dano)
- **Contexto:** no primeiro teste jogável os 12 inimigos comuns matavam rápido demais e perseguiam o jogador pela masmorra inteira.
- **Decisão:** dano dos 12 inimigos comuns ×0,6 em `data/enemies.json`; aggro de 9 tiles com linha de visão (campo de fluxo); leash de 15 tiles (volta ao posto e cura); todo ataque inimigo é telegrafado (windup) antes de causar dano. O ajuste fino de balanceamento é o da simulação do M5.
- **Consequência:** chefes com HP grande (Cramulhão 18.600) exigem equipamento e talentos; a Rezadeira ainda não vence o Cramulhão na simulação sem cabeça — anotado para o M5.

## D15 — Derrota e renascimento
- **Decisão:** `game.killPlayer()` marca o jogador morto e `game.respawn()` recria a área inteira (inimigos renascem, chefe recomeça, jogador no início da área, `reviveHpPct = 0,5` da vida e perda de `goldLossPct` das Cinzas, conforme a especificação §"Derrota"). A tela de morte é desenhada no próprio canvas ("MORTO" / "Pressione ESPAÇO ou clique para renascer"); `Espaço`/clique em `main.js` chamam `respawn`.
- **Consequência:** o evento `death` da UI é um no-op; sair da masmorra e voltar depois recomeça a área.

## D16 — Cidade em tela própria + consertos do M1
- A cidade (Almas Novas) é uma tela DOM (`ui.showCity`) sobre fundo estilizado; os serviços são modais (`ui/shop.js`).
- `App.tick` só avança o jogo quando `ui.screen === 'game'` e `g.player` existe, mas processa eventos e sincroniza a UI sempre que há personagem carregado — isso consertou a tela presa ao sair da masmorra pelo portal.
- `App.toast` delega para `UI.toast`; sem ele, o `rerender` das lojas abortava com exceção e mostrava Cinzas antigas.
- "Sair" no menu chama `window.close()`; quando o navegador bloqueia, aparece um toast explicando para fechar a aba.
- Rebind de teclas grava em `save.settings.keymap` (ex.: `h1: "g"`), usado pelo HUD e pelos atalhos.

## D17 — Passivas `dmgCrowd` (Isca) e `lifeOnHit` (Sangue-Frio)
- **Contexto:** `classes.json` define Isca como "+10% dano contra inimigos lentos ou atordoados por ponto" (`stat: dmgCrowd`) e Sangue-Frio como "Cura 1% da vida por acerto corpo a corpo por ponto" (`stat: lifeOnHit`). Nenhuma das duas tinha efeito no motor do M1.
- **Decisão:** `dmgCrowd` multiplica o dano das habilidades (e do básico) apenas contra inimigos com `slowT > 0` ou `stunT > 0`; em `hitEnemyWithSkill` o modificador `crowd: true` é aplicado automaticamente quando `!opts.basic`. `lifeOnHit` cura `hpMax × talentSum('lifeOnHit')` (1%/ponto) por acerto do ataque básico; a linha de `lifestealPct` não é somada duas vezes (o básico não aplica `lifestealPct` além do próprio `lifeOnHit`).
- **Consequência:** os talentos passam a ter efeito real sem novo dado de balanceamento; os valores vêm só de `classes.json`.

## D18 — Recurso por abate de inimigo marcado
- **Contexto:** a especificação diz que abater um inimigo marcado devolve recurso, mas a quantidade não estava em `classes.json`.
- **Decisão:** `balance.json → mark.resourceOnKill` (`jagunco: 20`, `cacador: 25`, `rezadeira: 20`), aplicado em `killEnemy` também no Covil Eterno.
- **Consequência:** o número fica em `data/balance.json`, ajustável no M5 sem tocar no código.

## D19 — Diálogo de chefe (modal de introdução)
- **Contexto:** os textos de chefe (`DATA.texts.chefes[id]`) existiam desde o M0, mas não apareciam ao acordar o chefe.
- **Decisão:** ao despertar um chefe pela primeira vez naquela área (`e.introShown`), o motor emite `bossIntro` e a UI abre um modal travado (pausa o jogo enquanto aberto) com nome, texto do chefe e botão "Lutar" (além do ✕ com rótulo "Fechar"). Aparece 1× por chefe por área.
- **Consequência:** o jogador é avisado antes do combate; recarregar o save recomeça a área e o modal aparece de novo.

## D20 — Escolha final do Cramulhão
- **Decisão:** ao matar o Cramulhão fora do Covil, a fila de escolhas recebe `legendary` (primeira vitória) e em seguida `ending`. O modal de final mostra o título "O Cramulhão caiu" e usa o texto `cramulhao_derrota`; os botões "Quitar a Dívida" e "Tomar o Lugar" chamam `chooseEnding(id)`, que grava `char.final`, `save.meta.endings` e mostra o epílogo (`ui.showEnding`). Com os dois finais no save, `campanha` fica verdadeira.
- **Consequência:** os dois finais e o epílogo são alcançáveis sem sair da área; o botão "Voltar ao menu" e "Créditos" do epílogo seguem o fluxo do M1.

## D21 — Simulação de chefes no `tools/sim.mjs`
- **Contexto:** o bot do `sim.mjs` (sem esquiva humana perfeita) morre repetidamente para adds e telegrafias na faixa de nível prevista e, com `respawn()`, a área recomeça com o chefe em 100% de vida. Resultado atual: 0/12 vitórias automáticas em 120 s (Vila Seca/Cabra), Jagunço nv 9 vence a Mula-sem-Cabeça em 76,1 s com 7 mortes. A análise do motor (`tmp/dbg.mjs`): o dano do jogador está correto (chefe de 100% a 63% em 9 s); o bot recebe golpes dos adds e do chefe.
- **Decisão:** não gastar mais tempo no bot agora; registrar o resultado como sinal de balanceamento para o M5, quando TTK, dano dos adds e poder por origem (equipamento hoje domina em níveis altos: 93,2% no nv 20 vs. alvo 55/45) serão calibrados em `data/*.json` e medidos com `tools/sim.mjs`.
- **Consequência:** `--poder` funciona hoje (mede a divisão equipamento/nível); `runBoss` serve de teste de fumaça até o ajuste do M5.

## D22 — "Segurar para atacar" e seção Vídeo nos Ajustes
- **Contexto:** o save tinha `holdToMove` (rótulo "Segurar clique para andar (sem manter ataque)") sem nenhum efeito no jogo, e a §3.2/§3.6 pede a opção "segurar para atacar" e a seção de vídeo nos Ajustes.
- **Decisão:** trocar por `holdToAttack` (padrão `true`). Ligado: segurar o botão esquerdo no inimigo ataca continuamente (como já era). Desligado: `cmdBasic(x, y, false)` não mantém `holdBasic` e o alvo automático é limpo após o primeiro golpe — um golpe por clique. Em Vídeo entra um botão "Alternar" para tela cheia opcional (Fullscreen API; a spec proíbe apenas tela cheia obrigatória).
- **Consequência:** saves antigos são migrados em `validateSave` (remove `holdToMove`, mantém `holdToAttack: true`). Testes de lógica não mudam; comportamento novo verificado no navegador.

## D23 — Arte final em PNG procedural e áudio só WebAudio
- **Contexto:** o plano do M4 previa `tools/gen_audio.py` para gerar 7 músicas e ~25 efeitos em arquivo, mas o D7 revisado fixou o áudio 100% sintetizado em tempo real no navegador (`src/audio/audio.js`), sem arquivos em `assets/audio/`. A arte ainda era só SVG/CSS.
- **Decisão:** descartar `tools/gen_audio.py`; o M4 entrega as 7 faixas e os ~25 efeitos já no WebAudio, agora com 3 barramentos (master, música, efeitos), camada de percussão extra (`layerBus`) para chefe e andares do Covil, limite de vozes e sons de clique/tique/vitória/derrota. A arte nova é gerada por `tools/gen_art.py` (Pillow + NumPy, sem IA) em estilo cordel sombrio: `capa.png`, 3 retratos, 4 telas de chefe, `ui_brasao.png`, `ui_ornato.png`, todas em `assets/img/` e creditadas em `CREDITS.md` como obra própria do projeto (CC BY 4.0).
- **Consequência:** `assets/audio/` permanece vazio; o build copia `assets/img/` para `dist/`. Licenças seguem só CC0/CC BY 3.0/OFL para terceiros.

## D24 — Curva de poder no M5 (balanceamento só em `data/balance.json`)
- **Contexto:** no M4 o equipamento dominava o poder no nível alto (93,2% no nv 20) porque `level.dmgPerLevelPct` era 0,04 e a arma crescia 12% por nível de item (`weaponGrowth` 1,12), enquanto a métrica `--poder` (`1 - noGear/full`) cancela o multiplicador de nível e mede só arma + afixos contra o total.
- **Decisão:** `level.dmgPerLevelPct` 0,04 → 0,45; `weaponGrowth` 1,12 → 1,022; `upgrade.bonusPct` 0,08 → 0,04. Resultado: nv 20 em 54,8% / 55,1% / 57,3% (jagunço/caçador/rezadeira), alvo 55/45; nv 5–15 ficam entre 18% e 45%. A linha da spec que citava arma 12 → ~275 no nv 20 já tinha sido contrariada pelo D9; prevalece a curva nova.
- **Consequência:** a curva de dano do jogador fica `12 * 1.022^(ilvl-1) * (1 + 0.04*nivel)` e o nível do jogador multiplica o dano por `1 + 0.45*(nivel-1)`. A vida e o dano dos inimigos usam as curvas próprias em `data/balance.json` (`enemy.hpGrowth` e `enemy.dmgGrowth`), que não foram alteradas. `tests/loot.test.mjs` foi ajustado. O bot de chefes (`tools/sim.mjs --secs 60`) passou de 0/12 para 1/12 vitórias; o bot não é medida confiável de TTK (D21) e a curva analítica de TTK fica em 18–49 s (nv 5→18), DPS de fim de jogo ~630. Detalhes em `docs/RELATORIO-M5.md`.

## D25 — Fonte em 3 níveis e modo daltonismo
- **Contexto:** a §3.6 da especificação pede fonte em 3 níveis discretos e opção para daltonismo; o M4 tinha slider contínuo de 80–140% e nenhuma opção de daltonismo (raridade só por cor em vários lugares).
- **Decisão:** `settings.fontSize` passa a ser um de {90, 100, 125}, escolhido por três botões (Pequeno/Normal/Grande) nos Ajustes; `validateSave` migra valores antigos para o nível mais próximo (≥113 → 125, ≤92 → 90, senão 100). Nova opção `settings.colorblind` (padrão `false`): com ela `body.cb` ativa a paleta Okabe-Ito para raridades (CSS, `RARITY_COLOR_CB` no renderer, detalhe do item, loja, toasts) e os símbolos de raridade (● comum, ◆ incomum, ★ raro, ♛ lendário) aparecem na mochila; o símbolo também entra sempre no texto da raridade (detalhe do item, loja e toast), então a informação não depende só de cor.
- **Consequência:** `itemDetail` deixou de usar `--rc` inline e passou a usar as classes `r-*` (para a paleta do modo daltonismo valer também no detalhe). Teste novo em `tests/save.test.mjs` cobre a migração da fonte e o booleano. Verificado no navegador.

## D26 — Aviso antes de ataque forte de chefe
- **Contexto:** a §3.6/§10 pede aviso antes de flashes e ataques fortes; o chefe já tinha telegrama desenhado no chão e rótulo (`label`), mas nada na HUD nem som de alerta, e o impacto não tinha clarão.
- **Decisão:** em `ui.updateHUD`, todo `strike` novo com `boss: true`, `label` não vazio e `dmg > 0` dispara a faixa `⚠ {label} — ataque forte!` na HUD (aria-live assertive, visível pelo tempo do `delay` do golpe) e o som `warn` (dois bipes em `src/audio/audio.js`). No impacto, `game.bossFlash = 0.3` e o renderer desenha um clarão laranja de até 0,35 s, multiplicado por 0,6 quando "Reduzir flashes" está ligado (e transições/animações desligadas na HUD por `.reduce-flash`).
- **Consequência:** ataques normais de inimigos comuns e golpes sem rótulo não geram aviso; o aviso é único por golpe (WeakSet). Verificado no navegador com um golpe de teste.
