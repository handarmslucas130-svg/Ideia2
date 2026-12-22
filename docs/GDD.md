# Cinzas do Sertão — Documento de Design (GDD)

Versão 0.1 · 21/12/2026 · PT-BR · 16+ · ARPG isométrico de navegador

## 1. Pitch
Há quarenta anos, o povo de Almas Novas prometeu procissão e oferenda ao padroeiro em troca de chuva. Choveu. Depois pararam de pagar. A seca voltou, e com ela o **Cramulhão**, o Rei do Sertão, que passou a cobrar uma alma por ano. Você é um **cobrador** de dívidas — armado com facão, besta ou rosário — que desce o sertão para acertar as contas com o Rei. No fim, escolhe: **quitar a dívida** ou **tomar o lugar dele**.

## 2. Pilares
1. **Matar e pilhar em rajadas curtas:** uma sala dura de 20 a 40 s; uma área completa, 10 a 15 min; um chefe, 40 a 60 s.
2. **Brasil que reconhece a gente:** cordel nas aberturas, bilhetes com história, criaturas do folclore com interpretação própria (sem cópia de terceiros).
3. **Números honestos:** todo o balanceamento em `data/*.json`; nada de número solto no código; tudo verificado por simulação e teste.
4. **Jogável de primeira:** clique para andar e atacar, botão direito para a habilidade principal, teclado para o resto; acessibilidade (daltonismo, redução de flash/tremor, escala de fonte, remapeamento de teclas).

## 3. Laço de jogo
Cidade → portal → masmorra da área (10–14 salas geradas por semente, com 1 sala de Altar, 1 sala de Cofre, 3–5 baús, 2 bilhetes, 1 ponto de descanso) → chefe → baú do chefe → volta à cidade → melhorias → próxima área. Ao concluir o Coração do Sertão: dois finais e **Covil Eterno** (10 andares, 6 modificadores, baú raro+ no fim).

## 4. Classes
| Classe | Recurso | Estilo | H1 | H2 | H3 | H4 |
| --- | --- | --- | --- | --- | --- | --- |
| Jagunço | Fôlego (acerto de básico +10, dano sofrido +5) | Corpo a corpo, resistente | Corte do Cobrador (cone que marca) | Bacamarte (tiro em cone) | Rasteira (área + atordoamento) | Brado do Jaguara (fúria) |
| Caçador | Pólvora (regen 12/s, acerto de básico +20) | À distância, ágil | Bala Marcada (projétil perfurante que marca) | Leque de Espingarda (5 tiros) | Armadilha de Lâmina (área + lentidão) | Chuva de Balas (rajada no cursor) |
| Rezadeira | Fé (regen 15/s, dano sofrido +5) | Média distância, suporte | Maldição do Rosário (cone + dano contínuo) | Oração de Cura (cura + escudo) | Luz do Padroeiro (explosão + empurrão) | Chuva de Cinzas (área sustentada) |

Cada habilidade tem 5 níveis (+12% de dano/cura por ponto). Cada classe tem 2 ramos de 3 passivas; até 5 pontos por ramo. Nível máximo 20: +10 vida, +4% dano e +1 talento por nível. Desbloqueio: H1 nv 1, H2 nv 2, H3 nv 4, H4 nv 6.

## 5. Combate
- **Dano:** `base × mult_habilidade × (1 + 0,04×(nível−1)) × (1 + bônus) × crítico` (crítico base 5% ×1,5; teto de resistência 75%).
- **Ficha:** vida 130/100/110 + 10/nível + afixos; esquiva com 2 cargas (recarga 3 s, 0,25 s de invulnerabilidade).
- **Marca:** inimigos marcados dão +50% de Cinzas e devolvem recurso ao morrer (20/25/20).
- **Elites:** 12% de chance, 2,2× vida, 1,3× dano, 1,15× tamanho, +1 rolagem de raridade.
- **Chefes:** 4, cada um com 3 ataques telegrafados e fase 2 a 50% de vida (mais velocidade, invocação ou ataque extra). **Dívida:** enche 1 ponto a cada 1% de vida máxima do chefe em dano; ao chegar a 100, atordoa o chefe por 3 s e dá +30% de dano a ele.

## 6. Inimigos
3 por bioma, papéis distintos de IA: corpo a corpo, rápido (às vezes em bando), à distância, investidor, explosivo e enraizador.
- **Vila Seca:** Corpo-Seco, Corvo Carniceiro, Alma Penada → chefe **Mula-sem-Cabeça**.
- **Mata Fechada:** Saci, Curupira Jovem, Cobra Grande (veneno) → **Curupira**.
- **Lagoa Preta:** Cabeça-de-Água, Iara (leque + lentidão), Lamparina (explosiva) → **Boitatá** (trilha de fogo; parede de fogo na fase 2).
- **Coração do Sertão:** Raiz Viva (enraíza), Cinza Andante, Cão de Cinza → **Cramulhão** (golpe de coroa na fase 2).

## 7. Loot e economia
- **Slots (7):** arma, cabeça, peito, mãos, pés, anel, amuleto. **Afixos (8):** dano %, vida, crítico %, velocidade de ataque %, roubo de vida %, resistência %, área %, recurso máximo.
- **Raridades:** Comum 55% (0 afixos), Incomum 30% (1), Raro 13% (2–3), Lendário 2% (3 + poder único). Item level = nível do jogador ±2.
- **12 lendários:** 3 por classe + 3 neutros, com poderes que mudam habilidades (ver `data/items.json`).
- **Economia:** venda 4/6/9/12 × nível; desmonte 60% da venda; melhoria +8% por nível até +5 por 40 × nível; poção restaura 35% em 2 s (3 cargas, 30 Cinzas); morte custa 10% das Cinzas e renasce com 50% de vida no ponto de descanso.
- **Eventos:** Altar do Padroeiro (bênção de 3 min: dano, vida ou resistência), Cofre Amaldiçoado (3 ondas por 2 itens e Cinzas), Dívida do Velho (entregar 3 raros → lendário à escolha entre 3 + 200 Cinzas).
- **Primeiro abate de chefe:** 1 lendário garantido à escolha entre 3.

## 8. Interfaces (12 telas)
Título; seleção de save (3 espaços + Covil); criar personagem; cidade (3 NPCs, portal, Covil); masmorra/HUD; inventário; personagem/talentos; mapa; loja do Ferreiro; loja do Boticário; fim de área/créditos (2 finais); ajustes.
HUD: vida, recurso, XP, Cinzas, poções, 5 habilidades com recarga, minimapa, objetivo, ícone de status, Dívida do chefe, avisos.

## 9. Direção de arte e áudio
- Paleta: carvão `#1a1512`, osso `#e8dcc0`, ocre `#c28a3a`, brasa `#e0662a`, sangue `#8c1c13`, cinza `#7a7a72`; cores de raridade sempre acompanhadas de ícone/forma. Títulos em Rye, texto em Bitter.
- Tiles e sprites procedurais em canvas (offscreen) com paleta por bioma; capa, retratos, telas de chefe e ícones de UI em Pillow (`tools/gen_art.py`).
- Áudio 100% sintetizado em tempo real no navegador (WebAudio, `src/audio/audio.js`, sem arquivos): 7 músicas e ~25 efeitos; 3 barramentos (master, música, efeitos), camada de percussão extra (`layerBus`) para chefe e andares do Covil, limite de 16 efeitos simultâneos em janela de 160 ms, mudo ao perder foco.

## 10. Métricas de sucesso
Ver `docs/ESPECIFICACAO.md` §8 (metas de sessão, duração, TTK, poder 55/45, testes e fumaça). O jogo é considerado pronto quando o M6 fecha com todos os itens de `TASKS.md` marcados e verificados.
