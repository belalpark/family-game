/* رتّب الحروف — كوّن الكلمة من حروفها المبعثرة */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const len = (w) => Array.from(w).length;
  const LV = [
    { id: 'e', name: 'سهل', test: (n) => n <= 4 },
    { id: 'm', name: 'وسط', test: (n) => n === 5 },
    { id: 'h', name: 'صعب', test: (n) => n >= 6 }
  ];
  const ROUND = 8;

  L.register({
    id: 'scramble', group: 'brain', icon: '🔤',
    title: 'رتّب الحروف',
    blurb: 'الحروف مبعثرة والصورة تساعدك. رتّبها وكوّن الكلمة.',
    meta: 'من ٦ سنوات',
    rules: ['شوف الصورة وخمّن الكلمة.', 'المس الحروف بالترتيب من اليمين لليسار.', 'المس حرف في الجواب عشان ترجعه.', '💡 التلميح يحط لك الحرف الصح اللي بعده، بس ينقص نص نقطة.'],
    mount(body) {
      let lv = LV[L.store.get('scr.lv', 0)] || LV[0];
      let list = [], k = 0, score = 0, word = '', letters = [], tiles = [], answer = [], hints = 0, done = false;

      function start() {
        list = L.shuffle(L.data.words.filter(([w]) => lv.test(len(w)))).slice(0, ROUND);
        k = 0; score = 0;
        next();
      }
      function next() {
        if (k >= list.length) return finish();
        word = list[k][0];
        letters = Array.from(word);
        let order;
        do { order = L.shuffle(letters.map((_, i) => i)); } while (letters.length > 1 && order.map((i) => letters[i]).join('') === word);
        tiles = order.map((i) => ({ ch: letters[i], used: false }));
        answer = []; hints = 0; done = false;
        draw();
      }
      function add(t) {
        if (done || t.used) return;
        t.used = true; answer.push(t); L.sound.click();
        check();
      }
      function remove(i) {
        if (done) return;
        const t = answer[i];
        if (t.locked) return;
        answer.splice(i, 1); t.used = false; draw();
      }
      function hint() {
        if (done) return;
        while (answer.length && answer.map((t) => t.ch).join('') !== letters.slice(0, answer.length).join('')) {
          const t = answer.pop(); t.used = false;
        }
        const need = letters[answer.length];
        const t = tiles.find((x) => !x.used && x.ch === need);
        if (!t) return;
        t.used = true; t.locked = true; answer.push(t); hints++;
        L.sound.tone(880, 0.1, 'sine', 0.12);
        check();
      }
      function check() {
        draw();
        if (answer.length < letters.length) return;
        const guess = answer.map((t) => t.ch).join('');
        const ansEl = L.$('.scr-ans', body);
        if (guess === word) {
          done = true;
          const pts = Math.max(0, 1 - hints * 0.5);
          score += pts;
          ansEl.classList.add('ok');
          L.$('.scr-word', body).textContent = word + ' ✓';
          L.sound.good();
          setTimeout(() => { k++; next(); }, 1100);
        } else {
          ansEl.classList.add('no');
          L.sound.bad();
          setTimeout(() => { answer.filter((t) => !t.locked).forEach((t) => { t.used = false; }); answer = answer.filter((t) => t.locked); draw(); }, 700);
        }
      }
      function finish() {
        const r = L.best('scr.' + lv.id, score);
        L.sound.win(); L.confetti();
        body.replaceChildren(h('div', { class: 'big-msg' },
          h('h2', {}, `${score} من ${list.length}`),
          h('p', {}, r.isNew ? 'رقم قياسي جديد!' : r.best != null && !r.first ? 'أفضل نتيجة: ' + r.best : 'كلمات حلوة!'),
          h('div', { class: 'btn-row', style: { marginTop: '18px' } },
            h('button', { class: 'btn btn-primary', type: 'button', onclick: start }, 'جولة ثانية'),
            h('button', { class: 'btn', type: 'button', onclick: () => { lv = LV[(LV.indexOf(lv) + 1) % LV.length]; L.store.set('scr.lv', LV.indexOf(lv)); start(); } }, 'غيّر المستوى'))));
      }
      function draw() {
        const levels = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'المستوى' }, LV.map((x, i) => h('button', {
          type: 'button', class: 'seg-opt' + (x === lv ? ' on' : ''), role: 'radio', 'aria-checked': String(x === lv),
          onclick: () => { lv = x; L.store.set('scr.lv', i); start(); }
        }, h('b', {}, x.name))));
        body.replaceChildren(h('div', { class: 'scr' }, levels,
          h('div', { class: 'mem-stats' }, h('span', {}, 'كلمة ', h('b', {}, k + 1), ' من ', h('b', {}, list.length)), h('span', {}, 'النقاط: ', h('b', {}, score))),
          h('div', { class: 'scr-pic', 'aria-hidden': 'true' }, list[k][1]),
          h('div', { class: 'scr-ans' }, letters.map((_, i) => answer[i]
            ? h('button', { type: 'button', class: 'scr-slot full' + (answer[i].locked ? ' locked' : ''), onclick: () => remove(i), 'aria-label': 'رجّع الحرف ' + answer[i].ch }, answer[i].ch)
            : h('span', { class: 'scr-slot' }))),
          h('p', { class: 'scr-word', 'aria-live': 'polite' }, answer.map((t) => t.ch).join('')),
          h('div', { class: 'scr-tiles' }, tiles.map((t) => h('button', { type: 'button', class: 'scr-tile' + (t.used ? ' used' : ''), disabled: t.used ? true : null, onclick: () => add(t) }, t.ch))),
          h('button', { class: 'btn btn-ghost btn-block', type: 'button', onclick: hint }, '💡 تلميح')));
      }
      start();
    }
  });
})();
