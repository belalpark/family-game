/* أونلاين: أونو — كل جهاز يشوف أوراقه فقط، والمقاعد الفاضية للاعبين آليين */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const COLORS = ['r', 'y', 'g', 'b'];
  const CNAME = { r: 'أحمر', y: 'أصفر', g: 'أخضر', b: 'أزرق', w: 'جوكر' };
  const SYM = { skip: '⊘', rev: '⇄', '+2': '+2', wild: '', '+4': '+4' };
  const VNAME = { skip: 'تخطّي', rev: 'عكس', '+2': 'اسحب ٢', wild: 'غيّر اللون', '+4': 'اسحب ٤' };
  const BOTS = [{ name: 'روبو', avatar: '🤖' }, { name: 'ذكي', avatar: '👾' }, { name: 'نبيه', avatar: '🦾' }];
  const label = (cd) => (cd.c === 'w' ? VNAME[cd.v] : CNAME[cd.c] + ' ' + (VNAME[cd.v] || cd.v));

  function deck() {
    const d = []; let id = 0;
    for (const c of COLORS) {
      d.push({ id: id++, c, v: '0' });
      for (let n = 1; n <= 9; n++) for (let k = 0; k < 2; k++) d.push({ id: id++, c, v: String(n) });
      for (const v of ['skip', 'rev', '+2']) for (let k = 0; k < 2; k++) d.push({ id: id++, c, v });
    }
    for (let k = 0; k < 4; k++) { d.push({ id: id++, c: 'w', v: 'wild' }); d.push({ id: id++, c: 'w', v: '+4' }); }
    return L.shuffle(d);
  }
  const top = (s) => s.discard[s.discard.length - 1];
  const canPlay = (s, cd) => cd.c === 'w' || cd.c === s.color || cd.v === top(s).v;
  const nextIdx = (s, from, steps = 1) => { const n = s.seats.length; return ((from + s.dir * steps) % n + n) % n; };
  const who = (s, i) => s.seats[i].name;

  function deal(s) {
    const d = deck();
    s.seats.forEach((p) => { p.hand = d.splice(0, 7); });
    const first = d.findIndex((c) => /^\d$/.test(c.v));
    const t = d.splice(first, 1)[0];
    Object.assign(s, { deck: d, discard: [t], color: t.c, dir: 1, drawn: null, uno: {}, over: null });
    s.turn = s.startSeat % s.seats.length;
    s.msg = `بدأنا! الدور على ${who(s, s.turn)}`;
  }
  function drawN(s, i, n) {
    for (let k = 0; k < n; k++) {
      if (!s.deck.length) { const t = s.discard.pop(); s.deck = L.shuffle(s.discard); s.discard = [t]; if (!s.deck.length) break; }
      s.seats[i].hand.push(s.deck.pop());
    }
  }
  const auto = (p) => p.bot || p.away;
  function schedule(s, api) {
    const p = s.seats[s.turn];
    if (s.over == null && auto(p)) {
      const t = s.turn;
      api.later(() => { if (s.turn === t && auto(s.seats[t])) { botTurn(s, api); api.update(); } }, p.bot ? 1100 : 2500);
    }
  }
  function advance(s, i, steps, api) { s.turn = nextIdx(s, i, steps); s.drawn = null; schedule(s, api); }
  function play(s, i, cd, chosen, api) {
    const p = s.seats[i];
    p.hand.splice(p.hand.findIndex((x) => x.id === cd.id), 1);
    s.discard.push(cd);
    s.color = cd.c === 'w' ? chosen : cd.c;
    s.drawn = null;
    s.msg = `${p.name} لعب ${label(cd)}` + (cd.c === 'w' ? ` واختار ${CNAME[s.color]}` : '');
    if (!p.hand.length) { s.over = i; s.wins[i] = (s.wins[i] || 0) + 1; s.msg = `${p.avatar} ${p.name} خلّص أوراقه وفاز!`; return; }
    if (p.hand.length === 1) {
      if (auto(p) || s.uno[i]) s.msg += ' وقال أونو!';
      else { drawN(s, i, 2); s.msg += '، ونسي يقول أونو فسحب ورقتين'; }
    }
    s.uno[i] = false;
    let steps = 1;
    const n = s.seats.length;
    if (cd.v === 'skip') { steps = 2; s.msg += ` وتخطّى ${who(s, nextIdx(s, i))}`; }
    else if (cd.v === 'rev') { s.dir *= -1; if (n === 2) steps = 2; s.msg += '، وانعكس الدور'; }
    else if (cd.v === '+2' || cd.v === '+4') { const vct = nextIdx(s, i); drawN(s, vct, cd.v === '+2' ? 2 : 4); s.msg += `، و${who(s, vct)} سحب ${cd.v === '+2' ? 'ورقتين' : '٤ أوراق'}`; steps = 2; }
    advance(s, i, steps, api);
  }
  function bestColor(hand) {
    const cnt = { r: 0, y: 0, g: 0, b: 0 };
    hand.forEach((c) => { if (c.c !== 'w') cnt[c.c]++; });
    const b = Object.entries(cnt).sort((a, z) => z[1] - a[1])[0];
    return b[1] ? b[0] : L.pick(COLORS);
  }
  function botTurn(s, api) {
    if (s.over != null) return;
    const i = s.turn, p = s.seats[i];
    if (!auto(p)) return;
    const playable = p.hand.filter((c) => canPlay(s, c));
    const danger = s.seats[nextIdx(s, i)].hand.length <= 2;
    const score = (c) => {
      let v = c.v === '+4' ? (danger ? 90 : -40) : c.v === 'wild' ? (danger ? 10 : -30) : ['+2', 'skip', 'rev'].includes(c.v) ? (danger ? 70 : 20) : Number(c.v);
      if (c.c === s.color) v += 4;
      return v + p.hand.filter((x) => x.c === c.c).length + Math.random() * 2;
    };
    if (playable.length) {
      playable.sort((a, b) => score(b) - score(a));
      const cd = playable[0];
      return play(s, i, cd, cd.c === 'w' ? bestColor(p.hand.filter((x) => x !== cd)) : null, api);
    }
    drawN(s, i, 1);
    const got = p.hand[p.hand.length - 1];
    if (got && canPlay(s, got)) return play(s, i, got, got.c === 'w' ? bestColor(p.hand.filter((x) => x !== got)) : null, api);
    s.msg = `${p.name} سحب ورقة ومرّر`;
    advance(s, i, 1, api);
  }

  L.online.register({
    id: 'o-uno', title: 'أونو', icon: '🃏', min: 1, max: 4, note: 'حتى ٤ لاعبين، والباقي آليين',
    options: [{ key: 'seats', label: 'عدد المقاعد (الفاضية يكملها لاعب آلي)', def: 4, choices: [[0, 'بدون آليين'], [3, '٣ مقاعد'], [4, '٤ مقاعد']] }],
    create(list, opts, api) {
      const seats = list.map((p) => ({ pid: p.pid, bot: false, name: p.name, avatar: p.avatar, hand: [] }));
      const want = Math.max(2, opts.seats || seats.length);
      let b = 0;
      while (seats.length < want && b < BOTS.length) seats.push(Object.assign({ pid: null, bot: true, hand: [] }, BOTS[b++]));
      const s = { seats, wins: {}, startSeat: 0 };
      deal(s);
      schedule(s, api);
      return s;
    },
    resume(s, api) { schedule(s, api); },
    presence(s, online, api) {
      let changed = false;
      s.seats.forEach((p) => { if (!p.bot) { const away = !online.includes(p.pid); if (!!p.away !== away) { p.away = away; changed = true; } } });
      if (changed) schedule(s, api);
    },
    act(s, pid, a, api) {
      const i = s.seats.findIndex((p) => p.pid === pid);
      if (a.t === 'again' && s.over != null) { s.startSeat++; deal(s); schedule(s, api); return; }
      if (i < 0 || s.over != null || s.turn !== i) return;
      const me = s.seats[i];
      if (a.t === 'play') {
        const cd = me.hand.find((c) => c.id === a.id);
        if (!cd || !canPlay(s, cd) || (s.drawn != null && s.drawn !== cd.id)) return;
        if (cd.c === 'w' && !COLORS.includes(a.color)) return;
        play(s, i, cd, a.color, api);
      } else if (a.t === 'draw' && s.drawn == null) {
        drawN(s, i, 1);
        const got = me.hand[me.hand.length - 1];
        if (got && canPlay(s, got)) { s.drawn = got.id; s.msg = `${me.name} سحب ورقة`; }
        else { s.msg = `${me.name} سحب ورقة ومرّر`; advance(s, i, 1, api); }
      } else if (a.t === 'pass' && s.drawn != null) { s.msg = `${me.name} مرّر`; advance(s, i, 1, api); }
      else if (a.t === 'uno' && me.hand.length === 2) s.uno[i] = true;
    },
    view(s, pid) {
      const mine = s.seats.findIndex((p) => p.pid === pid);
      const order = 'rygbw';
      const v = {
        seats: s.seats.map((p, i) => ({ name: p.name, avatar: p.avatar, bot: p.bot, away: !!p.away, n: p.hand.length, me: i === mine, wins: s.wins[i] || 0 })),
        turn: s.turn, dir: s.dir, color: s.color, top: top(s), msg: s.msg, over: s.over, mine
      };
      if (mine >= 0) {
        const me = s.seats[mine];
        v.hand = me.hand.slice().sort((a, b) => order.indexOf(a.c) - order.indexOf(b.c) || String(a.v).localeCompare(String(b.v)));
        const myTurn = s.turn === mine && s.over == null;
        v.myTurn = myTurn;
        v.playable = myTurn ? me.hand.filter((c) => canPlay(s, c) && (s.drawn == null || s.drawn === c.id)).map((c) => c.id) : [];
        v.drawn = s.drawn; v.canUno = myTurn && me.hand.length === 2 && !s.uno[mine]; v.unoOn = !!s.uno[mine];
      }
      return v;
    },
    render(el, v, send, ctx) {
      const st = el._st;
      const cardEl = (cd, opts = {}) => {
        const sym = SYM[cd.v] !== undefined ? SYM[cd.v] : cd.v;
        return h(opts.tag || 'div', Object.assign({ class: 'ucard c-' + cd.c + (cd.c === 'w' ? ' wild' : '') + (opts.cls ? ' ' + opts.cls : ''), 'aria-label': label(cd) }, opts.attrs || {}),
          h('span', { class: 'u-c u-c1', 'aria-hidden': 'true' }, sym), h('span', { class: 'u-mid', 'aria-hidden': 'true' }, h('b', {}, sym || '')), h('span', { class: 'u-c u-c2', 'aria-hidden': 'true' }, sym));
      };
      const key = v.msg + '|' + v.top.id;
      if (st.k !== key) { st.k = key; L.sound.card(); if (v.myTurn && !st.wasMy) L.sound.tone(880, 0.1, 'sine', 0.12); }
      st.wasMy = v.myTurn;
      if (v.over != null && st.sfx !== 'o' + v.top.id) { st.sfx = 'o' + v.top.id; if (v.seats[v.over].me) { L.sound.win(); L.confetti(); } else L.sound.bad(); }

      const opps = h('div', { class: 'u-opps' }, v.seats.map((p, i) => p.me ? null : h('div', { class: 'u-opp' + (v.turn === i && v.over == null ? ' active' : '') },
        h('span', { class: 'u-opp-av' }, p.avatar), h('span', { class: 'u-opp-name' }, p.name + (p.bot ? ' 🤖' : p.away ? ' (غير متصل)' : '')),
        h('span', { class: 'u-backs' }, Array.from({ length: Math.min(p.n, 10) }, () => h('i'))), h('b', { class: 'u-count' }, p.n),
        p.n === 1 ? h('span', { class: 'u-flag' }, 'أونو!') : null)));
      const table = h('div', { class: 'u-table', style: { '--cur': 'var(--u-' + v.color + ')' } },
        h('button', { class: 'u-deck', type: 'button', disabled: !v.myTurn || v.drawn != null ? true : null, onclick: () => send({ t: 'draw' }) }, h('span', { class: 'u-back' }), h('small', {}, 'اسحب')),
        h('div', { class: 'u-pile' }, cardEl(v.top, { cls: 'big' })),
        h('div', { class: 'u-state' }, h('span', { class: 'u-dot' }), h('small', {}, CNAME[v.color]), h('span', { class: 'u-dir' }, v.dir === 1 ? '↻' : '↺')));
      const pickColor = (cd) => L.modal({ title: 'اختر اللون', dismissible: false, actions: [],
        body: h('div', { class: 'u-colors' }, COLORS.map((c) => h('button', { class: 'u-color c-' + c, type: 'button', onclick: (e) => { const w = e.currentTarget.closest('.modal-wrap'); if (w) w.remove(); send({ t: 'play', id: cd.id, color: c }); } }, CNAME[c]))) });
      let mineEl = null;
      if (v.mine >= 0) {
        const hand = h('div', { class: 'u-hand' + (v.myTurn ? ' my-turn' : '') }, v.hand.map((cd) => {
          const ok = v.playable.includes(cd.id);
          return cardEl(cd, { tag: 'button', cls: ok ? 'can' : v.myTurn ? 'cant' : '', attrs: { type: 'button', onclick: () => {
            if (!v.myTurn) return L.toast('مو دورك للحين');
            if (!ok) { L.sound.bad(); return L.toast(v.drawn != null ? 'تقدر تلعب الورقة اللي سحبتها أو تمرّر' : 'هذي ما تنفع. لازم نفس اللون أو نفس الرقم.'); }
            if (cd.c === 'w') pickColor(cd); else send({ t: 'play', id: cd.id });
          } } });
        }));
        mineEl = h('div', {},
          h('div', { class: 'u-controls' }, h('span', { class: 'u-mine' }, v.myTurn ? 'دورك!' : 'أوراقك: ' + v.hand.length),
            v.drawn != null && v.myTurn ? h('button', { class: 'btn', type: 'button', onclick: () => send({ t: 'pass' }) }, 'مرّر') : null,
            h('button', { class: 'btn u-uno' + (v.unoOn ? ' on' : ''), type: 'button', disabled: !v.canUno ? true : null, onclick: () => { L.sound.good(); send({ t: 'uno' }); } }, v.unoOn ? 'قلت أونو ✓' : 'أونو!')),
          hand);
      } else mineEl = h('p', { class: 'muted center' }, 'أنت تتفرج على هالجولة');
      const overEl = v.over != null ? h('div', { class: 'big-msg' }, h('h2', {}, v.seats[v.over].me ? 'فزت! 🏆' : v.seats[v.over].avatar + ' ' + v.seats[v.over].name + ' فاز'),
        h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => send({ t: 'again' }) }, 'جولة جديدة')) : null;
      el.replaceChildren(h('div', { class: 'o-game uno' }, opps, table, h('p', { class: 'u-msg', role: 'status' }, v.msg), overEl, mineEl, L.online.hostBar(ctx)));
    }
  });
})();
