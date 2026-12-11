/* ألغاز الدور — أسئلة تمرّ على الكل، وكل واحد على قد عمره */
(function () {
  'use strict';
  const L = window.L, h = L.h;

  L.register({
    id: 'quiz', group: 'all', featured: true, icon: '🧩',
    title: 'ألغاز الدور',
    blurb: 'الجوال يدور عليكم، والسؤال يجي على قد عمر كل واحد: الصغير سؤاله سهل، والكبير سؤاله أصعب.',
    meta: 'من ١ إلى ١٢ لاعب',
    rules: [
      'اختاروا مين بيلعب. عمر كل لاعب يحدد مستوى أسئلته.',
      'سلّموا الجوال للاعب اللي عليه الدور، ويختار الجواب الصح.',
      'كل جواب صح = ١٠ نقاط، والأسرع ياخذ نقاط إضافية لو المؤقّت شغّال.',
      'في النهاية تطلع لوحة الفائزين، وكل جواب صح يعطي صاحبه نجمة تنحفظ له.'
    ],
    mount(body) {
      let timer = null;
      const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
      const decks = {};
      function nextQ(level) {
        if (!decks[level] || !decks[level].length) decks[level] = L.shuffle(L.data.quiz[level]);
        return decks[level].pop();
      }

      let players = [], perPlayer = 5, useTimer = true, scores = {}, correct = {}, turn = 0, total = 0;

      function setup() {
        stop();
        body.replaceChildren(L.playerPicker({
          min: 1, title: 'مين بيلعب؟', note: 'كل لاعب تجيه أسئلة حسب عمره المسجّل.', startLabel: 'التالي',
          onStart: (ps) => { players = ps; options(); }
        }));
      }

      function options() {
        let n = perPlayer;
        const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'عدد الأسئلة' }, [3, 5, 8].map((v) => {
          const b = h('button', { type: 'button', class: 'seg-opt' + (v === n ? ' on' : ''), role: 'radio', 'aria-checked': String(v === n), onclick: () => {
            n = v; L.$$('.seg-opt', seg).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
          } }, h('b', {}, v), h('small', {}, 'أسئلة'));
          return b;
        }));
        const tm = h('input', { type: 'checkbox', id: 'qtm', checked: useTimer ? true : null });
        body.replaceChildren(h('div', {},
          h('h2', { class: 'step-title' }, 'كم سؤال لكل لاعب؟'), seg,
          h('label', { class: 'check', for: 'qtm' }, tm, h('span', {}, 'مؤقّت للوسط والكبار (الصغار بدون مؤقّت)')),
          h('div', { class: 'roster' }, players.map((p) => L.avatarChip(p, 'lvl-' + p.age))),
          h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => {
            perPlayer = n; useTimer = tm.checked; start();
          } }, 'ابدأ الألغاز')));
      }

      function start() {
        scores = {}; correct = {};
        players.forEach((p) => { scores[p.id] = 0; correct[p.id] = 0; });
        turn = 0; total = players.length * perPlayer;
        nextTurn();
      }

      function nextTurn() {
        stop();
        if (turn >= total) return finish();
        const p = players[turn % players.length];
        if (players.length === 1) ask(p);
        else L.passScreen(body, p, 'الدور على', () => ask(p), 'جاهز للسؤال');
      }

      function ask(p) {
        const q = nextQ(p.age);
        const correctText = q.o[0];
        const opts = L.shuffle(q.o);
        const round = Math.floor(turn / players.length) + 1;
        const limit = useTimer ? (p.age === 'big' ? 15 : p.age === 'mid' ? 20 : 0) : 0;
        let left = limit, answered = false;
        const bar = limit ? h('div', { class: 'qtimer', role: 'timer', 'aria-label': 'الوقت' }, h('i')) : null;
        const fb = h('p', { class: 'q-fb', role: 'status' });
        let moved = false;
        const nextBtn = h('button', { class: 'btn btn-primary btn-block q-next', type: 'button', hidden: true, onclick: () => { if (moved) return; moved = true; turn++; nextTurn(); } },
          turn + 1 >= total ? 'شوف النتيجة' : 'التالي');
        const grid = h('div', { class: 'q-opts' + (p.age === 'small' ? ' q-small' : '') }, opts.map((o) =>
          h('button', { type: 'button', class: 'q-opt', onclick: L.tapAfter(450, (e) => choose(o, e.currentTarget)) }, o)));

        function choose(o, btn) {
          if (answered) return;
          answered = true; stop();
          const ok = o === correctText;
          L.$$('.q-opt', grid).forEach((b) => {
            b.disabled = true;
            if (b.textContent === correctText) b.classList.add('ok');
          });
          if (btn && !ok) btn.classList.add('no');
          if (ok) {
            const bonus = limit ? Math.max(0, Math.round((left / limit) * 5)) : 0;
            scores[p.id] += 10 + bonus; correct[p.id] += 1;
            L.sound.good();
            fb.textContent = L.pick(['صح عليك!', 'بطل!', 'إجابة ذكية!', 'كفو!']) + (bonus ? ` +${10 + bonus}` : ' +10');
            fb.className = 'q-fb good';
          } else {
            L.sound.bad();
            fb.textContent = btn ? 'قريبة! الجواب الصح: ' + correctText : 'خلص الوقت! الجواب: ' + correctText;
            fb.className = 'q-fb bad';
          }
          nextBtn.hidden = false;
          nextBtn.focus({ preventScroll: true });
        }

        body.replaceChildren(h('div', { class: 'quiz' },
          h('div', { class: 'q-head' },
            L.avatarChip(p),
            h('span', { class: 'q-score' }, scores[p.id] + ' نقطة')),
          h('div', { class: 'q-meta' },
            h('span', { class: 'tag' }, q.k),
            h('span', { class: 'muted' }, `سؤال ${round} من ${perPlayer}`)),
          bar,
          /^[\d\s+−×÷=؟]+$/.test(q.q)
            ? h('h2', { class: 'q-text q-expr', dir: 'ltr' }, q.q)
            : h('h2', { class: 'q-text' + (p.age === 'small' ? ' q-text-small' : '') }, q.q),
          grid, fb, nextBtn));

        if (p.age === 'small') L.say(q.q.replace(/[^؀-ۿ\s0-9+−=؟]/g, ''));
        if (limit) {
          const fill = bar.firstChild;
          fill.style.width = '100%';
          timer = setInterval(() => {
            left -= 0.1;
            fill.style.width = Math.max(0, (left / limit) * 100) + '%';
            if (left <= 5) bar.classList.add('low');
            if (left <= 0) choose(null, null);
          }, 100);
        }
      }

      function finish() {
        stop();
        const rows = players.map((p) => ({ player: p, score: scores[p.id] }));
        players.forEach((p) => { if (correct[p.id]) L.addStars(p.id, correct[p.id]); });
        const top = Math.max(...rows.map((r) => r.score));
        const winners = rows.filter((r) => r.score === top).map((r) => r.player.name);
        L.sound.win(); L.confetti();
        body.replaceChildren(h('div', {},
          h('div', { class: 'big-msg' },
            h('h2', {}, players.length === 1 ? `${scores[players[0].id]} نقطة!` : (winners.length > 1 ? 'تعادل!' : 'الفائز: ' + winners[0])),
            h('p', {}, 'كل جواب صح أضاف نجمة لصاحبه في صفحة العائلة.')),
          L.podium(rows),
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn btn-primary', type: 'button', onclick: start }, 'جولة ثانية'),
            h('button', { class: 'btn', type: 'button', onclick: setup }, 'غيّر اللاعبين'))));
      }

      setup();
      return stop;
    }
  });
})();
