/* لَمّة — الأدوات المشتركة */
(function () {
  'use strict';
  const L = (window.L = { games: {}, order: [] });

  /* ---------- عناصر الواجهة ---------- */
  L.$ = (s, r = document) => r.querySelector(s);
  L.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  L.h = function (tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') {
          for (const [sk, sv] of Object.entries(v)) {
            if (sk.startsWith('--')) el.style.setProperty(sk, sv);
            else el.style[sk] = sv;
          }
        }
        else if (k === 'html') el.innerHTML = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return el;
  };
  const h = L.h;

  L.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  L.pick = (a) => a[Math.floor(Math.random() * a.length)];
  L.rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  L.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  L.reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- التخزين ---------- */
  L.store = {
    get(k, d) {
      try {
        const v = localStorage.getItem('lamma.' + k);
        return v == null ? d : JSON.parse(v);
      } catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem('lamma.' + k, JSON.stringify(v)); } catch (e) { /* تخزين ممتلئ أو مقفل */ }
    }
  };

  /* ---------- العائلة ---------- */
  L.AGES = {
    small: { label: 'صغير', range: '٤–٧ سنوات' },
    mid: { label: 'وسط', range: '٨–١٢ سنة' },
    big: { label: 'كبير', range: '١٣ سنة فأكثر' }
  };
  L.AVATARS = ['🦁', '🐯', '🐻', '🐼', '🦊', '🐰', '🐸', '🐵', '🦄', '🐱', '🐶', '🐨', '🐧', '🦉', '🐢', '🐙', '🦋', '🐪'];
  L.players = () => L.store.get('players', []);
  L.savePlayers = (p) => L.store.set('players', p);
  L.addPlayer = (name, avatar, age) => {
    const p = L.players();
    const pl = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name.trim(), avatar, age, stars: 0 };
    p.push(pl);
    L.savePlayers(p);
    return pl;
  };
  L.addStars = (id, n) => {
    const p = L.players();
    const pl = p.find((x) => x.id === id);
    if (pl) { pl.stars = (pl.stars || 0) + n; L.savePlayers(p); }
  };
  L.best = (key, score, higherIsBetter = true) => {
    const old = L.store.get('best.' + key, null);
    const better = old == null || (higherIsBetter ? score > old : score < old);
    if (better) L.store.set('best.' + key, score);
    return { best: better ? score : old, isNew: better && old != null, first: old == null };
  };

  /* ---------- تنقية البيانات المحفوظة عند كل فتح ---------- */
  L.sanitize = function () {
    const raw = (k) => { try { return localStorage.getItem('lamma.' + k); } catch (e) { return null; } };
    const del = (k) => { try { localStorage.removeItem('lamma.' + k); } catch (e) { /* */ } };
    const okAvatar = (a) => typeof a === 'string' && a.length > 0 && a.length <= 12;
    // أفراد العائلة على هذا الجوال
    let ps = L.store.get('players', []);
    if (!Array.isArray(ps)) ps = [];
    const seen = new Set();
    ps = ps.filter((p) => p && typeof p === 'object' && typeof p.id === 'string' && p.id && typeof p.name === 'string' && p.name.trim() && L.AGES[p.age] && !seen.has(p.id) && seen.add(p.id))
      .map((p) => ({ id: p.id, name: p.name.trim().slice(0, 14), avatar: okAvatar(p.avatar) ? p.avatar : '🙂', age: p.age, stars: Number.isFinite(p.stars) && p.stars > 0 ? Math.floor(p.stars) : 0 }));
    if (raw('players') !== null) L.savePlayers(ps);
    // أنا
    const me = L.store.get('me', null);
    if (raw('me') !== null) {
      if (!(me && typeof me === 'object' && typeof me.name === 'string' && me.name.trim() && L.AGES[me.age])) del('me');
      else L.store.set('me', { name: me.name.trim().slice(0, 14), avatar: okAvatar(me.avatar) ? me.avatar : '🙂', age: me.age, fid: typeof me.fid === 'string' ? me.fid : null });
    }
    // رمز العائلة ومعرّف الجهاز
    if (raw('family') !== null && !/^\d{6}$/.test(String(L.store.get('family', '')))) del('family');
    if (raw('pid') !== null && !/^[a-z0-9]{6,40}$/i.test(String(L.store.get('pid', '')))) del('pid');
    if (raw('muted') !== null && typeof L.store.get('muted', false) !== 'boolean') del('muted');
    if (raw('server') !== null && !/^wss?:\/\/[\w.:-]+$/.test(String(L.store.get('server', '')))) del('server');
    const lr = L.store.get('lastRoom', null);
    if (raw('lastRoom') !== null && !(lr && /^\d{5}$/.test(lr.code) && Number.isFinite(lr.at))) del('lastRoom');
    // الأرقام القياسية
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('lamma.best.')).forEach((k) => {
        let v; try { v = JSON.parse(localStorage.getItem(k)); } catch (e) { v = null; }
        if (!Number.isFinite(v) || v < 0) localStorage.removeItem(k);
      });
    } catch (e) { /* */ }
  };
  L.sanitize();

  /* ---------- تنقّل: الرجوع للرئيسية بدون ما يرجع زر المتصفح للشاشة المنتهية ---------- */
  L.goHome = () => { location.replace('#/'); };
  /* زر يتجاهل اللمسات اللي توصل مباشرة بعد ظهوره (لمسة مزدوجة من الشاشة اللي قبله) */
  L.tapAfter = (ms, fn) => { const t0 = performance.now(); return (e) => { if (performance.now() - t0 < ms) return; fn(e); }; };

  /* ---------- يُحَسّ كتطبيق: لا تكبير بالإصبعين ---------- */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });

  /* ---------- الصوت (مولّد داخلي، بدون ملفات) ---------- */
  L.sound = (function () {
    let ctx = null;
    let muted = L.store.get('muted', false);
    function ac() {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ctx = new C();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function tone(freq, dur = 0.15, type = 'sine', vol = 0.2, when = 0) {
      if (muted) return;
      const c = ac();
      if (!c) return;
      const t = c.currentTime + when;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    function note(freq, dur = 1.1) {
      if (muted) return;
      const c = ac();
      if (!c) return;
      const t = c.currentTime;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.32, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(c.destination);
      [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.12]].forEach(([m, type, v]) => {
        const o = c.createOscillator();
        const og = c.createGain();
        o.type = type;
        o.frequency.value = freq * m;
        og.gain.value = v;
        o.connect(og).connect(g);
        o.start(t);
        o.stop(t + dur + 0.05);
      });
    }
    return {
      tone, note,
      unlock: ac,
      click() { tone(660, 0.06, 'triangle', 0.1); },
      good() { tone(523, 0.12, 'triangle', 0.2); tone(784, 0.2, 'triangle', 0.2, 0.1); },
      bad() { tone(196, 0.28, 'sawtooth', 0.07); },
      card() { tone(1100, 0.05, 'square', 0.03); },
      pop() { tone(900, 0.08, 'sine', 0.18); tone(1400, 0.05, 'sine', 0.1, 0.03); },
      win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, i * 0.12)); },
      get muted() { return muted; },
      toggle() { muted = !muted; L.store.set('muted', muted); if (!muted) ac(); return muted; }
    };
  })();

  /* ---------- القراءة بالصوت (إن توفرت في الجوال) ---------- */
  L.say = function (text) {
    if (L.sound.muted || !('speechSynthesis' in window)) return false;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ar-SA';
      const v = window.speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith('ar'));
      if (v) u.voice = v;
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  };

  /* ---------- طبقات: نافذة، تنبيه، احتفال ---------- */
  const layer = () => document.getElementById('layer');

  L.modal = function ({ title, body, actions = [{ label: 'تمام', primary: true }], dismissible = true, tag }) {
    const wrap = h('div', { class: 'modal-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': title || '', 'data-invite': tag || null });
    const close = () => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape' && dismissible) close(); };
    const box = h('div', { class: 'modal' },
      title ? h('h2', { class: 'modal-title' }, title) : null,
      h('div', { class: 'modal-body' }, body),
      h('div', { class: 'modal-actions' }, actions.map((a) =>
        h('button', { class: 'btn ' + (a.primary ? 'btn-primary' : 'btn-ghost'), onclick: () => { if (wrap.dataset.done) return; L.sound.click(); const keep = a.onClick && a.onClick() === false; if (!keep) { wrap.dataset.done = '1'; close(); } } }, a.label)))
    );
    wrap.append(box);
    if (dismissible) wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    document.addEventListener('keydown', onKey);
    layer().append(wrap);
    const first = box.querySelector('button');
    if (first) setTimeout(() => first.focus(), 30);
    return close;
  };

  L.toast = function (msg, ms = 1800) {
    const t = h('div', { class: 'toast', role: 'status' }, msg);
    layer().append(t);
    setTimeout(() => t.classList.add('out'), ms);
    setTimeout(() => t.remove(), ms + 300);
  };

  L.confetti = function () {
    if (L.reducedMotion()) return;
    const colors = ['#D63B3B', '#F5B82E', '#1FA58C', '#4BA3F5', '#FFF8EC'];
    const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
    for (let i = 0; i < 70; i++) {
      const s = h('i');
      s.style.left = Math.random() * 100 + '%';
      s.style.background = L.pick(colors);
      s.style.animationDelay = Math.random() * 0.5 + 's';
      s.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
      s.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
      if (Math.random() < 0.4) s.style.borderRadius = '50%';
      box.append(s);
    }
    layer().append(box);
    setTimeout(() => box.remove(), 3600);
  };

  /* ---------- مكوّنات العائلة ---------- */
  L.avatarChip = (p, extra) => h('span', { class: 'pchip ' + (extra || '') }, h('span', { class: 'pchip-av' }, p.avatar), h('span', { class: 'pchip-name' }, p.name));

  /* نموذج إضافة فرد */
  L.playerForm = function (onAdd, opts = {}) {
    let avatar = L.pick(L.AVATARS);
    let age = opts.defaultAge || 'mid';
    const nameIn = h('input', { class: 'input', type: 'text', maxlength: '14', placeholder: 'الاسم', 'aria-label': 'اسم اللاعب', autocomplete: 'off' });
    const avBtns = h('div', { class: 'av-row', role: 'radiogroup', 'aria-label': 'الصورة' },
      L.AVATARS.map((a) => {
        const b = h('button', { type: 'button', class: 'av-opt' + (a === avatar ? ' on' : ''), role: 'radio', 'aria-checked': String(a === avatar), 'aria-label': 'رمز ' + a, onclick: () => {
          avatar = a;
          L.$$('.av-opt', avBtns).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
        } }, a);
        return b;
      }));
    const ageRow = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'العمر' },
      Object.entries(L.AGES).map(([k, v]) => {
        const b = h('button', { type: 'button', class: 'seg-opt' + (k === age ? ' on' : ''), role: 'radio', 'aria-checked': String(k === age), onclick: () => {
          age = k;
          L.$$('.seg-opt', ageRow).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
        } }, h('b', {}, v.label), h('small', {}, v.range));
        return b;
      }));
    const err = h('p', { class: 'form-err', role: 'alert' });
    const submit = () => {
      const name = nameIn.value.trim();
      if (!name) { err.textContent = 'اكتب الاسم أولًا.'; nameIn.focus(); return; }
      if (L.players().some((p) => p.name === name)) { err.textContent = 'هذا الاسم موجود. أضف حرفًا يميّزه.'; nameIn.focus(); return; }
      err.textContent = '';
      const pl = L.addPlayer(name, avatar, age);
      nameIn.value = '';
      avatar = L.pick(L.AVATARS);
      L.$$('.av-opt', avBtns).forEach((x) => { const on = x.textContent === avatar; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
      L.sound.good();
      onAdd && onAdd(pl);
    };
    nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    return h('div', { class: 'pform' },
      h('label', { class: 'lbl' }, 'الاسم'), nameIn,
      h('label', { class: 'lbl' }, 'العمر (يحدد صعوبة الأسئلة)'), ageRow,
      h('label', { class: 'lbl' }, 'اختر رمزًا'), avBtns,
      err,
      h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: submit }, '+ أضف للعائلة'));
  };

  /* اختيار اللاعبين لجولة تمرّ على الكل */
  L.playerPicker = function ({ min = 2, title = 'مين بيلعب؟', note, onStart, startLabel = 'ابدأ' }) {
    const box = h('div', { class: 'picker' });
    const selected = new Set(L.players().map((p) => p.id));
    let addOpen = false;
    function draw() {
      const ps = L.players();
      const list = h('div', { class: 'pick-list' },
        ps.length ? ps.map((p) => {
          const on = selected.has(p.id);
          return h('button', { type: 'button', class: 'pick' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { on ? selected.delete(p.id) : selected.add(p.id); L.sound.click(); draw(); } },
            h('span', { class: 'pick-av' }, p.avatar),
            h('span', { class: 'pick-name' }, p.name),
            h('span', { class: 'pick-age' }, L.AGES[p.age].label),
            h('span', { class: 'pick-tick', 'aria-hidden': 'true' }, on ? '✓' : ''));
        }) : h('p', { class: 'empty' }, 'ما فيه أحد بالعائلة للحين. أضف أول لاعب من تحت.'));
      const count = ps.filter((p) => selected.has(p.id)).length;
      const startBtn = h('button', { class: 'btn btn-primary btn-block', type: 'button', disabled: count < min ? true : null, onclick: () => {
        const chosen = L.players().filter((p) => selected.has(p.id));
        if (chosen.length >= min) { L.sound.click(); onStart(chosen); }
      } }, count < min ? (min === 1 ? 'اختر لاعبًا واحدًا على الأقل' : `اختر ${min} لاعبين على الأقل`) : `${startLabel} (${count})`);
      const addToggle = h('details', { class: 'add-more' },
        h('summary', {}, '+ أضف لاعب جديد'),
        L.playerForm((pl) => { selected.add(pl.id); addOpen = true; draw(); }));
      addToggle.open = addOpen || !ps.length;
      addToggle.addEventListener('toggle', () => { addOpen = addToggle.open; });
      box.replaceChildren(h('h2', { class: 'step-title' }, title), note ? h('p', { class: 'muted' }, note) : null, list, addToggle, startBtn);
    }
    draw();
    return box;
  };

  /* شاشة "سلّم الجوال" */
  L.passScreen = function (container, player, line, onReady, btn = 'أنا جاهز') {
    container.replaceChildren(h('div', { class: 'pass' },
      h('div', { class: 'pass-av', 'aria-hidden': 'true' }, player.avatar),
      h('p', { class: 'pass-line' }, line || 'سلّم الجوال لـ'),
      h('h2', { class: 'pass-name' }, player.name),
      h('button', { class: 'btn btn-primary btn-lg', type: 'button', onclick: L.tapAfter(600, () => { L.sound.click(); onReady(); }) }, btn)));
    const b = container.querySelector('button');
    if (b) b.focus({ preventScroll: true });
  };

  /* لوحة النتائج */
  L.podium = function (rows, { unit = 'نقطة' } = {}) {
    const sorted = rows.slice().sort((a, b) => b.score - a.score);
    const medals = ['🥇', '🥈', '🥉'];
    let rank = 0, prev = null;
    return h('ol', { class: 'podium' }, sorted.map((r, i) => {
      if (r.score !== prev) { rank = i; prev = r.score; }
      return h('li', { class: 'pod-row' + (rank === 0 ? ' top' : '') },
        h('span', { class: 'pod-medal', 'aria-hidden': 'true' }, r.score > 0 ? medals[rank] || '' : ''),
        h('span', { class: 'pod-av', 'aria-hidden': 'true' }, r.player.avatar),
        h('span', { class: 'pod-name' }, r.player.name),
        h('span', { class: 'pod-score' }, r.score + ' ' + unit));
    }));
  };

  /* تسجيل لعبة */
  L.register = function (game) {
    L.games[game.id] = game;
    L.order.push(game.id);
  };
})();
