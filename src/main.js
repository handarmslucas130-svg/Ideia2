// Ponto de entrada do jogo (M0: esqueleto — carrega dados e confirma a inicialização).
import { DATA } from './core/data.js';

const msg = document.getElementById('boot-msg');
if (msg) {
  msg.textContent = `Dados carregados: ${DATA.classes.classes.length} classes, ${DATA.areas.areas.length} áreas, ${DATA.enemies.enemies.length} inimigos, ${DATA.enemies.bosses.length} chefes.`;
  document.body.dataset.ready = '1';
}
