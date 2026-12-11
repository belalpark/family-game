/* ذاكرة الحيوانات — اقلب الكروت ولاقي الأزواج */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const SETS = {
    animals: ['🐱', '🐶', '🐰', '🦊', '🐼', '🐸', '🦁', '🐵', '🐧', '🐢', '🦒', '🐪'],
    fruits: ['🍎', '🍌', '🍇', '🍓', '🍉', '🍊', '🥝', '🍒', '🍍', '🥭', '🍐', '🥥'],
    space: ['🚀', '🌙', '⭐', '🪐', '☀️', '🌍', '☄️', '👽', '🛸', '🌈', '⚡', '❄️']
  };
  const LEVELS = [
    { id: 'e', name: 'سهل', pairs: 6, cols: 3 },
    { id: 'm', name: 'وسط', pairs: 8, cols: 4 },
    { id: 'h', name: 'صعب', pairs: 12, cols: 4 }
  ];

  L.register({
    id: 'memory', group: 'kids', icon: '🧠',
    title: 'ذاكرة الحيوانات',
    blurb: 'اقلب كرتين، ولو تطابقوا يبقون مفتوحين.',
    meta: 'للصغار والكل',
    rules: ['اقلب كرتين في كل مرة.', 'إذا تطابقوا يبقون مفتوحين، وإذا لا يرجعون مقلوبين.', 'لاقي كل الأزواج بأقل عدد محاولات.'],
    mount(body) {
      let level = LEVELS[L.store.get('mem.level', 0)] || LEVELS[0];
      let setKey = 'animals', cards = [], open = [], moves = 0, found = 0, lock = false, t0 = 0, tm = null;
      const stop = () => tm && clearInterval(tm);

      function start() {
        stop();
        const pick = L.shuffle(SETS[setKey]).slice(0, level.pairs);
        cards = L.shuffle(pick.concat(pick)).map((e, i) => ({ e, i, up: false, done: false }));
        open = []; moves = 0; found = 0; lock = false; t0 = 0;
        movesEl.textContent = '0'; timeEl.textContent = '0';
        draw();
      }
      function flip(c, el) {
        if (lock || c.up || c.done) return;
        if (!t0) { t0 = Date.now(); tm = setInterval(tick, 1000); }
        c.up = true; el.classList.add('up'); L.sound.card();
        open.push([c, el]);
        if (open.length === 2) {
          moves++; movesEl.textContent = moves;
          const [[a, ea], [b, eb]] = open;
          if (a.e === b.e) {
            a.done = b.done = true; ea.classList.add('done'); eb.classList.add('done'); open = []; found++;
            L.sound.good();
            if (found === level.pairs) win();
          } else {
            lock = true;
            setTimeout(() => { a.up = b.up = false; ea.classList.remove('up'); eb.classList.remove('up'); open = []; lock = false; }, 800);
          }
        }
      }
      const timeEl = h('b', {}, '0'), movesEl = h('b', {}, '0');
      function tick() { timeEl.textContent = Math.round((Date.now() - t0) / 1000); }
      function win() {
        stop();
        const secs = Math.round((Date.now() - t0) / 1000);
        const r = L.best('mem.' + level.id, moves, false);
        const stars = moves <= level.pairs + 2 ? 3 : moves <= level.pairs * 1.6 ? 2 : 1;
        L.sound.win(); L.confetti();
        setTimeout(() => L.modal({
          title: 'خلّصتها! ' + '⭐'.repeat(stars),
          body: `${moves} محاولة في ${secs} ثانية.` + (r.isNew ? ' رقم قياسي جديد!' : r.best != null ? ` أفضل نتيجة: ${r.best} محاولة.` : ''),
          actions: [{ label: 'مرة ثانية', primary: true, onClick: start }, { label: 'تمام' }]
        }), 400);
      }
      function draw() {
        const lv = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'المستوى' }, LEVELS.map((x, i) => h('button', {
          type: 'button', class: 'seg-opt' + (x === level ? ' on' : ''), role: 'radio', 'aria-checked': String(x === level),
          onclick: () => { level = x; L.store.set('mem.level', i); start(); }
        }, h('b', {}, x.name), h('small', {}, x.pairs + ' أزواج'))));
        const sets = h('div', { class: 'p-songs' }, [['animals', '🐱 حيوانات'], ['fruits', '🍎 فواكه'], ['space', '🚀 فضاء']].map(([k, n]) =>
          h('button', { type: 'button', class: 'chip-btn' + (k === setKey ? ' on' : ''), onclick: () => { setKey = k; start(); } }, n)));
        const grid = h('div', { class: 'mem-grid', style: { gridTemplateColumns: `repeat(${level.cols}, 1fr)` } }, cards.map((c) => {
          const el = h('button', { type: 'button', class: 'mem-card', 'aria-label': 'كرت ' + (c.i + 1) },
            h('span', { class: 'mem-in' }, h('span', { class: 'mem-front', 'aria-hidden': 'true' }, '؟'), h('span', { class: 'mem-back' }, c.e)));
          el.addEventListener('click', () => flip(c, el));
          return el;
        }));
        body.replaceChildren(h('div', { class: 'mem' }, lv, sets,
          h('div', { class: 'mem-stats' }, h('span', {}, 'المحاولات: ', movesEl), h('span', {}, 'الوقت: ', timeEl)), grid));
      }
      start();
      return stop;
    }
  });
})();
