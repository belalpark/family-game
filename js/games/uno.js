/* أونو — ورق الألوان ضد لاعبين آليين */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const COLORS = ['r', 'y', 'g', 'b'];
  const CNAME = { r: 'أحمر', y: 'أصفر', g: 'أخضر', b: 'أزرق', w: 'جوكر' };
  const SYM = { skip: '⊘', rev: '⇄', '+2': '+2', wild: '', '+4': '+4' };
  const VNAME = { skip: 'تخطّي', rev: 'عكس', '+2': 'اسحب ٢', wild: 'غيّر اللون', '+4': 'اسحب ٤' };
  const BOTS = [
    { name: 'روبو', avatar: '🤖' },
    { name: 'ذكي', avatar: '👾' },
    { name: 'نبيه', avatar: '🦾' }
  ];

  function buildDeck() {
    const d = [];
    let id = 0;
    for (const c of COLORS) {
      d.push({ id: id++, c, v: '0' });
      for (let n = 1; n <= 9; n++) for (let k = 0; k < 2; k++) d.push({ id: id++, c, v: String(n) });
      for (const v of ['skip', 'rev', '+2']) for (let k = 0; k < 2; k++) d.push({ id: id++, c, v });
    }
    for (let k = 0; k < 4; k++) { d.push({ id: id++, c: 'w', v: 'wild' }); d.push({ id: id++, c: 'w', v: '+4' }); }
    return L.shuffle(d);
  }
  const label = (cd) => (cd.c === 'w' ? VNAME[cd.v] : CNAME[cd.c] + ' ' + (VNAME[cd.v] || cd.v));

  function cardEl(cd, opts = {}) {
    const sym = SYM[cd.v] !== undefined ? SYM[cd.v] : cd.v;
    return h(opts.tag || 'div', Object.assign({ class: 'ucard c-' + cd.c + (cd.v === 'wild' || cd.v === '+4' ? ' wild' : '') + (opts.cls ? ' ' + opts.cls : ''), 'aria-label': label(cd) }, opts.attrs || {}),
      h('span', { class: 'u-c u-c1', 'aria-hidden': 'true' }, sym),
      h('span', { class: 'u-mid', 'aria-hidden': 'true' }, h('b', {}, sym || '')),
      h('span', { class: 'u-c u-c2', 'aria-hidden': 'true' }, sym));
  }

  L.register({
    id: 'uno', group: 'ai', icon: '🃏',
    title: 'أونو',
    blurb: 'ورق الألوان المشهور ضد ١ إلى ٣ لاعبين آليين.',
    meta: 'لاعب ضد الذكاء',
    rules: [
      'العب ورقة نفس لون الورقة اللي في الوسط أو نفس رقمها أو رمزها.',
      'الجوكر يغيّر اللون، و«اسحب ٤» يغيّر اللون ويخلي اللي بعدك يسحب ٤.',
      '⊘ يتخطى اللاعب اللي بعدك، و⇄ يعكس الدور، و+٢ يسحّب اللي بعدك ورقتين.',
      'إذا ما عندك ورقة تنفع اضغط على الكومة واسحب ورقة.',
      'لمّا يبقى عندك ورقتين اضغط «أونو!» قبل ما تلعب، لو نسيت ممكن يمسكونك وتسحب ورقتين.',
      'أول واحد يخلّص أوراقه يفوز.'
    ],
    mount(body) {
      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
      const clearAll = () => { timers.forEach(clearTimeout); timers.clear(); };
      let S = null;
      let nBots = L.store.get('uno.bots', 2);

      function setup() {
        clearAll();
        const wins = L.store.get('uno.wins', 0);
        const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'عدد اللاعبين الآليين' }, [1, 2, 3].map((n) => {
          const b = h('button', { type: 'button', class: 'seg-opt' + (n === nBots ? ' on' : ''), role: 'radio', 'aria-checked': String(n === nBots), onclick: () => {
            nBots = n; L.$$('.seg-opt', seg).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
          } }, h('b', {}, BOTS.slice(0, n).map((x) => x.avatar).join('')), h('small', {}, n === 1 ? 'لاعب آلي' : n + ' لاعبين آليين'));
          return b;
        }));
        body.replaceChildren(h('div', {},
          h('div', { class: 'u-hero' }, cardEl({ c: 'r', v: '7' }), cardEl({ c: 'w', v: '+4' }), cardEl({ c: 'b', v: 'rev' })),
          h('h2', { class: 'step-title' }, 'ضد كم لاعب آلي؟'), seg,
          h('p', { class: 'muted' }, wins ? `فزت ${wins} مرة حتى الآن.` : 'اللاعبين الآليين يختارون أوراقهم بخطة، مو عشوائي.'),
          h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => { L.store.set('uno.bots', nBots); start(); } }, 'وزّع الورق')));
      }

      function start() {
        clearAll();
        const deck = buildDeck();
        const players = [{ name: 'أنت', avatar: '🙂', bot: false, hand: [] }].concat(BOTS.slice(0, nBots).map((b) => Object.assign({ bot: true, hand: [] }, b)));
        players.forEach((p) => { p.hand = deck.splice(0, 7); });
        let first = deck.findIndex((c) => /^\d$/.test(c.v));
        const top = deck.splice(first, 1)[0];
        S = { deck, discard: [top], color: top.c, dir: 1, turn: 0, players, drawn: null, uno: false, over: false, msg: 'دورك! اختر ورقة.', busy: false };
        render();
      }

      const top = () => S.discard[S.discard.length - 1];
      const canPlay = (cd) => cd.c === 'w' || cd.c === S.color || cd.v === top().v;
      const nextIdx = (from, steps = 1) => { const n = S.players.length; return ((from + S.dir * steps) % n + n) % n; };

      function draw(pi, n) {
        for (let i = 0; i < n; i++) {
          if (!S.deck.length) {
            const t = S.discard.pop();
            S.deck = L.shuffle(S.discard);
            S.discard = [t];
            if (!S.deck.length) break;
          }
          S.players[pi].hand.push(S.deck.pop());
        }
      }

      function play(pi, cd, chosen) {
        const p = S.players[pi];
        p.hand.splice(p.hand.indexOf(cd), 1);
        S.discard.push(cd);
        S.color = cd.c === 'w' ? chosen : cd.c;
        S.drawn = null;
        L.sound.card();
        const who = pi === 0 ? 'أنت' : p.name;
        S.msg = `${who} لعب ${label(cd)}` + (cd.c === 'w' ? ` واختار ${CNAME[S.color]}` : '');

        if (!p.hand.length) return end(pi);

        if (pi === 0 && p.hand.length === 1 && !S.uno && Math.random() < 0.75) {
          draw(0, 2);
          later(() => L.toast('نسيت تقول «أونو!». مسكوك وسحبت ورقتين 😅', 2400), 200);
        }
        if (p.bot && p.hand.length === 1) later(() => L.toast(p.avatar + ' ' + p.name + ': أونو!'), 150);
        S.uno = false;

        let steps = 1;
        const n = S.players.length;
        if (cd.v === 'skip') { steps = 2; S.msg += ` وتخطّى ${nameOf(nextIdx(pi))}`; }
        else if (cd.v === 'rev') { S.dir *= -1; if (n === 2) steps = 2; S.msg += '، وانعكس الدور'; }
        else if (cd.v === '+2' || cd.v === '+4') {
          const victim = nextIdx(pi);
          draw(victim, cd.v === '+2' ? 2 : 4);
          S.msg += `، و${nameOf(victim)} سحب ${cd.v === '+2' ? 'ورقتين' : '٤ أوراق'}`;
          steps = 2;
        }
        S.turn = nextIdx(pi, steps);
        advance();
      }
      const nameOf = (i) => (i === 0 ? 'أنت' : S.players[i].name);

      function advance() {
        render();
        if (S.over) return;
        if (S.players[S.turn].bot) { S.busy = true; later(botTurn, 950); }
        else { S.busy = false; if (S.msg.indexOf('دورك') === -1) S.msg += '. دورك!'; render(); }
      }

      function chooseColorFor(hand) {
        const count = { r: 0, y: 0, g: 0, b: 0 };
        hand.forEach((c) => { if (c.c !== 'w') count[c.c]++; });
        const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
        return best[1] ? best[0] : L.pick(COLORS);
      }

      function botChoose(pi) {
        const p = S.players[pi];
        const playable = p.hand.filter(canPlay);
        if (!playable.length) return null;
        const nxt = S.players[nextIdx(pi)];
        const danger = nxt.hand.length <= 2;
        const score = (c) => {
          let s = 0;
          if (c.v === '+4') s = danger ? 90 : -40;
          else if (c.v === 'wild') s = danger ? 10 : -30;
          else if (['+2', 'skip', 'rev'].includes(c.v)) s = danger ? 70 : 20;
          else s = Number(c.v);
          if (c.c === S.color) s += 4;
          s += p.hand.filter((x) => x.c === c.c).length;
          return s + Math.random() * 2;
        };
        playable.sort((a, b) => score(b) - score(a));
        return playable[0];
      }

      function botTurn() {
        if (S.over) return;
        const pi = S.turn, p = S.players[pi];
        let cd = botChoose(pi);
        if (cd) {
          const rest = p.hand.filter((x) => x !== cd);
          return play(pi, cd, cd.c === 'w' ? chooseColorFor(rest) : null);
        }
        draw(pi, 1);
        const got = p.hand[p.hand.length - 1];
        if (got && canPlay(got)) {
          S.msg = p.name + ' سحب ورقة ولعبها';
          render();
          return later(() => play(pi, got, got.c === 'w' ? chooseColorFor(p.hand.filter((x) => x !== got)) : null), 600);
        }
        S.msg = p.name + ' سحب ورقة ومرّر';
        S.turn = nextIdx(pi);
        advance();
      }

      /* حركات اللاعب */
      function humanPlay(cd) {
        if (S.over || S.turn !== 0 || S.busy) return;
        if (S.drawn && cd !== S.drawn) { L.toast('تقدر تلعب الورقة اللي سحبتها أو تمرّر'); return; }
        if (!canPlay(cd)) { L.sound.bad(); L.toast('هذي ما تنفع. لازم نفس اللون أو نفس الرقم.'); return; }
        if (cd.c === 'w') {
          L.modal({ title: 'اختر اللون', dismissible: false,
            body: h('div', { class: 'u-colors' }, COLORS.map((c) => h('button', { class: 'u-color c-' + c, type: 'button', onclick: (e) => {
              const wrap = e.currentTarget.closest('.modal-wrap'); if (wrap) wrap.remove(); play(0, cd, c);
            } }, CNAME[c]))),
            actions: [] });
          return;
        }
        play(0, cd, null);
      }
      function humanDraw() {
        if (S.over || S.turn !== 0 || S.busy || S.drawn) return;
        draw(0, 1);
        const got = S.players[0].hand[S.players[0].hand.length - 1];
        L.sound.card();
        if (got && canPlay(got)) { S.drawn = got; S.msg = 'سحبت ' + label(got) + '. تقدر تلعبها أو تمرّر.'; render(); }
        else { S.msg = 'سحبت ورقة وما تنفع، مرّرنا الدور'; S.turn = nextIdx(0); render(); later(advance, 700); }
      }
      function humanPass() {
        if (!S.drawn) return;
        S.drawn = null; S.msg = 'مرّرت'; S.turn = nextIdx(0); advance();
      }

      function end(pi) {
        S.over = true;
        render();
        const win = pi === 0;
        if (win) { L.store.set('uno.wins', L.store.get('uno.wins', 0) + 1); L.sound.win(); L.confetti(); } else L.sound.bad();
        later(() => L.modal({
          title: win ? 'فزت! 🏆' : S.players[pi].avatar + ' ' + S.players[pi].name + ' فاز',
          body: win ? 'خلّصت أوراقك قبل الذكاء الاصطناعي.' : `بقى معك ${S.players[0].hand.length} ورقة. جرّب مرة ثانية!`,
          actions: [{ label: 'جولة جديدة', primary: true, onClick: start }, { label: 'الإعدادات', onClick: setup }]
        }), 500);
      }

      function render() {
        if (!S) return;
        const me = S.players[0];
        const myTurn = S.turn === 0 && !S.over && !S.busy;
        const opp = h('div', { class: 'u-opps' }, S.players.slice(1).map((p, i) => h('div', { class: 'u-opp' + (S.turn === i + 1 && !S.over ? ' active' : '') },
          h('span', { class: 'u-opp-av' }, p.avatar),
          h('span', { class: 'u-opp-name' }, p.name),
          h('span', { class: 'u-backs', 'aria-label': p.hand.length + ' ورقة' }, Array.from({ length: Math.min(p.hand.length, 10) }, () => h('i'))),
          h('b', { class: 'u-count' }, p.hand.length),
          p.hand.length === 1 ? h('span', { class: 'u-flag' }, 'أونو!') : null)));
        const t = top();
        const center = h('div', { class: 'u-table', style: { '--cur': 'var(--u-' + S.color + ')' } },
          h('button', { class: 'u-deck', type: 'button', 'aria-label': 'اسحب ورقة', disabled: !myTurn || S.drawn ? true : null, onclick: humanDraw },
            h('span', { class: 'u-back' }), h('small', {}, 'اسحب')),
          h('div', { class: 'u-pile' }, cardEl(t, { cls: 'big' })),
          h('div', { class: 'u-state' },
            h('span', { class: 'u-dot', title: 'اللون الحالي' }), h('small', {}, CNAME[S.color]),
            h('span', { class: 'u-dir', 'aria-label': S.dir === 1 ? 'الدور مع الساعة' : 'الدور عكس الساعة' }, S.dir === 1 ? '↻' : '↺')));
        const hand = h('div', { class: 'u-hand' + (myTurn ? ' my-turn' : '') }, me.hand.map((cd) => {
          const ok = myTurn && canPlay(cd) && (!S.drawn || S.drawn === cd);
          return cardEl(cd, { tag: 'button', cls: ok ? 'can' : (myTurn ? 'cant' : ''), attrs: { type: 'button', onclick: () => humanPlay(cd) } });
        }));
        const unoBtn = h('button', { class: 'btn u-uno' + (S.uno ? ' on' : ''), type: 'button', disabled: !(myTurn && me.hand.length === 2) || S.uno ? true : null,
          onclick: () => { S.uno = true; L.sound.good(); L.toast('أونو! 📣'); render(); } }, S.uno ? 'قلت أونو ✓' : 'أونو!');
        const passBtn = S.drawn && myTurn ? h('button', { class: 'btn', type: 'button', onclick: humanPass }, 'مرّر') : null;
        body.replaceChildren(h('div', { class: 'uno' },
          opp, center,
          h('p', { class: 'u-msg', role: 'status' }, S.msg),
          h('div', { class: 'u-controls' }, h('span', { class: 'u-mine' }, 'أوراقك: ' + me.hand.length), passBtn, unoBtn),
          hand));
      }

      setup();
      return clearAll;
    }
  });
})();
