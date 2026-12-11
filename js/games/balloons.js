/* فرقع البالونات — حروف وأرقام وألوان للصغار */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const LETTERS = 'ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي'.split(' ');
  const LNAMES = 'ألف باء تاء ثاء جيم حاء خاء دال ذال راء زاي سين شين صاد ضاد طاء ظاء عين غين فاء قاف كاف لام ميم نون هاء واو ياء'.split(' ');
  const NUMS = ['١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠'];
  const NNAMES = ['واحد', 'اثنين', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];
  const COLS = [
    { c: '#D63B3B', n: 'الحمراء' }, { c: '#4BA3F5', n: 'الزرقاء' }, { c: '#7CC243', n: 'الخضراء' },
    { c: '#F5B82E', n: 'الصفراء' }, { c: '#8C6FE8', n: 'البنفسجية' }, { c: '#F07F2F', n: 'البرتقالية' }
  ];
  const BCOL = ['#D63B3B', '#4BA3F5', '#7CC243', '#F5B82E', '#8C6FE8', '#F07F2F', '#E86AA6', '#1FA58C'];
  const GOAL = 10;

  L.register({
    id: 'balloons', group: 'kids', icon: '🎈',
    title: 'فرقع البالونات',
    blurb: 'دوّر على الحرف أو الرقم أو اللون المطلوب وفرقع بالونته.',
    meta: 'للصغار ٣–٧',
    rules: ['فوق تشوف المطلوب، ولو الصوت شغّال تسمعه.', 'المس البالونة الصح عشان تفرقعها.', 'فرقع ١٠ بالونات صح وتفوز.'],
    mount(body) {
      let mode = L.store.get('bl.mode', 'letters');
      let raf = null, spawnT = null, balloons = [], target = null, pool = [], got = 0, sinceTarget = 0, lastTs = 0, running = false;
      const stage = h('div', { class: 'bl-stage', 'aria-label': 'ساحة البالونات' });
      const prompt = h('button', { class: 'bl-prompt', type: 'button', 'aria-live': 'polite', onclick: () => speak() });
      const count = h('div', { class: 'bl-count', 'aria-label': 'العدد' });

      function item(kind, idx) {
        if (kind === 'letters') return { key: 'l' + idx, text: LETTERS[idx], say: 'حرف ' + LNAMES[idx], show: 'حرف «' + LETTERS[idx] + '»' };
        if (kind === 'numbers') return { key: 'n' + idx, text: NUMS[idx], sub: String(idx + 1), say: 'رقم ' + NNAMES[idx], show: 'رقم «' + NUMS[idx] + '»' };
        return { key: 'c' + idx, text: '', color: COLS[idx].c, say: 'البالونة ' + COLS[idx].n, show: 'البالونة ' + COLS[idx].n };
      }
      function newPool() {
        const n = mode === 'letters' ? LETTERS.length : mode === 'numbers' ? NUMS.length : COLS.length;
        const idxs = L.shuffle([...Array(n).keys()]).slice(0, mode === 'colors' ? 4 : 5);
        pool = idxs.map((i) => item(mode, i));
      }
      function newTarget() {
        if (got && got % 3 === 0) newPool();
        let t;
        do { t = L.pick(pool); } while (target && pool.length > 1 && t.key === target.key);
        target = t;
        prompt.replaceChildren(h('span', {}, 'فرقع '), h('b', {}, t.show), h('span', { class: 'bl-spk', 'aria-hidden': 'true' }, ' 🔈'));
        speak();
      }
      function speak() { if (target) L.say(target.say); }
      function drawCount() { count.replaceChildren(...Array.from({ length: GOAL }, (_, i) => h('i', { class: i < got ? 'on' : '' }))); }

      function spawn() {
        if (!running) return;
        const isT = sinceTarget >= 2 || Math.random() < 0.38;
        const it = isT ? target : L.pick(pool.filter((p) => p.key !== target.key)) || target;
        sinceTarget = it.key === target.key ? 0 : sinceTarget + 1;
        const W = stage.clientWidth, H = stage.clientHeight;
        const size = Math.max(64, Math.min(92, W / 4.4));
        const el = h('button', { type: 'button', class: 'balloon', style: { width: size + 'px', height: size * 1.2 + 'px', background: it.color || L.pick(BCOL), left: Math.random() * (W - size) + 'px' }, 'aria-label': it.say },
          h('span', { class: 'b-t' }, it.text), it.sub ? h('small', {}, it.sub) : null);
        const b = { el, it, y: H + 10, speed: (H / 7.5) * (0.8 + Math.random() * 0.45), sway: Math.random() * Math.PI * 2 };
        el.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(b); });
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(b); } });
        stage.append(el);
        balloons.push(b);
        spawnT = setTimeout(spawn, 900 + Math.random() * 400);
      }
      function hit(b) {
        if (!running || b.dead) return;
        if (b.it.key === target.key) {
          b.dead = true; b.el.classList.add('pop'); L.sound.pop();
          setTimeout(() => b.el.remove(), 250);
          got++; drawCount();
          if (got >= GOAL) return win();
          newTarget();
        } else {
          b.el.classList.remove('nope'); void b.el.offsetWidth; b.el.classList.add('nope');
          L.sound.tone(240, 0.12, 'triangle', 0.08);
        }
      }
      function loop(ts) {
        const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
        lastTs = ts;
        balloons = balloons.filter((b) => {
          if (b.dead) return false;
          b.y -= b.speed * dt; b.sway += dt * 2;
          b.el.style.transform = `translate(${Math.sin(b.sway) * 8}px, ${b.y}px)`;
          if (b.y < -160) { b.el.remove(); return false; }
          return true;
        });
        if (running) raf = requestAnimationFrame(loop);
      }
      function stop() {
        running = false;
        if (raf) cancelAnimationFrame(raf);
        clearTimeout(spawnT);
        balloons.forEach((b) => b.el.remove());
        balloons = [];
      }
      function win() {
        stop();
        L.sound.win(); L.confetti();
        L.say('أحسنت');
        stage.replaceChildren(h('div', { class: 'bl-win' }, h('div', { class: 'bl-trophy' }, '🏆'), h('h2', {}, 'أحسنت! فرقعت ١٠ بالونات'),
          h('button', { class: 'btn btn-primary btn-lg', type: 'button', onclick: start }, 'مرة ثانية')));
        prompt.replaceChildren('🎉');
      }
      function start() {
        stop();
        stage.replaceChildren();
        got = 0; sinceTarget = 0; lastTs = 0; target = null;
        newPool(); drawCount(); newTarget();
        running = true;
        raf = requestAnimationFrame(loop);
        spawn();
      }

      const modes = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'النوع' }, [['letters', 'حروف', 'ا ب ت'], ['numbers', 'أرقام', '١ ٢ ٣'], ['colors', 'ألوان', '🔴🔵']].map(([k, n, s]) => {
        const b = h('button', { type: 'button', class: 'seg-opt' + (k === mode ? ' on' : ''), role: 'radio', 'aria-checked': String(k === mode), onclick: () => {
          mode = k; L.store.set('bl.mode', k);
          L.$$('.seg-opt', modes).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
          start();
        } }, h('b', {}, n), h('small', {}, s));
        return b;
      }));
      body.replaceChildren(h('div', { class: 'bl' }, modes, prompt, count, stage));
      requestAnimationFrame(start);
      return stop;
    }
  });
})();
