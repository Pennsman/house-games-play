// Feel: sound, vibration, particles, card movement, long-press and the Android back button.
// Nothing here knows the rules; ui.js calls it.
(function (root) {
  const KEY = 'housegames.fx.v1';
  const prefs = { sound: true, haptics: true };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode */ }
  const set = (name, on) => {
    prefs[name] = on;
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* private mode */ }
  };
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- sound ----------
  // Every effect is a few synthesized notes, so there is nothing to download.
  let audio = null, noise = null;
  function context() {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
  }
  function note(f, { at = 0, len = 0.2, type = 'sine', gain = 0.12, to = 0 } = {}) {
    const a = context(), t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + len + 0.05);
  }
  function hiss({ at = 0, len = 0.25, from = 500, to = 2500, gain = 0.08 } = {}) {
    const a = context(), t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noise; f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + len * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(a.destination);
    s.start(t); s.stop(t + len + 0.05);
  }
  const SOUNDS = {
    tap: () => note(520, { len: 0.07, type: 'triangle', gain: 0.07 }),
    tab: () => hiss({ len: 0.12, from: 900, to: 2600, gain: 0.035 }),
    select: () => { note(440, { len: 0.12, type: 'triangle' }); note(660, { at: 0.06, len: 0.18, type: 'triangle' }); },
    unselect: () => { note(520, { len: 0.1, type: 'triangle', gain: 0.08 }); note(350, { at: 0.05, len: 0.14, type: 'triangle', gain: 0.08 }); },
    open: () => hiss({ len: 0.22, from: 300, to: 1800 }),
    deal: () => hiss({ len: 0.14, from: 2400, to: 900, gain: 0.06 }),
    coin: () => { note(988, { len: 0.09, type: 'square', gain: 0.045 }); note(1319, { at: 0.07, len: 0.32, type: 'square', gain: 0.045 }); },
    host: () => { hiss({ len: 0.4, from: 300, to: 3200, gain: 0.07 }); [392, 494, 587, 784].forEach((f, i) => note(f, { at: 0.08 + i * 0.07, len: 0.6, type: 'triangle', gain: 0.09 })); },
    buy: () => { note(196, { len: 0.16, type: 'triangle', gain: 0.2, to: 90 }); note(988, { at: 0.1, len: 0.1, type: 'square', gain: 0.04 }); note(1319, { at: 0.17, len: 0.3, type: 'square', gain: 0.04 }); },
    round: () => { note(220, { len: 1.4, gain: 0.14 }); note(331, { len: 1.2, gain: 0.08 }); note(443, { len: 0.9, gain: 0.05 }); },
    fail: () => { note(196, { len: 0.3, type: 'sawtooth', gain: 0.07, to: 98 }); note(147, { at: 0.16, len: 0.5, type: 'sawtooth', gain: 0.07, to: 73 }); },
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, { at: i * 0.13, len: i === 5 ? 1.1 : 0.3, type: 'triangle', gain: 0.13 })),
    thud: () => note(150, { len: 0.35, type: 'triangle', gain: 0.3, to: 55 }),
    ping: (k = 0) => { const lift = Math.pow(1.0595, Math.min(k, 8) * 2); [880, 1318.5, 1760].forEach((f, i) => note(f * lift, { at: i * 0.07, len: 0.55, gain: 0.18 })); },
  };
  function sfx(name, arg) {
    if (!prefs.sound) return;
    try { SOUNDS[name](arg); } catch (e) { /* no sound */ }
  }
  // Vibration works on Android; iPhones ignore it.
  function buzz(pattern = 10) {
    if (!prefs.haptics || !navigator.vibrate || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
    try { navigator.vibrate(pattern); } catch (e) { /* not allowed */ }
  }

  // ---------- particles ----------
  // One canvas over everything; it only runs while something is in the air.
  let canvas = null, g = null, bits = [], running = false, last = 0, scale = 1;
  function fit() {
    scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = innerWidth * scale; canvas.height = innerHeight * scale;
  }
  function add(bit) {
    if (calm()) return;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'fxlayer'; canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      g = canvas.getContext('2d');
      fit();
      addEventListener('resize', fit);
    }
    bits.push(bit);
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  }
  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    bits = bits.filter(b => {
      b.age += dt;
      if (b.age < 0) return true;
      if (b.age > b.life) return false;
      const k = b.age / b.life;
      b.vy += b.grav * dt;
      const drag = Math.exp(-b.drag * dt); b.vx *= drag; b.vy *= drag;
      b.x += b.vx * dt + (b.sway ? Math.sin(b.age * 7 + b.seed) * b.sway * dt : 0);
      b.y += b.vy * dt; b.a += b.spin * dt;
      g.globalAlpha = Math.min(1, (1 - k) * 2.2);
      DRAW[b.kind](b, k);
      return true;
    });
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (bits.length) requestAnimationFrame(frame);
    else { running = false; g.clearRect(0, 0, innerWidth, innerHeight); }
  }
  const DRAW = {
    spark(b, k) {
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = b.color; g.lineWidth = b.size * (1 - k * 0.7); g.lineCap = 'round';
      g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 0.035, b.y - b.vy * 0.035); g.stroke();
    },
    ember(b, k) {
      g.globalCompositeOperation = 'lighter';
      const r = b.size * (1 - k * 0.5);
      g.fillStyle = b.color;
      const a = g.globalAlpha;
      g.globalAlpha = a * 0.22; g.beginPath(); g.arc(b.x, b.y, r * 3, 0, 6.284); g.fill();
      g.globalAlpha = a; g.beginPath(); g.arc(b.x, b.y, r, 0, 6.284); g.fill();
    },
    coin(b) {
      g.globalCompositeOperation = 'source-over';
      const w = Math.max(0.15, Math.abs(Math.cos(b.a)));
      g.save(); g.translate(b.x, b.y); g.scale(w, 1);
      g.fillStyle = '#8d6115'; g.beginPath(); g.arc(0, 1.5, b.size, 0, 6.284); g.fill();
      g.fillStyle = '#f0c24a'; g.beginPath(); g.arc(0, 0, b.size, 0, 6.284); g.fill();
      g.strokeStyle = '#fff0bd'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, b.size * 0.55, 0, 6.284); g.stroke();
      g.restore();
    },
    flake(b) {
      g.globalCompositeOperation = 'source-over';
      g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.a * 2.3));
      g.fillStyle = b.color; g.fillRect(-b.size, -b.size * 0.55, b.size * 2, b.size * 1.1);
      g.restore();
    },
    ring(b, k) {
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = b.color; g.lineWidth = 7 * (1 - k) + 0.5;
      g.beginPath(); g.arc(b.x, b.y, 8 + b.size * (1 - Math.pow(1 - k, 3)), 0, 6.284); g.stroke();
    },
  };
  const make = (kind, x, y, o) => add(Object.assign({ kind, x, y, vx: 0, vy: 0, grav: 0, drag: 0, sway: 0, a: Math.random() * 6, spin: 0, age: 0, life: 1, size: 4, color: '#fff', seed: Math.random() * 9 }, o));
  const theme = () => {
    const css = getComputedStyle(document.body);
    return [css.getPropertyValue('--gilt-hi').trim() || '#f0d9a0', css.getPropertyValue('--accent2').trim() || '#a48cf0', css.getPropertyValue('--accent-hi').trim() || '#dc5472', '#fff'];
  };
  const spread = (n, fn) => { for (let i = 0; i < n; i++) fn(i, (i / n) * 6.284 + Math.random() * 0.6); };

  function burst(x, y, count = 26) {
    const c = theme();
    spread(count, (i, a) => {
      const v = 120 + Math.random() * 340;
      make('spark', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, grav: 520, drag: 1.8, life: 0.55 + Math.random() * 0.5, size: 2 + Math.random() * 2.5, color: c[i % 4] });
    });
    make('ring', x, y, { life: 0.5, size: 90, color: c[0] });
  }
  function embers(x, y, w, h, count = 30) {
    const c = theme();
    spread(count, i => make('ember', x + Math.random() * w, y + Math.random() * h, {
      vy: -30 - Math.random() * 110, sway: 40, life: 0.8 + Math.random() * 0.9, age: -Math.random() * 0.3, size: 1.4 + Math.random() * 2.4, color: c[i % 2],
    }));
  }
  function coins(x, y, count = 14) {
    spread(count, () => make('coin', x, y, {
      vx: (Math.random() - 0.5) * 320, vy: -220 - Math.random() * 320, grav: 1100, spin: 8 + Math.random() * 10, life: 0.9 + Math.random() * 0.5, size: 5 + Math.random() * 4,
    }));
  }
  function confetti(count = 140) {
    const c = theme().concat('#62c46d', '#57a5f5');
    spread(count, i => make('flake', Math.random() * innerWidth, -20 - Math.random() * 60, {
      vx: (Math.random() - 0.5) * 120, vy: 80 + Math.random() * 160, grav: 60, drag: 0.2, sway: 60, spin: 2 + Math.random() * 5, age: -Math.random() * 1.6, life: 4.5, size: 3 + Math.random() * 4, color: c[i % c.length],
    }));
  }

  // ---------- card movement ----------
  // The screen is redrawn from scratch, so remember where each card was and slide it from there.
  const keyOf = el => el.dataset.key;
  function capture(scope) {
    const map = new Map();
    scope.querySelectorAll('[data-key]').forEach(el => {
      const r = el.getBoundingClientRect();
      map.set(keyOf(el), r.width ? r : null);
    });
    return map;
  }
  // `before` from capture(); `deal` makes every visible card arrive as if newly dealt (a tab change).
  function play(scope, before, deal = false) {
    if (calm()) return;
    let n = 0, fresh = 0;
    scope.querySelectorAll('[data-key]').forEach(el => {
      const now = el.getBoundingClientRect();
      if (!now.width || now.bottom < 0 || now.top > innerHeight) return;
      const was = before && before.get(keyOf(el));
      if (deal || (before && !before.has(keyOf(el)))) {
        el.animate([{ opacity: 0, transform: 'translateY(26px) scale(.92)' }, { opacity: 1, transform: 'none' }],
          { duration: 340, delay: Math.min(n++, 8) * 45, easing: 'cubic-bezier(.2,.8,.3,1.15)', fill: 'backwards' });
        fresh++;
      } else if (was) {
        const dx = was.left - now.left, dy = was.top - now.top;
        if (Math.abs(dx) + Math.abs(dy) > 6 && Math.abs(dy) < innerHeight) {
          el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,.8,.3,1)' });
        }
      }
    });
    if (fresh && !deal) sfx('deal');
  }

  // ---------- long press ----------
  // Holding a finger on a card opens it large; the click that would follow is swallowed.
  function longPress(scope, selector, open) {
    let timer = null, start = null, fired = false;
    const stop = () => { clearTimeout(timer); timer = null; };
    scope.addEventListener('pointerdown', ev => {
      fired = false;
      const el = ev.target.closest(selector);
      if (!el || ev.target.closest('button')) return;
      start = { x: ev.clientX, y: ev.clientY };
      stop();
      timer = setTimeout(() => { fired = true; buzz(18); open(el); }, 420);
    });
    scope.addEventListener('pointermove', ev => { if (timer && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 10) stop(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => scope.addEventListener(t, stop));
    scope.addEventListener('contextmenu', ev => { if (ev.target.closest(selector)) ev.preventDefault(); });
    scope.addEventListener('click', ev => { if (fired) { fired = false; ev.stopPropagation(); ev.preventDefault(); } }, true);
  }

  // ---------- overlays and the back button ----------
  // Sheets and large pictures close with the phone's back gesture instead of leaving the game.
  const open = [];
  let skip = 0;
  function overlay(el, onClose) {
    const entry = { el, onClose };
    open.push(entry);
    try { history.pushState({ overlay: open.length }, ''); } catch (e) { /* file:// */ }
    document.body.appendChild(el);
    return () => dismiss(entry, true);
  }
  function dismiss(entry, back) {
    const i = open.indexOf(entry);
    if (i < 0) return;
    open.splice(i, 1);
    entry.el.remove();
    if (back) { try { skip++; history.back(); } catch (e) { skip--; } }
    if (entry.onClose) entry.onClose();
  }
  addEventListener('popstate', () => {
    if (skip) { skip--; return; }
    if (open.length) dismiss(open[open.length - 1], false);
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && open.length) dismiss(open[open.length - 1], true); });

  root.FX = { prefs, set, calm, sfx, buzz, burst, embers, coins, confetti, capture, play, longPress, overlay, busy: () => open.length > 0 };
})(this);
