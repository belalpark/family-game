/* أونلاين: سباق الحساب — الكل يتسابق بنفس اللحظة، وكل واحد مسائله على قد عمره */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const RACE = 40000, COUNT = 4000;

  function arm(s, api) {
    const id = s.raceId;
    if (s.phase === 'count') api.later(() => { if (s.raceId === id && s.phase === 'count') { s.phase = 'race'; api.update(); } }, Math.max(0, s.startAt - Date.now()));
    if (s.phase !== 'end') api.later(() => { if (s.raceId === id && s.phase !== 'end') { s.phase = 'end'; api.update(); } }, Math.max(0, s.endAt - Date.now()) + 1200);
  }
  function newRace(s, api) {
    s.raceId = (s.raceId || 0) + 1;
    s.phase = 'count';
    s.startAt = Date.now() + COUNT;
    s.endAt = s.startAt + RACE;
    s.players.forEach((p) => (s.scores[p] = 0));
    arm(s, api);
  }

  L.online.register({
    id: 'o-math', title: 'سباق الحساب', icon: '➗', min: 1, max: 12, note: 'سباق مباشر ٤٠ ثانية',
    create(list, opts, api) {
      const s = { players: list.map((p) => p.pid), info: {}, scores: {} };
      list.forEach((p) => { s.info[p.pid] = { name: p.name, avatar: p.avatar, age: p.age }; });
      newRace(s, api);
      return s;
    },
    resume(s, api) { arm(s, api); },
    act(s, pid, a, api) {
      if (a.t === 'score' && a.id === s.raceId && s.players.includes(pid) && Date.now() <= s.endAt + 1500) s.scores[pid] = Math.max(s.scores[pid] || 0, Math.min(200, a.n | 0));
      else if (a.t === 'again' && s.phase === 'end') newRace(s, api);
    },
    view(s, pid) {
      return { phase: s.phase, raceId: s.raceId, toStart: Math.max(0, s.startAt - Date.now()), left: Math.max(0, s.endAt - Date.now()), scores: s.scores, info: s.info, players: s.players, inGame: s.players.includes(pid) };
    },
    render(el, v, send, ctx) {
      const st = el._st;
      const I = (p) => v.info[p];
      const myScore = () => Math.max(v.scores[ctx.me] || 0, st.race === v.raceId ? st.score : 0);
      function board() {
        const max = Math.max(1, ...v.players.map((p) => (p === ctx.me ? myScore() : v.scores[p] || 0)));
        return h('ul', { class: 'race-board' }, v.players.slice().sort((a, b) => (b === ctx.me ? myScore() : v.scores[b]) - (a === ctx.me ? myScore() : v.scores[a])).map((p) => {
          const n = p === ctx.me ? myScore() : v.scores[p] || 0;
          return h('li', { class: p === ctx.me ? 'me' : '' }, h('span', { class: 'rb-name' }, I(p).avatar + ' ' + (p === ctx.me ? 'أنت' : I(p).name)),
            h('span', { class: 'rb-bar' }, h('i', { style: { width: (n / max) * 100 + '%' } })), h('b', {}, n));
        }));
      }
      if (v.phase === 'race' && v.inGame && st.race === v.raceId && st.boardEl) {
        st.boardEl.replaceChildren(board());
        if (st.hostEl) st.hostEl.replaceChildren(L.online.hostBar(ctx) || '');
        return;
      }
      ['tick', 'tick2'].forEach((k) => { if (st[k]) { clearInterval(st[k]); st[k] = null; } });
      let body;
      if (v.phase === 'count') {
        const n = h('div', { class: 'count-big' });
        const end = Date.now() + v.toStart;
        const upd = () => { const s = Math.ceil(Math.max(0, end - Date.now()) / 1000); n.textContent = s > 0 ? s : 'انطلق!'; };
        upd(); st.tick = setInterval(upd, 200);
        body = h('div', { class: 'big-msg' }, h('p', {}, 'استعدوا… المسائل على قد عمر كل واحد'), n);
      } else if (v.phase === 'race' && v.inGame) {
        const prev = st.race === v.raceId ? st.score || 0 : 0;
        st.race = v.raceId; st.score = Math.max(prev, v.scores[ctx.me] || 0);
        const age = I(ctx.me).age;
        const end = Date.now() + v.left;
        const clock = h('span', { class: 'm-clock' });
        const qEl = h('div', { class: 'm-q', dir: 'ltr' });
        const grid = h('div', { class: 'm-opts' });
        const sc = h('span', { class: 'm-score' }, st.score);
        let q = null, lock = false;
        const nextQ = () => {
          q = L.mathMake(age);
          qEl.textContent = q.text + ' = ؟';
          grid.replaceChildren(...q.opts.map((x) => h('button', { class: 'm-opt', type: 'button', onclick: (e) => answer(x, e.currentTarget) }, x)));
        };
        const answer = (x, btn) => {
          if (lock || Date.now() > end) return;
          lock = true;
          if (x === q.ans) { st.score++; sc.textContent = st.score; btn.classList.add('ok'); L.sound.good(); send({ t: 'score', n: st.score, id: v.raceId }); st.boardEl.replaceChildren(board()); setTimeout(() => { lock = false; nextQ(); }, 170); }
          else { btn.classList.add('no'); L.sound.bad(); L.$$('.m-opt', grid).forEach((b) => { if (Number(b.textContent) === q.ans) b.classList.add('ok'); }); setTimeout(() => { lock = false; nextQ(); }, 600); }
        };
        const upd = () => { const s = Math.ceil(Math.max(0, end - Date.now()) / 1000); clock.textContent = '⏱ ' + s; clock.classList.toggle('low', s <= 5); if (s <= 0) { L.$$('.m-opt', grid).forEach((b) => { b.disabled = true; }); } };
        upd(); st.tick = setInterval(upd, 250);
        nextQ();
        st.boardEl = h('div', {}, board());
        body = h('div', { class: 'msprint' }, h('div', { class: 'm-top' }, h('span', { class: 'm-stats' }, clock, h('span', {}, '✓ ', sc))), qEl, grid, st.boardEl);
      } else if (v.phase === 'race') {
        body = h('div', {}, h('p', { class: 'muted center' }, 'السباق شغّال، تقدر تتفرج'), board());
      } else {
        st.boardEl = null;
        if (st.sfx !== 'end' + v.raceId) { st.sfx = 'end' + v.raceId; L.sound.win(); L.confetti(); }
        body = h('div', {}, h('div', { class: 'big-msg' }, h('h2', {}, 'خلص السباق!')),
          L.podium(v.players.map((p) => ({ player: I(p), score: v.scores[p] || 0 })), { unit: 'صح' }),
          h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => send({ t: 'again' }) }, 'سباق ثاني'));
      }
      st.hostEl = h('div', {}, L.online.hostBar(ctx) || '');
      el.replaceChildren(h('div', { class: 'o-game' }, body, st.hostEl));
    }
  });
})();
