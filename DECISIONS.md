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
