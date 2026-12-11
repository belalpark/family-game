/* أونلاين: جاكارو — ٤ مقاعد في فريقين، والمقاعد الفاضية لاعبين آليين */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const N = 17, T = 64;
  const PER = [];
  for (let i = 0; i < 16; i++) PER.push([16 - i, 0]);
  for (let i = 0; i < 16; i++) PER.push([0, i]);
  for (let i = 0; i < 16; i++) PER.push([i, 16]);
  for (let i = 0; i < 16; i++) PER.push([16, 16 - i]);
  const rot = ([r, c]) => [c, 16 - r];
  const rotK = (rc, k) => { let x = rc; for (let i = 0; i < k; i++) x = rot(x); return x; };
  const START = [56, 8, 24, 40];
  const HOME = [0, 1, 2, 3].map((k) => [[15, 9], [14, 9], [13, 9], [12, 9]].map((rc) => rotK(rc, k)));
  const BASE = [0, 1, 2, 3].map((k) => [[14, 5], [14, 6], [13, 5], [13, 6]].map((rc) => rotK(rc, k)));
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['♠', '♥', '♦', '♣'];
  const STEPS = { A: [1, 11], K: [13], Q: [12], '2': [2], '3': [3], '5': [5], '6': [6], '7': [7], '8': [8], '9': [9], '10': [10] };
  const HINT = { A: 'خروج أو ١ أو ١١', K: 'خروج أو ١٣', Q: '١٢ خطوة', J: 'تبديل', '4': '٤ للخلف' };
  const hint = (r) => HINT[r] || r + ' خطوات';
  const RANK_VAL = { A: 9, K: 8, J: 7, '4': 6, Q: 5, '10': 4, '7': 4, '5': 3, '6': 2, '8': 2, '9': 2, '3': 1, '2': 1 };
  const BOTS = [{ name: 'روبو', avatar: '🤖' }, { name: 'ذكي', avatar: '👾' }, { name: 'سند', avatar: '🦊' }, { name: 'نبيه', avatar: '🦾' }];

  /* ---------- المنطق (على جهاز المضيف) ---------- */
  const cellOf = (i, p) => (START[i] + p) % T;
  function occupant(s, abs) {
    for (let i = 0; i < 4; i++) for (let m = 0; m < s.M; m++) {
      const p = s.mb[i][m];
      if (p >= 0 && p < T && cellOf(i, p) === abs) return { i, m, p };
    }
    return null;
  }
  const allHome = (s, i) => s.mb[i].every((p) => p >= T);
  const ctrl = (s, i) => (allHome(s, i) ? (i + 2) % 4 : i);
  const teamDone = (s, t) => allHome(s, t) && allHome(s, t + 2);
  function tryMove(s, o, m, n) {
    const p = s.mb[o][m], np = p + n;
    if (p < 0 || np > T + 3) return null;
    for (let q = p + 1; q <= np; q++) {
      if (q < T) { const occ = occupant(s, cellOf(o, q)); if (occ && (occ.p === 0 || (q === np && occ.i === o))) return null; }
      else if (s.mb[o].some((x, k) => k !== m && x === q)) return null;
    }
    return np;
  }
  function tryBack(s, o, m) {
    const p = s.mb[o][m];
    if (p < 0 || p >= T) return null;
    for (let k = 1; k <= 4; k++) {
      const occ = occupant(s, cellOf(o, ((p - k) % T + T) % T));
      if (occ && (occ.p === 0 || (k === 4 && occ.i === o))) return null;
    }
    return ((p - 4) % T + T) % T;
  }
  const victimAt = (s, o, abs) => { const occ = occupant(s, abs); return occ && occ.i !== o ? occ : null; };
  function actionsFor(s, i, card) {
    const o = ctrl(s, i), acts = [], r = card.r;
    if (r === 'A' || r === 'K') {
      const m = s.mb[o].findIndex((p) => p < 0);
      const own = occupant(s, START[o]);
      if (m >= 0 && !(own && own.i === o)) acts.push({ type: 'exit', o, m, victim: victimAt(s, o, START[o]) });
    }
    for (let m = 0; m < s.M; m++) {
      const p = s.mb[o][m];
      if (p < 0) continue;
      for (const n of STEPS[r] || []) { const to = tryMove(s, o, m, n); if (to !== null) acts.push({ type: 'move', o, m, n, from: p, to, victim: to < T ? victimAt(s, o, cellOf(o, to)) : null }); }
      if (r === '4') { const to = tryBack(s, o, m); if (to !== null) acts.push({ type: 'move', o, m, n: -4, from: p, to, victim: victimAt(s, o, cellOf(o, to)) }); }
    }
    if (r === 'J') {
      for (let m = 0; m < s.M; m++) {
        const p = s.mb[o][m];
        if (p < 0 || p >= T) continue;
        for (let j = 0; j < 4; j++) if (j !== o) for (let m2 = 0; m2 < s.M; m2++) { const p2 = s.mb[j][m2]; if (p2 > 0 && p2 < T) acts.push({ type: 'swap', o, m, j, m2 }); }
      }
    }
    return acts;
  }
  function apply(s, i, card, a) {
    const o = a.o, nm = s.seats[i].name, note = o !== i ? ' (كرة الشريك)' : '';
    let hit = '';
    const kill = (v) => { if (v) { s.mb[v.i][v.m] = -1; hit = ` وضرب كرة ${s.seats[v.i].avatar}`; } };
    if (a.type === 'exit') { kill(victimAt(s, o, START[o])); s.mb[o][a.m] = 0; s.msg = `${nm} طلّع كرة${note}${hit}`; }
    else if (a.type === 'move') {
      if (a.to < T) kill(victimAt(s, o, cellOf(o, a.to)));
      s.mb[o][a.m] = a.to;
      s.msg = `${nm} مشى ${a.n > 0 ? a.n : '٤ للخلف'}${note}${hit}` + (a.to >= T ? ' ودخل البيت 🏠' : '');
    } else {
      const pa = s.mb[o][a.m], pb = s.mb[a.j][a.m2];
      const absA = cellOf(o, pa), absB = cellOf(a.j, pb);
      s.mb[o][a.m] = (absB - START[o] + T) % T;
      s.mb[a.j][a.m2] = (absA - START[a.j] + T) % T;
      s.msg = `${nm} بدّل مكان كرته مع ${s.seats[a.j].avatar}${note}`;
    }
    s.hands[i].splice(s.hands[i].findIndex((c) => c.id === card.id), 1);
    s.last = card; s.lastHit = hit ? s.lastHit + 1 : s.lastHit;
  }
  function scoreAction(s, a, i) {
    const mate = (i + 2) % 4, enemy = (j) => j !== i && j !== mate;
    let v = 0;
    if (a.type === 'exit') { v = 55 + (s.mb[a.o].some((p) => p >= 0 && p < T) ? 0 : 25); if (a.victim) v += enemy(a.victim.i) ? 60 + a.victim.p : -140; }
    else if (a.type === 'move') {
      v = a.to - a.from;
      if (a.to >= T) v += 120 + (a.to - T) * 5;
      if (a.victim) v += enemy(a.victim.i) ? 70 + a.victim.p : -140;
      if (a.n === -4 && a.to > a.from) v += 30;
      if (a.to < T) {
        outer: for (let j = 0; j < 4; j++) {
          if (!enemy(j)) continue;
          for (const p of s.mb[j]) { if (p < 0 || p >= T) continue; const d = ((cellOf(a.o, a.to) - cellOf(j, p)) % T + T) % T; if (d >= 1 && d <= 13) { v -= 6; break outer; } }
        }
      }
    } else {
      const pa = s.mb[a.o][a.m], pb = s.mb[a.j][a.m2];
      const newA = (cellOf(a.j, pb) - START[a.o] + T) % T, newB = (cellOf(a.o, pa) - START[a.j] + T) % T;
      v = newA - pa + (enemy(a.j) ? (pb - newB) * 0.6 : (newB - pb) * 0.6) - 8;
    }
    return v + Math.random() * 3;
  }
  function dealRound(s) {
    if (s.deck.length < 16) { let id = (s.cid || 0); s.deck = L.shuffle(SUITS.flatMap((su) => RANKS.map((r) => ({ id: id++, r, su })))); s.cid = id; }
    for (let i = 0; i < 4; i++) s.hands[i] = s.deck.splice(0, 4);
    s.round++;
  }
  const auto = (p) => p.bot || p.away;
  function arm(s, api) {
    const p = s.seats[s.turn], t = s.turn, r = s.round;
    if (s.over == null && auto(p)) api.later(() => { if (s.turn === t && s.round === r && auto(s.seats[t])) { bot(s, api); api.update(); } }, p.bot ? 1100 : 2500);
  }
  function beginTurn(s, api) {
    if (s.over != null) return;
    if (s.hands.every((x) => !x.length)) dealRound(s);
    arm(s, api);
  }
  function endTurn(s, api) {
    for (let t = 0; t < 2; t++) if (teamDone(s, t)) { s.over = t; s.wins[t] = (s.wins[t] || 0) + 1; s.msg = (t === 0 ? 'فريق ' + s.seats[0].name + ' و' + s.seats[2].name : 'فريق ' + s.seats[1].name + ' و' + s.seats[3].name) + ' فاز!'; return; }
    s.turn = (s.turn + 1) % 4;
    beginTurn(s, api);
  }
  function bot(s, api) {
    if (s.over != null || !auto(s.seats[s.turn])) return;
    const i = s.turn;
    let best = null, bs = -Infinity, bc = null;
    for (const c of s.hands[i]) for (const a of actionsFor(s, i, c)) { const v = scoreAction(s, a, i); if (v > bs) { bs = v; best = a; bc = c; } }
    if (!best) {
      const burn = s.hands[i].slice().sort((a, b) => RANK_VAL[a.r] - RANK_VAL[b.r])[0];
      s.hands[i].splice(s.hands[i].indexOf(burn), 1); s.last = burn; s.msg = `${s.seats[i].name} ما عنده حركة وحرق ورقة`;
    } else apply(s, i, bc, best);
    endTurn(s, api);
  }
  function newGame(s, api) {
    s.mb = [0, 1, 2, 3].map(() => Array(s.M).fill(-1));
    s.hands = [[], [], [], []]; s.deck = []; s.round = 0; s.over = null; s.last = null; s.lastHit = 0;
    s.turn = (s.startSeat || 0) % 4; s.startSeat = (s.startSeat || 0) + 1;
    dealRound(s);
    s.msg = 'وزّعنا الورق. الدور على ' + s.seats[s.turn].name;
    beginTurn(s, api);
  }
  function label(s, a, viewer) {
    const ball = (a.o === viewer ? 'الكرة ' : 'كرة ' + s.seats[a.o].name + ' ') + (a.m + 1);
    if (a.type === 'exit') return (a.o === viewer ? 'طلّع كرة جديدة' : 'طلّع كرة لـ' + s.seats[a.o].name) + (a.victim ? ' 💥 تضرب ' + s.seats[a.victim.i].avatar : '');
    if (a.type === 'move') return `${ball}: ${a.n > 0 ? a.n + ' للأمام' : '٤ للخلف'}` + (a.to >= T ? ' 🏠 تدخل البيت' : '') + (a.victim ? ' 💥 تضرب ' + s.seats[a.victim.i].avatar : '');
    return `${s.seats[a.j].avatar} كرة ${a.m2 + 1}`;
  }

  L.online.register({
    id: 'o-jakaroo', title: 'جاكارو', icon: '🎯', min: 2, max: 4, note: 'فريقين، والمقاعد الفاضية آليين',
    options: [
      { key: 'M', label: 'طول اللعبة', def: 2, choices: [[2, 'سريعة: كرتين'], [4, 'كاملة: ٤ كرات']] },
      { key: 'seat', label: 'توزيع الفرق', def: 'order', choices: [['order', 'حسب الدخول'], ['random', 'عشوائي']] }
    ],
    create(list, opts, api) {
      const humans = opts.seat === 'random' ? L.shuffle(list) : list.slice();
      const seats = humans.slice(0, 4).map((p) => ({ pid: p.pid, bot: false, name: p.name, avatar: p.avatar }));
      let b = 0;
      while (seats.length < 4) seats.push(Object.assign({ pid: null, bot: true }, BOTS[b++]));
      const s = { M: opts.M === 4 ? 4 : 2, seats, wins: {}, startSeat: 0 };
      newGame(s, api);
      return s;
    },
    resume(s, api) { arm(s, api); },
    presence(s, online, api) {
      let changed = false;
      s.seats.forEach((p) => { if (!p.bot) { const away = !online.includes(p.pid); if (!!p.away !== away) { p.away = away; changed = true; } } });
      if (changed) arm(s, api);
    },
    act(s, pid, a, api) {
      if (a.t === 'again' && s.over != null) return newGame(s, api);
      const i = s.seats.findIndex((p) => p.pid === pid);
      if (i < 0 || s.over != null || s.turn !== i) return;
      const card = s.hands[i].find((c) => c.id === a.card);
      if (!card) return;
      const all = s.hands[i].flatMap((c) => actionsFor(s, i, c));
      if (a.t === 'burn') {
        if (all.length) return;
        s.hands[i].splice(s.hands[i].indexOf(card), 1); s.last = card; s.msg = `${s.seats[i].name} ما عنده حركة وحرق ورقة`;
        return endTurn(s, api);
      }
      if (a.t === 'play') {
        const acts = actionsFor(s, i, card);
        const act = acts[a.ai];
        if (!act) return;
        apply(s, i, card, act);
        endTurn(s, api);
      }
    },
    view(s, pid) {
      const mine = s.seats.findIndex((p) => p.pid === pid);
      const v = {
        M: s.M, mb: s.mb, turn: s.turn, round: s.round, last: s.last, msg: s.msg, over: s.over, wins: s.wins, mine, hit: s.lastHit,
        seats: s.seats.map((p, i) => ({ name: p.name, avatar: p.avatar, bot: p.bot, away: !!p.away, home: s.mb[i].filter((x) => x >= T).length, n: s.hands[i].length }))
      };
      if (mine >= 0) {
        v.hand = s.hands[mine].map((c) => ({ id: c.id, r: c.r, su: c.su }));
        v.myTurn = s.turn === mine && s.over == null;
        v.partner = ctrl(s, mine) !== mine;
        if (v.myTurn) {
          v.acts = {};
          let any = false;
          for (const c of s.hands[mine]) {
            v.acts[c.id] = actionsFor(s, mine, c).map((a, ai) => ({ ai, type: a.type, m: a.m, o: a.o, label: label(s, a, mine), hit: !!a.victim, home: a.type === 'move' && a.to >= T, own: (a.o === mine ? 'الكرة ' : 'كرة ' + s.seats[a.o].name + ' ') + (a.m + 1) }));
            if (v.acts[c.id].length) any = true;
          }
          v.noMoves = !any;
        }
      }
      return v;
    },
    render(el, v, send, ctx) {
      const st = el._st;
      const pct = (x) => (x * 100) / N + '%';
      const place = (e, [r, c]) => { e.style.left = pct(c); e.style.top = pct(r); };
      if (!st.ui || st.M !== v.M || !el.contains(st.ui.root)) {
        const board = h('div', { class: 'jk-board', dir: 'ltr', role: 'img', 'aria-label': 'لوح جاكارو' });
        PER.forEach((rc, idx) => {
          const owner = START.indexOf(idx), entry = START.map((x) => (x + T - 1) % T).indexOf(idx);
          const c = h('div', { class: 'jk-cell' + (owner >= 0 ? ' start s' + owner : '') + (entry >= 0 ? ' entry e' + entry + ' s' + entry : '') }); place(c, rc); board.append(c);
        });
        for (let i = 0; i < 4; i++) {
          HOME[i].forEach((rc) => { const c = h('div', { class: 'jk-cell home s' + i }); place(c, rc); board.append(c); });
          BASE[i].slice(0, v.M).forEach((rc) => { const c = h('div', { class: 'jk-cell base s' + i }); place(c, rc); board.append(c); });
        }
        const center = h('div', { class: 'jk-center' });
        board.append(center);
        const marbles = {};
        for (let i = 0; i < 4; i++) for (let m = 0; m < v.M; m++) { const e = h('div', { class: 'jk-m s' + i }, h('span', {}, m + 1)); marbles[i + '-' + m] = e; board.append(e); }
        const ui = { seats: h('div'), msg: h('p', { class: 'u-msg', role: 'status' }), panel: h('div', { class: 'jk-panel' }), hand: h('div', { class: 'jk-hand-wrap' }), host: h('div'), board, center, marbles };
        ui.root = h('div', { class: 'o-game jk' }, ui.seats, h('div', { class: 'jk-board-wrap' }, board), ui.msg, ui.panel, ui.hand, ui.host);
        el.replaceChildren(ui.root);
        st.ui = ui; st.M = v.M; st.sel = null; st.swap = null;
      }
      const ui = st.ui;
      const posRC = (i, m) => { const p = v.mb[i][m]; return p < 0 ? BASE[i][m] : p >= T ? HOME[i][p - T] : PER[cellOf(i, p)]; };
      if (st.turnSeen !== v.turn + '|' + v.msg) {
        if (st.turnSeen) L.sound.card();
        if (v.hit !== st.hit && st.hit != null) L.sound.bad();
        if (v.myTurn && (!st.turnSeen || !st.wasMy)) L.sound.tone(880, 0.1, 'sine', 0.12);
        st.turnSeen = v.turn + '|' + v.msg; st.hit = v.hit; st.sel = null; st.swap = null;
      }
      st.wasMy = v.myTurn;
      if (v.over != null && st.sfx !== 'o' + v.round + v.msg) { st.sfx = 'o' + v.round + v.msg; const myTeam = v.mine >= 0 ? v.mine % 2 : -1; if (myTeam === v.over) { L.sound.win(); L.confetti(); } else L.sound.bad(); }

      const selActs = v.myTurn && st.sel != null && v.acts ? v.acts[st.sel] || [] : [];
      const hl = new Set();
      selActs.forEach((a) => { if (a.type === 'swap') { if (st.swap == null) hl.add(a.o + '-' + a.m); } else hl.add(a.o + '-' + a.m); });
      for (let i = 0; i < 4; i++) for (let m = 0; m < v.M; m++) {
        const e = ui.marbles[i + '-' + m];
        place(e, posRC(i, m));
        e.classList.toggle('hl', hl.has(i + '-' + m));
        e.classList.toggle('done', v.mb[i][m] >= T);
      }
      const cardEl = (c, extra = {}) => h(extra.tag || 'div', Object.assign({ class: 'pc' + (c.su === '♥' || c.su === '♦' ? ' red' : '') + (extra.cls ? ' ' + extra.cls : '') }, extra.attrs || {}),
        h('span', { class: 'pc-r' }, c.r), h('span', { class: 'pc-s' }, c.su), extra.hint ? h('small', { class: 'pc-h' }, hint(c.r)) : null);
      ui.center.replaceChildren(v.last ? cardEl(v.last, { cls: 'pc-center' }) : h('div', { class: 'pc pc-center back' }), h('div', { class: 'jk-turn s' + v.turn }, v.seats[v.turn].avatar));
      ui.seats.replaceChildren(h('div', { class: 'jk-seats' }, v.seats.map((p, i) => h('div', { class: 'jk-seat s' + i + (v.turn === i && v.over == null ? ' on' : '') + (i === v.mine ? ' me' : '') },
        h('span', {}, p.avatar), h('b', {}, i === v.mine ? 'أنت' : p.name), h('small', {}, p.away ? 'غير متصل' : i % 2 === 0 ? 'فريق ١' : 'فريق ٢'), h('small', {}, p.home + '/' + v.M + ' 🏠')))));
      ui.msg.textContent = v.msg;

      let panel;
      if (v.over != null) panel = h('div', { class: 'big-msg' }, h('h2', {}, v.mine >= 0 && v.mine % 2 === v.over ? 'فاز فريقك! 🏆' : v.msg), h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => send({ t: 'again' }) }, 'لعبة جديدة'));
      else if (v.mine < 0) panel = h('p', { class: 'muted center' }, 'أنت تتفرج على هاللعبة');
      else if (!v.myTurn) panel = h('p', { class: 'muted center' }, v.seats[v.turn].avatar + ' ' + v.seats[v.turn].name + (v.seats[v.turn].bot ? ' يفكّر…' : ' يلعب الحين…'));
      else if (v.noMoves) panel = h('p', { class: 'jk-warn' }, 'ما عندك أي حركة. اختر ورقة تحرقها.');
      else if (st.sel == null) panel = h('p', { class: 'muted center' }, v.partner ? 'كراتك كلها في البيت! الحين تحرّك كرات شريكك. اختر ورقة.' : 'دورك! اختر ورقة.');
      else if (!selActs.length) panel = h('p', { class: 'jk-warn' }, 'هذي الورقة ما لها حركة الحين. اختر ورقة ثانية.');
      else if (selActs[0].type === 'swap') {
        if (st.swap == null) {
          const own = [...new Map(selActs.map((a) => [a.m, a.own])).entries()];
          panel = h('div', { class: 'jk-acts' }, h('p', { class: 'muted' }, 'أيّ كرة تبدّلها؟'), own.map(([m, lab]) => h('button', { class: 'chip-btn', type: 'button', onclick: () => { st.swap = m; ctx.rerender(); } }, lab)));
        } else {
          panel = h('div', { class: 'jk-acts' }, h('p', { class: 'muted' }, 'بدّلها مع:'),
            selActs.filter((a) => a.m === st.swap).map((a) => h('button', { class: 'chip-btn', type: 'button', onclick: () => send({ t: 'play', card: st.sel, ai: a.ai }) }, a.label)),
            h('button', { class: 'chip-btn ghost', type: 'button', onclick: () => { st.swap = null; ctx.rerender(); } }, 'رجوع'));
        }
      } else panel = h('div', { class: 'jk-acts' }, selActs.map((a) => h('button', { class: 'chip-btn' + (a.hit ? ' hit' : '') + (a.home ? ' homeward' : ''), type: 'button', onclick: () => send({ t: 'play', card: st.sel, ai: a.ai }) }, a.label)));
      ui.panel.replaceChildren(panel);

      ui.hand.replaceChildren(...(v.mine >= 0 ? [h('span', { class: 'muted' }, 'أوراقك (الجولة ' + v.round + ')'), h('div', { class: 'jk-hand' }, v.hand.map((c) => cardEl(c, {
        tag: 'button', hint: true,
        cls: (st.sel === c.id ? 'sel' : '') + (v.myTurn && !v.noMoves && !(v.acts[c.id] || []).length ? ' dim' : ''),
        attrs: { type: 'button', disabled: !v.myTurn ? true : null, onclick: () => {
          if (v.noMoves) return send({ t: 'burn', card: c.id });
          st.sel = st.sel === c.id ? null : c.id; st.swap = null; L.sound.click(); ctx.rerender();
        } }
      })))] : []));
      ui.host.replaceChildren(L.online.hostBar(ctx) || '');
    }
  });
})();
