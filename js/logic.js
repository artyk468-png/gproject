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

function initParticles() {
  const canvas = document.createElement('canvas');
  canvas.id = 'fx-canvas';
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let w = 0, h = 0, dpr = 1, nodes = [], raf = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(70, Math.round((w * h) / 20000));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      r: Math.random() * 1.4 + 0.6,
    }));
  }

  function frame() {
    ctx.clearRect(0, 0, w, h);
    const maxD = 140;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      a.x += a.vx; a.y += a.vy;
      if (a.x < 0 || a.x > w) a.vx *= -1;
      if (a.y < 0 || a.y > h) a.vy *= -1;
      ctx.fillStyle = 'rgba(96, 165, 250, 0.55)';
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < maxD) {
          ctx.strokeStyle = `rgba(6, 182, 212, ${(1 - d / maxD) * 0.22})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
    raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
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
      if (score === Q.length) sfx.win();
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
    if (ok) { score++; sfx.correct(); } else sfx.wrong();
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