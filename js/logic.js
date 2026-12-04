import Reveal from 'reveal.js';
import RevealNotes from 'reveal.js/plugin/notes/notes.esm.js';

import 'reveal.js/dist/reset.css';
import 'reveal.js/dist/reveal.css';
import 'reveal.js/dist/theme/black.css';

import '../css/style.css';

/* 1. ЗВУК (Web Audio API) */
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let ctx = null;
let muted = localStorage.getItem('sfxMuted') === '1';

const ensureCtx = () => {
  if (!AudioCtx) return null;
  if (!ctx) ctx = new AudioCtx();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
};

const tone = (freq, endFreq, dur, type = 'sine', vol = 0.06, delay = 0) => {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
};

const sfx = {
  click: () => tone(620, 440, 0.05, 'triangle', 0.045),
  slide: () => tone(310, 480, 0.09, 'sine', 0.045),
  step: () => tone(520, 680, 0.055, 'sine', 0.04),
  good: () => {
    tone(523.25, 0, 0.12, 'triangle', 0.06, 0);
    tone(659.25, 0, 0.12, 'triangle', 0.06, 0.08);
    tone(783.99, 0, 0.22, 'triangle', 0.07, 0.16);
  },
  bad: () => {
    tone(240, 175, 0.14, 'sawtooth', 0.045, 0);
    tone(175, 130, 0.2, 'sawtooth', 0.045, 0.11);
  },
  toggle: (on) => (on ? tone(440, 660, 0.08, 'sine', 0.05) : tone(540, 360, 0.08, 'sine', 0.05)),
};

const sfxBtn = document.createElement('button');
sfxBtn.type = 'button';
sfxBtn.className = 'sfx-btn';
sfxBtn.setAttribute('data-prevent-swipe', '');

const paintSfx = () => {
  sfxBtn.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
  sfxBtn.classList.toggle('is-muted', muted);
  sfxBtn.setAttribute('aria-pressed', String(!muted));
  sfxBtn.title = 'Звук (клавиша M)';
};
paintSfx();

sfxBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  muted = !muted;
  localStorage.setItem('sfxMuted', muted ? '1' : '0');
  paintSfx();
  if (!muted) sfx.toggle(true);
});

const onKeyDownMute = (e) => {
  if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    muted = !muted;
    localStorage.setItem('sfxMuted', muted ? '1' : '0');
    paintSfx();
    sfx.toggle(!muted);
  }
};
window.addEventListener('keydown', onKeyDownMute);
document.body.appendChild(sfxBtn);

/* 2. ТАЙМЕР ДОКЛАДА (клавиша T) */
const timerEl = document.createElement('button');
timerEl.type = 'button';
timerEl.className = 'timer-chip is-hidden';
timerEl.title = 'Клик — пауза/старт · T — скрыть/показать';
timerEl.setAttribute('data-prevent-swipe', '');

let sec = 0;
let paused = false;

const fmt = (n) =>
  `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

const paintTimer = () => {
  timerEl.textContent = `${paused ? '⏸ ' : '⏱ '}${fmt(sec)}`;
};

const timerInterval = setInterval(() => {
  if (!paused && !timerEl.classList.contains('is-hidden')) {
    sec++;
    paintTimer();
  }
}, 1000);

timerEl.addEventListener('click', (e) => {
  e.stopPropagation();
  paused = !paused;
  paintTimer();
  sfx.click();
});

const onKeyDownTimer = (e) => {
  if (e.key.toLowerCase() === 't' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    timerEl.classList.toggle('is-hidden');
    paintTimer();
    sfx.toggle(!timerEl.classList.contains('is-hidden'));
  }
};
window.addEventListener('keydown', onKeyDownTimer);
document.body.appendChild(timerEl);

/* 3. REVEAL.JS + ЦВЕТОВАЯ ТЕМПЕРАТУРА СЛАЙДОВ (ТЁМНО-СИНЯЯ ПАЛИТРА) */
const SLIDE_HUE = {
  title: 212,
  agenda: 205,
  foundation: 215,
  cia: 222,
  threats: 235,
  cases: 245,
  aaa: 202,
  crypto: 252,
  risks: 210,
  calc: 196,
  defense: 218,
  zerotrust: 230,
  principles: 208,
  standards: 240,
  ir: 198,
  hygiene: 214,
  summary: 224,
  quiz: 248,
  sources: 206,
  finish: 215,
};

const deck = new Reveal({
  hash: true,
  history: false,
  transition: 'slide',
  transitionSpeed: 'default',
  controls: true,
  controlsTutorial: false,
  progress: true,
  slideNumber: 'c/t',
  center: true,
  width: 1280,
  height: 760,
  margin: 0.06,
  minScale: 0.2,
  maxScale: 2.0,
  plugins: [RevealNotes],
});

const applyHue = (slide) => {
  const h = SLIDE_HUE[slide?.id] ?? 205;
  document.documentElement.style.setProperty('--hue', String(h));
};

/* 4. СЧЁТЧИКИ */
const runCounters = (slide) => {
  slide.querySelectorAll('.count').forEach((el) => {
    const target = Number(el.dataset.target || el.textContent.replace(/\D/g, ''));
    el.dataset.target = String(target);
    const dur = 900;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString('ru-RU');
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
};

/* 5. КАЛЬКУЛЯТОР РИСКА */
const rP = document.getElementById('r-p');
const rI = document.getElementById('r-i');
const rPV = document.getElementById('r-p-val');
const rIV = document.getElementById('r-i-val');
const rScore = document.getElementById('r-score');
const rLevel = document.getElementById('r-level');
const rMeter = document.getElementById('r-meter');
const rStrat = document.getElementById('r-strat');
const rCard = document.querySelector('.calc-result');

const LEVELS = [
  [4, 'lvl-low', 'Низкий', 'Принятие или базовая гигиена: затраты на сложную защиту могут превысить ущерб.'],
  [9, 'lvl-mid', 'Средний', 'Снижение риска: патчи, MFA, обучение сотрудников и резервные копии.'],
  [16, 'lvl-high', 'Высокий', 'Приоритетное снижение и передача: сегментация, EDR/SIEM, страховка или MSSP.'],
  [25, 'lvl-crit', 'Критический', 'Немедленные меры или избежание: блокировка уязвимого процесса, экстренная изоляция.'],
];

const renderRisk = () => {
  if (!rP || !rI) return;
  const p = Number(rP.value);
  const i = Number(rI.value);
  const score = p * i;
  rPV.textContent = String(p);
  rIV.textContent = String(i);
  rScore.textContent = String(score);
  const [, cls, label, strat] = LEVELS.find(([max]) => score <= max) || LEVELS[3];
  rCard.className = `glass-card calc-result ${cls}`;
  rLevel.textContent = label;
  rMeter.style.width = `${(score / 25) * 100}%`;
  rStrat.textContent = strat;
};

rP?.addEventListener('input', () => {
  renderRisk();
  sfx.step();
});
rI?.addEventListener('input', () => {
  renderRisk();
  sfx.step();
});
document.querySelectorAll('.preset').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    rP.value = btn.dataset.p;
    rI.value = btn.dataset.i;
    renderRisk();
    sfx.click();
  });
});
renderRisk();

/* 6. КВИЗ */
const QUIZ = [
  {
    q: 'Атака WannaCry (2017) зашифровала файлы и остановила работу больниц и компаний. Какое свойство CIA пострадало в первую очередь?',
    opts: ['Доступность (Availability)', 'Конфиденциальность (Confidentiality)', 'Неотказуемость'],
    right: 0,
    exp: 'Системы и данные стали недоступны для работы — это прямой удар по Availability.',
  },
  {
    q: 'В чём главный смысл модели Zero Trust («нулевого доверия»)?',
    opts: [
      'Не доверять ни одному запросу по умолчанию и проверять каждый по контексту',
      'Отключить антивирусы и файрволы внутри офиса',
      'Использовать один сложный пароль на все сервисы',
    ],
    right: 0,
    exp: 'Zero Trust требует явной проверки (Verify Explicitly), минимальных прав и исходит из возможности взлома.',
  },
  {
    q: 'Как правильно хранить пароли пользователей в базе данных?',
    opts: [
      'В виде открытого текста для удобства админов',
      'В обратимом шифровании с общим ключом',
      'В виде криптографического хеша с уникальной солью (Argon2 / bcrypt)',
    ],
    right: 2,
    exp: 'Соль защищает от радужных таблиц, а медленные функции вроде Argon2 или bcrypt усложняют перебор.',
  },
  {
    q: 'Что означает правило резервного копирования 3-2-1?',
    opts: [
      '3 пароля, 2 почты, 1 антивирус',
      '3 копии данных, на 2 разных типах носителей, 1 копия — в другом месте (off-site)',
      'Бэкап раз в 3 месяца, хранение 2 года, 1 проверка',
    ],
    right: 1,
    exp: '3 копии, 2 типа носителей и 1 вынесенная копия спасают при сбое диска, пожаре или шифровальщике.',
  },
];

const quizBox = document.getElementById('quiz-box');
let qIdx = 0;
let score = 0;
let answered = false;

const renderQuiz = () => {
  if (!quizBox) return;
  if (qIdx >= QUIZ.length) {
    quizBox.innerHTML = `
      <span class="mono-tag">РЕЗУЛЬТАТ</span>
      <div class="quiz-q">Набрано ${score} из ${QUIZ.length}</div>
      <p>${score === QUIZ.length ? 'Отличный результат — база ИБ усвоена уверенно.' : 'Хороший старт! Можно пройти ещё раз или обсудить сложные вопросы.'}</p>
      <div class="quiz-foot">
        <span></span>
        <button type="button" class="preset" id="q-retry">Пройти заново</button>
      </div>`;
    quizBox.querySelector('#q-retry').addEventListener('click', (e) => {
      e.stopPropagation();
      qIdx = 0;
      score = 0;
      answered = false;
      renderQuiz();
      sfx.click();
    });
    return;
  }

  const item = QUIZ[qIdx];
  answered = false;
  quizBox.innerHTML = `
    <span class="mono-tag">ВОПРОС ${qIdx + 1} / ${QUIZ.length} · СЧЁТ: ${score}</span>
    <div class="quiz-q">${item.q}</div>
    <div class="quiz-opts">
      ${item.opts.map((t, i) => `<button type="button" class="quiz-opt" data-i="${i}">${t}</button>`).join('')}
    </div>
    <div class="quiz-exp"></div>
    <div class="quiz-foot">
      <span></span>
      <button type="button" class="preset" id="q-next" disabled>
        ${qIdx + 1 === QUIZ.length ? 'К итогу →' : 'Дальше →'}
      </button>
    </div>`;

  quizBox.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (answered) return;
      answered = true;
      const pick = Number(btn.dataset.i);
      const ok = pick === item.right;
      if (ok) {
        score++;
        sfx.good();
      } else {
        sfx.bad();
      }
      quizBox.querySelectorAll('.quiz-opt').forEach((b, i) => {
        b.disabled = true;
        if (i === item.right) b.classList.add('is-right');
        else if (i === pick) b.classList.add('is-wrong');
      });
      quizBox.querySelector('.quiz-exp').textContent = item.exp;
      quizBox.querySelector('#q-next').disabled = false;
    });
  });

  quizBox.querySelector('#q-next').addEventListener('click', (e) => {
    e.stopPropagation();
    qIdx++;
    renderQuiz();
    sfx.click();
  });
};
renderQuiz();

/* 7. ВИЗУАЛЬНЫЕ ЭФФЕКТЫ (ТЁМНО-СИНЯЯ ГАММА) */
const canvas = document.createElement('canvas');
canvas.id = 'fx-canvas';
document.body.prepend(canvas);
const fctx = canvas.getContext('2d');

const topCanvas = document.createElement('canvas');
topCanvas.id = 'fx-top';
document.body.appendChild(topCanvas);
const tctx = topCanvas.getContext('2d');

const hud = document.createElement('div');
hud.className = 'fx-hud';
hud.setAttribute('aria-hidden', 'true');
hud.innerHTML = '<i></i><i></i><i></i><i></i>';
document.body.appendChild(hud);

const statusEl = document.createElement('div');
statusEl.className = 'hud-status';
statusEl.setAttribute('aria-hidden', 'true');
statusEl.innerHTML = '<b></b>SYS // SEC-CORE <em id="hud-sec">01 / 20</em>';
document.body.appendChild(statusEl);

const wipe = document.createElement('div');
wipe.className = 'fx-wipe';
wipe.setAttribute('aria-hidden', 'true');
document.body.appendChild(wipe);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let W = 0;
let H = 0;
let dpr = 1;

const resize = () => {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  topCanvas.width = W * dpr;
  topCanvas.height = H * dpr;
  tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
};
resize();
window.addEventListener('resize', resize);

const count = Math.min(60, Math.floor((W * H) / 26000));
const pts = Array.from({ length: count }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  vx: (Math.random() - 0.5) * 0.42,
  vy: (Math.random() - 0.5) * 0.42,
  r: Math.random() * 1.6 + 0.8,
  a: Math.random() * 0.45 + 0.18,
}));

const pointer = { x: -9999, y: -9999 };
const onPointerMove = (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  const nx = (e.clientX / Math.max(W, 1) - 0.5) * 2;
  const ny = (e.clientY / Math.max(H, 1) - 0.5) * 2;
  document.documentElement.style.setProperty('--px', nx.toFixed(3));
  document.documentElement.style.setProperty('--py', ny.toFixed(3));
};
window.addEventListener('pointermove', onPointerMove, { passive: true });

const sparks = [];
const burst = (x, y, n = 16, speed = 3.2) => {
  if (reduced) return;
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
    const v = speed * (0.4 + Math.random() * 0.8);
    sparks.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 1,
      decay: 0.022 + Math.random() * 0.02,
      r: Math.random() * 2.2 + 1.2,
    });
  }
};

const onClickEffect = (e) => {
  if (reduced) return;
  const rip = document.createElement('span');
  rip.className = 'fx-ripple';
  rip.style.left = `${e.clientX}px`;
  rip.style.top = `${e.clientY}px`;
  document.body.appendChild(rip);
  rip.addEventListener('animationend', () => rip.remove());
  burst(e.clientX, e.clientY, 10, 2.4);
};
document.addEventListener('click', onClickEffect);

const onSpotMove = (e) => {
  const card = e.target.closest('.glass-card, .mini-card, .ir-step, .chain-node, .summary-item, .pyramid-layer, .agenda-item');
  if (!card) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  card.style.setProperty('--my', `${e.clientY - rect.top}px`);
};
document.addEventListener('pointermove', onSpotMove, { passive: true });

const GLYPHS = '01アイウエオカキクケコ<>/\\[]{}#@*';
const scrambled = new WeakSet();
const scrambleText = (el) => {
  if (reduced || !el || scrambled.has(el)) return;
  scrambled.add(el);
  const orig = el.textContent;
  if (!orig || orig.length > 90) return;
  let frame = 0;
  const total = 14;
  const id = setInterval(() => {
    frame++;
    const p = frame / total;
    el.textContent = orig
      .split('')
      .map((ch, i) => {
        if (ch === ' ' || i < orig.length * p) return ch;
        return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      })
      .join('');
    if (frame >= total) {
      clearInterval(id);
      el.textContent = orig;
    }
  }, 28);
};

let rafId = 0;
const draw = () => {
  fctx.clearRect(0, 0, W, H);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!reduced) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < 130 && d > 0) {
        p.x += (dx / d) * 0.9;
        p.y += (dy / d) * 0.9;
      }
    }
    fctx.beginPath();
    fctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    fctx.fillStyle = `rgba(96, 165, 250, ${p.a})`;
    fctx.fill();

    for (let j = i + 1; j < pts.length; j++) {
      const q = pts[j];
      const dist = Math.hypot(p.x - q.x, p.y - q.y);
      if (dist < 135) {
        fctx.beginPath();
        fctx.moveTo(p.x, p.y);
        fctx.lineTo(q.x, q.y);
        fctx.strokeStyle = `rgba(6, 182, 212, ${(1 - dist / 135) * 0.14})`;
        fctx.lineWidth = 1;
        fctx.stroke();
      }
    }
  }

  tctx.clearRect(0, 0, W, H);
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.x += s.vx;
    s.y += s.vy;
    s.vx *= 0.96;
    s.vy *= 0.96;
    s.life -= s.decay;
    if (s.life <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    tctx.beginPath();
    tctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    tctx.fillStyle = `rgba(34, 211, 238, ${s.life * 0.85})`;
    tctx.fill();
  }
  rafId = requestAnimationFrame(draw);
};
draw();

let prevIdx = 0;
const syncHud = () => {
  const { indexh: h = 0 } = deck.getIndices();
  const total = deck.getTotalSlides();
  const secLabel = document.getElementById('hud-sec');
  if (secLabel) {
    secLabel.textContent = `${String(h + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  }
  if (!reduced && h !== prevIdx) {
    wipe.classList.remove('go', 'back');
    void wipe.offsetWidth;
    if (h < prevIdx) wipe.classList.add('back');
    wipe.classList.add('go');
    burst(W * 0.5, H * 0.5, 22, 4.5);
  }
  prevIdx = h;
};

deck.on('ready', (e) => {
  applyHue(e.currentSlide);
  runCounters(e.currentSlide);
  syncHud();
  const h1 = e.currentSlide?.querySelector('h1');
  if (h1) scrambleText(h1);
});

deck.on('slidechanged', (e) => {
  applyHue(e.currentSlide);
  runCounters(e.currentSlide);
  syncHud();
  sfx.slide();
  const heading = e.currentSlide?.querySelector('h1, h2');
  if (heading) scrambleText(heading);
});

deck.on('fragmentshown', (e) => {
  runCounters(e.fragment);
  sfx.step();
  const r = e.fragment?.getBoundingClientRect();
  if (r && r.width) burst(r.left + r.width / 2, r.top + Math.min(r.height / 2, 40), 12, 2.6);
  e.fragment?.querySelectorAll('.card-code, .mono-tag, .layer-id').forEach(scrambleText);
});

deck.on('fragmenthidden', () => sfx.step());

deck.initialize().then(() => {
  applyHue(deck.getCurrentSlide());
  runCounters(deck.getCurrentSlide());
  syncHud();
});

window.addEventListener('beforeunload', () => {
  clearInterval(timerInterval);
  cancelAnimationFrame(rafId);
  window.removeEventListener('keydown', onKeyDownMute);
  window.removeEventListener('keydown', onKeyDownTimer);
  window.removeEventListener('resize', resize);
  window.removeEventListener('pointermove', onPointerMove);
  document.removeEventListener('click', onClickEffect);
  document.removeEventListener('pointermove', onSpotMove);
});