# ESPECIFICAÇÃO — Cinzas do Sertão

Documento final da Fase 1 (alinhamento). Todos os blocos 0 a 12 foram respondidos com "tanto faz" (vale a opção recomendada). Este documento fecha o escopo, os números e os critérios de aceite. **A Fase 2 só começa depois do "APROVADO" do usuário.**

Versão: 1.0 — 21/12/2026

---

## 1. Resumo

| Item | Definição |
|---|---|
| Nome | **Cinzas do Sertão** |
| Gênero | ARPG isométrico (estilo Diablo), fantasia sombria com folclore brasileiro |
| Público | Fãs de ARPG e fantasia sombria, 16+ |
| Plataforma | Navegador de desktop (Chrome/Edge; Firefox se possível), teclado + mouse |
| Idioma | Português do Brasil, 100% |
| Campanha | 1 ato, 3 biomas + arena final, 4 chefes, 45–60 min por classe, nível 1–20 |
| Classes | Jagunço (corpo a corpo), Caçador (distância), Rezadeira (fé e maldições) |
| Diferencial | **Marca da Cobrança** (inimigo marcado solta +50% de Cinzas e devolve recurso ao morrer) e **Dívida** dos chefes (barra que enche com dano; ao encher, o chefe cai atordoado 3 s e toma +30% de dano) |
| Modo extra | **Covil Eterno**: 10 andares com modificadores, dificuldade +15% por andar, repete com escala maior |
| Tecnologia | HTML5 Canvas 2D + JavaScript puro (módulos ES), zero bibliotecas de jogo; build próprio em Node |
| Save | `localStorage` versionado (`save_v1`), 3 espaços + 1 save do Covil Eterno, exportar/importar `.json` |
| Licença | Código MIT; documentação CC BY 4.0; assets de terceiros CC0 / CC BY 3.0 / OFL 1.1 com crédito |
| Preço | Gratuito, sem anúncios, sem compras, sem cadastro, sem coleta de dados |
| Classificação | 16+ (violência, sangue, horror) |
| Entrega | Link público (preview), ZIP (build + fontes + docs), branch `freebuff/559df1629b5f43e459e17a9c` com push e pull request para `main` em `Ideia2` |

**Regra de ouro:** nada é declarado pronto sem rodar e verificar (teste de lógica + teste no navegador + evidência no relatório de marco).

---

## 2. Conceito e história

**Premissa.** Há 40 anos, a vila de **Almas Novas** prometeu ao santo da capela uma procissão e uma oferenda todo ano em troca de chuva. O povo parou de pagar. A chuva parou, a terra secou e quem passou a cobrar foi **O Cramulhão, o Rei do Sertão**: todo ano ele leva uma alma da vila. A Benzedeira contrata você, **o Cobrador**, para cobrar essa dívida de volta. No fim, você descobre que o Cramulhão foi o primeiro a não pagar — e que a dívida agora está no seu nome.

**Tom.** Sertão arcaico e popular; aberturas em cordel (versos rimados curtos); NPCs com fala simples e regional com moderação ("mode", "caba", "oxente" com parcimônia); narrativa sombria com humor seco ocasional.

**Contação.**
- 3 aberturas em cordel, uma por classe.
- Caixa de diálogo com retrato nos 3 NPCs; falas mudam conforme o avanço da campanha.
- 1 texto de "Entrada de área" por bioma (incluindo a arena final).
- 8 bilhetes espalhados nas áreas, colecionáveis na tela **Lore**.

**Origens das classes.**
- **Jagunço** — capanga de fazenda que trocou o patrão pela estrada.
- **Caçador** — matador de bicho contratado para limpar as terras.
- **Rezadeira** — noviça que aprendeu que reza forte também é cobrança.

**NPCs da cidade.**
- **Dona Santinha** — Benzedeira; contrata você, cura, redistribui talentos (respec), guarda o Covil Eterno e dá dicas da história.
- **Seu Brandino** — Ferreiro; melhora itens; ironia com a fé.
- **Bento** — Boticário; vende poções de vida; medroso e engraçado.

**Antagonista.** **O Cramulhão, o Rei do Sertão.** Era o dono da fazenda de Almas Novas. Propôs a promessa e foi o primeiro a parar de pagar. A seca o transformou: um rei de chifres, cinza e raiz seca que cobra a dívida dos outros para não pagar a própria.

**Final.** Depois de derrotar o Cramulhão, o jogador escolhe:
- **Quitar a dívida** — devolve as Cinzas e as almas à terra; volta a chover; epílogo de esperança.
- **Tomar o lugar dele** — vira o novo Rei do Sertão; epílogo sombrio.
O save registra qual final foi visto.

**Bilhetes (8).** 2 por bioma (Vila Seca, Mata Fechada, Lagoa Preta) e 2 no Coração do Sertão; contam a história da promessa e do Cramulhão.

---

## 3. Plataforma, controles e interface

### 3.1 Controles padrão (remapeáveis)
| Ação | Padrão |
|---|---|
| Andar / atacar | Botão esquerdo: segurar anda até o cursor; clicar em inimigo ataca com o ataque básico; segurar sobre inimigo continua atacando |
| Habilidade principal | Botão direito (equivale à habilidade da tecla 1) |
| Habilidades 2–4 | Teclas 2, 3, 4 |
| Poção de vida | Q |
| Esquiva (2 cargas, invulnerabilidade de 0,25 s) | Espaço |
| Andar alternativo | W A S D ou setas |
| Inventário / Personagem | I / C |
| Mapa da área | Tab ou M |
| Pausa / fechar janela | Esc |
| Interagir (NPC, baú, altar, bilhete, portal) | Clique no objeto ou E quando estiver perto |

### 3.2 Telas (12 + tela de morte + epílogo)
1. **Abertura** — aviso 16+ e "Clique para começar".
2. **Menu principal** — Continuar, Novo Jogo, Covil Eterno, Créditos, Ajustes, Sair.
3. **Criar personagem** — classe, nome, dificuldade, origem em cordel.
4. **Cidade / Acampamento** — Ferreiro, Boticário, Benzedeira, Portal para o próximo bioma; tutorial curto na primeira visita.
5. **Jogo** — HUD + pausa (Continuar, Ajustes, Salvar e sair, Menu principal).
6. **Inventário / Personagem** — abas Equipamento e Mochila.
7. **Mapa da área** — mapa da masmorra atual (salas, jogador, objetivo).
8. **Lore / Bilhetes** — lista dos 8 bilhetes encontrados.
9. **Loja do Ferreiro e do Boticário** — abas de melhoria e compra.
10. **Ajustes** — áudio, vídeo, controles, acessibilidade.
11. **Morte** — Voltar ao descanso.
12. **Vitória / Escolha final + Epílogo**.
13. **Créditos** e **Covil Eterno** (seleção de andar/modificador) — telas simples.

### 3.3 HUD
- **Inferior esquerdo:** orbe de vida (vermelho) e orbe de recurso (cor da classe); 3 espaços de poção com tecla Q.
- **Inferior centro:** barra com ataque básico + 4 habilidades (tecla, ícone, recarga, custo).
- **Superior centro:** nome, barra de vida do alvo; em chefe, barra de vida + barra de Dívida.
- **Superior esquerdo:** retrato, nível, barra de XP.
- **Superior direito:** minimapa e Cinzas.
- **Direita, abaixo do minimapa:** objetivos e botões Inventário (I), Personagem (C), Mapa (M), Menu (Esc).
- **Canto superior direito de avisos:** mensagens curtas ("Item lendário!", "Nível 5!", "Dívida do chefe subiu").

### 3.4 Inventário e personagem
- Aba **Equipamento**: 7 slots (arma, cabeça, peito, mãos, pés, anel, amuleto) + retrato + atributos + botão de talentos.
- Aba **Mochila**: grade de 40 espaços; cor por raridade; clique esquerdo equipa/usa; clique direito abre vender / desmontar / travar; tooltip com comparação (verde = melhor, vermelho = pior).
- Botões: **Ordenar**, **Vender todos os comuns**, **Desmontar todos os comuns**.

### 3.5 Estilo visual da interface
"Cordel sombrio": painéis de madeira queimada e couro, bordas em ocre, títulos em **Rye**, texto em **Bitter**, ícones de brasa, molduras com hachura. Mesma paleta do jogo. Janelas com abas fecham com Esc ou X; sem anúncios; sem tela cheia obrigatória.

### 3.6 Acessibilidade (pacote básico)
- Tamanho de fonte ajustável (3 níveis).
- Remapear teclas.
- Opção "segurar para atacar" (manter o botão em vez de clicar repetido).
- Indicador visual e sonoro de dano recebido.
- Reduzir tremor de tela e flashes.
- Aviso de flash antes de ataques fortes dos chefes.
- Pausa automática quando a janela perde o foco.

### 3.7 Fluxo
Abertura → Menu → Criar personagem → Cidade (tutorial) → Vila Seca → Cidade → Mata Fechada → Cidade → Lagoa Preta → Cidade → Coração do Sertão → Chefe final → Escolha final → Epílogo → Menu (com "Continuar no Covil Eterno" liberado).
Covil Eterno: Benzedeira → seleção de andar → masmorra → baú → volta à cidade.

---

## 4. Gameplay

### 4.1 Loop
- **30 s:** andar pela sala, atrair inimigos, usar básico + habilidades, esquivar, marcar alvos, pegar loot.
- **5 min:** limpar 3–4 salas, abrir baú ou evento, subir de nível, trocar item.
- **1 h:** cidade (melhorar/vender) → bioma → chefe → próximo bioma → chefe final → escolha → Covil Eterno.

### 4.2 Regras
- **Vitória:** derrotar o Cramulhão e escolher o final.
- **Derrota:** vida a 0 → tela de morte → volta ao último ponto de descanso da área (capela ou fogueira) com 50% de vida; perde 10% das Cinzas; inimigos renascem; chefe recomeça a luta do início.
- **Poções:** 3 no cinto; curam 35% da vida em 2 s (Q); reabastecem nos pontos de descanso e no Boticário (30 Cinzas cada).
- **Pontos de descanso:** 1 por área, perto da entrada (ou 2, na arena final não há).
- **Esquiva:** 2 cargas; recarrega 1 a cada 3 s; 0,25 s de invulnerabilidade; impulso na direção do movimento/cursor.

### 4.3 Combate (valores iniciais; ajustados na simulação do M5 e registrados em DECISIONS.md)
- Velocidade de movimento base: 4,5 tiles/s (Jagunço 4,2; Caçador 4,7; Rezadeira 4,4).
- Crítico base: 5% de chance, 150% de dano. Resistência reduz dano recebido, teto de 75%.
- Dano recebido por golpe = dano do inimigo × (1 − resistência) × modificador de dificuldade.
- Inimigo marcado: +50% Cinzas ao morrer e devolve recurso ao jogador (Jagunço +20 Fôlego; Caçador +25 Pólvora; Rezadeira +20 Fé).
- **Dívida do chefe:** barra de 0 a 100; enche com o dano causado (1 ponto a cada 1% da vida máxima do chefe em dano); ao encher, o chefe cai atordoado 3 s, toma +30% de dano e a barra zera.
- **Fórmula de dano:** dano = dano_base × multiplicador_da_habilidade × (1 + 0,04 × (nível − 1)) × (1 + bônus de afixos/lendários/talentos) × crítico.
- **Poder 55/45:** o dano efetivo esperado de um personagem de nível N com equipamento típico do nível é ~55% explicado por equipamento (arma + afixos + melhoria) e ~45% por nível e talentos. Verificado por simulação.

### 4.4 Inimigos e IA
- Comuns: melee (aproxima e golpeia), à distância (mantém distância e atira), investidor (telegrafa e avança em linha), voador/rápido (círculo e ataque rápido), explodidor (chega perto e explode).
- Elites: ~12% de chance por sala; 2,2× vida, 1,3× dano, +1 rolagem de raridade no drop, aura vermelha.
- Gatilho: acordam por distância (9 tiles) ou ao levar dano; desistem se o jogador sai muito longe (chefe nunca desiste).
- 150 inimigos simultâneos são suportados na meta de desempenho (seções 8 e 10).

### 4.5 Classes, recursos e habilidades
Cada classe tem **1 ataque básico** (sem custo) + **4 habilidades** nas teclas 1–4. Desbloqueio: H1 no nível 1, H2 no nível 2, H3 no nível 4, H4 no nível 6. Cada habilidade tem 5 níveis (cada ponto: +12% de dano/cura; recargas e custos não mudam com o nível, só com talentos/lendários). O botão direito usa a H1.

**Jagunço — recurso Fôlego (100):** ganha +10 por acerto do básico e +5 ao levar dano; não regenera sozinho.
| Habilidade | Tecla | Custo | Recarga | Efeito (nível 1 da habilidade) |
|---|---|---|---|---|
| Facão (básico) | Esq. | 0 | 0,65 s | Corte em arco de 90° à frente, alcance 1,6 tile, 100% do dano |
| Corte do Cobrador | 1 / Dir. | 15 | 1,5 s | Arco de 150°, 140% do dano, marca todos os atingidos |
| Bacamarte | 2 | 25 | 4 s | Tiro em cone, alcance 7 tiles, 180% do dano |
| Rasteira | 3 | 20 | 8 s | 80% do dano em volta (2 tiles) e atordoa 1,5 s |
| Brado do Jaguara | 4 | 40 | 16 s | 6 s: +30% dano, +10% roubo de vida, +20% velocidade de ataque |

**Caçador — recurso Pólvora (100):** regenera 12/s; +20 por acerto do básico.
| Habilidade | Tecla | Custo | Recarga | Efeito |
|---|---|---|---|---|
| Besta (básico) | Esq. | 0 | 0,55 s | Projétil, alcance 8 tiles, 80% do dano |
| Bala Marcada | 1 / Dir. | 15 | 1,2 s | Projétil perfurante, 130% do dano, marca o alvo |
| Leque de Espingarda | 2 | 25 | 4 s | 5 projéteis em leque de 60°, 60% cada |
| Armadilha de Lâmina | 3 | 20 | 8 s | Armadilha no chão (15 s, máx. 2): 150% em área e lentidão de 30% por 2 s |
| Chuva de Balas | 4 | 40 | 16 s | 6 tiros em círculo de 2,5 tiles no cursor, 50% cada |

**Rezadeira — recurso Fé (100):** regenera 6/s.
| Habilidade | Tecla | Custo | Recarga | Efeito |
|---|---|---|---|---|
| Reza (básico) | Esq. | 0 | 0,7 s | Projétil com pequena explosão (0,6 tile), 90% do dano |
| Maldição do Rosário | 1 / Dir. | 20 | 2 s | Projétil que explode em 1,8 tile: 120% do dano em 2 s (dano ao longo do tempo) e marca |
| Oração de Cura | 2 | 30 | 10 s | Cura 25% da vida máxima em 2 s |
| Vento de Capela | 3 | 25 | 6 s | Leque que empurra 150 px e causa 100% do dano |
| Procissão de Brasas | 4 | 45 | 18 s | 8 chamas em círculo de 2,8 tiles no cursor ao longo de 2 s, 60% cada |

**Talento:** 1 ponto por nível (19 pontos até o nível 20; pontos excedentes ou de respec vão para passivas). Cada classe tem 2 ramos com 3 passivas cada; cada passiva aceita até 5 pontos. Respec na Benzedeira: 150 Cinzas × número de respecs já feitos (1º grátis).

| Classe | Ramo A | Ramo B |
|---|---|---|
| Jagunço | **Facão:** Afiado (+4% dano corpo a corpo/ponto), Sangue-Frio (cura 1% da vida por acerto/ponto), Carniceiro (+10% dano contra marcados/ponto) | **Bacamarte:** Pólvora Seca (+5% dano à distância/ponto), Recuo (+8% velocidade de movimento após tiro/ponto), Estilhaço (+10% dano em área do Bacamarte/ponto) |
| Caçador | **Besta:** Mira Firme (+5% dano a alvos marcados/ponto), Cadência (+4% velocidade de ataque/ponto), Tiro Certeiro (+2% crítico/ponto) | **Armadilha:** Lâmina Longa (+12% duração/ponto), Isca (inimigos feridos são atraídos/ponto), Estopim (+8% dano da armadilha/ponto) |
| Rezadeira | **Reza:** Fé Viva (+8% regeneração de Fé/ponto), Palavra Firme (+4% dano/ponto), Escudo de Oração (+2% resistência/ponto) | **Maldição:** Pecado (+10% duração de dano ao longo do tempo/ponto), Contágio (marcados transmitem 20% do dano em área/ponto), Dízimo (+6% Cinzas/ponto) |

### 4.6 Loot e itens
- **Raridades e afixos:** Comum 0 afixos; Incomum 1; Raro 2–3; Lendário 3 + 1 poder único.
- **Item level** = nível do jogador ± 2 (limitado a 1–20).
- **Chances de drop:** Comum 55%, Incomum 30%, Raro 13%, Lendário 2%. Elites: +1 rolagem de raridade. Chefe: garante 1 item raro ou melhor. Primeiro abate de cada chefe: 1 lendário garantido à escolha entre 3 (baú).
- **8 afixos** com faixas por nível (valores no nível 1 → no nível 20):
  | Afixo | Nível 1 | Nível 20 |
  |---|---|---|
  | +Dano | 4–8% | 20–35% |
  | +Vida | 10–20 | 200–400 |
  | +Crítico | 1–2% | 5–8% |
  | +Velocidade de ataque | 2–4% | 8–12% |
  | Roubo de vida | 0,5–1% | 2–3% |
  | Resistência | 2–4% | 8–12% |
  | Área | 5–10% | 15–25% |
  | Recurso (+máx.) | 5–10 | 25–40 |
- **7 slots:** arma, cabeça, peito, mãos, pés, anel, amuleto. Dano base da arma: 12 no nível 1, crescendo ~18% por nível (12 → ~275 no nível 20), por tipo de arma da classe.
- **Feixe de luz** no chão na cor da raridade; flash na tela ao dropar lendário.
- **12 lendários** (3 por classe + 3 neutros; ver decisão D1 no fim):

| Nº | Nome | Slot | Classe | Poder único |
|---|---|---|---|---|
| 1 | Facão de Bilhete | arma | Jagunço | Cada 3º acerto do básico marca em área (2,5 tiles) e devolve 10 de Fôlego |
| 2 | Bruaca do Jagunço | peito | Jagunço | Brado do Jaguara dura +4 s e reflete 15% do dano recebido |
| 3 | Bota de Couro Cru | pés | Jagunço | Rasteira: recarga −2 s e atordoamento +0,5 s |
| 4 | Espingarda do Cego | arma | Caçador | Leque de Espingarda dispara em 360° (8 projéteis) com +25% de dano |
| 5 | Luvas de Pólvora | mãos | Caçador | Armadilha de Lâmina explodes 2× maior e devolve 10 de Pólvora por abate |
| 6 | Chapéu do Rastejador | cabeça | Caçador | Bala Marcada atravessa +2 inimigos e marca em área (1,8 tile) ao acertar |
| 7 | Rosário de Osso | arma | Rezadeira | Maldição do Rosário dura +3 s e se espalha para 1 inimigo próximo ao morrer |
| 8 | Véu da Benzedeira | cabeça | Rezadeira | Oração de Cura também dá +10% de resistência por 4 s |
| 9 | Terço da Promessa | amuleto | Rezadeira | Ao encher a Dívida de um chefe, cura 30% da vida |
| 10 | Botina do Andarilho | pés | neutro | Esquiva ganha +1 carga |
| 11 | Anel das Cinzas | anel | neutro | +25% Cinzas; inimigos marcados soltam +75% no total |
| 12 | Amuleto do Padroeiro | amuleto | neutro | Bênçãos do Altar duram o dobro; poção cura +15% |

### 4.7 Economia (Cinzas)
| Ação | Valor |
|---|---|
| Vender item | 4 × nível (comum), 6 × (incomum), 9 × (raro), 12 × (lendário) |
| Desmontar item | 60% do valor de venda |
| Ferreiro: +1 nível de melhoria | 40 × nível do item, até +5 (custo total ≈ 600 × nível) |
| Poção de vida | 30 (fixo) |
| Respec na Benzedeira | 150 × número de respecs já feitos (1º grátis) |
| Morte | perde 10% das Cinzas atuais (mínimo 0) |
- Ferreiro vende 1 arma comum de cada tipo da classe atual (nível do jogador) por 80 × nível.
- Missão **Dívida do Velho** (Ferreiro): entregar 3 itens raros → recompensa: 1 lendário à escolha entre 3 + 200 Cinzas.
- Melhoria no Ferreiro: +8% no dano da arma ou +8% na vida/defesa do item por nível de melhoria (escala definida em `data/economy.json`).

### 4.8 XP e níveis
- Nível 1–20. Por nível: +10 de vida, +4% de dano, +1 ponto de talento.
- XP necessário para subir (do nível atual para o próximo):
  | Nível | 1→2 | 2→3 | 3→4 | 4→5 | 5→6 | 6→7 | 7→8 | 8→9 | 9→10 |
  |---|---|---|---|---|---|---|---|---|---|
  | XP | 150 | 250 | 350 | 500 | 600 | 700 | 800 | 900 | 1.000 |
  | Nível | 10→11 | 11→12 | 12→13 | 13→14 | 14→15 | 15→16 | 16→17 | 17→18 | 18→19 | 19→20 |
  | XP | 1.500 | 1.900 | 2.300 | 2.700 | 3.200 | 3.600 | 4.100 | 4.700 | 5.400 | 6.000 |
  Totais: nível 10 ≈ 5.250 XP; nível 20 ≈ 40.650 XP. (Valores iniciais; calibrados por simulação no M5.)
- XP por abate (inicial): comum 10 + 5 × nível do inimigo; elite 2×; chefe 150 + 60 × nível; chefe final 1.000. Ajustados na simulação para o ritmo 1–5 / 6–10 / 11–15 / 16–18 / 19–20.

### 4.9 Dificuldades (escolhidas ao criar o personagem)
| Dificuldade | Vida e dano dos inimigos | Loot (Cinzas e drops) | XP |
|---|---|---|---|
| Vaqueiro | −20% | −20% | padrão |
| Cabra | padrão | padrão | padrão |
| Inferno | +30% | +30% | +20% |

### 4.10 Covil Eterno (liberado na Benzedeira ao chegar à cidade após a Vila Seca)
- Andares 1–10; depois repete com escala +15% por andar e dificuldade crescente.
- Cada andar: 1 sala gerada com 1 modificador aleatório e 1 baú raro no fim.
- Modificadores (6): **Sanguessugas** (inimigos curam 10% do dano causado), **Névoa** (visão curta: vinheta fecha), **Fúria** (inimigos +25% dano, +25% loot), **Correria** (inimigos +25% velocidade, −15% vida), **Fartura** (+50% elites, +30% loot), **Peso Morto** (jogador −15% velocidade de ataque, +30% XP).
- Dificuldade +15% por andar (vida e dano dos inimigos).
- O save do Covil guarda o melhor andar e o modificador atual; começar do andar 1 ou do melhor andar liberado.

### 4.11 Eventos e missão secundária
- **Altar do Padroeiro** (1 por área em sala de evento): interage e escolhe 1 bênção por 3 min: +15% dano, +15% vida máxima ou +20% resistência.
- **Cofre Amaldiçoado** (1 por área em sala de evento): abre, 3 ondas de inimigos, premia com 1–2 itens raros ou melhor e Cinzas.
- **Dívida do Velho**: única missão secundária, na cidade (descrita em 4.7).

---

## 5. Conteúdo fechado

### 5.1 Biomas e áreas (4)
| Bioma | Níveis | Tema | Inimigos regulares | Chefe | Paleta base |
|---|---|---|---|---|---|
| Vila Seca | 1–5 | Cemitério, capela em ruínas, casas secas | Corpo-Seco, Corvo Carniceiro, Alma Penada | Mula-sem-Cabeça | ocre e osso + brasa |
| Mata Fechada | 6–10 | Floresta escura, raízes, trilha | Saci, Curupira Jovem, Cobra Grande | Curupira | verde-escuro e sangue + brasa |
| Lagoa Preta | 11–15 | Rio, barragem, névoa, palafitas | Cabeça-de-Água, Iara, Lamparina | Boitatá | azul-petróleo e cinza + brasa |
| Coração do Sertão | 16–18 | Caverna de raízes e cinza, arena | Raiz Viva, Cinza Andante, Cão de Cinza | O Cramulhão | brasa e preto |

Cada área: masmorra gerada por semente com 10–14 salas (arena final: 7–9 salas), garantindo caminho da entrada até a sala do objetivo e do chefe; 1–2 salas de evento (Altar e Cofre); 3–5 baús comuns; 2 bilhetes; 1 ponto de descanso. A semente fica no save.

### 5.2 Inimigos regulares (12)
| Bioma | Inimigo | Tipo | Comportamento |
|---|---|---|---|
| Vila Seca | Corpo-Seco | melee | Lento; golpe em arco telegrafado |
| Vila Seca | Corvo Carniceiro | rápido/voador | Em bando de 3–5; círcula e bicadas rápidas |
| Vila Seca | Alma Penada | distância | Mantém 4–6 tiles; projétil lento e rasteiro |
| Mata Fechada | Saci | rápido | Redemoinho: investida curta e giro em área; some e reaparece |
| Mata Fechada | Curupira Jovem | melee | Investe em linha telegrafada |
| Mata Fechada | Cobra Grande | distância | Cuspe venenoso (dano ao longo do tempo) em linha |
| Lagoa Preta | Cabeça-de-Água | melee | Golpe forte lento em área e puxão curto |
| Lagoa Preta | Iara | distância | Canto: projétil em leque que reduz velocidade da Fé/Pólvora/Fôlego? (reduce velocidade de movimento em 20% por 2 s) |
| Lagoa Preta | Lamparina | explodidor | Voa até o jogador e explode em área telegrafada |
| Coração do Sertão | Raiz Viva | melee | Brota do chão sob o jogador (círculo telegrafado) e golpeia |
| Coração do Sertão | Cinza Andante | distância | Nuvem que dispara cinza em cone |
| Coração do Sertão | Cão de Cinza | rápido | Investidas seguidas em zigue-zague |

### 5.3 Chefes (4)
Todos: 2 fases (fase 2 ao chegar a 50% de vida: +15% velocidade de ataque), barra de Dívida e ataques telegrafados (aviso de flash antes dos ataques fortes, conforme acessibilidade).

| Chefe | Bioma | Ataques (2–3) | Fase 2 |
|---|---|---|---|
| Mula-sem-Cabeça | Vila Seca | 1) Investida em linha; 2) Coice em área atrás; 3) Baforada de fogo em cone | +1 invocação de 2 Corpos-Secos |
| Curupira | Mata Fechada | 1) Giro de pés virados em área; 2) Círculos de raízes que prendem (1 s) e causam dano; 3) Investida em linha | + invocação de 2 Sacis |
| Boitatá | Lagoa Preta | 1) Serpenteia em linha deixando rastro de fogo; 2) Explosão de fogo em volta; 3) Brasas que caem em círculos no chão | Cortina de fogo que divide a arena por 4 s |
| O Cramulhão | Coração do Sertão | 1) Chuva de cinza em círculos; 2) Investida de chifres; 3) Raízes que brotam sob o jogador | Invoca 2 Cinzas Andantes; golpe de coroa em área grande telegrafada |

Diálogo com o Cramulhão antes da luta e escolha final depois.

### 5.4 Telas e colecionáveis
- 8 bilhetes (2 por área) — seção 2.
- 2 finais registrados no save.
- Tela de créditos com atribuições.

---

## 6. Direção de arte

- **Estilo:** "Cordel sombrio" — **arte 100% procedural por código** (Python/Pillow gerando PNGs + desenho em canvas), vista isométrica 2:1 (tile 64×32), estética de xilogravura: contornos grossos, hachura, silhuetas escuras, brasa.
- **Paleta:** carvão `#1a1512`, osso `#e8dcc0`, ocre `#c28a3a`, brasa `#e0662a`, sangue `#8c1c13`, cinza `#7a7a72`. Tons por bioma conforme 5.1. Raridades: comum `#c9c2b0`, incomum `#6fb04a`, raro `#4a8fd4`, lendário `#e6a52e` — sempre com ícone/forma além da cor (acessibilidade).
- **Personagens:** sprites 2D isométricos em silhueta com contorno e ponto de brasa (olhos, arma); animação por código: respiração, passo, golpe, flash branco ao levar dano, sombra no chão. 1 sprite base + variações por classe/inimigo.
- **Câmera e acabamento:** câmera suave presa ao jogador; luz quente (brasa) e fria (sombra); partículas de cinza e fagulha; tremor de tela opcional; vinheta escura; flash de raridade no loot; névoa por bioma.
- **Fontes:** Rye (títulos) + Bitter (textos e números), Google Fonts, OFL 1.1, baixadas para `assets/fonts/` com `OFL.txt`.
- **Ícones:** Game-icons.net (CC BY 3.0), ~50 SVGs tingidos com a paleta. Crédito obrigatório no jogo e em `CREDITS.md`: "Icons made by Lorc, Delapouite & contributors. Available on https://game-icons.net".
- **Retratos, capa e telas de chefe:** desenhados por código no mesmo estilo. Sem imagens de IA.
- **Nomes e pastas:** `assets/img/` (PNG), `assets/icons/` (SVG), `assets/fonts/` (WOFF2 + OFL.txt), `assets/audio/music/` e `assets/audio/sfx/` (WAV/OGG), `data/*.json`, `src/**/*.js`, `tools/*.py|*.mjs`, `tests/*.test.mjs`, `docs/*.md`, `dist/`.

---

## 7. Áudio

- **Música:** 100% original, sintetizada por código (Python/NumPy → WAV 44,1 kHz mono; OGG se houver conversor disponível), em loop. ~7 faixas: menu, cidade, Vila Seca, Mata Fechada, Lagoa Preta, Coração do Sertão, chefe (tambor acelerando + coro grave); + jingles curtos de vitória, derrota e level up; Covil Eterno reusa a faixa do bioma com camada extra que sobe com o andar.
- **Identidade sonora:** "sertão macabro" — viola de dez cordas e rabeca destorcidas, bumbo de procissão lento, vento seco, grilos, chocalho de cobra, brasa estalando; 3–5 camadas de ambiente por bioma.
- **Efeitos (~25):** golpes, tiros, orações, explosões, dano recebido, morte de inimigo, morte de chefe, passo, esquiva, poção, level up, loot por raridade (4), baú, altar, cofre, cliques de interface, erro, tique de texto. Fonte: Kenney CC0 (RPG Audio, Impact Sounds, Interface Sounds; os "cartoon" passam por filtro) + síntese por código. Plano B se o download da Kenney falhar: todos por síntese (registrado em DECISIONS.md).
- **Sistema:** WebAudio com 3 barramentos (Música, Efeitos, Ambiente), sliders 0–100%, mudo ao perder o foco (opcional), limite de 16 efeitos simultâneos, atenuação por distância; sons importantes (dano recebido, level up, lendário) sempre audíveis.
- **Sem voz gravada nem TTS.** Tique de texto nos diálogos; gritos e impactos curtos e sintéticos.

---

## 8. Especificação técnica

| Item | Definição |
|---|---|
| Base | HTML5 Canvas 2D + JavaScript puro (módulos ES), sem bibliotecas de jogo em runtime |
| Loop | Passo fixo de lógica a 60 Hz + renderização por `requestAnimationFrame` |
| Desenho | Tiles 64×32 isométricos; sprites pré-renderizados em canvas fora da tela; ordenação por `y`; câmera suave; partículas leves |
| Áreas | Gerador "sala-e-corredor" determinístico por semente (PRNG próprio, semeado); 10–14 salas (arena: 7–9); conectividade garantida por construção; testado em 200 sementes |
| Save | `localStorage`, chave `save_v1`, JSON versionado; 3 espaços + 1 save do Covil; grava em entrada/saída de área, level up, troca de item e "Salvar e sair"; exportar/importar `.json`; falha de save avisa e mantém o último estado |
| Arquitetura | `src/`: `core/` (loop, input, matemática, PRNG), `data/` (carregador), `world/` (gerador, colisão, câmera), `entities/` (jogador, inimigos, IA, chefes, projéteis), `combat/` (dano, status, dívida), `loot/` (itens, afixos, lendários), `progression/` (XP, talentos, economia), `ui/` (telas, HUD, inventário), `audio/`, `save/`, `render/` (tiles, sprites, partículas), `main.js`. Dados em `data/*.json`. Nenhum número de balanceamento espalhado no código |
| Build | Script Node próprio (`tools/build.mjs`): valida módulos e JSON, copia/gera `dist/` com `index.html`, `game.js`, `data/*.json`, `assets/`; funciona por servidor local (`npx serve`, `python3 -m http.server` ou `iniciar.sh`/`iniciar.bat`) |
| Desempenho | Meta: 60 FPS com 150 inimigos em tela no PC de teste (medido com script no navegador); sem vazamento em 10 min; dispositivo mínimo: PC com navegador moderno (Chrome/Edge), janela 1280×720; alvo 1920×1080 |
| Testes | (1) `node --test` para lógica: masmorra (conectividade em 200 sementes), loot (10.000 rolagens), XP, dano, save/load, economia, dívida, marca; (2) simulação de balanceamento (tempo de campanha, TTK de chefes, sobrevivência nas 3 dificuldades); (3) fumaça no jogo real no navegador (abrir, criar personagem, andar, atacar, matar inimigo, pegar loot, salvar, recarregar) via Playwright ou o navegador de preview desta sessão. Fallback: revisão de código + teste do adaptador de DOM + roteiro manual no README |
| Publicação | Link do servidor de preview desta sessão + ZIP + push da branch e pull request para `main`; GitHub Pages opcional ao final se o repositório permitir |

---

## 9. Legal e negócio

- **Licença do código e arte própria:** MIT (`LICENSE`).
- **Documentação (GDD, SPEC, README):** CC BY 4.0 (`LICENSE-DOCS`).
- **Assets de terceiros:** só CC0, CC BY 3.0 e OFL 1.1, com autor, URL, licença e data de acesso no jogo (tela de Créditos) e em `CREDITS.md`; textos originais das licenças incluídos (OFL.txt das fontes; CC BY dos ícones).
- **Modelo:** gratuito, sem anúncios, sem compras, sem cadastro, sem coleta de dados; save só no navegador do jogador.
- **Classificação:** aviso 16+ na abertura e nos créditos: "Contém violência, sangue e temas de horror. 16+".
- **Folclore:** criaturas do folclore brasileiro (domínio público cultural) com interpretação própria e original; nada copiado de obras existentes. Projeto independente, sem relação com Blizzard/Diablo; sem marcas ou logos de terceiros.
- **Pacote legal no ZIP:** `LICENSE`, `LICENSE-DOCS`, `CREDITS.md`, textos de licença dos assets.

---

## 10. Assets e licenças (lista fechada)

| Asset | Fonte / autor | Licença | Uso |
|---|---|---|---|
| Sprites, tiles, cenários, retratos, capa, efeitos | Gerados por código (autoria do projeto) | MIT | Todo o visual |
| Fontes **Rye** (Nicole Fally / Sorkin Type) e **Bitter** (Sol Matas) | Google Fonts — fonts.google.com | SIL OFL 1.1 | Títulos e textos; `OFL.txt` incluído |
| ~50 ícones | Game-icons.net — Lorc, Delapouite & contributors | CC BY 3.0 | HUD, habilidades, itens, menus; crédito no jogo e no CREDITS |
| Efeitos sonoros (pacotes RPG Audio, Impact Sounds, Interface Sounds) | Kenney — kenney.nl | CC0 | ~20 efeitos; verificar download no M0 (plano B: síntese) |
| Demais efeitos e toda a música | Sintetizados por código (autoria do projeto) | MIT | ~7 faixas + ~8 efeitos e jingles |

Nada mais entra no jogo. Qualquer mudança passa por `CREDITS.md` e por DECISIONS.md.

---

## 11. Marcos (backlog)

Ordem: fatia vertical primeiro. Commits pequenos por marco na branch `freebuff/559df1629b5f43e459e17a9c`; relatório curto ao fim de cada um; TASKS.md e DECISIONS.md atualizados antes de reportar.

| Marco | Conteúdo | Evidência de conclusão |
|---|---|---|
| **M0 — Estrutura** (alvo 25 min) | Repositório, pastas, `data/*.json` iniciais, carregador de dados, loop com passo fixo, input, canvas escalável, `tools/build.mjs`, `tools/servidor.mjs`, `iniciar.sh`/`iniciar.bat`, esqueleto de testes; baixar fontes e ícones (verificar licenças e Kenney) | Build roda; `node --test` roda; tela em branco abre no navegador sem erro no console |
| **M1 — Protótipo jogável** (alvo 70 min) | Cidade → Vila Seca (1 semente) → Mula-sem-Cabeça, com 1 classe (Jagunço), ataque básico, esquiva, loot básico (3 raridades), XP/nível, Cinzas, morte/renascer, save/load, HUD mínima, arte provisória por código | Fumaça no navegador: criar, andar, atacar, matar, pegar loot, salvar, recarregar; chefe derrotado; testes de lógica passando |
| **M2 — Todo o conteúdo** (alvo 90 min) | 3 classes e 15 habilidades, talentos, 12 inimigos, 4 chefes, 4 áreas, 12 lendários, 8 afixos, 7 slots, eventos (Altar, Cofre), Dívida do Velho, Covil Eterno, 3 dificuldades, respec, poções, economia toda, lojas do Ferreiro e Boticário | Testes de lógica verdes (inclui 200 sementes e 10.000 rolagens); simulação de balanceamento dentro das faixas; fumaça cobrindo chefe e troca de bioma |
| **M3 — Menus, UI e save completos** (alvo 50 min) | Todas as telas (abertura, menu, criar, cidade com NPCs e diálogos, jogo + pausa, inventário/personagem com abas e comparação, mapa, Lore, lojas, ajustes, morte, vitória/escolha/epílogo, créditos, Covil), 3 espaços de save + exportar/importar, ajustes e acessibilidade básica, remapeamento de teclas | Navegação completa por todas as telas no navegador; save/load preserva 100% dos campos; remapeamento testado |
| **M4 — Arte e áudio finais** (alvo 60 min) | Geradores Python/Pillow de todos os tiles, sprites, retratos, ícones de raridade e capa; partículas, vinheta, feixe de loot, tremor; ~7 faixas de música e ~25 efeitos (Kenney + síntese), 3 barramentos de áudio | Assets gerados e usados pelo jogo; créditos completos; música e efeitos audíveis (verificados no navegador); CREDITS.md fechado |
| **M5 — Balanceamento, desempenho, acessibilidade** (alvo 45 min) | Simulação de campanha nas 3 classes e 3 dificuldades; ajuste de XP, dano, vida, TTK de chefes, economia; medição de 60 FPS com 150 inimigos; vazamento em 10 min; acessibilidade revisada; remoção de TODO/placeholders | Relatórios de simulação e de FPS em `docs/`; critérios numéricos de aceite atendidos |
| **M6 — Testes finais, build, ZIP e docs** (alvo 40 min) | Rodada completa de testes; build `dist/`; ZIP final (< 25 MB); README testado do zero; GDD, SPEC, TASKS, DECISIONS, CHANGELOG, CREDITS; push da branch e pull request para `main` | ZIP gerado e inspecionado; README seguido à risca; PR aberto; relatório final com link, ZIP e commit |

Reserva: ~40 min para imprevistos.

**Plano B (se o tempo acabar), nesta ordem:**
1. Covil Eterno reduzido a 5 andares e sem modificadores raros.
2. Cortar a missão "Dívida do Velho" e o Cofre Amaldiçoado.
3. Lendários de 12 para 8 (2 por classe + 2 neutros).
4. Uma dificuldade em vez de três (só Cabra).

Nunca se corta: campanha do início ao fim, 3 classes, save, ajustes, créditos, 12 inimigos, 4 chefes. Todo corte vai para DECISIONS.md e TASKS.md com o motivo.

---

## 12. Critérios de aceite

**Definição de pronto (do usuário):**
- Joga do menu inicial até o final sem travar.
- Todo o conteúdo e todas as telas da especificação existem e funcionam.
- Save, configurações e fluxo de morte funcionam.
- Nenhum bug bloqueante conhecido; bugs menores listados.
- CREDITS.md completo e nenhum asset sem licença verificada.
- Build final e README entregues; o jogo roda seguindo só o README.

**Verificações numéricas (medidas e registradas):**
- Campanha completa nas 3 classes, sem travar, em 45–60 min simulados.
- 4 chefes com 2–3 ataques cada; 12 inimigos regulares; 12 lendários; 3 eventos (Altar, Cofre, Dívida do Velho).
- Taxa de drop medida em 10.000 rolagens dentro de ±2% da tabela (55/30/13/2).
- Save/load preserva 100% dos campos; save de versão antiga ou inválido é migrado ou rejeitado com aviso.
- 60 FPS com 150 inimigos em tela no perfil de teste (medido); sem vazamento em 10 min.
- Nenhum erro no console durante a fumaça; 0 `TODO`/placeholder no código.
- Gerador de masmorra: 100% das 200 sementes conectadas da entrada ao objetivo e ao chefe.
- Acessibilidade: remapear teclas, tamanho de fonte, reduzir tremor/flashes e aviso de flash funcionando.

**Itens obrigatórios da entrega:**
`dist/`, `src/`, `data/`, `tools/`, `docs/` (GDD, SPEC, TASKS, DECISIONS, CHANGELOG, CREDITS), `tests/`, `LICENSE`, `LICENSE-DOCS`, `README.md`, `iniciar.sh`, `iniciar.bat`, ZIP final < 25 MB, branch publicada e PR aberto.

---

## 13. Riscos e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| Arte procedural com cara de "provisória" | Alto (percepção de qualidade) | Gerar por código com contorno, hachura, sombra e paleta forte; revisar capturas no M4; 2 iterações de sprite por bioma |
| Síntese musical soar simples | Médio | Camadas (grave, percussão, corda, sopro); loops curtos; Kenney só para efeitos; se piorar, reduzir faixas a 4 e caprichar nelas |
| Playwright indisponível | Médio | Usar o navegador de preview da sessão; fallback documentado |
| Download da Kenney bloquear (HTTP 403 sem user-agent) | Baixo | Baixar com user-agent de navegador; se falhar, sintetizar todos os efeitos (plano B do BLOCO 8) |
| Estouro das 6 h | Alto | Fatia vertical no M1; plano B por cortes; marcos com alvo de tempo; TASKS.md sempre atualizado |
| Desbalanceamento (chefe fácil/difícil, XP lento/rápido) | Médio | Simulação em script; ajustar em `data/*.json`; registrar em DECISIONS |
| Bug de colisão/isométrico | Médio | Colisão em grade (tiles sólidos), testes por semente, fumaça no navegador a cada marco |
| Escopo de UI (12 telas) | Médio | Componentes de janela/aba/botão reutilizáveis; telas simples e consistentes |

---

## 14. Decisões assumidas na varredura final

Nenhuma decisão restante depende do usuário. Ambiguidades resolvidas da forma mais segura:

- **D1 — Lendários:** o BLOCO 4 dizia "12 lendários (4 por classe + 3 neutros)", mas 4×3+3 = 15. Fechado em **12 = 3 por classe + 3 neutros** (mantém a contagem "12" e o Plano B "de 12 para 8").
- **D2 — Desbloqueio das habilidades:** H1 nível 1 (também no botão direito), H2 nível 2, H3 nível 4, H4 nível 6; o ataque básico (botão esquerdo) está livre desde o início.
- **D3 — Lista dos 12 inimigos:** os exemplos do BLOCO 4 estavam incompletos (10 citados, um com "?"). Fechada em 5.2: 3 por bioma (Alma Penada e Cão de Cinza completam; "Lamparina" virou Lamparina, explodidor voador).
- **D4 — Arte:** a opção 7.1 A é "só código"; os pacotes visuais da Kenney não são usados (a Kenney entra só no áudio, CC0).
- **D5 — Ritmo:** tabela de XP e números de inimigos são a base inicial; a calibração final vem da simulação no M5 e cada mudança vai para DECISIONS.md.
- **D6 — Formatos de áudio:** WAV (sempre funciona em navegador); OGG só se houver conversor disponível no ambiente.

**Pendência única:** o "APROVADO" do usuário para iniciar a Fase 2.
