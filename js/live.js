/* لَمّة — أول شاشة (الاسم) + قائمة العائلة المباشرة + الدعوات
   الخصوصية: القائمة تظهر فقط لمن عنده نفس «رمز العائلة» (٦ أرقام)، ومحد غريب يشوف أسماء الأطفال. */
(function () {
  'use strict';
  const L = window.L, h = L.h;

  /* ---------- رمز العائلة ---------- */
  L.family = {
    code() {
      let c = L.store.get('family', null);
      if (!c) { c = String(L.rand(100000, 999999)); L.store.set('family', c); }
      return c;
    },
    set(c) { L.store.set('family', c); },
    link() { return location.origin + location.pathname + '#/f/' + L.family.code(); },
    share() {
      const link = L.family.link();
      const text = `انضم لعائلتنا في «لَمّة» 🎲 وخلنا نلعب سوا\n${link}`;
      if (navigator.share) return navigator.share({ title: 'لَمّة', text, url: link }).catch(() => {});
      if (navigator.clipboard) return navigator.clipboard.writeText(text).then(() => L.toast('نسخنا رابط العائلة، أرسله لهم'), () => L.toast(link));
      L.toast(link);
    }
  };

  /* ---------- أول شاشة: وش اسمك؟ ---------- */
  L.onboard = function (app, onDone, opts = {}) {
    const old = L.me();
    let avatar = old ? old.avatar : L.pick(L.AVATARS);
    let age = old ? old.age : null;
    const nameIn = h('input', { class: 'input ob-name', type: 'text', maxlength: '14', placeholder: 'اكتب اسمك هنا', 'aria-label': 'اسمك', autocomplete: 'off', value: old ? old.name : '' });
    const err = h('p', { class: 'form-err', role: 'alert' });
    const avs = h('div', { class: 'ob-avs', role: 'radiogroup', 'aria-label': 'اختر شكلك' }, L.AVATARS.map((a) => h('button', {
      type: 'button', class: 'ob-av' + (a === avatar ? ' on' : ''), role: 'radio', 'aria-checked': String(a === avatar), 'aria-label': a,
      onclick: (e) => { avatar = a; L.sound.pop(); L.$$('.ob-av', avs).forEach((x) => { x.classList.toggle('on', x === e.currentTarget); x.setAttribute('aria-checked', String(x === e.currentTarget)); }); big.textContent = a; }
    }, a)));
    const AGE_UI = [['small', '🧒', 'صغير', 'من ٤ إلى ٧'], ['mid', '👦', 'وسط', 'من ٨ إلى ١٢'], ['big', '🧑', 'كبير', '١٣ وفوق']];
    const ages = h('div', { class: 'ob-ages', role: 'radiogroup', 'aria-label': 'كم عمرك؟' }, AGE_UI.map(([k, e, t, r]) => h('button', {
      type: 'button', class: 'ob-age' + (k === age ? ' on' : ''), role: 'radio', 'aria-checked': String(k === age),
      onclick: (ev) => { age = k; L.sound.click(); L.$$('.ob-age', ages).forEach((x) => { x.classList.toggle('on', x === ev.currentTarget); x.setAttribute('aria-checked', String(x === ev.currentTarget)); }); }
    }, h('span', { class: 'oa-e' }, e), h('b', {}, t), h('small', {}, r))));
    const big = h('div', { class: 'ob-big', 'aria-hidden': 'true' }, avatar);
    let busy = false;
    const go = () => {
      const name = nameIn.value.trim();
      if (busy) return;
      if (!name) { err.textContent = 'اكتب اسمك أول ✍️'; nameIn.focus(); return; }
      if (!age) { err.textContent = 'اختر عمرك عشان تجيك أسئلة تناسبك'; return; }
      const fam = L.players();
      let pl = old && old.fid ? fam.find((p) => p.id === old.fid) : fam.find((p) => p.name === name);
      if (pl) { pl.name = name; pl.avatar = avatar; pl.age = age; L.savePlayers(fam); }
      else pl = L.addPlayer(name, avatar, age);
      busy = true;
      L.store.set('me', { name, avatar, age, fid: pl.id });
      L.sound.win();
      if (!old) L.confetti();
      L.live.restart();
      onDone();
    };
    nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    app.replaceChildren(h('main', { class: 'screen onboard' },
      h('div', { class: 'sadu', 'aria-hidden': 'true' }),
      opts.back ? h('header', { class: 'ob-top' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'رجوع', onclick: L.goHome }, '→')) : null,
      h('div', { class: 'ob-hero' }, big, h('h1', { class: 'ob-title' }, old ? 'عدّل اسمك' : 'أهلًا فيك في لَمّة!'), h('p', { class: 'ob-sub' }, 'اكتب اسمك عشان يشوفك أهلك في قائمة الأونلاين ويلعبون معك.')),
      opts.joined ? h('p', { class: 'ob-joined' }, '👨‍👩‍👧 دخلت عائلة رمزها ' + opts.joined) : null,
      h('label', { class: 'ob-q' }, '١. وش اسمك؟'), nameIn,
      h('label', { class: 'ob-q' }, '٢. كم عمرك؟'), ages,
      h('label', { class: 'ob-q' }, '٣. اختر شكلك'), avs,
      err,
      h('button', { class: 'btn btn-primary btn-block btn-lg ob-go', type: 'button', onclick: go }, old ? 'حفظ' : 'يلا نلعب! 🎉')));
    if (!old) setTimeout(() => nameIn.focus(), 300);
  };

  /* ---------- الاتصال بقائمة العائلة المباشرة ---------- */
  L.live = (function () {
    let ws = null, closed = true, retry = 0, retryT = null, pingT = null, roster = [], state = 'off', status = 'متاح';
    const subs = new Set();
    const notify = () => subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    const myPid = () => L.store.get('pid', null);
    function url() {
      const me = L.me();
      return `${L.SERVER}/family/${L.family.code()}?pid=${myPid()}&name=${encodeURIComponent(me.name)}&avatar=${encodeURIComponent(me.avatar)}&age=${me.age}&status=${encodeURIComponent(status)}`;
    }
    function open() {
      clearTimeout(retryT);
      if (closed || !L.me() || !myPid()) return;
      state = 'connecting'; notify();
      try { ws = new WebSocket(url()); } catch (e) { return later(); }
      ws.onopen = () => { retry = 0; state = 'online'; notify(); clearInterval(pingT); pingT = setInterval(() => send({ t: 'ping' }), 25000); };
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch (err) { return; }
        if (m.t === 'welcome' || m.t === 'roster') { roster = m.players || []; notify(); }
        else if (m.t === 'msg' && m.d && m.d.k === 'invite') invited(m.from, m.d);
      };
      ws.onclose = (e) => { clearInterval(pingT); if (closed) return; state = e.code === 4000 ? 'replaced' : 'offline'; notify(); if (e.code !== 4000) later(); };
      ws.onerror = () => {};
    }
    function later() { retryT = setTimeout(open, Math.min(15000, 1000 * 2 ** retry++)); }
    function send(o) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; }
    function invited(from, d) {
      const p = roster.find((x) => x.pid === from) || { name: d.name || 'واحد من العائلة', avatar: d.avatar || '🙂' };
      if (location.hash === '#/room/' + d.room || L.$('.modal-wrap[data-invite="' + d.room + '"]')) return;
      L.sound.win();
      L.modal({
        tag: d.room,
        title: `${p.avatar} ${p.name} يدعوك تلعب معه!`,
        body: h('p', {}, d.game ? `اللعبة: ${d.game}` : 'في غرفة جاهزة، ادخل وانتظر اختيار اللعبة.'),
        actions: [{ label: 'يلا ادخل 🎮', primary: true, onClick: () => { location.hash = '#/room/' + d.room; } }, { label: 'بعدين' }]
      });
    }
    function start() {
      if (!closed) return;
      if (!myPid()) L.store.set('pid', (Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).replace(/[^a-z0-9]/g, '').slice(0, 24));
      closed = false; retry = 0; open();
    }
    function stop() { closed = true; clearTimeout(retryT); clearInterval(pingT); try { ws && ws.close(1000); } catch (e) { /* */ } state = 'off'; roster = []; notify(); }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !closed && (!ws || ws.readyState > 1)) { retry = 0; open(); } });
    return {
      start, stop,
      restart() { stop(); start(); },
      on(f) { subs.add(f); return () => subs.delete(f); },
      roster: () => roster,
      others: () => roster.filter((p) => p.pid !== myPid()),
      state: () => state,
      setStatus(s) { status = s; send({ t: 'info', status: s }); },
      invite(pids, room, game) {
        const me = L.me();
        pids.forEach((pid) => send({ t: 'to', to: pid, d: { k: 'invite', room, game, name: me && me.name, avatar: me && me.avatar } }));
      }
    };
  })();

  /* ---------- بطاقة «مين أونلاين الحين» في الرئيسية ---------- */
  L.liveCard = function () {
    const box = h('section', { class: 'live-card', 'data-group': 'ai', 'aria-labelledby': 'live-h' });
    const picked = new Set();
    let unsub = null, up = null;
    function draw() {
      if (!document.body.contains(box) && unsub && box.dataset.drawn) { unsub(); return; }
      box.dataset.drawn = '1';
      const others = L.live.others();
      const st = L.live.state();
      [...picked].forEach((pid) => { if (!others.some((p) => p.pid === pid)) picked.delete(pid); });
      const head = h('div', { class: 'lc-head' },
        h('h2', { id: 'live-h', class: 'lc-title' }, h('span', { class: 'lc-dot ' + st, 'aria-hidden': 'true' }), 'أونلاين الحين', others.length ? h('span', { class: 'lc-count' }, others.length) : null),
        h('button', { class: 'chip-btn lc-share', type: 'button', onclick: () => L.family.share() }, '➕ ادعُ العائلة'));
      let content;
      if (up === false || st === 'offline' && up !== true) {
        content = h('p', { class: 'lc-empty' }, 'الأونلاين مو شغّال الحين. العبوا على جوال واحد، وجرّبوا بعد شوي.');
      } else if (st === 'connecting' && !others.length) {
        content = h('p', { class: 'lc-empty' }, 'ندوّر على أهلك… ⏳');
      } else if (!others.length) {
        content = h('div', { class: 'lc-empty' }, h('p', {}, 'ما فيه أحد من العائلة أونلاين الحين.'), h('p', { class: 'muted' }, 'أرسل لهم رابط العائلة، وأول ما يفتحونه يطلعون هنا.'));
      } else {
        content = h('div', {},
          h('p', { class: 'lc-hint' }, 'اضغط على اللي تبي تلعب معهم:'),
          h('div', { class: 'lc-list' }, others.map((p) => {
            const on = picked.has(p.pid);
            const busy = p.status && p.status !== 'متاح';
            return h('button', { type: 'button', class: 'lc-p' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { on ? picked.delete(p.pid) : picked.add(p.pid); L.sound.click(); draw(); } },
              h('span', { class: 'lc-av' }, p.avatar, h('i', { class: 'lc-on', 'aria-hidden': 'true' }), on ? h('b', { class: 'lc-tick' }, '✓') : null),
              h('span', { class: 'lc-name' }, p.name),
              h('small', { class: busy ? 'busy' : '' }, busy ? p.status : 'متاح'));
          })),
          h('button', { class: 'btn btn-primary btn-block', type: 'button', disabled: picked.size ? null : true, onclick: () => {
            const room = String(L.rand(10000, 99999));
            L.pendingInvite = { room, pids: [...picked] };
            location.hash = '#/room/' + room;
          } }, picked.size ? `العب مع ${picked.size === 1 ? 'اللي اخترته' : picked.size + ' من العائلة'} 🎮` : 'اختر واحد أو أكثر'));
      }
      box.replaceChildren(head, content, h('p', { class: 'lc-code' }, 'رمز عائلتكم: ', h('bdi', { dir: 'ltr' }, L.family.code()), ' · ', h('a', { href: '#/online' }, 'غرفة برمز')));
    }
    unsub = L.live.on(draw);
    L.live.start();
    L.serverUp().then((ok) => { up = ok; draw(); });
    draw();
    box._cleanup = () => unsub && unsub();
    return box;
  };
})();
