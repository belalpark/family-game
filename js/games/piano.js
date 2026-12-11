/* البيانو الصغير — عزف حر أو تعلّم لحن */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const KEYS = [
    { f: 261.63, n: 'دو', e: '🐱', c: '#D63B3B' },
    { f: 293.66, n: 'ري', e: '🐶', c: '#F07F2F' },
    { f: 329.63, n: 'مي', e: '🐤', c: '#F5B82E' },
    { f: 349.23, n: 'فا', e: '🐸', c: '#7CC243' },
    { f: 392.0, n: 'صول', e: '🐬', c: '#1FA58C' },
    { f: 440.0, n: 'لا', e: '🐳', c: '#4BA3F5' },
    { f: 493.88, n: 'سي', e: '🦄', c: '#8C6FE8' },
    { f: 523.25, n: 'دو', e: '🦁', c: '#E86AA6' }
  ];
  const SONGS = [
    { name: 'النجمة الصغيرة', icon: '⭐', notes: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0, 4, 4, 3, 3, 2, 2, 1, 4, 4, 3, 3, 2, 2, 1, 0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0] },
    { name: 'نشيد الفرح', icon: '🎶', notes: [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 2, 1, 1, 2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 1, 0, 0] },
    { name: 'الخروف الصغير', icon: '🐑', notes: [2, 1, 0, 1, 2, 2, 2, 1, 1, 1, 2, 4, 4, 2, 1, 0, 1, 2, 2, 2, 2, 1, 1, 2, 1, 0] }
  ];

  L.register({
    id: 'piano', group: 'kids', icon: '🎹',
    title: 'البيانو الصغير',
    blurb: 'اعزف بحرية، أو اتبع المفتاح اللي يلمع وتعلّم لحن كامل.',
    meta: 'للصغار',
    rules: [
      'المس أي مفتاح ويطلع صوته. تقدر تلمس أكثر من مفتاح مع بعض.',
      'اختر لحن من تحت: المفتاح اللي يلمع هو اللي بعده.',
      'زر «اسمع اللحن» يعزفه لك عشان تحفظه.'
    ],
    mount(body) {
      let song = null, pos = 0, demoTimers = [];
      const stopDemo = () => { demoTimers.forEach(clearTimeout); demoTimers = []; };
      const keysEl = h('div', { class: 'piano', dir: 'ltr' });
      const keyEls = KEYS.map((k, i) => {
        const el = h('button', { class: 'pkey', type: 'button', style: { '--k': k.c }, 'aria-label': 'نغمة ' + k.n },
          h('span', { class: 'pk-e', 'aria-hidden': 'true' }, k.e), h('span', { class: 'pk-n' }, k.n));
        el.addEventListener('pointerdown', (e) => { e.preventDefault(); press(i, true); });
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(i, true); } });
        keysEl.append(el);
        return el;
      });
      const info = h('p', { class: 'p-info', role: 'status' }, 'اعزف بحرية، أو اختر لحن.');
      const prog = h('div', { class: 'p-prog' }, h('i'));
      const songBtns = h('div', { class: 'p-songs' },
        h('button', { class: 'chip-btn on', type: 'button', onclick: (e) => choose(null, e.currentTarget) }, '🎨 عزف حر'),
        SONGS.map((s) => h('button', { class: 'chip-btn', type: 'button', onclick: (e) => choose(s, e.currentTarget) }, s.icon + ' ' + s.name)));
      const demoBtn = h('button', { class: 'btn', type: 'button', hidden: true, onclick: demo }, '▶ اسمع اللحن');

      function flash(i) {
        const el = keyEls[i];
        el.classList.add('down');
        setTimeout(() => el.classList.remove('down'), 180);
      }
      function press(i, user) {
        L.sound.note(KEYS[i].f);
        flash(i);
        if (!user || !song) return;
        if (i === song.notes[pos]) {
          pos++;
          updateGuide();
          if (pos >= song.notes.length) {
            info.textContent = 'أحسنت! عزفت «' + song.name + '» كاملة 🎉';
            L.confetti();
            setTimeout(() => L.sound.win(), 500);
            pos = 0;
            setTimeout(updateGuide, 1500);
          }
        }
      }
      function updateGuide() {
        keyEls.forEach((el) => el.classList.remove('next'));
        if (!song) { prog.hidden = true; return; }
        prog.hidden = false;
        prog.firstChild.style.width = (pos / song.notes.length) * 100 + '%';
        keyEls[song.notes[pos]].classList.add('next');
        if (pos > 0) info.textContent = `${pos} من ${song.notes.length} نغمة`;
      }
      function choose(s, btn) {
        stopDemo();
        song = s; pos = 0;
        L.$$('.chip-btn', songBtns).forEach((b) => b.classList.toggle('on', b === btn));
        demoBtn.hidden = !s;
        info.textContent = s ? 'اتبع المفتاح اللي يلمع ✨' : 'اعزف بحرية، أو اختر لحن.';
        updateGuide();
      }
      function demo() {
        if (!song) return;
        stopDemo();
        song.notes.forEach((n, i) => demoTimers.push(setTimeout(() => press(n, false), i * 420)));
      }
      body.replaceChildren(h('div', { class: 'pwrap' }, info, prog, keysEl, songBtns, demoBtn));
      updateGuide();
      return stopDemo;
    }
  });
})();
