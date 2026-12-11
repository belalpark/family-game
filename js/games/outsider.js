/* مين برّا السالفة؟ — الكل يعرف الكلمة إلا واحد */
(function () {
  'use strict';
  const L = window.L, h = L.h;

  L.register({
    id: 'outsider', group: 'all', icon: '🕵️',
    title: 'مين برّا السالفة؟',
    blurb: 'الكل يعرف السالفة إلا واحد. اسألوا بعض واكشفوه.',
    meta: 'من ٣ إلى ١٢ لاعب',
    rules: [
      'كل لاعب يشوف دوره بالسر: يا يشوف الكلمة (السالفة)، يا يطلع له «أنت برّا السالفة».',
      'تبدأ الأسئلة: كل واحد يسأل اللي بعده سؤال عن السالفة بدون ما يفضحها.',
      'اللي برّا السالفة يحاول يجاوب كأنه عارف، ويلقط الكلمة من أسئلتكم.',
      'بعدها يصوّت كل واحد بالسر: مين برّا السالفة؟',
      'اللي صوّت صح ياخذ نقطة. لو ما انكشف اللي برّا ياخذ نقطتين، ولو خمّن الكلمة ياخذ نقطتين زيادة.'
    ],
    mount(body) {
      let players = [], scores = {}, cat = null, word = '', outsider = null, votes = {};

      function setup() {
        body.replaceChildren(L.playerPicker({
          min: 3, title: 'مين بيلعب؟', note: 'تحتاجون ٣ لاعبين أو أكثر، وكل ما زادوا صارت أحلى.',
          onStart: (ps) => { players = ps; scores = {}; ps.forEach((p) => (scores[p.id] = 0)); chooseCat(); }
        }));
      }

      function chooseCat() {
        const cats = L.data.outsider;
        body.replaceChildren(h('div', {},
          h('h2', { class: 'step-title' }, 'اختاروا السالفة من أيّ نوع'),
          h('div', { class: 'cat-grid' },
            h('button', { class: 'cat cat-rand', type: 'button', onclick: () => deal(L.pick(cats)) }, h('span', { class: 'cat-ic' }, '🎲'), 'عشوائي'),
            cats.map((c) => h('button', { class: 'cat', type: 'button', onclick: () => deal(c) }, h('span', { class: 'cat-ic' }, c.icon), c.name)))));
      }

      function deal(c) {
        L.sound.click();
        cat = c; word = L.pick(c.words); outsider = L.pick(players); votes = {};
        reveal(0);
      }

      function reveal(i) {
        if (i >= players.length) return questions();
        const p = players[i];
        L.passScreen(body, p, 'سلّم الجوال لـ', () => {
          const isOut = p.id === outsider.id;
          const back = h('div', { class: 'secret-back' + (isOut ? ' out' : '') },
            isOut ? h('div', {}, h('div', { class: 'secret-ic' }, '🙈'), h('h2', {}, 'أنت برّا السالفة!'), h('p', {}, `السالفة من نوع «${cat.name}». حاول تعرفها من أسئلتهم وما تنكشف.`))
                  : h('div', {}, h('p', {}, 'السالفة هي'), h('h2', { class: 'secret-word' }, word), h('p', { class: 'muted-dark' }, 'النوع: ' + cat.name)));
          const card = h('button', { class: 'secret', type: 'button', 'aria-label': 'اضغط لتشوف دورك' },
            h('div', { class: 'secret-front' }, h('span', { class: 'secret-ic' }, '🤫'), h('b', {}, 'اضغط لتشوف دورك'), h('small', {}, 'تأكد ما أحد يطالع الشاشة')), back);
          const done = h('button', { class: 'btn btn-primary btn-block', type: 'button', hidden: true, onclick: L.tapAfter(500, () => reveal(i + 1)) },
            i + 1 < players.length ? 'خبّيتها، سلّم للي بعدي' : 'خبّيتها، نبدأ الأسئلة');
          card.addEventListener('click', () => { if (!card.classList.contains('flip')) { card.classList.add('flip'); L.sound.card(); done.hidden = false; } });
          body.replaceChildren(h('div', { class: 'secret-wrap' }, h('p', { class: 'center muted' }, p.avatar + ' ' + p.name), card, done));
        }, 'أنا ' + p.name);
      }

      function questions() {
        const order = L.shuffle(players);
        const pairs = order.map((p, i) => [p, order[(i + 1) % order.length]]);
        let k = 0;
        function show() {
          const [a, b] = pairs[k];
          body.replaceChildren(h('div', { class: 'ask' },
            h('p', { class: 'muted center' }, `سؤال ${k + 1} من ${pairs.length}`),
            h('div', { class: 'ask-pair' },
              h('div', { class: 'ask-p' }, h('span', {}, a.avatar), h('b', {}, a.name)),
              h('span', { class: 'ask-arrow' }, 'يسأل'),
              h('div', { class: 'ask-p' }, h('span', {}, b.avatar), h('b', {}, b.name))),
            h('p', { class: 'center muted' }, 'سؤال عن السالفة بدون ما تقول الكلمة. مثال: «وين تلقاها؟» أو «تحبها؟»'),
            k + 1 < pairs.length
              ? h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: L.tapAfter(350, () => { k++; L.sound.click(); show(); }) }, 'السؤال اللي بعده')
              : h('div', { class: 'btn-row' },
                  h('button', { class: 'btn btn-primary', type: 'button', onclick: () => vote(0) }, 'يلا نصوّت'),
                  h('button', { class: 'btn', type: 'button', onclick: () => { k = 0; L.sound.click(); show(); } }, 'جولة أسئلة ثانية'))));
        }
        show();
      }

      function vote(i) {
        if (i >= players.length) return results();
        const p = players[i];
        L.passScreen(body, p, 'وقت التصويت. سلّم الجوال لـ', () => {
          body.replaceChildren(h('div', {},
            h('h2', { class: 'step-title' }, p.name + '، مين برّا السالفة برأيك؟'),
            h('div', { class: 'pick-list' }, players.filter((x) => x.id !== p.id).map((x) =>
              h('button', { class: 'pick', type: 'button', onclick: L.tapAfter(450, () => { votes[p.id] = x.id; L.sound.click(); vote(i + 1); }) },
                h('span', { class: 'pick-av' }, x.avatar), h('span', { class: 'pick-name' }, x.name))))));
        }, 'أنا ' + p.name);
      }

      function results() {
        const tally = {};
        players.forEach((p) => (tally[p.id] = 0));
        Object.values(votes).forEach((id) => tally[id]++);
        const max = Math.max(...Object.values(tally));
        const tops = players.filter((p) => tally[p.id] === max);
        const caught = tops.length === 1 && tops[0].id === outsider.id;
        const gained = {};
        players.forEach((p) => (gained[p.id] = 0));
        players.forEach((p) => { if (votes[p.id] === outsider.id) gained[p.id] += 1; });
        if (!caught) gained[outsider.id] += 2;

        body.replaceChildren(h('div', {},
          h('div', { class: 'big-msg' },
            h('h2', {}, caught ? 'انكشف! 🎯' : 'فلت منكم! 😏'),
            h('p', {}, 'اللي برّا السالفة: ' + outsider.avatar + ' ' + outsider.name)),
          h('ul', { class: 'tally' }, players.map((p) => h('li', { class: p.id === outsider.id ? 'is-out' : '' },
            h('span', {}, p.avatar + ' ' + p.name), h('span', { class: 'tally-bar' }, h('i', { style: { width: (max ? (tally[p.id] / players.length) * 100 : 0) + '%' } })), h('b', {}, tally[p.id])))),
          h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => guess(gained) }, 'دور ' + outsider.name + ': خمّن السالفة')));
        caught ? L.sound.good() : L.sound.bad();
      }

      function guess(gained) {
        L.passScreen(body, outsider, 'سلّم الجوال لـ', () => {
          const opts = L.shuffle([word, ...L.shuffle(cat.words.filter((w) => w !== word)).slice(0, 7)]);
          body.replaceChildren(h('div', {},
            h('h2', { class: 'step-title' }, 'وش كانت السالفة؟'),
            h('div', { class: 'guess-grid' }, opts.map((w) => h('button', { class: 'q-opt', type: 'button', onclick: L.tapAfter(450, () => {
              const ok = w === word;
              if (ok) { gained[outsider.id] += 2; L.sound.win(); L.confetti(); } else L.sound.bad();
              roundEnd(gained, ok);
            }) }, w)))));
        }, 'أنا ' + outsider.name);
      }

      function roundEnd(gained, guessed) {
        players.forEach((p) => { scores[p.id] += gained[p.id]; if (gained[p.id]) L.addStars(p.id, gained[p.id]); });
        body.replaceChildren(h('div', {},
          h('div', { class: 'big-msg' },
            h('h2', {}, 'السالفة: ' + word),
            h('p', {}, guessed ? outsider.name + ' عرفها! +٢' : outsider.name + ' ما عرفها.')),
          h('h3', { class: 'sub-title' }, 'النقاط من بداية اللعب'),
          L.podium(players.map((p) => ({ player: p, score: scores[p.id] }))),
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn btn-primary', type: 'button', onclick: chooseCat }, 'جولة جديدة'),
            h('button', { class: 'btn', type: 'button', onclick: setup }, 'غيّر اللاعبين'))));
      }

      setup();
    }
  });
})();
