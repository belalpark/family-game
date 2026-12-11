/* أونلاين: إكس-أو بين جهازين، والباقين يتفرجون */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const winner = (b) => {
    for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return { who: b[a], line: [a, c, d] };
    return b.every(Boolean) ? { who: 'draw' } : null;
  };

  L.online.register({
    id: 'o-xo', title: 'إكس-أو', icon: '❌', min: 2, max: 12, note: 'أول اثنين يلعبون، والباقين يتفرجون',
    create(list) {
      const s = { p: { X: list[0].pid, O: list[1].pid }, info: {}, b: Array(9).fill(null), turn: 'X', starter: 'X', w: null, score: { X: 0, O: 0, draw: 0 } };
      list.forEach((p) => { s.info[p.pid] = { name: p.name, avatar: p.avatar }; });
      return s;
    },
    act(s, pid, a) {
      if (a.t === 'put' && !s.w && s.p[s.turn] === pid && Number.isInteger(a.i) && a.i >= 0 && a.i < 9 && !s.b[a.i]) {
        s.b[a.i] = s.turn;
        s.w = winner(s.b);
        if (s.w) s.score[s.w.who === 'draw' ? 'draw' : s.w.who]++;
        else s.turn = s.turn === 'X' ? 'O' : 'X';
      } else if (a.t === 'again' && s.w && (pid === s.p.X || pid === s.p.O)) {
        s.starter = s.starter === 'X' ? 'O' : 'X';
        s.b = Array(9).fill(null); s.turn = s.starter; s.w = null;
      } else if (a.t === 'swap' && s.w) {
        const x = s.p.X; s.p.X = s.p.O; s.p.O = x;
        s.score = { X: s.score.O, O: s.score.X, draw: s.score.draw };
      }
    },
    view(s, pid) {
      return { b: s.b, turn: s.turn, w: s.w, score: s.score, p: s.p, info: s.info, you: s.p.X === pid ? 'X' : s.p.O === pid ? 'O' : null };
    },
    render(el, v, send, ctx) {
      const st = el._st;
      const nm = (k) => (v.p[k] === ctx.me ? 'أنت' : (v.info[v.p[k]] || {}).name || '؟');
      const av = (k) => (v.info[v.p[k]] || {}).avatar || '';
      const filled = v.b.filter(Boolean).length;
      const key = filled + (v.w ? 'w' : '');
      if (st.k !== key) {
        if (filled) L.sound.tone(filled % 2 ? 520 : 390, 0.12, 'triangle', 0.15);
        if (v.w && v.w.who !== 'draw') { if (v.w.who === v.you) { L.sound.win(); L.confetti(); } else if (v.you) L.sound.bad(); }
        st.k = key;
      }
      const status = v.w
        ? v.w.who === 'draw' ? 'تعادل!' : v.w.who === v.you ? 'فزت! 🎉' : `فاز ${av(v.w.who)} ${nm(v.w.who)}`
        : v.you === v.turn ? 'دورك!' : `دور ${av(v.turn)} ${nm(v.turn)}`;
      el.replaceChildren(h('div', { class: 'o-game xo' },
        h('div', { class: 'xo-score' },
          h('span', { class: 'xs-x' }, `X ${av('X')} ${nm('X')}: ${v.score.X}`),
          h('span', {}, 'تعادل: ' + v.score.draw),
          h('span', { class: 'xs-o' }, `O ${av('O')} ${nm('O')}: ${v.score.O}`)),
        h('p', { class: 'xo-status', role: 'status' }, status),
        !v.you ? h('p', { class: 'muted center' }, 'أنت تتفرج على هالجولة') : null,
        h('div', { class: 'xo-board', dir: 'ltr' }, v.b.map((c, i) => h('button', {
          type: 'button', class: 'xo-cell' + (c ? ' v-' + c : '') + (v.w && v.w.line && v.w.line.includes(i) ? ' win' : ''),
          disabled: c || v.w || v.you !== v.turn ? true : null, 'aria-label': 'خانة ' + (i + 1),
          onclick: () => send({ t: 'put', i })
        }, c || ''))),
        v.w && v.you ? h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-primary', type: 'button', onclick: () => send({ t: 'again' }) }, 'جولة جديدة'), h('button', { class: 'btn', type: 'button', onclick: () => send({ t: 'swap' }) }, 'بدّلوا X و O')) : null,
        L.online.hostBar(ctx)));
    }
  });
})();
