# Créditos — Cinzas do Sertão

Projeto independente, sem relação com Blizzard Entertainment, Diablo ou qualquer editora. O folclore brasileiro é patrimônio cultural de domínio público; as criaturas aqui recebem interpretação própria.

## Código
- **Cinzas do Sertão** — código-fonte próprio, licença MIT (ver `LICENSE`). Data de acesso: 21/12/2026.

## Documentação e textos
- **Cinzas do Sertão** — GDD, especificação, textos, bilhetes e diálogos próprios, licença CC BY 4.0 (ver `LICENSE-DOCS`).

## Arte
- **Arte própria** — tiles e sprites em Canvas 2D e PNGs procedurais em `assets/img/` (`capa.png`, 3 retratos de classe, 4 telas de chefe, `ui_brasao.png`, `ui_ornato.png`), gerados por código próprio em `tools/gen_art.py` (Python/Pillow + NumPy, sem IA) e `src/` (Canvas 2D); obra do projeto sob licença CC BY 4.0 (ver `LICENSE-DOCS`).
- **Fontes:**
  - **Rye** — Nicole Fally / Sorkin Type Co. — https://fonts.google.com/specimen/Rye — SIL Open Font License 1.1 (`assets/fonts/OFL-Rye.txt`) — acessada em 21/12/2026 — usada em títulos.
  - **Bitter** — Sol Matas e colaboradores — https://fonts.google.com/specimen/Bitter — SIL Open Font License 1.1 (`assets/fonts/OFL-Bitter.txt`) — acessada em 21/12/2026 — usada em textos e interface.
- **Ícones (94 SVGs em `assets/icons/`):** *Icons made by Lorc, Delapouite & contributors. Available on https://game-icons.net* — licença CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/) — acessados em 21/12/2026 via https://github.com/game-icons/icons — usados em habilidades, itens, HUD e créditos. Autores por slug:
- **carl-olsen**: `crossbow`
- **caro-asercion**: `venus-flytrap`
- **delapouite**: `bat`, `bone-mace`, `book-cover`, `boomerang-cross`, `bow-arrow`, `charging-bull`, `church`, `cowboy-boot`, `crow-nest`, `diamond-ring`, `door`, `floating-ghost`, `fog`, `gate`, `gauntlet`, `gloves`, `grave-flowers`, `health-potion`, `horse-head`, `leather-armor`, `magic-potion`, `mighty-horn`, `necklace-display`, `prayer-beads`, `rattlesnake`, `sandstorm`, `shambling-zombie`, `snake-tongue`, `soul`, `sparkles`, `stake-hammer`, `star-altar`, `torch`, `two-coins`, `water-flask`, `wood-pile`
- **irongamer**: `armored-pants`
- **john-colburn**: `pistol-gun`
- **lorc**: `angel-wings`, `anvil-impact`, `beast-eye`, `blunderbuss`, `boot-kick`, `breastplate`, `broadsword`, `bull-horns`, `burning-embers`, `campfire`, `candle-light`, `charm`, `checked-shield`, `claw-slashes`, `cowled`, `crossed-pistols`, `crossed-swords`, `curled-tentacle`, `fire-wave`, `flat-hammer`, `ghost`, `holy-symbol`, `hood`, `horned-skull`, `key`, `knapsack`, `lantern-flame`, `locked-chest`, `machete`, `magic-swirl`, `mantrap`, `portal`, `prayer`, `round-bottom-flask`, `scroll-unfurled`, `spectre`, `standing-potion`, `tombstone`, `tornado`, `treasure-map`, `vortex`, `waves`, `whirlwind`, `wind-slap`, `wolf-trap`
- **lucasms**: `belt`
- **sbed**: `evil-wings`, `water-drop`
- **skoll**: `fangs`, `goat`, `open-chest`, `raise-zombie`, `skeleton`
- **willdabeast**: `round-shield`
## Áudio
- **Efeitos sonoros (~25) e músicas (7)** — sintetizados em tempo real por código próprio no navegador (WebAudio em `src/audio/audio.js`, sem arquivos de áudio), licença MIT. O download dos pacotes da Kenney foi bloqueado; ver `DECISIONS.md` D7 e D23. Sem vozes.

## Tecnologias
- JavaScript (ESM) e Canvas 2D — sem bibliotecas de terceiros em tempo de execução.
- Ferramentas de build/teste: Node.js, Python 3 (Pillow, NumPy) — apenas em desenvolvimento.
