/* تذكّر الألوان — كرّر الترتيب اللي يطول كل مرة */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const PADS = [
    { c: '#D63B3B', f: 329.63, n: 'أحمر' },
    { c: '#1FA58C', f: 392.0, n: 'أخضر' },
    { c: '#F5B82E', f: 493.88, n: 'أصفر' },
    { c: '#4BA3F5', f: 587.33, n: 'أزرق' }
  ];

  L.register({
    id: 'simon', group: 'brain', icon: '🚦',
    title: 'تذكّر الألوان',
    blurb: 'شوف ترتيب الألوان واسمعه، وكرّره. كل مرة يطول لون.',
    meta: 'لاعب واحد',
    rules: ['انتبه للألوان اللي تضوي بالترتيب.', 'لمّا يجي دورك المسها بنفس الترتيب.', 'كل ما نجحت يزيد لون، وغلطة وحدة تنهي اللعبة.'],
    mount(body) {
      let seq = [], idx = 0, accepting = false, timers = [];
      const clear = () => { timers.forEach(clearTimeout); timers = []; };
      const status = h('p', { class: 'si-status', role: 'status' }, 'اضغط «ابدأ» وركّز!');
      const lvl = h('b', {}, '0');
      const bestEl = h('b', {}, L.store.get('best.simon', 0));
      const pads = PADS.map((p, i) => {
        const el = h('button', { type: 'button', class: 'si-pad', style: { '--p': p.c }, 'aria-label': p.n, disabled: true });
        el.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(i); });
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(i); } });
        return el;
      });
      const startBtn = h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: start }, 'ابدأ');

      function light(i, ms = 380) {
        pads[i].classList.add('lit');
        L.sound.tone(PADS[i].f, ms / 1000, 'triangle', 0.22);
        timers.push(setTimeout(() => pads[i].classList.remove('lit'), ms));
      }
      function setPads(on) { pads.forEach((p) => { p.disabled = !on; }); }
      function playSeq() {
        accepting = false; setPads(false);
        status.textContent = 'انتبه…';
        const gap = Math.max(280, 620 - seq.length * 20);
        seq.forEach((n, k) => timers.push(setTimeout(() => light(n, gap * 0.65), 600 + k * gap)));
        timers.push(setTimeout(() => { accepting = true; idx = 0; setPads(true); status.textContent = 'دورك! كرّر ' + seq.length + (seq.length === 1 ? ' لون' : ' ألوان'); }, 600 + seq.length * gap));
      }
      function tap(i) {
        if (!accepting) return;
        light(i, 220);
        if (i !== seq[idx]) {
          accepting = false; setPads(false);
          L.sound.bad();
          const score = seq.length - 1;
          const r = L.best('simon', score);
          bestEl.textContent = r.best;
          status.textContent = `انتهت! وصلت ${score} ` + (r.isNew ? '— رقم قياسي جديد 🏆' : '');
          if (r.isNew) L.confetti();
          startBtn.hidden = false; startBtn.textContent = 'مرة ثانية';
          return;
        }
        idx++;
        if (idx === seq.length) {
          accepting = false; setPads(false);
          lvl.textContent = seq.length;
          status.textContent = L.pick(['ممتاز!', 'ذاكرة حديد!', 'كمّل!']);
          seq.push(L.rand(0, 3));
          timers.push(setTimeout(playSeq, 700));
        }
      }
      function start() {
        clear();
        seq = [L.rand(0, 3)]; lvl.textContent = '0';
        startBtn.hidden = true;
        playSeq();
      }
      body.replaceChildren(h('div', { class: 'si' },
        h('div', { class: 'mem-stats' }, h('span', {}, 'المستوى: ', lvl), h('span', {}, 'أفضل: ', bestEl)),
        status,
        h('div', { class: 'si-board' }, pads),
        startBtn));
      return clear;
    }
  });
})();
