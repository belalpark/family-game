/* لَمّة — الواجهة الرئيسية والتنقل */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const app = document.getElementById('app');
  let cleanup = null;

  const GROUPS = [
    { id: 'all', icon: '👨‍👩‍👧', title: 'العبوا على جوال واحد', sub: 'الجوال يدور بينكم، وكل واحد على قد عمره' },
    { id: 'kids', icon: '🧸', title: 'للصغار', sub: 'ألوان وأصوات بلمسة وحدة' },
    { id: 'ai', icon: '🤖', title: 'تحدّى الذكاء الاصطناعي', sub: 'العب ضد روبوتات تفكّر وتخطط' },
    { id: 'brain', icon: '🧠', title: 'شغّل مخك', sub: 'تحديات للذاكرة والكلمات' }
  ];
  /* نصوص البطاقات: قصيرة وواضحة للأطفال */
  const COPY = {
    quiz: { blurb: 'كل واحد يجيه سؤال على قد عمره، والجوال يدور عليكم', age: 'كل الأعمار', who: '١ إلى ١٢ لاعب' },
    outsider: { blurb: 'واحد ما يعرف السالفة… اكشفوه!', age: '٨+', who: '٣ لاعبين وأكثر' },
    math: { blurb: 'مين أسرع في الحساب؟', age: '٥+', who: '١ وأكثر' },
    uno: { blurb: 'ورق الألوان ضد الروبوتات', age: '٦+', who: 'لاعب واحد' },
    jakaroo: { blurb: 'أنت وشريكك ضد فريق الروبوت', age: '٩+', who: 'لاعب واحد' },
    xo: { blurb: 'تقدر تغلب الذكاء الاصطناعي؟', age: '٥+', who: '١ أو ٢' },
    piano: { blurb: 'اعزف وتعلّم ألحان', age: '٣+' },
    draw: { blurb: 'ارسم بإصبعك ولوّن', age: '٣+' },
    memory: { blurb: 'لاقي الصور المتشابهة', age: '٤+' },
    balloons: { blurb: 'فرقع الحرف الصح!', age: '٣ إلى ٧' },
    simon: { blurb: 'تذكّر ترتيب الألوان وكرّره', age: '٥+' },
    scramble: { blurb: 'رتّب الحروف وكوّن الكلمة', age: '٦+' }
  };
  const HELLO = ['هلا والله يا', 'حيّاك الله يا', 'أهلين يا', 'يا هلا يا'];

  function soundBtn() {
    const b = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'الصوت', title: 'الصوت' }, L.sound.muted ? '🔇' : '🔊');
    b.addEventListener('click', () => { const m = L.sound.toggle(); b.textContent = m ? '🔇' : '🔊'; if (!m) L.sound.click(); });
    return b;
  }

  /* ---------- الرئيسية ---------- */
  function home() {
    const me = L.me();
    const stars = me && me.fid ? ((L.players().find((p) => p.id === me.fid) || {}).stars || 0) : 0;
    const greet = h('section', { class: 'greet' },
      h('a', { class: 'g-av', href: '#/me', 'aria-label': 'عدّل اسمك وشكلك' }, me.avatar),
      h('div', { class: 'g-text' },
        h('small', {}, L.pick(HELLO)),
        h('b', {}, me.name + ' 👋'),
        h('span', { class: 'g-stars' }, '⭐ ' + stars + ' نجمة')),
      h('a', { class: 'chip-btn', href: '#/me' }, 'تعديل'));
    const live = L.liveCard();
    const lr = L.store.get('lastRoom', null);
    const resume = lr && Date.now() - lr.at < 3 * 3600 * 1000
      ? h('div', { class: 'resume' }, h('span', { 'aria-hidden': 'true' }, '🎮'), h('span', { class: 'rs-t' }, 'كنت في غرفة ', h('bdi', { dir: 'ltr' }, lr.code)),
          h('a', { class: 'btn btn-primary', href: '#/room/' + lr.code }, 'ارجع لها'),
          h('button', { class: 'icon-btn ghost', type: 'button', 'aria-label': 'إخفاء', onclick: (e) => { L.store.set('lastRoom', null); e.currentTarget.parentNode.remove(); } }, '✕'))
      : null;
    const nav = h('nav', { class: 'sec-nav', 'aria-label': 'أقسام الألعاب' }, GROUPS.map((g) => h('a', { class: 'sec-chip', href: '#sec-' + g.id, 'data-group': g.id, onclick: (e) => {
      e.preventDefault(); const t = document.getElementById('sec-' + g.id); if (t) t.scrollIntoView({ behavior: L.reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    } }, h('span', { 'aria-hidden': 'true' }, g.icon), g.title.replace('العبوا ', '').replace('تحدّى ', ''))));

    const sections = GROUPS.map((g) => {
      const games = L.order.map((id) => L.games[id]).filter((x) => x.group === g.id);
      return h('section', { class: 'shelf', id: 'sec-' + g.id, 'data-group': g.id, 'aria-labelledby': 'g-' + g.id },
        h('div', { class: 'shelf-head' },
          h('span', { class: 'shelf-ic', 'aria-hidden': 'true' }, g.icon),
          h('div', {}, h('h2', { id: 'g-' + g.id, class: 'shelf-title' }, g.title), h('p', { class: 'shelf-sub' }, g.sub))),
        h('div', { class: 'tiles' }, games.map((gm) => {
          const c = COPY[gm.id] || {};
          return h('a', { class: 'tile' + (gm.featured ? ' tile-wide' : ''), href: '#/play/' + gm.id, 'data-group': gm.group },
            h('span', { class: 'tile-icon', 'aria-hidden': 'true' }, gm.icon),
            h('span', { class: 'tile-text' },
              h('span', { class: 'tile-title' }, gm.title),
              h('span', { class: 'tile-blurb' }, c.blurb || gm.blurb)),
            h('span', { class: 'tile-badges' },
              c.age ? h('span', { class: 'badge' }, '🎂 ' + c.age) : null,
              c.who ? h('span', { class: 'badge' }, '👥 ' + c.who) : null));
        })));
    });

    app.replaceChildren(h('main', { class: 'screen home' },
      h('div', { class: 'sadu', 'aria-hidden': 'true' }),
      h('header', { class: 'hero' },
        h('div', { class: 'hero-top' }, h('h1', { class: 'brand' }, 'لَمّة'), soundBtn()),
        h('p', { class: 'tagline' }, 'ألعاب للعائلة كلها: على جوال واحد، أو كل واحد من جواله.')),
      greet,
      resume,
      live,
      nav,
      sections,
      h('footer', { class: 'foot' },
        h('div', { class: 'sadu sadu-thin', 'aria-hidden': 'true' }),
        h('p', {}, h('a', { class: 'link', href: '#/family' }, '👨‍👩‍👧 أفراد العائلة على هذا الجوال'), ' (للألعاب اللي يدور فيها الجوال)'),
        h('p', {}, 'الفكرة من ورقة صغيرة كتبها طفل بخط يده: «أبي ألغاز تمرّ على الكل… وتشتغل على أي تلفون».'),
        h('p', { class: 'muted' }, 'تشتغل بدون إنترنت بعد أول فتح (ما عدا الأونلاين). ثبّتها مثل التطبيق: في الآيفون زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»، وفي أندرويد قائمة المتصفح ثم «تثبيت التطبيق».'))));
    return () => live._cleanup && live._cleanup();
  }

  /* ---------- العائلة ---------- */
  function family() {
    function draw() {
      const ps = L.players();
      const list = ps.length
        ? h('ul', { class: 'fam-list' }, ps.map((p) => h('li', { class: 'fam-item' },
            h('span', { class: 'fi-av', 'aria-hidden': 'true' }, p.avatar),
            h('span', { class: 'fi-main' },
              h('b', {}, p.name),
              h('small', {}, '★ ' + (p.stars || 0) + ' نجمة')),
            h('select', { class: 'fi-age', 'aria-label': 'عمر ' + p.name, onchange: (e) => {
              const all = L.players(); const x = all.find((y) => y.id === p.id); x.age = e.target.value; L.savePlayers(all); draw();
            } }, Object.entries(L.AGES).map(([k, v]) => h('option', { value: k, selected: k === p.age ? true : null }, v.label))),
            h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف ' + p.name, onclick: () => {
              L.modal({ title: 'حذف ' + p.name + '؟', body: 'بتنحذف نجومه كمان.', actions: [
                { label: 'احذف', primary: true, onClick: () => { L.savePlayers(L.players().filter((y) => y.id !== p.id)); draw(); } },
                { label: 'إلغاء' }] });
            } }, '✕'))))
        : h('p', { class: 'empty' }, 'ابدأ بإضافة أول فرد. العمر يحدد صعوبة الأسئلة في «ألغاز الدور».');
      body.replaceChildren(list, h('div', { class: 'card-block' }, h('h2', { class: 'step-title' }, 'أضف فرد'), L.playerForm(() => draw())));
    }
    const body = h('div', { class: 'game-body' });
    app.replaceChildren(h('main', { class: 'screen' },
      h('header', { class: 'bar' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'رجوع', onclick: L.goHome }, '→'),
        h('h1', { class: 'bar-title' }, 'العائلة'),
        h('span', { class: 'icon-btn ghost', 'aria-hidden': 'true' })),
      body));
    draw();
  }

  /* ---------- شاشة لعبة ---------- */
  function play(id) {
    const g = L.games[id];
    if (!g) { location.hash = '#/'; return; }
    const body = h('div', { class: 'game-body' });
    const rulesBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'طريقة اللعب', onclick: () => {
      L.modal({ title: 'طريقة اللعب', body: h('ul', { class: 'rules' }, g.rules.map((r) => h('li', {}, r))) });
    } }, '؟');
    app.replaceChildren(h('main', { class: 'screen game-screen', 'data-group': g.group, 'data-game': g.id },
      h('header', { class: 'bar' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'رجوع للقائمة', onclick: L.goHome }, '→'),
        h('h1', { class: 'bar-title' }, h('span', { 'aria-hidden': 'true' }, g.icon + ' '), g.title),
        h('div', { class: 'bar-actions' }, rulesBtn, soundBtn())),
      body));
    try {
      cleanup = g.mount(body) || null;
    } catch (e) {
      console.error(e);
      body.replaceChildren(h('p', { class: 'empty' }, 'صار خطأ في تشغيل اللعبة. ارجع وجرّب مرة ثانية.'));
    }
  }

  function route() {
    if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
    cleanup = null;
    L.$$('#layer .modal-wrap').forEach((m) => m.remove());
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    const hash = location.hash.replace(/^#/, '') || '/';
    const fam = hash.match(/^\/f\/(\d{6})$/);
    if (fam) {
      const changed = L.store.get('family', null) !== fam[1];
      L.family.set(fam[1]);
      if (L.me()) { if (changed) { L.live.restart(); L.toast('دخلت عائلتكم 👨‍👩‍👧'); } location.replace('#/'); return; }
      L.onboard(app, () => location.replace('#/'), { joined: fam[1] });
      return;
    }
    if (!L.me()) { L.onboard(app, () => route()); window.scrollTo(0, 0); return; }
    if (hash === '/me') { L.onboard(app, () => { location.hash = '#/'; }, { back: true }); window.scrollTo(0, 0); return; }
    if (hash.startsWith('/play/')) play(hash.slice(6));
    else if (hash === '/online' || hash.startsWith('/room/')) cleanup = L.onlineRoute(app, hash) || null;
    else if (hash === '/family') family();
    else cleanup = home();
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', route);
  /* نافذتين مفتوحتين: خذ اللي حفظته الثانية بدل الكتابة فوقه */
  window.addEventListener('storage', (e) => {
    if (!e.key || !e.key.startsWith('lamma.')) return;
    if (e.key === 'lamma.family' || e.key === 'lamma.me') L.live.restart();
    const hsh = location.hash.replace(/^#/, '') || '/';
    if (['lamma.players', 'lamma.me', 'lamma.family'].includes(e.key) && (hsh === '/' || hsh === '/family')) route();
  });
  document.addEventListener('pointerdown', () => L.sound.unlock(), { once: true });
  route();
  if (L.me()) L.live.start();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
