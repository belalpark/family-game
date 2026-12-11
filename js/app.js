/* لَمّة — الواجهة الرئيسية والتنقل */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const app = document.getElementById('app');
  let cleanup = null;

  const GROUPS = [
    { id: 'all', title: 'تمرّ على الكل', sub: 'جوال واحد يدور بينكم، وكل واحد يجيه سؤال على قد عمره' },
    { id: 'ai', title: 'تحدّى الذكاء الاصطناعي', sub: 'العب ضد لاعبين آليين يفكرون ويخططون' },
    { id: 'kids', title: 'للصغار', sub: 'ألوان وأصوات وألعاب بلمسة وحدة' },
    { id: 'brain', title: 'شغّل مخك', sub: 'تحديات سريعة للذاكرة والكلمات' }
  ];

  function soundBtn() {
    const b = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'الصوت', title: 'الصوت' }, L.sound.muted ? '🔇' : '🔊');
    b.addEventListener('click', () => { const m = L.sound.toggle(); b.textContent = m ? '🔇' : '🔊'; if (!m) L.sound.click(); });
    return b;
  }

  /* ---------- الرئيسية ---------- */
  function home() {
    const players = L.players();
    const fam = h('section', { class: 'family-strip', 'aria-label': 'العائلة' },
      h('div', { class: 'fam-head' },
        h('h2', { class: 'fam-title' }, 'العائلة'),
        h('a', { class: 'link', href: '#/family' }, players.length ? 'تعديل' : 'إضافة')),
      players.length
        ? h('div', { class: 'fam-row' }, players.map((p) => h('a', { class: 'fam-av', href: '#/family', title: p.name },
            h('span', { class: 'fam-emo', 'aria-hidden': 'true' }, p.avatar), h('span', { class: 'fam-name' }, p.name),
            p.stars ? h('span', { class: 'fam-stars' }, '★ ' + p.stars) : null)),
            h('a', { class: 'fam-av fam-add', href: '#/family', 'aria-label': 'أضف فرد' }, h('span', { class: 'fam-emo' }, '+'), h('span', { class: 'fam-name' }, 'أضف')))
        : h('a', { class: 'fam-empty', href: '#/family' }, 'أضف أفراد العائلة وأعمارهم عشان تجي الألغاز على قد كل واحد'));

    const sections = GROUPS.map((g) => {
      const games = L.order.map((id) => L.games[id]).filter((x) => x.group === g.id);
      return h('section', { class: 'shelf', 'data-group': g.id, 'aria-labelledby': 'g-' + g.id },
        h('div', { class: 'shelf-head' },
          h('h2', { id: 'g-' + g.id, class: 'shelf-title' }, g.title),
          h('p', { class: 'shelf-sub' }, g.sub)),
        h('div', { class: 'tiles' }, games.map((gm) =>
          h('a', { class: 'tile' + (gm.featured ? ' tile-wide' : ''), href: '#/play/' + gm.id, 'data-group': gm.group },
            h('span', { class: 'tile-icon', 'aria-hidden': 'true' }, gm.icon),
            h('span', { class: 'tile-text' },
              h('span', { class: 'tile-title' }, gm.title),
              h('span', { class: 'tile-blurb' }, gm.blurb)),
            h('span', { class: 'tile-meta' }, gm.meta)))));
    });

    app.replaceChildren(h('main', { class: 'screen home' },
      h('div', { class: 'sadu', 'aria-hidden': 'true' }),
      h('header', { class: 'hero' },
        h('div', { class: 'hero-top' },
          h('h1', { class: 'brand' }, 'لَمّة'),
          soundBtn()),
        h('p', { class: 'tagline' }, 'ألعاب العائلة كلها في جوال واحد. تدور على الكل، وكل واحد على قد عمره.')),
      fam,
      h('a', { class: 'online-banner', href: '#/online', 'data-group': 'ai' },
        h('span', { class: 'ob-icon', 'aria-hidden': 'true' }, '🌐'),
        h('span', { class: 'ob-text' }, h('b', {}, 'العب أونلاين من أكثر من جهاز'), h('small', {}, 'كل واحد بجواله: برّا السالفة، الألغاز، أونو، جاكارو، سباق الحساب، إكس-أو')),
        h('span', { class: 'ob-go', 'aria-hidden': 'true' }, '‹')),
      sections,
      h('footer', { class: 'foot' },
        h('div', { class: 'sadu sadu-thin', 'aria-hidden': 'true' }),
        h('p', {}, 'الفكرة كُتبت بخط اليد في دفتر صغير: «أبي اللعبة فيها ألغاز تمرّ على الكل… وتشتغل على أي تلفون».'),
        h('p', { class: 'muted' }, 'تشتغل بدون إنترنت بعد أول فتح. لتثبيتها كتطبيق: في الآيفون اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»، وفي أندرويد من قائمة المتصفح «تثبيت التطبيق».'))));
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
        h('a', { class: 'icon-btn', href: '#/', 'aria-label': 'رجوع' }, '→'),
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
        h('a', { class: 'icon-btn', href: '#/', 'aria-label': 'رجوع للقائمة' }, '→'),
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
    if (hash.startsWith('/play/')) play(hash.slice(6));
    else if (hash === '/online' || hash.startsWith('/room/')) cleanup = L.onlineRoute(app, hash) || null;
    else if (hash === '/family') family();
    else home();
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', route);
  document.addEventListener('pointerdown', () => L.sound.unlock(), { once: true });
  route();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
