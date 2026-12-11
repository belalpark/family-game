/* أونلاين: ألغاز الدور — كل جهاز يجيه سؤال على قد عمر صاحبه بنفس الوقت */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const LIMIT = 25000;

  function draw(s, lvl) {
    if (!s.decks[lvl] || !s.decks[lvl].length) s.decks[lvl] = L.shuffle(L.data.quiz[lvl].map((_, i) => i));
    return s.decks[lvl].pop();
  }
  function arm(s, api) {
    const r = s.round;
    api.later(() => { if (s.phase === 'q' && s.round === r) { s.phase = 'reveal'; api.update(); } }, Math.max(0, s.endsAt - Date.now()) + 400);
  }
  function nextRound(s, api) {
    s.round++; s.qs = {}; s.ans = {}; s.phase = 'q';
    s.players.forEach((p) => {
      const lvl = s.info[p].age;
      const i = draw(s, lvl);
      s.qs[p] = { lvl, i, opts: L.shuffle(L.data.quiz[lvl][i].o) };
    });
    s.startAt = Date.now(); s.endsAt = s.startAt + LIMIT;
    arm(s, api);
  }
  const Q = (s, p) => L.data.quiz[s.qs[p].lvl][s.qs[p].i];

  L.online.register({
    id: 'o-quiz', title: 'ألغاز الدور', icon: '🧩', min: 1, max: 12, note: 'الكل يجاوب بنفس الوقت، كل واحد على قد عمره',
    options: [{ key: 'rounds', label: 'عدد الأسئلة لكل واحد', def: 5, choices: [[3, '3'], [5, '5'], [8, '8'], [10, '10']] }],
    create(list, opts, api) {
      const s = { players: list.map((p) => p.pid), info: {}, scores: {}, total: opts.rounds || 5, round: 0, decks: {} };
      list.forEach((p) => { s.info[p.pid] = { name: p.name, avatar: p.avatar, age: p.age }; s.scores[p.pid] = 0; });
      nextRound(s, api);
      return s;
    },
    resume(s, api) { if (s.phase === 'q') arm(s, api); },
    act(s, pid, a, api) {
      if (a.t === 'ans' && s.phase === 'q' && a.r === s.round && s.qs[pid] && !s.ans[pid]) {
        const q = s.qs[pid];
        const ok = q.opts[a.c] === Q(s, pid).o[0];
        const left = Math.max(0, s.endsAt - Date.now());
        const pts = ok ? 10 + Math.round((left / LIMIT) * 5) : 0;
        s.ans[pid] = { c: a.c, ok, pts };
        s.scores[pid] += pts;
        if (s.players.every((p) => s.ans[p])) s.phase = 'reveal';
      } else if (a.t === 'next' && s.phase === 'reveal' && a.r === s.round) {
        if (s.round >= s.total) s.phase = 'end';
        else nextRound(s, api);
      }
    },
    view(s, pid) {
      const v = { phase: s.phase, round: s.round, total: s.total, info: s.info, players: s.players, scores: s.scores, inGame: !!s.qs[pid] };
      if (s.phase === 'q') {
        v.remaining = Math.max(0, s.endsAt - Date.now());
        v.answered = Object.keys(s.ans).length;
        if (v.inGame) { const q = Q(s, pid); v.q = { k: q.k, text: q.q, opts: s.qs[pid].opts, lvl: s.qs[pid].lvl }; v.mine = s.ans[pid] ? { c: s.ans[pid].c } : null; }
      } else if (s.phase === 'reveal') {
        if (v.inGame) { const q = Q(s, pid); v.q = { k: q.k, text: q.q, opts: s.qs[pid].opts, correct: q.o[0], lvl: s.qs[pid].lvl }; v.mine = s.ans[pid] || null; }
        v.rows = s.players.map((p) => ({ p, ok: s.ans[p] ? s.ans[p].ok : false, pts: s.ans[p] ? s.ans[p].pts : 0, none: !s.ans[p] }));
      }
      return v;
    },
    render(el, v, send, ctx) {
      const st = el._st;
      if (st.tick) { clearInterval(st.tick); st.tick = null; }
      const I = (p) => v.info[p];
      const head = h('div', { class: 'o-top' }, h('span', { class: 'tag' }, `سؤال ${v.round} من ${v.total}`), h('span', { class: 'q-score' }, (v.scores[ctx.me] || 0) + ' نقطة'));
      let body;
      if (v.phase === 'q') {
        if (!v.inGame) body = h('p', { class: 'empty' }, `يجاوبون الحين… (${v.answered} من ${v.players.length})`);
        else {
          const key = 'r' + v.round;
          if (st.key !== key) { st.key = key; st.end = Date.now() + v.remaining; if (v.q.lvl === 'small') L.say(v.q.text.replace(/[^؀-ۿ\s0-9+−=؟]/g, '')); }
          const bar = h('div', { class: 'qtimer' }, h('i'));
          const upd = () => { const left = Math.max(0, st.end - Date.now()); bar.firstChild.style.width = (left / LIMIT) * 100 + '%'; bar.classList.toggle('low', left < 6000); };
          upd(); st.tick = setInterval(upd, 200);
          const small = v.q.lvl === 'small';
          const expr = /^[\d\s+−×÷=؟]+$/.test(v.q.text);
          body = h('div', { class: 'quiz' },
            h('div', { class: 'q-meta' }, h('span', { class: 'tag' }, v.q.k), h('span', { class: 'muted' }, `جاوب ${v.answered} من ${v.players.length}`)),
            bar,
            h('h2', { class: 'q-text' + (expr ? ' q-expr' : small ? ' q-text-small' : ''), dir: expr ? 'ltr' : null }, v.q.text),
            h('div', { class: 'q-opts' + (small ? ' q-small' : '') }, v.q.opts.map((o, i) => h('button', {
              type: 'button', class: 'q-opt' + (v.mine && v.mine.c === i ? ' picked' : ''), disabled: v.mine ? true : null,
              onclick: () => { L.sound.click(); send({ t: 'ans', c: i, r: v.round }); }
            }, o))),
            v.mine ? h('p', { class: 'q-fb' }, 'تم! ننتظر الباقين…') : null);
        }
      } else if (v.phase === 'reveal') {
        const key = 'v' + v.round;
        if (st.sfx !== key && v.mine) { st.sfx = key; v.mine.ok ? L.sound.good() : L.sound.bad(); }
        body = h('div', {},
          v.inGame ? h('div', { class: 'quiz' },
            h('h2', { class: 'q-text' }, v.q.text),
            h('div', { class: 'q-opts' + (v.q.lvl === 'small' ? ' q-small' : '') }, v.q.opts.map((o, i) => h('button', {
              type: 'button', disabled: true, class: 'q-opt' + (o === v.q.correct ? ' ok' : v.mine && v.mine.c === i ? ' no' : '')
            }, o))),
            h('p', { class: 'q-fb ' + (v.mine && v.mine.ok ? 'good' : 'bad') }, v.mine ? (v.mine.ok ? `صح عليك! +${v.mine.pts}` : 'قريبة! الجواب: ' + v.q.correct) : 'خلص الوقت! الجواب: ' + v.q.correct)) : null,
          h('ul', { class: 'round-rows' }, v.rows.map((r) => h('li', {}, h('span', {}, I(r.p).avatar + ' ' + I(r.p).name), h('b', { class: r.ok ? 'good' : 'bad' }, r.none ? '⏱' : r.ok ? '+' + r.pts : '✗')))),
          h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => send({ t: 'next', r: v.round }) }, v.round >= v.total ? 'شوف النتيجة' : 'السؤال اللي بعده'));
      } else {
        if (st.sfx !== 'end') { st.sfx = 'end'; L.sound.win(); L.confetti(); }
        const rows = v.players.map((p) => ({ player: I(p), score: v.scores[p] }));
        const top = Math.max(...rows.map((r) => r.score));
        const winners = rows.filter((r) => r.score === top);
        body = h('div', {}, h('div', { class: 'big-msg' }, h('h2', {}, winners.length > 1 ? 'تعادل!' : 'الفائز: ' + winners[0].player.name)), L.podium(rows),
          ctx.host ? h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: ctx.endGame }, 'ارجع للغرفة') : null);
      }
      el.replaceChildren(h('div', { class: 'o-game' }, head, body, v.phase !== 'end' ? L.online.hostBar(ctx) : null));
    }
  });
})();
