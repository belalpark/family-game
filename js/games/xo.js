/* إكس-أو ضد الذكاء الاصطناعي */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const winner = (b) => {
    for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return { who: b[a], line: [a, c, d] };
    return b.every(Boolean) ? { who: 'draw' } : null;
  };
  function minimax(b, ai, me, turn, depth) {
    const w = winner(b);
    if (w) return w.who === ai ? 10 - depth : w.who === me ? depth - 10 : 0;
    let best = turn === ai ? -Infinity : Infinity;
    for (let i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = turn;
      const s = minimax(b, ai, me, turn === ai ? me : ai, depth + 1);
      b[i] = null;
      best = turn === ai ? Math.max(best, s) : Math.min(best, s);
    }
    return best;
  }
  function bestMove(b, ai, me) {
    let best = -Infinity, moves = [];
    for (let i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = ai;
      const s = minimax(b, ai, me, me, 1);
      b[i] = null;
      if (s > best) { best = s; moves = [i]; } else if (s === best) moves.push(i);
    }
    return L.pick(moves);
  }

  L.register({
    id: 'xo', group: 'ai', icon: '❌',
    title: 'إكس-أو',
    blurb: 'تحدّى الذكاء بثلاث مستويات، أو العب مع واحد جنبك.',
    meta: 'لاعب أو لاعبين',
    rules: [
      'كوّن ثلاث علامات على خط واحد: أفقي أو عمودي أو مائل.',
      'المستوى «مستحيل» يحسب كل الاحتمالات، أحسن نتيجة ممكنة ضده هي التعادل.',
      'في وضع «لاعبين» تتبادلون الجوال على نفس اللوح.'
    ],
    mount(body) {
      let mode = L.store.get('xo.mode', 'mid');
      let board, turn, starter = 'X', over, score = { X: 0, O: 0, draw: 0 };
      let t = null;
      const vsAI = () => mode !== 'two';
      const MODES = [['easy', 'سهل'], ['mid', 'متوسط'], ['hard', 'مستحيل'], ['two', 'لاعبين']];

      function newGame() {
        board = Array(9).fill(null); over = false; turn = starter;
        starter = starter === 'X' ? 'O' : 'X';
        draw();
        if (vsAI() && turn === 'O') { t = setTimeout(ai, 450); }
      }
      function ai() {
        if (over) return;
        const free = board.map((v, i) => (v ? null : i)).filter((v) => v !== null);
        const r = Math.random();
        const smart = mode === 'hard' || (mode === 'mid' && r < 0.65) || (mode === 'easy' && r < 0.2);
        const i = smart ? bestMove(board.slice(), 'O', 'X') : L.pick(free);
        put(i);
      }
      function put(i) {
        if (over || board[i]) return;
        board[i] = turn;
        L.sound.tone(turn === 'X' ? 520 : 390, 0.12, 'triangle', 0.15);
        const w = winner(board);
        if (w) {
          over = true;
          score[w.who === 'draw' ? 'draw' : w.who]++;
          draw(w);
          if (w.who === 'draw') L.sound.click();
          else if (!vsAI() || w.who === 'X') { L.sound.win(); L.confetti(); }
          else L.sound.bad();
          return;
        }
        turn = turn === 'X' ? 'O' : 'X';
        draw();
        if (vsAI() && turn === 'O') t = setTimeout(ai, 420);
      }
      function draw(w) {
        const names = vsAI() ? { X: 'أنت', O: 'الذكاء 🤖' } : { X: 'لاعب X', O: 'لاعب O' };
        const status = w ? (w.who === 'draw' ? 'تعادل!' : (vsAI() ? (w.who === 'X' ? 'فزت! 🎉' : 'فاز الذكاء 🤖') : 'فاز ' + names[w.who])) : 'الدور على: ' + names[turn];
        const modes = h('div', { class: 'seg xo-modes', role: 'radiogroup', 'aria-label': 'المستوى' }, MODES.map(([k, lab]) =>
          h('button', { type: 'button', class: 'seg-opt' + (k === mode ? ' on' : ''), role: 'radio', 'aria-checked': String(k === mode), onclick: () => {
            if (t) clearTimeout(t); mode = k; L.store.set('xo.mode', k); score = { X: 0, O: 0, draw: 0 }; starter = 'X'; newGame();
          } }, h('b', {}, lab))));
        body.replaceChildren(h('div', { class: 'xo' },
          modes,
          h('div', { class: 'xo-score' },
            h('span', { class: 'xs-x' }, names.X + ': ' + score.X),
            h('span', {}, 'تعادل: ' + score.draw),
            h('span', { class: 'xs-o' }, names.O + ': ' + score.O)),
          h('p', { class: 'xo-status', role: 'status' }, status),
          h('div', { class: 'xo-board', dir: 'ltr' }, board.map((v, i) => h('button', {
            type: 'button', class: 'xo-cell' + (v ? ' v-' + v : '') + (w && w.line && w.line.includes(i) ? ' win' : ''),
            'aria-label': 'خانة ' + (i + 1) + (v ? ' ' + v : ' فاضية'),
            disabled: v || over || (vsAI() && turn === 'O') ? true : null,
            onclick: () => put(i)
          }, v || ''))),
          over ? h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: newGame }, 'جولة جديدة') : null));
      }
      newGame();
      return () => t && clearTimeout(t);
    }
  });
})();
