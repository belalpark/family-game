/* جاكارو — نسخة مبسّطة: أنت وشريك آلي ضد فريق آلي */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const N = 17, T = 64;

  /* مسار حول اللوح: ٦٤ خانة باتجاه عقارب الساعة */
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

  const SEATS = [
    { name: 'أنت', avatar: '🙂', bot: false },
    { name: 'روبو', avatar: '🤖', bot: true },
    { name: 'سند', avatar: '🦊', bot: true },
    { name: 'ذكي', avatar: '👾', bot: true }
  ];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['♠', '♥', '♦', '♣'];
  const STEPS = { A: [1, 11], K: [13], Q: [12], '2': [2], '3': [3], '5': [5], '6': [6], '7': [7], '8': [8], '9': [9], '10': [10] };
  const CARD_HINT = { A: 'خروج أو ١ أو ١١', K: 'خروج أو ١٣', Q: '١٢ خطوة', J: 'تبديل', '4': '٤ للخلف' };
  const hint = (r) => CARD_HINT[r] || r + ' خطوات';
  const RANK_VAL = { A: 9, K: 8, J: 7, '4': 6, Q: 5, '10': 4, '7': 4, '5': 3, '6': 2, '8': 2, '9': 2, '3': 1, '2': 1 };

  L.register({
    id: 'jakaroo', group: 'ai', icon: '🎯',
    title: 'جاكارو',
    blurb: 'أنت وشريكك ضد فريق الذكاء الاصطناعي. ورق وكرات وضرب!',
    meta: 'فريقين: أنت + شريك آلي',
    rules: [
      'أنت (🙂) وشريكك سند (🦊) فريق، ضد روبو (🤖) وذكي (👾).',
      'كل جولة ياخذ كل لاعب ٤ أوراق، ويلعب ورقة وحدة في دوره.',
      'الإكَة (A) والشايب (K) يطلّعون كرة من البيت لخانة البداية.',
      'الأرقام تمشّي الكرة بعددها، والإكَة ١ أو ١١، والبنت (Q) ١٢، والشايب ١٣.',
      'الأربعة (4) ترجع الكرة ٤ خطوات للخلف، وإذا رجعت ورا خانة بدايتها تقرب من مدخل البيت.',
      'الولد (J) يبدّل مكان كرتك مع أي كرة ثانية على المسار.',
      'إذا وقفت على كرة لاعب ثاني ترجعها لبيتها. الكرة الواقفة على خانة بدايتها محمية وتسدّ الطريق.',
      'لازم تلف اللوح كامل وتدخل الممر الملوّن بعدد مضبوط. إذا خلصت كراتك تحرّك كرات شريكك.',
      'إذا ما عندك أي حركة، تحرق ورقة. أول فريق يدخّل كل كراته يفوز.'
    ],
    mount(body) {
      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
      const clearAll = () => { timers.forEach(clearTimeout); timers.clear(); };
      let S = null, M = L.store.get('jk.m', 4);
      let sel = null, swapFrom = null;
      let boardEl = null, marbleEls = {}, centerEl = null;

      /* ---------- منطق اللعب ---------- */
      const cellOf = (i, p) => (START[i] + p) % T;
      function occupant(abs) {
        for (let i = 0; i < 4; i++) for (let m = 0; m < M; m++) {
          const p = S.mb[i][m];
          if (p >= 0 && p < T && cellOf(i, p) === abs) return { i, m, p };
        }
        return null;
      }
      const allHome = (i) => S.mb[i].every((p) => p >= T);
      const ctrl = (i) => (allHome(i) ? (i + 2) % 4 : i);
      const teamDone = (i) => allHome(i) && allHome((i + 2) % 4);

      function tryMove(o, m, n) {
        const p = S.mb[o][m];
        const np = p + n;
        if (p < 0 || np > T + 3) return null;
        for (let q = p + 1; q <= np; q++) {
          if (q < T) {
            const occ = occupant(cellOf(o, q));
            if (occ) {
              if (occ.p === 0) return null;
              if (q === np && occ.i === o) return null;
            }
          } else if (S.mb[o].some((x, k) => k !== m && x === q)) return null;
        }
        return np;
      }
      function tryBack(o, m) {
        const p = S.mb[o][m];
        if (p < 0 || p >= T) return null;
        for (let s = 1; s <= 4; s++) {
          const q = ((p - s) % T + T) % T;
          const occ = occupant(cellOf(o, q));
          if (occ) {
            if (occ.p === 0) return null;
            if (s === 4 && occ.i === o) return null;
          }
        }
        return ((p - 4) % T + T) % T;
      }
      function canExit(o) {
        const occ = occupant(START[o]);
        return !(occ && occ.i === o);
      }
      function victimAt(o, abs) {
        const occ = occupant(abs);
        return occ && occ.i !== o ? occ : null;
      }

      function actionsFor(i, card) {
        const o = ctrl(i), acts = [], r = card.r;
        if (r === 'A' || r === 'K') {
          const m = S.mb[o].findIndex((p) => p < 0);
          if (m >= 0 && canExit(o)) acts.push({ type: 'exit', o, m, card, victim: victimAt(o, START[o]) });
        }
        for (let m = 0; m < M; m++) {
          const p = S.mb[o][m];
          if (p < 0) continue;
          for (const n of STEPS[r] || []) {
            const to = tryMove(o, m, n);
            if (to !== null) acts.push({ type: 'move', o, m, n, from: p, to, card, victim: to < T ? victimAt(o, cellOf(o, to)) : null });
          }
          if (r === '4') {
            const to = tryBack(o, m);
            if (to !== null) acts.push({ type: 'move', o, m, n: -4, from: p, to, card, victim: victimAt(o, cellOf(o, to)) });
          }
        }
        if (r === 'J') {
          for (let m = 0; m < M; m++) {
            const p = S.mb[o][m];
            if (p < 0 || p >= T) continue;
            for (let j = 0; j < 4; j++) {
              if (j === o) continue;
              for (let m2 = 0; m2 < M; m2++) {
                const p2 = S.mb[j][m2];
                if (p2 > 0 && p2 < T) acts.push({ type: 'swap', o, m, j, m2, card });
              }
            }
          }
        }
        return acts;
      }
      const allActions = (i) => S.hands[i].flatMap((c) => actionsFor(i, c));

      function sendHome(v) { S.mb[v.i][v.m] = -1; }

      function apply(a) {
        const o = a.o;
        let txt = '';
        const who = S.turn === 0 ? 'أنت' : SEATS[S.turn].name;
        const partnerNote = o !== S.turn ? ' (كرة الشريك)' : '';
        if (a.type === 'exit') {
          if (a.victim) { sendHome(a.victim); txt = ` وضرب كرة ${SEATS[a.victim.i].avatar}`; L.sound.bad(); }
          S.mb[o][a.m] = 0;
          S.msg = `${who} طلّع كرة جديدة${partnerNote}${txt}`;
        } else if (a.type === 'move') {
          if (a.to < T) {
            const v = victimAt(o, cellOf(o, a.to));
            if (v) { sendHome(v); txt = ` وضرب كرة ${SEATS[v.i].avatar}`; L.sound.bad(); }
          }
          S.mb[o][a.m] = a.to;
          S.msg = `${who} مشى ${a.n > 0 ? a.n : '٤ للخلف'}${partnerNote}${txt}` + (a.to >= T ? ' ودخل البيت 🏠' : '');
        } else if (a.type === 'swap') {
          const pa = S.mb[o][a.m], pb = S.mb[a.j][a.m2];
          const absA = cellOf(o, pa), absB = cellOf(a.j, pb);
          S.mb[o][a.m] = (absB - START[o] + T) % T;
          S.mb[a.j][a.m2] = (absA - START[a.j] + T) % T;
          S.msg = `${who} بدّل مكان كرته مع ${SEATS[a.j].avatar}${partnerNote}`;
        }
        removeCard(S.turn, a.card);
        S.last = a.card;
        L.sound.card();
      }
      function removeCard(i, card) { S.hands[i].splice(S.hands[i].indexOf(card), 1); }

      function scoreAction(a, i) {
        const mate = (i + 2) % 4;
        const enemy = (j) => j !== i && j !== mate;
        let s = 0;
        if (a.type === 'exit') {
          s = 55 + (S.mb[a.o].some((p) => p >= 0 && p < T) ? 0 : 25);
          if (a.victim) s += enemy(a.victim.i) ? 60 + a.victim.p : -140;
        } else if (a.type === 'move') {
          const gain = a.to - a.from;
          s = gain;
          if (a.to >= T) s += 120 + (a.to - T) * 5;
          else if (a.from >= 50 && a.to < T && a.n > 0) s += 4;
          if (a.victim) s += enemy(a.victim.i) ? 70 + a.victim.p : -140;
          if (a.n === -4 && a.to > a.from) s += 30;
          if (a.to < T) {
            for (let j = 0; j < 4; j++) {
              if (!enemy(j)) continue;
              for (const p of S.mb[j]) {
                if (p < 0 || p >= T) continue;
                const d = ((cellOf(a.o, a.to) - cellOf(j, p)) % T + T) % T;
                if (d >= 1 && d <= 13) { s -= 6; break; }
              }
            }
          }
        } else if (a.type === 'swap') {
          const pa = S.mb[a.o][a.m], pb = S.mb[a.j][a.m2];
          const absA = cellOf(a.o, pa), absB = cellOf(a.j, pb);
          const newA = (absB - START[a.o] + T) % T, newB = (absA - START[a.j] + T) % T;
          s = newA - pa;
          s += enemy(a.j) ? (pb - newB) * 0.6 : (newB - pb) * 0.6;
          s -= 8;
        }
        return s + Math.random() * 3;
      }

      function dealRound() {
        if (S.deck.length < 16) S.deck = L.shuffle(SUITS.flatMap((s) => RANKS.map((r) => ({ r, s }))));
        for (let i = 0; i < 4; i++) S.hands[i] = S.deck.splice(0, 4);
        S.round++;
      }

      function setup() {
        clearAll();
        const wins = L.store.get('jk.wins', 0);
        const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'عدد الكرات' }, [[2, 'سريعة', 'كرتين لكل لاعب'], [4, 'كاملة', '٤ كرات لكل لاعب']].map(([v, a, b]) => {
          const el = h('button', { type: 'button', class: 'seg-opt' + (v === M ? ' on' : ''), role: 'radio', 'aria-checked': String(v === M), onclick: () => {
            M = v; L.$$('.seg-opt', seg).forEach((x) => { x.classList.toggle('on', x === el); x.setAttribute('aria-checked', String(x === el)); });
          } }, h('b', {}, a), h('small', {}, b));
          return el;
        }));
        seg.style.gridTemplateColumns = 'repeat(2, 1fr)';
        body.replaceChildren(h('div', {},
          h('div', { class: 'jk-teams' },
            h('div', { class: 'jk-team mine' }, h('b', {}, 'فريقك'), h('span', {}, '🙂 أنت + 🦊 سند')),
            h('span', { class: 'jk-vs' }, 'ضد'),
            h('div', { class: 'jk-team' }, h('b', {}, 'فريق الذكاء'), h('span', {}, '🤖 روبو + 👾 ذكي'))),
          h('h2', { class: 'step-title' }, 'طول اللعبة'), seg,
          h('p', { class: 'muted' }, (wins ? `فاز فريقك ${wins} مرة. ` : '') + 'نسخة مبسّطة من جاكارو: بدون تقسيم السبعة وبدون حرق العشرة.'),
          h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => { L.store.set('jk.m', M); start(); } }, 'ابدأ اللعب')));
      }

      function start() {
        clearAll();
        S = { mb: [0, 1, 2, 3].map(() => Array(M).fill(-1)), hands: [[], [], [], []], deck: [], turn: 0, round: 0, over: false, last: null, msg: 'وزّعنا الورق. دورك!' };
        sel = null; swapFrom = null;
        dealRound();
        buildBoard();
        skeleton();
        beginTurn();
      }

      function beginTurn() {
        if (S.over) return;
        if (S.hands.every((x) => !x.length)) dealRound();
        sel = null; swapFrom = null;
        render();
        if (SEATS[S.turn].bot) later(botMove, 1050);
      }

      function endTurn() {
        for (let i = 0; i < 2; i++) if (teamDone(i)) return finish(i);
        S.turn = (S.turn + 1) % 4;
        beginTurn();
      }

      function botMove() {
        if (S.over) return;
        const i = S.turn;
        const acts = allActions(i);
        if (!acts.length) {
          const burn = S.hands[i].slice().sort((a, b) => RANK_VAL[a.r] - RANK_VAL[b.r])[0];
          removeCard(i, burn); S.last = burn;
          S.msg = `${SEATS[i].name} ما عنده حركة وحرق ورقة`;
          L.sound.card();
          return endTurn();
        }
        let best = acts[0], bs = -Infinity;
        for (const a of acts) { const sc = scoreAction(a, i); if (sc > bs) { bs = sc; best = a; } }
        apply(best);
        endTurn();
      }

      function humanDo(a) {
        if (S.over || S.turn !== 0) return;
        apply(a);
        sel = null; swapFrom = null;
        endTurn();
      }
      function humanBurn(card) {
        removeCard(0, card); S.last = card;
        S.msg = 'حرقت ورقة لأن ما عندك حركة';
        L.sound.card();
        sel = null;
        endTurn();
      }

      function finish(team) {
        S.over = true;
        render();
        const win = team === 0;
        if (win) { L.store.set('jk.wins', L.store.get('jk.wins', 0) + 1); L.sound.win(); L.confetti(); } else L.sound.bad();
        later(() => L.modal({
          title: win ? 'فاز فريقك! 🏆' : 'فاز فريق الذكاء 🤖',
          body: win ? 'أنت وسند دخّلتوا كل الكرات.' : 'قربت! جرّب مرة ثانية.',
          actions: [{ label: 'لعبة جديدة', primary: true, onClick: start }, { label: 'الإعدادات', onClick: setup }]
        }), 700);
      }

      /* ---------- الرسم ---------- */
      const pct = (v) => (v * 100) / N + '%';
      function place(el, [r, c]) { el.style.left = pct(c); el.style.top = pct(r); }

      function buildBoard() {
        boardEl = h('div', { class: 'jk-board', dir: 'ltr', role: 'img', 'aria-label': 'لوح جاكارو' });
        PER.forEach((rc, idx) => {
          const owner = START.indexOf(idx);
          const entry = START.map((s) => (s + T - 1) % T).indexOf(idx);
          const cell = h('div', { class: 'jk-cell' + (owner >= 0 ? ' start s' + owner : '') + (entry >= 0 ? ' entry e' + entry : '') });
          place(cell, rc);
          boardEl.append(cell);
        });
        for (let i = 0; i < 4; i++) {
          HOME[i].forEach((rc) => { const c = h('div', { class: 'jk-cell home s' + i }); place(c, rc); boardEl.append(c); });
          BASE[i].slice(0, M).forEach((rc) => { const c = h('div', { class: 'jk-cell base s' + i }); place(c, rc); boardEl.append(c); });
        }
        centerEl = h('div', { class: 'jk-center' });
        boardEl.append(centerEl);
        marbleEls = {};
        for (let i = 0; i < 4; i++) for (let m = 0; m < M; m++) {
          const el = h('div', { class: 'jk-m s' + i }, h('span', {}, m + 1));
          marbleEls[i + '-' + m] = el;
          boardEl.append(el);
        }
      }

      function posRC(i, m) {
        const p = S.mb[i][m];
        if (p < 0) return BASE[i][m];
        if (p >= T) return HOME[i][p - T];
        return PER[cellOf(i, p)];
      }

      function cardEl(c, extra = {}) {
        const red = c.s === '♥' || c.s === '♦';
        return h(extra.tag || 'div', Object.assign({ class: 'pc' + (red ? ' red' : '') + (extra.cls ? ' ' + extra.cls : ''), 'aria-label': c.r + ' ' + hint(c.r) }, extra.attrs || {}),
          h('span', { class: 'pc-r' }, c.r), h('span', { class: 'pc-s' }, c.s), extra.withHint ? h('small', { class: 'pc-h' }, hint(c.r)) : null);
      }

      function actionLabel(a) {
        const mine = a.o === 0;
        const ball = (mine ? 'الكرة ' : 'كرة سند ') + (a.m + 1);
        if (a.type === 'exit') return (mine ? 'طلّع كرة جديدة' : 'طلّع كرة لسند') + (a.victim ? ' 💥 وتضرب ' + SEATS[a.victim.i].avatar : '');
        if (a.type === 'move') return `${ball}: ${a.n > 0 ? a.n + ' للأمام' : '٤ للخلف'}` + (a.to >= T ? ' 🏠 تدخل البيت' : '') + (a.victim ? ' 💥 تضرب ' + SEATS[a.victim.i].avatar : '');
        return '';
      }

      function render() {
        if (!S) return;
        const myTurn = S.turn === 0 && !S.over;
        const acts = myTurn ? allActions(0) : [];
        const noMoves = myTurn && !acts.length;
        const selActs = myTurn && sel ? actionsFor(0, sel) : [];

        const hl = new Set();
        selActs.forEach((a) => {
          if (a.type === 'swap') { if (swapFrom === null) hl.add(a.o + '-' + a.m); else if (a.m === swapFrom) hl.add(a.j + '-' + a.m2); }
          else hl.add(a.o + '-' + a.m);
        });
        for (let i = 0; i < 4; i++) for (let m = 0; m < M; m++) {
          const el = marbleEls[i + '-' + m];
          place(el, posRC(i, m));
          el.classList.toggle('hl', hl.has(i + '-' + m));
          el.classList.toggle('done', S.mb[i][m] >= T);
        }
        centerEl.replaceChildren(
          S.last ? cardEl(S.last, { cls: 'pc-center' }) : h('div', { class: 'pc pc-center back' }),
          h('div', { class: 'jk-turn s' + S.turn }, SEATS[S.turn].avatar));

        const seats = h('div', { class: 'jk-seats' }, SEATS.map((st, i) => h('div', { class: 'jk-seat s' + i + (S.turn === i && !S.over ? ' on' : '') },
          h('span', {}, st.avatar), h('b', {}, st.name),
          h('small', {}, S.mb[i].filter((p) => p >= T).length + '/' + M + ' 🏠'),
          i !== 0 ? h('small', {}, 'ورق: ' + S.hands[i].length) : null)));

        let panel;
        if (S.over) panel = h('p', { class: 'muted center' }, 'انتهت اللعبة.');
        else if (!myTurn) panel = h('p', { class: 'muted center' }, SEATS[S.turn].avatar + ' ' + SEATS[S.turn].name + ' يفكّر…');
        else if (noMoves) panel = h('p', { class: 'jk-warn' }, 'ما عندك أي حركة. اختر ورقة تحرقها.');
        else if (!sel) panel = h('p', { class: 'muted center' }, ctrl(0) !== 0 ? 'كراتك كلها في البيت! الحين تحرّك كرات شريكك سند. اختر ورقة.' : 'اختر ورقة من أوراقك.');
        else if (!selActs.length) panel = h('p', { class: 'jk-warn' }, 'هذي الورقة ما لها حركة الحين. اختر ورقة ثانية.');
        else if (sel.r === 'J') {
          if (swapFrom === null) {
            const own = [...new Set(selActs.map((a) => a.m))];
            panel = h('div', { class: 'jk-acts' }, h('p', { class: 'muted' }, 'أيّ كرة تبدّلها؟'), own.map((m) => h('button', { class: 'chip-btn', type: 'button', onclick: () => { swapFrom = m; L.sound.click(); render(); } }, (selActs[0].o === 0 ? 'الكرة ' : 'كرة سند ') + (m + 1))));
          } else {
            panel = h('div', { class: 'jk-acts' }, h('p', { class: 'muted' }, 'بدّلها مع:'),
              selActs.filter((a) => a.m === swapFrom).map((a) => h('button', { class: 'chip-btn', type: 'button', onclick: () => humanDo(a) }, SEATS[a.j].avatar + ' كرة ' + (a.m2 + 1))),
              h('button', { class: 'chip-btn ghost', type: 'button', onclick: () => { swapFrom = null; render(); } }, 'رجوع'));
          }
        } else {
          panel = h('div', { class: 'jk-acts' }, selActs.map((a) => h('button', { class: 'chip-btn' + (a.victim ? ' hit' : '') + (a.type === 'move' && a.to >= T ? ' homeward' : ''), type: 'button', onclick: () => humanDo(a) }, actionLabel(a))));
        }

        const hand = h('div', { class: 'jk-hand' }, S.hands[0].map((c) => cardEl(c, {
          tag: 'button', withHint: true,
          cls: (sel === c ? 'sel' : '') + (myTurn && !noMoves && !actionsFor(0, c).length ? ' dim' : ''),
          attrs: { type: 'button', disabled: !myTurn ? true : null, onclick: () => {
            if (noMoves) return humanBurn(c);
            sel = sel === c ? null : c; swapFrom = null; L.sound.click(); render();
          } }
        })));

        UI.seats.replaceChildren(seats);
        UI.msg.textContent = S.msg;
        UI.panel.replaceChildren(panel);
        UI.hand.replaceChildren(h('span', { class: 'muted' }, 'أوراقك (الجولة ' + S.round + ')'), hand);
      }

      const UI = {};
      function skeleton() {
        UI.seats = h('div');
        UI.msg = h('p', { class: 'u-msg', role: 'status' });
        UI.panel = h('div', { class: 'jk-panel' });
        UI.hand = h('div', { class: 'jk-hand-wrap' });
        body.replaceChildren(h('div', { class: 'jk' }, UI.seats, h('div', { class: 'jk-board-wrap' }, boardEl), UI.msg, UI.panel, UI.hand));
      }

      setup();
      return clearAll;
    }
  });
})();
