# Relatório do M5 — Balanceamento, desempenho e acessibilidade

Data: 2026-12-21. Escopo: medir e calibrar sem tocar no código do motor (balanceamento só em `data/balance.json`), medir FPS com 150 inimigos e fechar as lacunas de acessibilidade da §3.6 da especificação.

## 1. Balanceamento

### 1.1 O que foi ajustado (só `data/balance.json`)

| Chave | Antes | Depois | Motivo |
|---|---|---|---|
| `level.dmgPerLevelPct` | 0,04 | **0,45** | `level.dmgPerLevel` multiplica dano do jogador e dos inimigos; antes era quase nulo, então o nível não pesava e o equipamento dominava |
| `weaponGrowth` | 1,12 | **1,022** | A arma crescia 12% por nível de item; agora `12 * 1.022^(ilvl-1) * (1 + 0.04*nivel)` |
| `upgrade.bonusPct` | 0,08 | **0,04** | Melhoria de ferreiro (+5) passa a somar +4% por nível, não +8% |

Afixos, raridades, economia, XP, poções, morte e inimigos **não** mudaram.

### 1.2 Divisão de poder (`node tools/sim.mjs --poder`)

Alvo da spec: equipamento ~55% / nível+talentos ~45%. Medido depois do ajuste:

| Classe | nv 5 | nv 10 | nv 15 | nv 20 |
|---|---|---|---|---|
| Jagunço | 19,3% | 34,2% | 42,6% | **54,8%** |
| Caçador | 19,9% | 34,2% | 41,7% | **55,1%** |
| Rezadeira | 18,4% | 35,1% | 44,8% | **57,3%** |

Antes do ajuste o nv 20 ficava em 93,2% de equipamento. O alvo é atingido no nível 20; nos níveis baixos o equipamento pesa menos porque a arma agora é quase plana e o nível cresce forte. Isso é intencional: o início depende mais de subir de nível, e o fim de jogo depende de gear. Registrado em `DECISIONS.md` (D24). A linha antiga da spec que citava arma 12 → ~275 no nv 20 já estava contrariada pelo D9.

### 1.3 TTK e dano (curva analítica com a fórmula do motor)

- TTK de inimigo comum (nv 5 → 18): **18–49 s** (antes 29–52 s) — o início fica mais rápido e o fim um pouco mais lento.
- DPS de fim de jogo (Jagunço, Cramulhão, nv 18): **~630** (antes ~641) — praticamente igual.

### 1.4 Chefes (`node tools/sim.mjs --secs 60`)

- Antes: **0/12** vitórias do bot.
- Depois: **1/12** (Jagunço vence a Mula-sem-Cabeça em 55,3 s, com 3 mortes; nos outros 11 o bot morre de 3 a 11 vezes e o chefe termina com 51–96% de vida).
- O bot não é medida confiável de TTK (D21): não esquiva telegrafias e morre para adds. O sinal útil é que o dano do jogador está na faixa (chefe perde vida de forma consistente) e o chefe não morre rápido demais. A calibragem fina de chefe fica para ajuste manual em `data/enemies.json` se o teste humano pedir.

### 1.5 Economia e ritmo (revisão, sem mudança)

- XP total da tabela: 40.650; `enemyXp` = 10 + 5/nível, elite ×2, chefe 150 + 60/nível, Cramulhão 1000. Ritmo coerente com 4 áreas de 5, 5, 5 e 3 níveis.
- Poção: 3 cargas, cura 35%, custo R$ 30; morte: perde 10% do ouro.
- Missões e recompensas (`economy`), venda/desmonte/melhoria: valores mantidos; com `upgrade.bonusPct` 0,04 o custo de melhoria continua proporcional ao ganho.
- `tests/loot.test.mjs` foi atualizado para a nova curva (faixas de dano no nv 10 e 20, bônus de melhoria ×1,04, lendário > 15 no ilvl 15).

## 2. Desempenho

Ambiente: navegador do preview em 1280×720, área Vila Seca, 140–150 inimigos vivos de 7 tipos, jogador com vida fixada para não morrer, habilidades usadas em ciclo automático a cada 350 ms.

| Medida | Resultado |
|---|---|
| FPS médio (amostras de 15 s) | **59,5 e 59,9** |
| Quadro mediano / p95 / p99 | 16,7 / 16,7–16,8 / 16,8 ms |
| Pior quadro | 33,4 ms (1 quadro acima de 33 ms em 15 s; 0 acima de 50 ms) |
| Custo por quadro | `update` médio 0,12 ms (máx. 1,8 ms); `draw` médio 1,28 ms (máx. 5,1 ms) |
| Memória (JS heap) | 7,0 → 9,2 MB oscilando com GC ao longo de ~2 min; pico isolado de 12,3 MB |
| Nós no DOM | 145 constantes (0, 30, 60, 90, 110 s) |
| Listas do jogo | `strikes`, `fx`, `projs`, `events` voltam a 0 após o combate; inimigos estáveis em 140 |

Conclusão: **60 FPS** com 150 inimigos e combate ativo; sem sinal de vazamento (memória e DOM estáveis; objetos transitórios drenados). Não foi necessário otimizar o renderer.

Limitações: (a) a especificação cita 10 min de execução contínua; foi feito um teste de ~2 min (111 s de combate contínuo + 15 s de amostra) porque o harness de teste corta chamadas em 60 s — o heap e o DOM já estabilizam nesse tempo; (b) na amostragem longa de 111 s a média caiu para 48,6 FPS por causa de pausas do próprio ambiente de teste (chamadas do Playwright estourando o limite), não por crescimento de estado — as amostras isoladas sem interferência dão ~60 FPS; (c) o FPS foi medido no navegador em nuvem, não em hardware de jogador.

## 3. Acessibilidade (lacunas da §3.6 fechadas)

1. **Fonte em 3 níveis discretos** — Ajustes → Acessibilidade: botões Pequeno (90%), Normal (100%) e Grande (125%), com estado ativo e `aria-pressed`. `validateSave` migra saves antigos do slider contínuo para o nível mais próximo. Verificado no navegador: 16 px → 20 px, `save.settings.fontSize = 125`.
2. **Modo daltonismo** — nova opção nos Ajustes (`settings.colorblind`). Ligado: `body.cb` troca a paleta de raridade para a Okabe-Ito (comum cinza-claro `#d8d2c2`, incomum azul `#56b4e9`, raro amarelo `#f0e442`, lendário laranja `#e69f00`) em CSS, no detalhe do item, nos brilhos de item no chão e nos toasts; cada item ganha um **símbolo de raridade** (● comum, ◆ incomum, ★ raro, ♛ lendário) na mochila, no detalhe do item, no texto de raridade da loja/ferreiro e no toast. O nome da raridade no detalhe passa a ser "● Comum" etc., então a informação não depende de cor. Verificado no navegador com 4 itens (um de cada raridade): classes e cores certas, símbolos visíveis com o modo ligado e ocultos com ele desligado; detalhe do item "Arma · ● Comum · nível do item 8" com borda na cor da raridade.
3. **Aviso antes de ataque forte de chefe** — quando o chefe inicia um ataque com nome (`label` em `strikes`, ex.: "Chamas do Boi"), a HUD mostra a faixa "⚠ {nome} — ataque forte!" (com `aria-live="assertive"`) e toca o som `warn` (dois bipes) antes do golpe; no impacto há um clarão laranja curto, atenuado por "Reduzir flashes" (0,3× de intensidade, sem transições/animações na HUD com a opção ligada). Verificado no navegador com um golpe de teste: faixa apareceu com opacidade 1, texto correto e sumiu depois do tempo do aviso.

Opções que já existiam e foram mantidas: reduzir tremor de câmera, reduzir flashes, segurar para atacar, silenciar ao perder foco, remapeamento de teclas, indicador visual e sonoro de dano.

## 4. Verificação

- `node --test tests/*.test.mjs`: **19/19** (inclui o teste novo de fonte em 3 níveis e modo daltonismo).
- `node tools/build.mjs`: dados válidos (3 classes, 12 inimigos, 4 chefes, 12 lendários, 4 áreas, 20 ícones) e `dist/` montado.
- Navegador: FPS, memória, fonte, daltonismo e aviso de chefe medidos como acima; console sem erros novos.
