/* أونلاين: مين برّا السالفة؟ — كل واحد يشوف سرّه على جواله */
(function () {
  'use strict';
  const L = window.L, h = L.h;

  function newRound(s) {
    const cats = L.data.outsider;
    const cat = s.opts.cat && s.opts.cat !== 'rand' ? cats.find((c) => c.id === s.opts.cat) || L.pick(cats) : L.pick(cats);
    s.cat = cat.id; s.word = L.pick(cat.words); s.out = L.pick(s.players);
    s.seen = {}; s.votes = {}; s.k = 0; s.guess = null; s.gained = null; s.phase = 'reveal'; s.round++;
    const order = L.shuffle(s.players);
    s.pairs = order.map((p, i) => [p, order[(i + 1) % order.length]]);
  }
  const catOf = (s) => L.data.outsider.find((c) => c.id === s.cat);
  const active = (s) => s.players.filter((p) => !(s.away && s.away[p]));
  function settle(s) {
    if (s.phase === 'reveal' && active(s).every((p) => s.seen[p])) s.phase = 'ask';
    if (s.phase === 'vote' && active(s).every((p) => s.votes[p])) {
      s.phase = 'guess';
      s.gopts = L.shuffle([s.word, ...L.shuffle(catOf(s).words.filter((w) => w !== s.word)).slice(0, 7)]);
    }
    if (s.phase === 'guess' && s.away && s.away[s.out]) finish(s, null);
  }
  function finish(s, w) {
    const tally = {};
    s.players.forEach((p) => (tally[p] = 0));
    Object.values(s.votes).forEach((v) => tally[v]++);
    const max = Math.max(...Object.values(tally));
    const tops = s.players.filter((p) => tally[p] === max);
    const caught = tops.length === 1 && tops[0] === s.out;
    const gained = {};
    s.players.forEach((p) => { gained[p] = s.votes[p] === s.out ? 1 : 0; });
    if (!caught) gained[s.out] += 2;
    s.guess = w; const ok = w === s.word;
    if (ok) gained[s.out] += 2;
    s.players.forEach((p) => { s.scores[p] += gained[p]; });
    s.gained = gained; s.tally = tally; s.caught = caught; s.guessOk = ok;
    s.phase = 'result';
  }

  L.online.register({
    id: 'o-outsider', title: 'مين برّا السالفة؟', icon: '🕵️', min: 3, max: 12, note: 'كل واحد يشوف سرّه بجواله',
    options: [{ key: 'cat', label: 'نوع السالفة', def: 'rand', choices: [['rand', '🎲 عشوائي'], ['food', '🍲 أكلات'], ['places', '📍 أماكن'], ['animals', '🐾 حيوانات'], ['jobs', '🧑‍🔧 مهن'], ['home', '🏠 البيت'], ['sport', '⚽ رياضة'], ['cities', '🏙️ مدن']] }],
    create(list, opts) {
      const s = { opts, players: list.map((p) => p.pid), info: {}, scores: {}, round: 0 };
      list.forEach((p) => { s.info[p.pid] = { name: p.name, avatar: p.avatar }; s.scores[p.pid] = 0; });
      newRound(s);
      return s;
    },
    act(s, pid, a) {
      const inGame = s.players.includes(pid);
      if (a.t === 'seen' && s.phase === 'reveal' && inGame) {
        s.seen[pid] = true;
        settle(s);
      } else if (a.t === 'next' && s.phase === 'ask' && a.k === s.k) {
        s.k++;
        if (s.k >= s.pairs.length) s.phase = 'askdone';
      } else if (a.t === 'more' && s.phase === 'askdone') { s.k = 0; s.phase = 'ask'; }
      else if (a.t === 'tovote' && (s.phase === 'askdone' || s.phase === 'ask')) s.phase = 'vote';
      else if (a.t === 'vote' && s.phase === 'vote' && inGame && a.for !== pid && s.players.includes(a.for)) {
        s.votes[pid] = a.for;
        settle(s);
      } else if (a.t === 'guess' && s.phase === 'guess' && pid === s.out) finish(s, a.w); else if (a.t === 'again' && s.phase === 'result') newRound(s);
    },
    presence(s, online) {
      s.away = {};
      s.players.forEach((p) => { if (!online.includes(p)) s.away[p] = true; });
      settle(s);
    },
    view(s, pid) {
      const c = catOf(s);
      const v = { phase: s.phase, players: s.players, info: s.info, scores: s.scores, cat: { name: c.name, icon: c.icon }, round: s.round, inGame: s.players.includes(pid) };
      if (s.phase === 'reveal') {
        v.seen = Object.keys(s.seen).length;
        v.youSeen = !!s.seen[pid];
        if (v.inGame) v.secret = pid === s.out ? { out: true } : { word: s.word };
      } else if (s.phase === 'ask' || s.phase === 'askdone') {
        v.k = s.k; v.total = s.pairs.length; v.pair = s.pairs[Math.min(s.k, s.pairs.length - 1)];
        if (v.inGame) v.secret = pid === s.out ? { out: true } : { word: s.word };
      } else if (s.phase === 'vote') {
        v.voted = Object.keys(s.votes).length; v.youVoted = s.votes[pid] || null;
      } else if (s.phase === 'guess') {
        v.isOut = pid === s.out; v.out = s.out;
        if (v.isOut) v.opts = s.gopts;
      } else if (s.phase === 'result') {
        Object.assign(v, { out: s.out, word: s.word, tally: s.tally, gained: s.gained, caught: s.caught, guess: s.guess, guessOk: s.guessOk });
      }
      return v;
    },
    render(el, v, send, ctx) {
      const I = (p) => v.info[p] || { name: '؟', avatar: '🙂' };
      const top = h('div', { class: 'o-top' }, h('span', { class: 'tag' }, v.cat.icon + ' ' + v.cat.name), h('span', { class: 'muted' }, 'الجولة ' + v.round));
      const secretChip = v.secret ? h('details', { class: 'o-secret' }, h('summary', {}, '🤫 سرّي'), v.secret.out ? 'أنت برّا السالفة' : 'السالفة: ' + v.secret.word) : null;
      let body;
      if (v.phase === 'reveal') {
        if (!v.inGame) body = h('p', { class: 'empty' }, 'الجولة بدأت قبل دخولك. تقدر تتفرج وتدخل الجولة الجاية.');
        else {
          const card = h('button', { class: 'secret' + (v.youSeen ? ' flip' : ''), type: 'button', 'aria-label': 'اضغط لتشوف دورك' },
            h('div', { class: 'secret-front' }, h('span', { class: 'secret-ic' }, '🤫'), h('b', {}, 'اضغط لتشوف دورك'), h('small', {}, 'خبّ الشاشة عن اللي جنبك')),
            h('div', { class: 'secret-back' + (v.secret.out ? ' out' : '') }, v.secret.out
              ? h('div', {}, h('div', { class: 'secret-ic' }, '🙈'), h('h2', {}, 'أنت برّا السالفة!'), h('p', {}, `النوع: ${v.cat.name}. حاول تعرفها من أسئلتهم.`))
              : h('div', {}, h('p', {}, 'السالفة هي'), h('h2', { class: 'secret-word' }, v.secret.word))));
          card.addEventListener('click', () => { if (!v.youSeen) { card.classList.add('flip'); L.sound.card(); send({ t: 'seen' }); } });
          body = h('div', { class: 'secret-wrap' }, card, h('p', { class: 'center muted' }, `شافوا أدوارهم: ${v.seen} من ${v.players.length}`));
        }
      } else if (v.phase === 'ask' || v.phase === 'askdone') {
        const [a, b] = v.pair;
        body = h('div', { class: 'ask' },
          v.phase === 'ask' ? h('p', { class: 'muted center' }, `سؤال ${v.k + 1} من ${v.total}`) : h('p', { class: 'muted center' }, 'خلصت جولة الأسئلة'),
          v.phase === 'ask' ? h('div', { class: 'ask-pair' },
            h('div', { class: 'ask-p' + (a === ctx.me ? ' you' : '') }, h('span', {}, I(a).avatar), h('b', {}, a === ctx.me ? 'أنت' : I(a).name)),
            h('span', { class: 'ask-arrow' }, 'يسأل'),
            h('div', { class: 'ask-p' + (b === ctx.me ? ' you' : '') }, h('span', {}, I(b).avatar), h('b', {}, b === ctx.me ? 'أنت' : I(b).name))) : null,
          v.phase === 'ask'
            ? h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-primary', type: 'button', onclick: () => send({ t: 'next', k: v.k }) }, 'تم السؤال، اللي بعده'), h('button', { class: 'btn', type: 'button', onclick: () => send({ t: 'tovote' }) }, 'نصوّت الحين'))
            : h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-primary', type: 'button', onclick: () => send({ t: 'tovote' }) }, 'يلا نصوّت'), h('button', { class: 'btn', type: 'button', onclick: () => send({ t: 'more' }) }, 'جولة أسئلة ثانية')));
      } else if (v.phase === 'vote') {
        body = !v.inGame ? h('p', { class: 'empty' }, 'يصوّتون الحين…') : v.youVoted
          ? h('div', { class: 'big-msg' }, h('h2', {}, 'صوّتت ✓'), h('p', {}, `صوّت ${v.voted} من ${v.players.length}. ننتظر الباقين…`))
          : h('div', {}, h('h2', { class: 'step-title' }, 'مين برّا السالفة برأيك؟'),
              h('div', { class: 'pick-list' }, v.players.filter((p) => p !== ctx.me).map((p) => h('button', { class: 'pick', type: 'button', onclick: L.tapAfter(450, () => { L.sound.click(); send({ t: 'vote', for: p }); }) },
                h('span', { class: 'pick-av' }, I(p).avatar), h('span', { class: 'pick-name' }, I(p).name)))));
      } else if (v.phase === 'guess') {
        body = v.isOut
          ? h('div', {}, h('h2', { class: 'step-title' }, 'انتهى التصويت. وش كانت السالفة؟'), h('div', { class: 'guess-grid' }, v.opts.map((w) => h('button', { class: 'q-opt', type: 'button', onclick: L.tapAfter(450, () => send({ t: 'guess', w })) }, w))))
          : h('div', { class: 'big-msg' }, h('h2', {}, 'انتهى التصويت'), h('p', {}, `ننتظر ${I(v.out).avatar} ${I(v.out).name} يخمّن السالفة…`));
      } else if (v.phase === 'result') {
        if (main$Sound(el, v.round)) { v.caught ? L.sound.good() : L.sound.bad(); if (v.gained[ctx.me] > 0) L.confetti(); }
        const max = Math.max(...Object.values(v.tally));
        body = h('div', {},
          h('div', { class: 'big-msg' }, h('h2', {}, v.caught ? 'انكشف! 🎯' : 'فلت منكم! 😏'), h('p', {}, `برّا السالفة: ${I(v.out).avatar} ${I(v.out).name}. السالفة: «${v.word}». ` + (v.guessOk ? 'وعرفها! +٢' : 'وما عرفها.'))),
          h('ul', { class: 'tally' }, v.players.map((p) => h('li', { class: p === v.out ? 'is-out' : '' },
            h('span', {}, I(p).avatar + ' ' + I(p).name), h('span', { class: 'tally-bar' }, h('i', { style: { width: (max ? (v.tally[p] / v.players.length) * 100 : 0) + '%' } })), h('b', {}, v.tally[p])))),
          h('h3', { class: 'sub-title' }, 'النقاط'),
          L.podium(v.players.map((p) => ({ player: I(p), score: v.scores[p] }))),
          ctx.host ? h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => send({ t: 'again' }) }, 'جولة جديدة') : h('p', { class: 'muted center' }, 'المضيف يبدأ الجولة الجاية'));
      }
      el.replaceChildren(h('div', { class: 'o-game' }, top, secretChip, body, L.online.hostBar(ctx)));
    }
  });
  function main$Sound(el, round) { const key = 'res-' + round; if (el._st.sfx === key) return false; el._st.sfx = key; return true; }
})();
