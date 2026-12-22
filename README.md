# Cinzas do Sertão

ARPG isométrico de navegador com folclore brasileiro. A promessa de Almas Novas venceu há quarenta anos, a chuva foi embora e o Rei do Sertão começou a cobrar uma alma por ano. Você é o cobrador que desce o sertão para acertar as contas.

**Classificação:** 16+ (violência, sangue, horror). Projeto independente, sem relação com Blizzard ou Diablo.

## Como jogar

```bash
# opção 1 (Linux/macOS)
./iniciar.sh
# opção 2 (Windows)
iniciar.bat
# opção 3 (manual)
node tools/servidor.mjs 3000
```

Abra **http://localhost:3000**. Funciona em Chromium, Firefox e Safari atuais (desktop, teclado + mouse). O progresso fica no `localStorage` do navegador (`save_v1`); use **Ajustes → Exportar/Importar save** para backup.

### Controles
| Ação | Tecla |
| --- | --- |
| Andar / atacar / interagir | Clique esquerdo (segure para contínuo) |
| Habilidade principal (H1) | Botão direito |
| Habilidades H2–H4 | `2`, `3`, `4` (ou `1`–`4`) |
| Poção | `Q` |
| Esquiva | `Espaço` |
| Interagir (NPC, baú, altar, bilhete, portal) | Clique no objeto ou `E` |
| Inventário | `I` |
| Personagem / talentos | `C` |
| Mapa | `M` |
| Pausa / ajustes | `Esc` |

## Conteúdo
- **3 classes:** Jagunço (Fôlego), Caçador (Pólvora), Rezadeira (Fé). Cada uma com ataque básico, 4 habilidades (nível 1, 2, 4, 6; 5 níveis cada) e 2 ramos × 3 passivas.
- **4 áreas + Covil Eterno:** Vila Seca (1–5), Mata Fechada (6–10), Lagoa Preta (11–15), Coração do Sertão (16–18) e Covil Eterno (10 andares, 6 modificadores).
- **12 inimigos regulares e 4 chefes** com duas fases: Mula-sem-Cabeça, Curupira, Boitatá e o Cramulhão. A **Dívida** do chefe, quando enche, atordoa 3 s e aumenta o dano dele em 30%.
- **Loot:** 7 slots, 8 afixos, raridades 55/30/13/2%, 12 lendários com poderes únicos, melhoria até +5 no Ferreiro.
- **Cidade de Almas Novas:** Benzedeira (bênção, talentos, respec), Ferreiro (melhoria, venda, desmonte, Dívida do Velho) e Boticário (poções).
- **3 dificuldades** (Vaqueiro, Cabra, Inferno), **8 bilhetes** de história e **2 finais**.
- **Acessibilidade:** fonte em 3 níveis (90/100/125%), modo daltonismo com paleta Okabe-Ito e símbolos de raridade, reduzir flashes e tremor de câmera, segurar para atacar (opcional), remapeamento de teclas e aviso visual/sonoro antes de ataques fortes de chefe.

## Estrutura
```
index.html, styles.css   interface e canvas
src/core/                PRNG, matemática iso, carregador de dados
src/world/               gerador de masmorra, colisão, campo de fluxo
src/loot/                itens, raridades, afixos, lendários
src/save/                save_v1 (3 espaços + Covil), exportar/importar
src/progression/         personagem, XP, talentos, economia
src/render/              tiles, sprites, partículas, câmera
src/ui/                  telas e HUD
src/audio/               WebAudio (música, efeitos, ambiente)
data/*.json              todo o balanceamento e conteúdo
tools/                   build, servidor, geradores de arte, simulação
tests/                   testes de lógica (node --test)
docs/                    GDD e especificação
assets/                  fontes (OFL), ícones (CC BY 3.0) e arte própria (áudio é sintetizado em src/audio/)
```

## Desenvolvimento
```bash
node --test tests/*.test.mjs    # testes de lógica
node tools/build.mjs            # valida data/ e monta dist/
node tools/sim.mjs              # simulação de balanceamento
python3 tools/gen_art.py        # gera arte (Pillow)
```

## Documentos
- [docs/GDD.md](docs/GDD.md) — documento de design
- [docs/ESPECIFICACAO.md](docs/ESPECIFICACAO.md) — especificação detalhada aprovada
- [TASKS.md](TASKS.md) — checklist por marco
- [DECISIONS.md](DECISIONS.md) — decisões e desvios registrados
- [CHANGELOG.md](CHANGELOG.md) — mudanças por versão
- [docs/RELATORIO-M5.md](docs/RELATORIO-M5.md) — medições de balanceamento, desempenho e acessibilidade
- [CREDITS.md](CREDITS.md) — créditos e licenças

## Licenças
- Código e arte/áudio próprios: **MIT** (`LICENSE`)
- Documentação e textos: **CC BY 4.0** (`LICENSE-DOCS`)
- Fontes Rye e Bitter: **SIL OFL 1.1** (`assets/fonts/OFL-*.txt`)
- Ícones: Game-icons.net, **CC BY 3.0** (ver `CREDITS.md`)
