/* سباق الحساب — كل لاعب ٤٠ ثانية على قد عمره */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const R = L.rand;

  function make(level) {
    let a, b, op, ans;
    if (level === 'small') {
      if (Math.random() < 0.7) { a = R(0, 5); b = R(0, 5); op = '+'; ans = a + b; }
      else { a = R(2, 10); b = R(0, a); op = '−'; ans = a - b; }
    } else if (level === 'mid') {
      const t = Math.random();
      if (t < 0.35) { a = R(5, 40); b = R(2, 30); op = '+'; ans = a + b; }
      else if (t < 0.6) { a = R(10, 50); b = R(1, a); op = '−'; ans = a - b; }
      else { a = R(2, 9); b = R(2, 9); op = '×'; ans = a * b; }
    } else {
      const t = Math.random();
      if (t < 0.3) { a = R(3, 15); b = R(3, 12); op = '×'; ans = a * b; }
      else if (t < 0.55) { b = R(2, 12); ans = R(2, 12); a = b * ans; op = '÷'; }
      else if (t < 0.8) { a = R(25, 199); b = R(15, 99); op = '+'; ans = a + b; }
      else { a = R(60, 300); b = R(11, 59); op = '−'; ans = a - b; }
    }
    const set = new Set([ans]);
    const deltas = L.shuffle([1, -1, 2, -2, 10, -10, 3, -3, 5]);
    for (const d of deltas) { if (set.size >= 4) break; const v = ans + d; if (v >= 0) set.add(v); }
    while (set.size < 4) set.add(ans + set.size + 3);
    return { text: `${a} ${op} ${b}`, ans, opts: L.shuffle([...set]) };
  }

  L.mathMake = make;

  L.register({
    id: 'math', group: 'all', icon: '➗',
    title: 'سباق الحساب',
    blurb: 'كل لاعب ٤٠ ثانية: الصغير جمع وطرح، والكبير ضرب وقسمة.',
    meta: 'من ١ إلى ١٢ لاعب',
    rules: [
      'كل لاعب ياخذ دوره ٤٠ ثانية.',
      'جاوب أكثر عدد من المسائل. المسائل تصعب حسب عمر اللاعب.',
      'الجواب الصح نقطة، والغلط ما ينقص شي لكن يضيّع وقتك.',
      'اللي يجمع أكثر نقاط يفوز، وكل جواب صح نجمة.'
    ],
    mount(body) {
      let timer = null, players = [], scores = {}, idx = 0;
      const stop = () => { if (timer) { clearInterval(timer); timer = null; } };

      function setup() {
        stop();
        body.replaceChildren(L.playerPicker({ min: 1, title: 'مين بيتسابق؟', onStart: (ps) => { players = ps; scores = {}; idx = 0; next(); } }));
      }
      function next() {
        stop();
        if (idx >= players.length) return finish();
        const p = players[idx];
        L.passScreen(body, p, players.length > 1 ? 'دور' : 'جاهز يا', () => run(p), 'ابدأ ٤٠ ثانية');
      }
      function run(p) {
        let left = 40, score = 0, streak = 0, q = null, lock = false;
        const clock = h('span', { class: 'm-clock', role: 'timer' }, '40');
        const sc = h('span', { class: 'm-score' }, '0');
        const fire = h('span', { class: 'm-streak' });
        const qEl = h('div', { class: 'm-q', dir: 'ltr', 'aria-live': 'polite' });
        const grid = h('div', { class: 'm-opts' });
        function draw() {
          q = make(p.age);
          qEl.textContent = q.text + ' = ؟';
          grid.replaceChildren(...q.opts.map((v) => h('button', { class: 'm-opt', type: 'button', onclick: (e) => answer(v, e.currentTarget) }, v)));
        }
        function answer(v, btn) {
          if (lock || left <= 0) return;
          if (v === q.ans) {
            score++; streak++; sc.textContent = score; L.sound.good();
            fire.textContent = streak >= 3 ? '🔥 ' + streak : '';
            btn.classList.add('ok'); lock = true;
            setTimeout(() => { lock = false; draw(); }, 180);
          } else {
            streak = 0; fire.textContent = ''; L.sound.bad();
            btn.classList.add('no'); lock = true;
            L.$$('.m-opt', grid).forEach((b) => { if (Number(b.textContent) === q.ans) b.classList.add('ok'); });
            setTimeout(() => { lock = false; draw(); }, 650);
          }
        }
        body.replaceChildren(h('div', { class: 'msprint' },
          h('div', { class: 'm-top' }, L.avatarChip(p), h('span', { class: 'm-stats' }, fire, h('span', {}, '⏱ ', clock), h('span', {}, '✓ ', sc))),
          qEl, grid));
        draw();
        timer = setInterval(() => {
          left--; clock.textContent = left;
          if (left <= 5) clock.classList.add('low');
          if (left <= 0) {
            stop(); scores[p.id] = score; if (score) L.addStars(p.id, score);
            L.sound.win();
            body.replaceChildren(h('div', { class: 'big-msg' },
              h('h2', {}, score + ' إجابة صح'),
              h('p', {}, idx + 1 < players.length ? 'سلّم الجوال للي بعدك.' : ''),
              h('button', { class: 'btn btn-primary btn-lg', type: 'button', style: { marginTop: '18px' }, onclick: () => { idx++; next(); } }, idx + 1 < players.length ? 'التالي' : 'النتيجة')));
          }
        }, 1000);
      }
      function finish() {
        L.confetti();
        const rows = players.map((p) => ({ player: p, score: scores[p.id] || 0 }));
        body.replaceChildren(h('div', {},
          h('div', { class: 'big-msg' }, h('h2', {}, 'خلص السباق!'), h('p', {}, 'كل واحد كانت مسائله على قد عمره.')),
          L.podium(rows, { unit: 'صح' }),
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn btn-primary', type: 'button', onclick: () => { scores = {}; idx = 0; next(); } }, 'سباق ثاني'),
            h('button', { class: 'btn', type: 'button', onclick: setup }, 'غيّر اللاعبين'))));
      }
      setup();
      return stop;
    }
  });
})();
