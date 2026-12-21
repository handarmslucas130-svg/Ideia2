// Áudio 100% sintetizado em WebAudio: efeitos (SFX), música procedural por faixa e ambiência.
// Sem arquivos de áudio externos. Volumes vêm dos Ajustes (music, sfx, amb em 0–100).

const TRACKS = {
  menu:        { bpm: 70,  root: 98.0,  scale: [0, 3, 5, 7, 10, 12, 15], wave: 'triangle', bass: 0.55, mel: 0.28, pad: 0.16, dens: 0.32 },
  cidade:      { bpm: 84,  root: 110.0, scale: [0, 2, 4, 7, 9, 12, 14], wave: 'triangle', bass: 0.5,  mel: 0.3,  pad: 0.14, dens: 0.4 },
  vila_seca:   { bpm: 80,  root: 98.0,  scale: [0, 2, 3, 7, 8, 12, 14], wave: 'sawtooth', bass: 0.5,  mel: 0.22, pad: 0.12, dens: 0.36 },
  mata_fechada:{ bpm: 88,  root: 87.31, scale: [0, 1, 5, 7, 8, 12, 13], wave: 'triangle', bass: 0.55, mel: 0.24, pad: 0.1,  dens: 0.42 },
  lagoa_preta: { bpm: 76,  root: 82.41, scale: [0, 2, 3, 5, 7, 10, 12], wave: 'sine',     bass: 0.6,  mel: 0.24, pad: 0.2,  dens: 0.34 },
  coracao:     { bpm: 96,  root: 73.42, scale: [0, 1, 4, 5, 7, 8, 11], wave: 'sawtooth', bass: 0.6,  mel: 0.22, pad: 0.18, dens: 0.45 },
  covil:       { bpm: 100, root: 77.78, scale: [0, 3, 5, 6, 7, 10, 12], wave: 'square',   bass: 0.5,  mel: 0.18, pad: 0.12, dens: 0.5 },
  boss:        { bpm: 116, root: 73.42, scale: [0, 1, 3, 5, 7, 8, 10], wave: 'sawtooth', bass: 0.65, mel: 0.22, pad: 0.16, dens: 0.6 },
};

const IMPORTANT_SFX = new Set(['hurt', 'levelup', 'legendary', 'drop_lendario', 'boss_die', 'player_die', 'victory', 'defeat']);

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.vol = { music: 70, sfx: 80, amb: 60 };
    this.muted = false;
    this.ready = false;
    this.track = null;
    this.trackName = null;
    this.step = 0;
    this.nextT = 0;
    this.last = {};
    this.voices = [];   // timestamps das vozes recentes (limite de 16 simultâneas)
    this.layer = 0;     // 0..1: camada extra de percussão (Covil/boss)
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch { this.ctx = null; return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.connect(this.master);
    this.ambBus = c.createGain(); this.ambBus.connect(this.master);
    this.layerBus = c.createGain(); this.layerBus.connect(this.musicBus);
    this.layerBus.gain.value = 0;
    // buffer de ruído reaproveitado
    const len = Math.floor(c.sampleRate * 1.5);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const dat = buf.getChannelData(0);
    for (let i = 0; i < len; i++) dat[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    this.applyVolumes();
    this.ready = true;
    // ambiência: vento/chiado filtrado em loop
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = 0.7;
    const g = c.createGain(); g.gain.value = 0.55;
    src.connect(f); f.connect(g); g.connect(this.ambBus); src.start();
    if (this.trackName) { this.track = TRACKS[this.trackName] || null; this.nextT = c.currentTime + 0.05; }
  }

  setVolumes(v) {
    Object.assign(this.vol, v || {});
    this.applyVolumes();
  }
  setMuted(m) { this.muted = !!m; this.applyVolumes(); }
  setLayer(v) {
    const nv = Math.max(0, Math.min(1, v || 0));
    if (Math.abs(nv - this.layer) < 0.01) return;
    this.layer = nv;
  }
  applyVolumes() {
    if (!this.ctx) return;
    const g = (v) => Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.6) * (this.muted ? 0 : 1);
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(g(100), t, 0.03);
    this.sfxBus.gain.setTargetAtTime(g(this.vol.sfx) * 0.9, t, 0.05);
    this.musicBus.gain.setTargetAtTime(g(this.vol.music) * 0.75, t, 0.08);
    this.ambBus.gain.setTargetAtTime(g(this.vol.amb) * 0.5, t, 0.1);
    if (this.layerBus) this.layerBus.gain.setTargetAtTime(0.9 * (this.muted ? 0 : 1), t, 0.15);
  }

  // ---------- música procedural ----------
  setMusic(name) {
    if (name === this.trackName && this.track) return;
    this.trackName = name || null;
    this.track = (name && TRACKS[name]) || null;
    this.step = 0;
    if (this.ctx) this.nextT = this.ctx.currentTime + 0.08;
  }

  update() {
    if (!this.ready || !this.track || !this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, tr = this.track;
    const stepDur = 60 / tr.bpm / 2; // colcheia
    if (this.nextT < c.currentTime - 0.5) this.nextT = c.currentTime + 0.05;
    let guard = 0;
    while (this.nextT < c.currentTime + 0.25 && guard++ < 8) {
      this.scheduleStep(tr, this.step, this.nextT, stepDur);
      this.step++; this.nextT += stepDur;
    }
  }

  scheduleStep(tr, step, t, dur) {
    const sc = tr.scale;
    const bar = step % 16;
    // baixo: fundamental nos tempos fortes, quinta no meio
    if (bar % 4 === 0) {
      const deg = bar === 8 ? 4 : bar === 12 ? 2 : 0;
      const f = tr.root * Math.pow(2, sc[deg % sc.length] / 12);
      this.note(f, t, dur * 3.4, tr.wave === 'sawtooth' ? 'triangle' : tr.wave, tr.bass * 0.5, { cutoff: 420, attack: 0.02 });
    }
    // pad ocasional
    if (bar === 0) {
      const f = tr.root * 2 * Math.pow(2, sc[(step / 16 | 0) % sc.length] / 12);
      this.note(f * 1.5, t, dur * 14, 'sine', tr.pad * 0.22, { attack: 0.6, cutoff: 1400, bus: this.musicBus });
    }
    // camada de percussão (Covil/boss): bumbo, caixa seca e tambor grave
    if (this.layer > 0) {
      const L = this.layer;
      if (bar % 4 === 0) this.note(tr.root * 0.5, t, dur * 1.1, 'sine', 0.5 * L, { to: 42, attack: 0.004, bus: this.layerBus });
      if (bar % 4 === 2) this.noise(t, 0.09, 0.16 * L, { filter: 'highpass', freq: 3200, attack: 0.003, bus: this.layerBus });
      if (bar % 8 === 6) this.note(tr.root * 0.75, t, dur * 0.9, 'triangle', 0.34 * L, { to: 55, attack: 0.004, bus: this.layerBus });
      if (bar % 16 === 14) this.note(tr.root * 0.6, t, dur * 1.8, 'sawtooth', 0.3 * L, { to: 38, cutoff: 500, attack: 0.006, bus: this.layerBus });
    }
    // melodia: notas da escala com densidade por faixa
    const h = (Math.sin((step + 1) * 12.9898 + tr.root) * 43758.5453) % 1;
    const r = Math.abs(h);
    if (r < tr.dens) {
      const idx = Math.floor(Math.abs(Math.sin((step + 3) * 78.233 + tr.bpm) * 9999)) % sc.length;
      const oct = r < tr.dens * 0.35 ? 2 : 1;
      const f = tr.root * 2 * oct * Math.pow(2, sc[idx] / 12);
      this.note(f, t, dur * 1.6, tr.wave, tr.mel * 0.45, { cutoff: 1800, attack: 0.01, bus: this.musicBus, vib: 0 });
    }
  }

  // ---------- primitivas ----------
  note(freq, t, dur, type = 'sine', vol = 0.2, opts = {}) {
    const c = this.ctx; if (!c) return;
    const bus = opts.bus || this.sfxBus;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(Math.max(20, freq), t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t + dur);
    const g = c.createGain();
    const a = opts.attack != null ? opts.attack : 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.02, dur));
    let node = o;
    if (opts.cutoff) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(opts.cutoff, t); node.connect(f); node = f; }
    node.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  noise(t, dur, vol = 0.2, opts = {}) {
    const c = this.ctx; if (!c) return;
    const bus = opts.bus || this.sfxBus;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    src.loop = true; src.playbackRate.value = opts.rate || 1;
    const f = c.createBiquadFilter(); f.type = opts.filter || 'lowpass';
    f.frequency.setValueAtTime(opts.freq || 1000, t); f.Q.value = opts.q != null ? opts.q : 0.8;
    if (opts.to) f.frequency.exponentialRampToValueAtTime(Math.max(40, opts.to), t + dur);
    const g = c.createGain();
    const a = opts.attack != null ? opts.attack : 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.02, dur));
    src.connect(f); f.connect(g); g.connect(bus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  // ---------- efeitos ----------
  play(id) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime + 0.005;
    const now = performance.now();
    if (this.last[id] && now - this.last[id] < 35) return; // evita empilhamento no mesmo quadro
    this.last[id] = now;
    // limite de 16 vozes simultâneas (janela de 160 ms); sons importantes sempre tocam
    this.voices = this.voices.filter((v) => now - v < 160);
    if (!IMPORTANT_SFX.has(id)) {
      if (this.voices.length >= 16) return;
      this.voices.push(now);
    }
    switch (id) {
      case 'slash': this.noise(t, 0.11, 0.22, { filter: 'bandpass', freq: 1400, to: 500, q: 1.2 }); this.note(320, t, 0.08, 'triangle', 0.08, { to: 160 }); break;
      case 'slash_heavy': this.noise(t, 0.18, 0.3, { filter: 'bandpass', freq: 900, to: 240, q: 1.0 }); this.note(180, t, 0.14, 'sawtooth', 0.1, { to: 70 }); break;
      case 'bow': this.note(520, t, 0.09, 'triangle', 0.16, { to: 200 }); this.noise(t, 0.05, 0.1, { filter: 'highpass', freq: 2500 }); break;
      case 'shot': this.noise(t, 0.2, 0.32, { filter: 'lowpass', freq: 2400, to: 300 }); this.note(190, t, 0.16, 'square', 0.12, { to: 60 }); break;
      case 'shotgun': this.noise(t, 0.32, 0.42, { filter: 'lowpass', freq: 1800, to: 180 }); this.note(150, t, 0.22, 'square', 0.14, { to: 45 }); break;
      case 'pray': this.note(660, t, 0.26, 'sine', 0.14, { to: 920 }); this.note(990, t + 0.04, 0.22, 'sine', 0.06); break;
      case 'cast': this.note(440, t, 0.2, 'sine', 0.12, { to: 880 }); this.noise(t, 0.12, 0.08, { filter: 'bandpass', freq: 1600, to: 3000, q: 2 }); break;
      case 'sweep': this.noise(t, 0.22, 0.26, { filter: 'bandpass', freq: 500, to: 2600, q: 1.3 }); break;
      case 'gust': this.noise(t, 0.55, 0.26, { filter: 'bandpass', freq: 700, to: 180, q: 0.6, attack: 0.08 }); break;
      case 'roar': this.note(95, t, 0.6, 'sawtooth', 0.24, { to: 55, cutoff: 700, attack: 0.04 }); this.noise(t, 0.5, 0.2, { filter: 'bandpass', freq: 350, to: 160, q: 0.9, attack: 0.04 }); break;
      case 'boss_roar': this.note(72, t, 1.0, 'sawtooth', 0.3, { to: 40, cutoff: 600, attack: 0.08 }); this.noise(t, 0.9, 0.28, { filter: 'bandpass', freq: 280, to: 110, q: 0.8, attack: 0.08 }); break;
      case 'boss_attack': this.noise(t, 0.3, 0.34, { filter: 'bandpass', freq: 600, to: 180, q: 0.9 }); this.note(110, t, 0.28, 'sawtooth', 0.2, { to: 48, cutoff: 650 }); break;
      case 'warn': this.note(880, t, 0.09, 'square', 0.15); this.note(880, t + 0.15, 0.1, 'square', 0.15); break; // aviso sonoro antes de ataque forte
      case 'boss_die': this.note(130, t, 1.2, 'sawtooth', 0.32, { to: 32, cutoff: 800, attack: 0.02 }); this.noise(t, 1.1, 0.34, { filter: 'lowpass', freq: 1400, to: 90, attack: 0.02 }); break;
      case 'crit': this.note(980, t, 0.07, 'square', 0.12, { to: 1500 }); this.note(1480, t + 0.03, 0.1, 'triangle', 0.1); break;
      case 'hurt': this.note(190, t, 0.18, 'sawtooth', 0.2, { to: 85, cutoff: 900 }); this.noise(t, 0.12, 0.16, { filter: 'lowpass', freq: 1200 }); break;
      case 'player_die': this.note(260, t, 0.9, 'sawtooth', 0.24, { to: 48, cutoff: 900 }); this.note(196, t + 0.15, 0.8, 'triangle', 0.16, { to: 40 }); break;
      case 'enemy_die': this.noise(t, 0.24, 0.2, { filter: 'lowpass', freq: 1500, to: 180 }); this.note(170, t, 0.2, 'triangle', 0.12, { to: 62 }); break;
      case 'enemy_shot': this.note(330, t, 0.1, 'square', 0.08, { to: 120 }); this.noise(t, 0.08, 0.1, { filter: 'bandpass', freq: 1200, to: 600 }); break;
      case 'dodge': this.noise(t, 0.16, 0.22, { filter: 'bandpass', freq: 2200, to: 500, q: 1.2 }); break;
      case 'potion': this.note(520, t, 0.12, 'sine', 0.16, { to: 780 }); this.note(700, t + 0.09, 0.16, 'sine', 0.12, { to: 980 }); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.note(f, t + i * 0.07, 0.35, 'sine', 0.12)); break;
      case 'levelup': [523, 659, 784, 1047, 1319].forEach((f, i) => this.note(f, t + i * 0.08, 0.4, 'triangle', 0.16)); break;
      case 'gold': this.note(988, t, 0.08, 'triangle', 0.12); this.note(1319, t + 0.05, 0.12, 'triangle', 0.1); break;
      case 'pickup': this.note(660, t, 0.07, 'triangle', 0.14, { to: 990 }); break;
      case 'drop_comum': this.note(440, t, 0.1, 'triangle', 0.1); break;
      case 'drop_incomum': this.note(587, t, 0.12, 'triangle', 0.12); this.note(784, t + 0.06, 0.14, 'triangle', 0.1); break;
      case 'drop_raro': [659, 880, 1175].forEach((f, i) => this.note(f, t + i * 0.05, 0.2, 'triangle', 0.12)); break;
      case 'drop_lendario': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.note(f, t + i * 0.06, 0.45, 'triangle', 0.14)); this.noise(t, 0.6, 0.08, { filter: 'highpass', freq: 3500, attack: 0.1 }); break;
      case 'legendary': [262, 330, 392, 523, 659, 784].forEach((f, i) => this.note(f, t + i * 0.09, 1.0, 'sawtooth', 0.1, { cutoff: 1600, attack: 0.02 })); this.note(1047, t + 0.55, 1.2, 'sine', 0.14, { attack: 0.05 }); break;
      case 'chest': this.noise(t, 0.3, 0.2, { filter: 'bandpass', freq: 300, to: 700, q: 2, attack: 0.05 }); [523, 784, 1047].forEach((f, i) => this.note(f, t + 0.22 + i * 0.06, 0.25, 'triangle', 0.12)); break;
      case 'cofre': this.note(70, t, 0.8, 'sawtooth', 0.26, { to: 40, cutoff: 400, attack: 0.02 }); this.noise(t, 0.7, 0.22, { filter: 'lowpass', freq: 500, to: 120, attack: 0.02 }); break;
      case 'paper': this.noise(t, 0.16, 0.16, { filter: 'highpass', freq: 2400, q: 0.7, attack: 0.02 }); break;
      case 'altar': [392, 494, 587, 784].forEach((f, i) => this.note(f, t + i * 0.03, 1.0, 'sine', 0.12, { attack: 0.08 })); break;
      case 'fuse': this.noise(t, 0.5, 0.2, { filter: 'highpass', freq: 1500, to: 4200, attack: 0.1 }); this.note(300, t, 0.45, 'sawtooth', 0.06, { to: 900 }); break;
      case 'telegraph': this.note(180, t, 0.16, 'square', 0.08, { to: 220, cutoff: 800 }); break;
      case 'trap': this.note(900, t, 0.05, 'square', 0.1, { to: 400 }); this.noise(t, 0.08, 0.14, { filter: 'bandpass', freq: 2000, to: 800, q: 2 }); break;
      case 'trap_hit': this.noise(t, 0.2, 0.24, { filter: 'bandpass', freq: 1300, to: 300, q: 2 }); this.note(150, t, 0.16, 'square', 0.1, { to: 60 }); break;
      case 'rain': this.noise(t, 0.7, 0.16, { filter: 'lowpass', freq: 2200, to: 700, attack: 0.1 }); break;
      case 'debt': this.note(110, t, 0.8, 'sawtooth', 0.26, { cutoff: 700, attack: 0.03 }); this.note(164.8, t, 0.8, 'sawtooth', 0.16, { cutoff: 700, attack: 0.03 }); break;
      case 'lead': this.note(880, t, 0.4, 'sine', 0.12, { attack: 0.01 }); this.note(1320, t + 0.12, 0.5, 'sine', 0.08); break;
      case 'error': this.note(150, t, 0.13, 'square', 0.1, { cutoff: 900 }); break;
      case 'click': this.note(720, t, 0.045, 'triangle', 0.1, { to: 560 }); break;
      case 'tick': this.noise(t, 0.035, 0.12, { filter: 'highpass', freq: 2600, attack: 0.002 }); this.note(1100, t, 0.03, 'triangle', 0.06); break;
      case 'victory':
        [392, 523, 659, 784, 1047].forEach((f, i) => this.note(f, t + i * 0.11, 0.55, 'triangle', 0.18, { attack: 0.01 }));
        [196, 262].forEach((f) => this.note(f, t, 1.3, 'sawtooth', 0.12, { cutoff: 900, attack: 0.03 }));
        this.note(1568, t + 0.62, 1.0, 'sine', 0.12, { attack: 0.05 });
        this.noise(t + 0.55, 0.9, 0.08, { filter: 'highpass', freq: 4000, attack: 0.15 });
        break;
      case 'defeat':
        [440, 392, 330, 262, 196].forEach((f, i) => this.note(f, t + i * 0.16, 0.7, 'triangle', 0.16, { attack: 0.02 }));
        this.note(98, t, 1.6, 'sawtooth', 0.16, { cutoff: 500, attack: 0.05 });
        break;
      default: this.note(440, t, 0.08, 'triangle', 0.08); break;
    }
  }
}
