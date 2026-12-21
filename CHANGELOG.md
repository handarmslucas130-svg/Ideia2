# Changelog — Cinzas do Sertão

Formato baseado em Keep a Changelog. Versão do jogo = `version` de `data/balance.json`.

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
