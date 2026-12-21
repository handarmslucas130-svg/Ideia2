#!/usr/bin/env node
// Valida dados e monta dist/ (copia src, data, assets, index.html, styles.css).
import { readFile, writeFile, mkdir, rm, cp, access, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const errors = [];
const ok = (cond, msg) => { if (!cond) errors.push(msg); };

async function readJSON(name) { return JSON.parse(await readFile(path.join(ROOT, 'data', name), 'utf8')); }

const balance = await readJSON('balance.json');
const classes = await readJSON('classes.json');
const enemies = await readJSON('enemies.json');
const items = await readJSON('items.json');
const areas = await readJSON('areas.json');
const texts = await readJSON('texts.json');

// --- Validação de conteúdo ---
ok(classes.classes.length === 3, '3 classes');
ok(classes.classes.every((c) => c.skills.length === 4 && c.branches.length === 2 && c.branches.every((b) => b.passivas.length === 3)), 'habilidades e ramos');
ok(enemies.enemies.length === 12, '12 inimigos');
ok(enemies.bosses.length === 4, '4 chefes');
ok(items.lendarios.length === 12, '12 lendários');
ok(items.afixos.length === 8, '8 afixos');
ok(items.slots.length === 7, '7 slots');
ok(areas.areas.length === 4, '4 áreas');
ok(texts.notas.length === 8, '8 bilhetes');
ok(Object.values(balance.dropRates).reduce((a, b) => a + b, 0).toFixed(2) === '1.00', 'dropRates somam 1');

const iconFiles = new Set((await readdir(path.join(ROOT, 'assets/icons'))).map((f) => f.replace(/\.svg$/, '')));
const iconRefs = new Set();
const addIcons = (s) => { if (s && s.icon) iconRefs.add(s.icon); };
for (const c of classes.classes) { addIcons(c.basic); c.skills.forEach(addIcons); }
for (const l of items.lendarios) addIcons(l);
for (const s of items.slots) addIcons(s);
for (const [slot, d] of Object.entries(items.bases)) { if (d.todas) addIcons(d.todas); else Object.values(d).forEach(addIcons); }
for (const ic of iconRefs) ok(iconFiles.has(ic), 'ícone ausente: ' + ic);

const enemyIds = new Set(enemies.enemies.map((e) => e.id));
const bossIds = new Set(enemies.bosses.map((b) => b.id));
for (const a of areas.areas) {
  ok(bossIds.has(a.boss), 'chefe da área inexistente: ' + a.boss);
  for (const id of Object.keys(a.weights)) { ok(enemyIds.has(id), 'inimigo inexistente: ' + id); ok(enemies.enemies.find((e) => e.id === id).bioma === a.id, 'inimigo fora do bioma: ' + id); }
  ok(texts.notas.filter((n) => n.area === a.id).length === 2, 'bilhetes da área ' + a.id);
  ok(balance.difficulty && Object.keys(balance.difficulty).length === 3, '3 dificuldades');
}
for (const b of enemies.bosses) ok(Array.isArray(b.attacks) && b.attacks.length >= 2 && b.phase2, 'chefe ' + b.id + ' com ataques e fase 2');
for (const l of items.lendarios) ok(l.classe === 'neutro' || classes.classes.some((c) => c.id === l.classe), 'classe do lendário ' + l.id);

if (errors.length) {
  console.error('FALHA na validação:\n - ' + errors.join('\n - '));
  process.exit(1);
}
console.log(`Dados válidos: ${classes.classes.length} classes, ${enemies.enemies.length} inimigos, ${enemies.bosses.length} chefes, ${items.lendarios.length} lendários, ${areas.areas.length} áreas, ${iconRefs.size} ícones referenciados.`);

// --- Copiar para dist/ ---
await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });
for (const dir of ['src', 'data', 'assets']) await cp(path.join(ROOT, dir), path.join(DIST, dir), { recursive: true });
for (const file of ['index.html', 'styles.css']) {
  try { await access(path.join(ROOT, file)); await cp(path.join(ROOT, file), path.join(DIST, file)); } catch { if (file === 'index.html') throw new Error('index.html ausente'); }
}
await writeFile(path.join(DIST, 'build.json'), JSON.stringify({ builtAt: new Date().toISOString(), version: balance.version }, null, 2));
console.log('dist/ montado em', DIST);
