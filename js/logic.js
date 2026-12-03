import Reveal from 'reveal.js';
import RevealNotes from 'reveal.js/plugin/notes/notes.esm.js';

import '../node_modules/reveal.js/dist/reset.css';
import '../node_modules/reveal.js/dist/reveal.css';
import '../node_modules/reveal.js/dist/theme/black.css';

import '../css/style.css';

// Визуальные эффекты: частицы-«сеть» на фоне и подсветка карточек под курсором.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function initSpotlight() {
  const sel = '.glass-card, .mini-card, .ir-step, .chain-node, .summary-item, .pyramid-layer';
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.(sel);
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Reveal масштабирует слайды, поэтому пересчитываем в локальные px
    const sx = el.offsetWidth / (r.width || 1);
    const sy = el.offsetHeight / (r.height || 1);
    el.style.setProperty('--mx', `${(e.clientX - r.left) * sx}px`);
    el.style.setProperty('--my', `${(e.clientY - r.top) * sy}px`);
  }, { passive: true });
}

let fxHue = 200, fxHueTarget = 200;
const mouse = { x: -9999, y: -9999 };

function initParticles() {
  const canvas = document.createElement('canvas');
  canvas.id = 'fx-canvas';
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let w = 0, h = 0, nodes = [], pulses = [], raf = 0;
  const seg = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(80, Math.round((w * h) / 18000));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.28, vy: (Math.random() - 0.5) * 0.28,
      r: Math.random() * 1.5 + 0.6, o: [0, 45, -35][(Math.random() * 3) | 0],
    }));
    pulses = [];
  }

  function frame() {
    fxHue += (fxHueTarget - fxHue) * 0.04;
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1;
    const maxD = 150;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const mdx = mouse.x - a.x, mdy = mouse.y - a.y, md = Math.hypot(mdx, mdy);
      if (md < 190) { a.vx += mdx * 0.00001; a.vy += mdy * 0.00001; }
      if (Math.hypot(a.vx, a.vy) > 0.55) { a.vx *= 0.97; a.vy *= 0.97; }
      a.x += a.vx; a.y += a.vy;
      if (a.x < 0 || a.x > w) a.vx *= -1;
      if (a.y < 0 || a.y > h) a.vy *= -1;
      const col = fxHue + a.o;
      ctx.fillStyle = `hsla(${col}, 90%, 68%, 0.6)`;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.2832); ctx.fill();
      if (md < 160) {
        ctx.strokeStyle = `hsla(${col}, 95%, 70%, ${(1 - md / 160) * 0.4})`;
        seg(a.x, a.y, mouse.x, mouse.y);
      }
      for (let k = i + 1; k < nodes.length; k++) {
        const b = nodes[k], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < maxD) {
          ctx.strokeStyle = `hsla(${col}, 90%, 62%, ${(1 - d / maxD) * 0.24})`;
          seg(a.x, a.y, b.x, b.y);
        }
      }
    }
    // «пакеты данных», бегущие по связям
    for (let n = 0; n < 4 && pulses.length < 6; n++) {
      const a = (Math.random() * nodes.length) | 0, b = (Math.random() * nodes.length) | 0;
      if (a !== b && Math.random() < 0.05 && Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y) < maxD) pulses.push({ a, b, t: 0 });
    }
    pulses = pulses.filter((p) => p.t < 1 && nodes[p.a] && nodes[p.b]);
    for (const p of pulses) {
      p.t += 0.025;
      const A = nodes[p.a], B = nodes[p.b];
      const x = A.x + (B.x - A.x) * p.t, y = A.y + (B.y - A.y) * p.t;
      ctx.fillStyle = `hsla(${fxHue + 20}, 100%, 70%, 0.22)`;
      ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.2832); ctx.fill();
      ctx.fillStyle = `hsla(${fxHue + 20}, 100%, 82%, 0.95)`;
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.2832); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) raf = requestAnimationFrame(frame);
  });
  raf = requestAnimationFrame(frame);
}

function initFX() {
  initSpotlight();
  if (!reduceMotion) initParticles();
}

// Лёгкий синтезатор звуков на Web Audio API (без внешних файлов)
class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.lastTick = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        const comp = this.ctx.createDynamicsCompressor();
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  _ok() {
    if (!this.enabled) return false;
    this.unlock();
    return !!this.ctx;
  }

  tone({ f = 440, to = f, type = 'sine', d = 0.12, v = 0.05, delay = 0 } = {}) {
    if (!this._ok()) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + d + 0.02);
  }

  noise({ d = 0.3, from = 300, to = 2600, v = 0.05 } = {}) {
    if (!this._ok()) return;
    const c = this.ctx, t = c.currentTime, len = Math.floor(c.sampleRate * d);
    const buf = c.createBuffer(1, len, c.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(from, t);
    bp.frequency.exponentialRampToValueAtTime(to, t + d);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + d * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(bp); bp.connect(g); g.connect(this.master);
    s.start(t);
  }

  playSlide(dir = 'next') {
    const up = dir !== 'prev';
    this.noise({ d: 0.28, from: up ? 350 : 2600, to: up ? 2600 : 350, v: 0.05 });
    this.tone({ f: up ? 330 : 520, to: up ? 560 : 330, d: 0.14, v: 0.035 });
  }
  playFragment() {
    this.tone({ f: 660, to: 880, type: 'triangle', d: 0.09, v: 0.035 });
    this.tone({ f: 1320, d: 0.12, v: 0.018, delay: 0.05 });
  }
  playHide() { this.tone({ f: 880, to: 520, type: 'triangle', d: 0.08, v: 0.03 }); }
  click() { this.tone({ f: 520, to: 320, d: 0.07, v: 0.04 }); }
  tick() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - this.lastTick < 60) return;
    this.lastTick = now;
    this.tone({ f: 1900, d: 0.035, v: 0.012 });
  }
  correct() { [523.25, 659.25, 783.99].forEach((f, k) => this.tone({ f, type: 'triangle', d: 0.18, v: 0.05, delay: k * 0.07 })); }
  wrong() { this.tone({ f: 200, to: 110, type: 'sawtooth', d: 0.28, v: 0.035 }); }
  win() { [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => this.tone({ f, type: 'triangle', d: 0.3, v: 0.05, delay: k * 0.09 })); }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }
}

const sfx = new SoundFX();

const deck = new Reveal({
  width: 1280,
  height: 720,
  margin: 0.05,
  hash: true,
  controls: true,
  progress: true,
  slideNumber: 'c/t',
  center: true,
  transition: 'fade',
  transitionSpeed: 'default',
  backgroundTransition: 'fade',
  plugins: [RevealNotes],
});

let lastIndex = 0;

deck.on('ready', (event) => {
  lastIndex = event.indexh || 0;
  createSoundToggle();
});

deck.on('slidechanged', (event) => {
  const currentIndex = event.indexh || 0;
  const dir = currentIndex < lastIndex ? 'prev' : 'next';
  lastIndex = currentIndex;
  sfx.playSlide(dir);
});

deck.on('fragmentshown', () => {
  sfx.playFragment();
});

window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
window.addEventListener('keydown', () => sfx.unlock(), { once: true });

function createSoundToggle() {
  if (document.getElementById('sfx-toggle-btn')) return;

  const btn = document.createElement('button');
  btn.id = 'sfx-toggle-btn';
  btn.type = 'button';
  btn.className = 'sfx-btn';
  btn.title = 'Включить / выключить звук (клавиша M)';
  btn.setAttribute('aria-label', 'Включить или выключить звук');
  btn.innerHTML = 'SFX: ON';

  const applyToggle = () => {
    const state = sfx.toggle();
    btn.innerHTML = state ? 'SFX: ON' : 'SFX: OFF';
    btn.classList.toggle('is-muted', !state);
    if (state) sfx.playFragment();
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    applyToggle();
  });

  // Горячая клавиша M (по физической клавише, работает и в русской раскладке)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !e.altKey) applyToggle();
  });

  document.body.appendChild(btn);
}

deck.initialize();
initFX();

// ===== v3: механики (план, счётчики, таймер, калькулятор, квиз) =====
const CARD_SEL = '.glass-card, .mini-card, .ir-step, .chain-node, .summary-item, .pyramid-layer, .agenda-item';

function animateCount(el) {
  if (el.dataset.done) return;
  el.dataset.done = '1';
  const to = Number(el.dataset.to);
  if (reduceMotion) { el.textContent = to; return; }
  const t0 = performance.now(), D = 1100;
  (function step(t) {
    const k = Math.min((t - t0) / D, 1);
    el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}

function initCounters() {
  if (location.search.includes('print-pdf')) return;
  document.querySelectorAll('.count').forEach((c) => { c.dataset.to = c.textContent.trim(); c.textContent = '0'; });
  deck.on('fragmentshown', (e) => e.fragment.querySelectorAll('.count').forEach(animateCount));
}

function initTimer() {
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'timer-chip'; el.textContent = '00:00';
  el.title = 'Таймер: клик — сброс, T — скрыть';
  document.body.appendChild(el);
  let t0 = null;
  const pad = (n) => String(n).padStart(2, '0');
  setInterval(() => {
    if (t0 === null) return;
    const s = Math.floor((Date.now() - t0) / 1000);
    el.textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  }, 500);
  deck.on('slidechanged', () => { if (t0 === null) t0 = Date.now(); });
  el.addEventListener('click', (e) => { e.stopPropagation(); t0 = Date.now(); el.textContent = '00:00'; sfx.click(); });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyT' && !e.ctrlKey && !e.metaKey && !e.altKey) el.classList.toggle('is-hidden');
  });
}

function initCalc() {
  const p = document.getElementById('r-p');
  if (!p) return;
  const i = document.getElementById('r-i'), box = document.querySelector('.calc-result');
  const $ = (id) => document.getElementById(id);
  const levels = [
    [4, 'Низкий', 'lvl-low', 'Принятие: наблюдать и не тратить лишних средств.'],
    [9, 'Средний', 'lvl-mid', 'Снижение: недорогие технические и организационные меры.'],
    [16, 'Высокий', 'lvl-high', 'Снижение + передача: усиленные меры и киберстрахование.'],
    [25, 'Критический', 'lvl-crit', 'Избежание или срочное снижение: пересмотреть процесс или технологию.'],
  ];
  function update(sound) {
    const pv = +p.value, iv = +i.value, s = pv * iv;
    const L = levels.find((l) => s <= l[0]);
    $('r-p-val').textContent = pv; $('r-i-val').textContent = iv;
    box.className = 'glass-card calc-result ' + L[2];
    $('r-score').textContent = s; $('r-level').textContent = L[1];
    $('r-strat').textContent = L[3];
    $('r-meter').style.width = (s / 25) * 100 + '%';
    if (sound) sfx.tone({ f: 300 + s * 28, type: 'triangle', d: 0.09, v: 0.04 });
  }
  [p, i].forEach((el) => {
    el.addEventListener('input', () => update(true));
    el.addEventListener('pointerup', () => el.blur());
  });
  document.querySelectorAll('.preset[data-p]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    p.value = b.dataset.p; i.value = b.dataset.i;
    update(false); sfx.click(); b.blur();
  }));
  update(false);
}

function initQuiz() {
  const root = document.getElementById('quiz');
  if (!root) return;
  const Q = [
    { q: 'Подмена реквизитов в платёжном поручении нарушает…', o: ['Конфиденциальность', 'Целостность', 'Доступность'], a: 1, e: 'Данные изменили — страдает целостность (I).' },
    { q: 'Что означает принцип Least Privilege?', o: ['Максимум прав администраторам', 'Минимально необходимые права на время задачи', 'Один пароль для всех сервисов'], a: 1, e: 'Права выдаются по минимуму и только на нужное время.' },
    { q: 'Киберстрахование — это какая стратегия обработки риска?', o: ['Снижение', 'Избежание', 'Передача'], a: 2, e: 'Финансовые последствия риска передаются страховщику.' },
    { q: 'Что значит Assume Breach в Zero Trust?', o: ['Взлом невозможен', 'Проектируем так, будто взлом уже произошёл', 'Доверяем внутренней сети'], a: 1, e: 'Отсюда микросегментация, сквозное шифрование и постоянная аналитика.' },
  ];
  let n = 0, score = 0, locked = false;
  function render() {
    if (n >= Q.length) {
      const msg = score === Q.length ? 'Отлично — ты готов к вопросам!' : score >= 2 ? 'Хорошо, осталось повторить пару тем.' : 'Стоит ещё раз пройтись по слайдам.';
      root.innerHTML = `<span class="mono-tag">РЕЗУЛЬТАТ</span><div class="quiz-q">${score} из ${Q.length}</div><p>${msg}</p><div class="quiz-foot"><span></span><button type="button" class="preset quiz-next" id="quiz-again">Ещё раз</button></div>`;
      if (score === Q.length) { sfx.win(); [0.25, 0.5, 0.75].forEach((f, k) => setTimeout(() => fxBurst(innerWidth * f, innerHeight * 0.4, 70, 8), k * 220)); }
      return;
    }
    const q = Q[n]; locked = false;
    root.innerHTML = `<span class="mono-tag">ВОПРОС ${n + 1} / ${Q.length}</span><div class="quiz-q">${q.q}</div><div class="quiz-opts">${q.o.map((t, k) => `<button type="button" class="quiz-opt" data-k="${k}">${t}</button>`).join('')}</div><div class="quiz-exp"></div>`;
  }
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    const nx = e.target.closest('.quiz-next'), b = e.target.closest('.quiz-opt');
    if (nx) {
      if (nx.id === 'quiz-again') { n = 0; score = 0; } else n++;
      sfx.click(); render(); return;
    }
    if (!b || locked) return;
    locked = true;
    const q = Q[n], ok = +b.dataset.k === q.a;
    const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (ok) { score++; sfx.correct(); fxBurst(cx, cy, 46, 6, [140, 170, 190]); } else { sfx.wrong(); fxBurst(cx, cy, 22, 3, [350, 0, 15]); }
    root.querySelectorAll('.quiz-opt').forEach((x, idx) => {
      x.disabled = true;
      if (idx === q.a) x.classList.add('is-right'); else if (x === b) x.classList.add('is-wrong');
    });
    root.querySelector('.quiz-exp').innerHTML = `<strong>${ok ? 'Верно!' : 'Не совсем.'}</strong> ${q.e}<div class="quiz-foot"><span></span><button type="button" class="preset quiz-next">${n === Q.length - 1 ? 'Результат' : 'Дальше'} →</button></div>`;
    document.activeElement?.blur?.();
  });
  render();
}

function initExtras() {
  let lastCard = null;
  document.addEventListener('pointerover', (e) => {
    const c = e.target.closest?.(CARD_SEL);
    if (c && c !== lastCard) sfx.tick();
    lastCard = c || null;
  }, { passive: true });
  document.addEventListener('click', (e) => { if (e.target.closest?.('.agenda-item')) sfx.click(); });
  deck.on('fragmenthidden', () => sfx.playHide());
  initCounters(); initTimer(); initCalc(); initQuiz();
}
initExtras();

// ===== v5: HUD, смена оттенка по слайдам, wipe, scramble, искры, параллакс =====
const sparks = [];
let topCtx = null, topRaf = 0;

function fxBurst(x, y, n = 40, power = 5, hues = null) {
  if (reduceMotion) return;
  if (!topCtx) {
    const cv = document.createElement('canvas');
    cv.id = 'fx-top';
    cv.width = window.innerWidth; cv.height = window.innerHeight;
    document.body.appendChild(cv);
    window.addEventListener('resize', () => { cv.width = window.innerWidth; cv.height = window.innerHeight; });
    topCtx = cv.getContext('2d');
  }
  const hs = hues || [fxHue - 20, fxHue, fxHue + 60];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * power + 1;
    sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 1, r: Math.random() * 2 + 1.2, h: hs[(Math.random() * hs.length) | 0] });
  }
  if (!topRaf) topRaf = requestAnimationFrame(drawSparks);
}

function drawSparks() {
  const c = topCtx.canvas;
  topCtx.clearRect(0, 0, c.width, c.height);
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.vy += 0.12; p.x += p.vx; p.y += p.vy; p.life -= 0.016;
    if (p.life <= 0) { sparks.splice(i, 1); continue; }
    topCtx.fillStyle = `hsla(${p.h}, 95%, 65%, ${p.life})`;
    topCtx.beginPath(); topCtx.arc(p.x, p.y, p.r, 0, 6.2832); topCtx.fill();
  }
  topRaf = sparks.length ? requestAnimationFrame(drawSparks) : 0;
  if (!topRaf) topCtx.clearRect(0, 0, c.width, c.height);
}

function scramble(el) {
  if (reduceMotion) return;
  const txt = el.dataset.orig ?? (el.dataset.orig = el.textContent);
  const chars = '01<>/[]#$%&ABCDEF';
  const t0 = performance.now(), D = 650;
  (function step(t) {
    const k = Math.min((t - t0) / D, 1);
    let out = '';
    for (let i = 0; i < txt.length; i++) out += (txt[i] === ' ' || i < txt.length * k) ? txt[i] : chars[(Math.random() * chars.length) | 0];
    el.textContent = k < 1 ? out : txt;
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}

function initFX2() {
  const root = document.documentElement;
  const pad = (n) => String(n).padStart(2, '0');

  // HUD: уголки и статус-строка
  const hud = document.createElement('div');
  hud.className = 'fx-hud';
  hud.innerHTML = '<i></i><i></i><i></i><i></i><span class="hud-status"><b></b><em></em></span>';
  document.body.appendChild(hud);
  const status = hud.querySelector('em');
  const wipe = document.createElement('div');
  wipe.className = 'fx-wipe';
  document.body.appendChild(wipe);

  let prevH = 0;
  function setHue(i) {
    const t = i % 20, k = t <= 10 ? t : 20 - t;
    fxHueTarget = 195 + k * 9;
    root.style.setProperty('--hue', fxHueTarget);
  }
  function setStatus(i) { status.textContent = `NODE ${pad(i + 1)}/${pad(deck.getTotalSlides())} // ONLINE`; }
  function scrambleSlide(slide) { slide?.querySelectorAll('.section-num, .eyebrow-pill').forEach(scramble); }

  const start = () => { setHue(0); setStatus(0); scrambleSlide(deck.getCurrentSlide()); };
  deck.isReady() ? start() : deck.on('ready', start);

  deck.on('slidechanged', (e) => {
    const i = e.indexh || 0;
    setHue(i); setStatus(i);
    wipe.classList.remove('go', 'back'); void wipe.offsetWidth;
    wipe.classList.add('go'); if (i < prevH) wipe.classList.add('back');
    prevH = i;
    scrambleSlide(e.currentSlide);
  });
  deck.on('fragmentshown', (e) => e.fragment.querySelectorAll('.mono-tag, .card-code').forEach(scramble));

  // Параллакс от курсора (--px/--py читает CSS)
  let pr = 0;
  window.addEventListener('pointermove', (e) => {
    if (pr) return;
    pr = requestAnimationFrame(() => {
      root.style.setProperty('--px', (e.clientX / window.innerWidth - 0.5) * 2);
      root.style.setProperty('--py', (e.clientY / window.innerHeight - 0.5) * 2);
      pr = 0;
    });
  }, { passive: true });

  // Волна от клика
  document.addEventListener('pointerdown', (e) => {
    if (reduceMotion) return;
    const r = document.createElement('div');
    r.className = 'fx-ripple';
    r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
    document.body.appendChild(r);
    r.addEventListener('animationend', () => r.remove());
  });
}
initFX2();