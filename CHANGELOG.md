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
