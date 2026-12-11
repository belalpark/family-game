/* لَمّة أونلاين — الاتصال، الغرفة، والمضيف
   الفكرة: جهاز المضيف يشغّل منطق اللعبة، ويرسل لكل جهاز «ما يشوفه» فقط.
   الأجهزة الثانية ترسل حركاتها للمضيف. الخادم يمرّر الرسائل ويحفظ آخر نسخة من اللعبة. */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  L.SERVER = L.store.get('server', null) || (isLocal ? 'ws://127.0.0.1:8787' : 'wss://lamma-rooms.alshahethi-group.workers.dev');

  L.online = { games: {}, order: [] };
  L.online.register = (g) => { L.online.games[g.id] = g; L.online.order.push(g.id); };

  /* ---------- هوية الجهاز واللاعب ---------- */
  function deviceId() {
    let id = L.store.get('pid', null);
    if (!id) {
      id = (Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).replace(/[^a-z0-9]/g, '').slice(0, 24);
      L.store.set('pid', id);
    }
    return id;
  }
  L.me = () => L.store.get('me', null);
  const setMe = (p) => L.store.set('me', { name: p.name, avatar: p.avatar, age: p.age, fid: p.id || null });

  function whoAmI(container, onDone) {
    const ps = L.players();
    const form = h('details', { class: 'add-more' }, h('summary', {}, '+ شخص جديد'), L.playerForm((pl) => { setMe(pl); onDone(); }));
    if (!ps.length) form.open = true;
    container.replaceChildren(h('div', {},
      h('h2', { class: 'step-title' }, 'مين أنت على هذا الجهاز؟'),
      h('p', { class: 'muted' }, 'اسمك وعمرك يظهرون للباقين، والعمر يحدد صعوبة أسئلتك.'),
      ps.length ? h('div', { class: 'pick-list' }, ps.map((p) => h('button', { class: 'pick', type: 'button', onclick: () => { setMe(p); L.sound.click(); onDone(); } },
        h('span', { class: 'pick-av' }, p.avatar), h('span', { class: 'pick-name' }, p.name), h('span', { class: 'pick-age' }, L.AGES[p.age].label)))) : null,
      form));
  }

  /* ---------- الاتصال بالخادم ---------- */
  function connect(code, me, on) {
    let ws = null, closed = false, retry = 0, pingT = null, retryT = null;
    const url = () => `${L.SERVER}/room/${code}?pid=${deviceId()}&name=${encodeURIComponent(me.name)}&avatar=${encodeURIComponent(me.avatar)}&age=${me.age}`;
    function open() {
      clearTimeout(retryT);
      if (closed) return;
      on.status('connecting');
      try { ws = new WebSocket(url()); } catch (e) { return schedule(); }
      ws.onopen = () => { retry = 0; on.status('online'); clearInterval(pingT); pingT = setInterval(() => send({ t: 'ping' }), 25000); };
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } on.message(m); };
      ws.onclose = (e) => {
        clearInterval(pingT);
        if (closed) return;
        if (e.code === 4000) { on.status('replaced'); return; }
        on.status('offline');
        schedule();
      };
      ws.onerror = () => {};
    }
    function schedule() { retryT = setTimeout(open, Math.min(8000, 600 * 2 ** retry++)); }
    function send(o) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; }
    const onVis = () => { if (document.visibilityState === 'visible' && !closed && (!ws || ws.readyState > 1)) { retry = 0; open(); } };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', onVis);
    open();
    return {
      send,
      close() { closed = true; clearInterval(pingT); clearTimeout(retryT); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('online', onVis); try { ws && ws.close(1000); } catch (e) { /* */ } }
    };
  }

  /* هل الخادم شغّال؟ */
  L.serverUp = function () {
    const url = L.SERVER.replace(/^ws/, 'http') + '/health';
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = setTimeout(() => ctrl && ctrl.abort(), 6000);
    return fetch(url, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-store' })
      .then((r) => r.ok).catch(() => false).finally(() => clearTimeout(t));
  };

  /* ---------- شاشة «العب أونلاين» ---------- */
  function onlineHome(app) {
    const body = h('div', { class: 'game-body' });
    app.replaceChildren(h('main', { class: 'screen', 'data-group': 'ai' },
      h('header', { class: 'bar' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'رجوع', onclick: L.goHome }, '→'), h('h1', { class: 'bar-title' }, '🌐 العب أونلاين'), h('span', { class: 'icon-btn ghost' })),
      body));
    function draw() {
      const me = L.me();
      if (!me) return whoAmI(body, draw);
      const codeIn = h('input', { class: 'input code-in', type: 'text', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '5', placeholder: 'رمز الغرفة', 'aria-label': 'رمز الغرفة', dir: 'ltr', autocomplete: 'off' });
      const err = h('p', { class: 'form-err', role: 'alert' });
      const join = () => {
        const c = codeIn.value.replace(/\D/g, '');
        if (c.length !== 5) { err.textContent = 'الرمز ٥ أرقام. اطلبه من اللي أنشأ الغرفة.'; return; }
        location.hash = '#/room/' + c;
      };
      codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
      const notice = h('p', { class: 'net-banner', hidden: true, role: 'status' }, 'اللعب أونلاين غير متاح الحين. الألعاب على جوال واحد شغّالة عادي، وجرّب الأونلاين بعد شوي.');
      L.serverUp().then((ok) => { notice.hidden = ok; });
      body.replaceChildren(h('div', { class: 'online-home' },
        notice,
        h('div', { class: 'me-card' }, h('span', { class: 'me-av' }, me.avatar), h('span', { class: 'me-main' }, h('small', {}, 'أنت'), h('b', {}, me.name)),
          h('button', { class: 'chip-btn', type: 'button', onclick: () => whoAmI(body, draw) }, 'تغيير')),
        h('button', { class: 'btn btn-primary btn-block btn-lg', type: 'button', onclick: () => {
          const c = String(L.rand(10000, 99999));
          location.hash = '#/room/' + c;
        } }, 'أنشئ غرفة جديدة'),
        h('div', { class: 'or' }, h('span', {}, 'أو ادخل غرفة موجودة')),
        h('div', { class: 'join-row' }, codeIn, h('button', { class: 'btn', type: 'button', onclick: join }, 'دخول')),
        err,
        h('ol', { class: 'how' },
          h('li', {}, 'واحد منكم ينشئ غرفة ويرسل الرابط للباقين.'),
          h('li', {}, 'كل واحد يفتح الرابط من جواله ويختار اسمه.'),
          h('li', {}, 'اللي أنشأ الغرفة يختار اللعبة ويبدأ. الأماكن الفاضية في أونو وجاكارو يكملها لاعبين آليين.'))));
    }
    draw();
    return null;
  }

  /* ---------- شاشة الغرفة ---------- */
  function roomScreen(app, code) {
    const me = L.me();
    const head = h('header', { class: 'bar' });
    const strip = h('div', { class: 'room-strip' });
    const main = h('div', { class: 'game-body room-main' });
    const status = h('span', { class: 'net-dot', title: 'الاتصال' });
    let net = null, players = [], hostPid = null, myPid = deviceId(), lastView = null, netState = 'connecting';
    let G = { g: null, opts: {}, state: null, seq: 0 };
    const timers = new Set();
    let invitedSet = new Set();
    const isHost = () => hostPid === myPid;
    L.live.setStatus('يلعب في غرفة');
    L.store.set('lastRoom', { code, at: Date.now() });
    const openedAt = Date.now();
    const slowT = setTimeout(() => render(), 8200);
    const unLive = L.live.on(() => { if (main.dataset.k === 'lobby') lobby(); });

    head.append(
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'اطلع من الغرفة', onclick: leave }, '→'),
      h('h1', { class: 'bar-title' }, 'غرفة ', h('bdi', { dir: 'ltr' }, code)),
      status);
    app.replaceChildren(h('main', { class: 'screen room', 'data-group': 'ai' }, head, strip, main));

    if (!me) {
      let inner = null;
      whoAmI(main, () => { inner = roomScreen(app, code); });
      return () => { if (typeof inner === 'function') inner(); };
    }

    function leave() {
      L.modal({ title: 'تطلع من الغرفة؟', body: isHost() && G.g ? 'أنت المضيف. إذا طلعت ينتقل التحكم لأقدم لاعب ويكمل اللعب.' : 'تقدر ترجع لها بنفس الرابط.', actions: [
        { label: 'اطلع', primary: true, onClick: () => { L.store.set('lastRoom', null); location.replace('#/'); } },
        { label: 'ابقَ' }] });
    }

    /* ---------- جهة المضيف ---------- */
    const api = {
      later(fn, ms) { const t = setTimeout(() => { timers.delete(t); if (isHost()) fn(); }, ms); timers.add(t); return t; },
      clear() { timers.forEach(clearTimeout); timers.clear(); },
      update: () => pushAll(),
      now: () => Date.now()
    };
    function viewFor(pid) {
      if (!G.g) return { g: null, seq: G.seq };
      const game = L.online.games[G.g];
      return Object.assign({ g: G.g, seq: G.seq }, game.view(G.state, pid, players));
    }
    function presence() {
      if (!G.g) return;
      const game = L.online.games[G.g];
      if (game && game.presence) { try { game.presence(G.state, players.map((p) => p.pid), api); } catch (e) { console.error(e); } }
    }
    function pushAll() {
      if (!isHost()) return;
      presence();
      G.seq++;
      for (const p of players) {
        if (p.pid === myPid) continue;
        net.send({ t: 'to', to: p.pid, d: { k: 'view', v: viewFor(p.pid) } });
      }
      lastView = viewFor(myPid);
      net.send({ t: 'save', s: G });
      render();
    }
    function hostAct(from, a) {
      if (a && a.sys === 'start') {
        const game = L.online.games[a.g];
        if (!game || G.g) return;
        const list = players.slice(0, game.max);
        if (list.length < game.min) { if (from === myPid) L.toast(`هذي اللعبة تحتاج ${game.min} لاعبين على الأقل`); return; }
        api.clear();
        G = { g: a.g, opts: a.opts || {}, state: null, seq: G.seq };
        G.state = game.create(list, G.opts, api);
        return pushAll();
      }
      if (a && a.sys === 'end') { api.clear(); G = { g: null, opts: {}, state: null, seq: G.seq }; return pushAll(); }
      if (!G.g || !a) return;
      const game = L.online.games[G.g];
      try { game.act(G.state, from, a, api); } catch (e) { console.error(e); }
      pushAll();
    }
    function becomeHost(snap) {
      if (snap && snap.g && L.online.games[snap.g]) {
        G = snap;
        const game = L.online.games[G.g];
        api.clear();
        if (game.resume) game.resume(G.state, api);
      } else if (snap) G = snap;
      pushAll();
    }

    /* ---------- الرسائل ---------- */
    function send(a) {
      if (isHost()) hostAct(myPid, a);
      else if (!net.send({ t: 'to', to: 'host', d: { k: 'act', a } })) L.toast('الاتصال مقطوع، نحاول نرجع…');
    }
    function onMessage(m) {
      if (m.t === 'welcome') {
        players = m.players || []; hostPid = m.host;
        if (isHost()) becomeHost(m.snap);
        else net.send({ t: 'to', to: 'host', d: { k: 'hello' } });
        if (L.pendingInvite && L.pendingInvite.room === code) {
          L.live.invite(L.pendingInvite.pids, code);
          L.toast(`أرسلنا الدعوة لـ ${L.pendingInvite.pids.length === 1 ? 'واحد' : L.pendingInvite.pids.length} من العائلة 📨`, 2500);
          invitedSet = new Set(L.pendingInvite.pids);
          L.pendingInvite = null;
        }
        render();
      } else if (m.t === 'roster') {
        const wasHost = isHost();
        players = m.players || []; hostPid = m.host;
        if (isHost() && wasHost) pushAll(); else render();
      } else if (m.t === 'host') {
        hostPid = m.host;
        if (isHost()) { L.toast('صرت أنت المضيف 👑'); becomeHost(m.snap); }
      } else if (m.t === 'msg') {
        const d = m.d || {};
        if (d.k === 'view' && m.from === hostPid) { lastView = d.v; render(); }
        else if (d.k === 'act' && isHost()) hostAct(m.from, d.a);
        else if (d.k === 'hello' && isHost()) net.send({ t: 'to', to: m.from, d: { k: 'view', v: viewFor(m.from) } });
      }
    }
    net = connect(code, me, {
      status(s) { netState = s; status.className = 'net-dot ' + s; status.title = { online: 'متصل', connecting: 'جاري الاتصال', offline: 'مقطوع، نحاول نرجع', replaced: 'فتحت الغرفة من صفحة ثانية' }[s] || s; if (s !== 'online') render(); },
      message: onMessage
    });

    /* ---------- الرسم ---------- */
    function drawStrip() {
      strip.replaceChildren(...players.map((p) => h('span', { class: 'rs-p' + (p.pid === myPid ? ' me' : '') , title: p.name },
        h('span', { class: 'rs-av' }, p.avatar, p.pid === hostPid ? h('i', { class: 'crown', 'aria-label': 'المضيف' }, '👑') : null),
        h('small', {}, p.pid === myPid ? 'أنت' : p.name))));
    }
    function shareLink() {
      const link = location.origin + location.pathname + '#/room/' + code;
      const text = `تعال نلعب «لَمّة» 🎲 رمز الغرفة ${code}\n${link}`;
      if (navigator.share) navigator.share({ title: 'لَمّة', text, url: link }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => L.toast('نسخنا الرابط، أرسله للعائلة'), () => L.toast(link));
      else L.toast(link);
    }
    let pickGame = null, pickOpts = {};
    function lobby() {
      const hostP = players.find((p) => p.pid === hostPid);
      const parts = [
        h('div', { class: 'share-card' },
          h('small', {}, 'رمز الغرفة'),
          h('div', { class: 'share-code', dir: 'ltr' }, code),
          h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: shareLink }, 'أرسل الرابط للعائلة'),
          h('p', { class: 'muted' }, 'الباقين يفتحون الرابط، أو يدخلون الرمز من «العب أونلاين».')),
        h('h3', { class: 'sub-title' }, `في الغرفة (${players.length})`),
        h('ul', { class: 'room-list' }, players.map((p) => h('li', {}, h('span', { class: 'pick-av' }, p.avatar), h('b', {}, p.name + (p.pid === myPid ? ' (أنت)' : '')),
          h('small', {}, L.AGES[p.age] ? L.AGES[p.age].label : ''), p.pid === hostPid ? h('span', { class: 'host-tag' }, '👑 المضيف') : null)))
      ];
      const inRoom = new Set(players.map((p) => p.pid));
      const liveOthers = L.live.others().filter((p) => !inRoom.has(p.pid));
      if (liveOthers.length) {
        parts.push(h('h3', { class: 'sub-title' }, 'ادعُ من الأونلاين'));
        parts.push(h('div', { class: 'lc-list' }, liveOthers.map((p) => h('button', { type: 'button', class: 'lc-p' + (invitedSet.has(p.pid) ? ' sent' : ''), onclick: () => {
          L.live.invite([p.pid], code); invitedSet.add(p.pid); L.sound.click(); L.toast('أرسلنا الدعوة لـ' + p.name + ' 📨'); lobby();
        } }, h('span', { class: 'lc-av' }, p.avatar, h('i', { class: 'lc-on' })), h('span', { class: 'lc-name' }, p.name), h('small', {}, invitedSet.has(p.pid) ? 'انرسلت ✓' : 'اضغط للدعوة')))));
      }
      if (isHost()) {
        parts.push(h('h3', { class: 'sub-title' }, 'اختر اللعبة'));
        parts.push(h('div', { class: 'og-grid' }, L.online.order.map((id) => {
          const g = L.online.games[id];
          const enough = players.length >= g.min;
          return h('button', { type: 'button', class: 'og' + (pickGame === id ? ' on' : '') + (enough ? '' : ' few'), onclick: () => { pickGame = id; pickOpts = {}; (g.options || []).forEach((o) => { pickOpts[o.key] = o.def; }); L.sound.click(); render(); } },
            h('span', { class: 'og-ic' }, g.icon), h('b', {}, g.title), h('small', {}, enough ? g.note : `تحتاج ${g.min} لاعبين`));
        })));
        if (pickGame) {
          const g = L.online.games[pickGame];
          parts.push(h('div', { class: 'og-opts' },
            (g.options || []).map((o) => h('div', {}, h('label', { class: 'lbl' }, o.label),
              h('div', { class: 'seg', style: { gridTemplateColumns: `repeat(${Math.min(o.choices.length, 4)}, 1fr)` } }, o.choices.map(([v, lab]) =>
                h('button', { type: 'button', class: 'seg-opt' + (pickOpts[o.key] === v ? ' on' : ''), onclick: () => { pickOpts[o.key] = v; render(); } }, h('b', {}, lab)))))),
            h('button', { class: 'btn btn-primary btn-block btn-lg', type: 'button', disabled: players.length < g.min ? true : null, onclick: (e) => { if (e.currentTarget.dataset.sent) return; e.currentTarget.dataset.sent = '1'; e.currentTarget.disabled = true; send({ sys: 'start', g: pickGame, opts: pickOpts }); } }, 'ابدأ ' + g.title)));
        }
      } else {
        parts.push(h('p', { class: 'wait-host' }, `ننتظر ${hostP ? hostP.avatar + ' ' + hostP.name : 'المضيف'} يختار اللعبة…`));
      }
      stopLocal();
      main.replaceChildren(h('div', { class: 'lobby' }, parts));
      main.dataset.k = 'lobby';
    }
    function stopLocal() {
      const st = main._st || {};
      Object.keys(st).forEach((k) => { if (k.startsWith('tick') && st[k]) clearInterval(st[k]); });
      if (st.raf) cancelAnimationFrame(st.raf);
    }
    function render() {
      drawStrip();
      if (netState === 'replaced') { main.dataset.k = ''; main.replaceChildren(h('p', { class: 'empty' }, 'فتحت هذي الغرفة من صفحة ثانية على نفس الجهاز. كمّل اللعب هناك.')); return; }
      const banner = netState === 'online' ? null : h('p', { class: 'net-banner' }, netState === 'offline' ? 'انقطع الاتصال… نحاول نرجع تلقائيًا' : 'جاري الاتصال…');
      const old = L.$('.net-banner', app); if (old) old.remove();
      if (banner) strip.after(banner);
      if (!lastView) {
        if (Date.now() - openedAt > 8000 && netState !== 'online') {
          main.dataset.k = 'fail';
          main.replaceChildren(h('div', { class: 'big-msg' },
            h('h2', {}, 'ما قدرنا ندخل الغرفة 😕'),
            h('p', {}, 'تأكد إن الإنترنت شغّال. الألعاب على جوال واحد تشتغل بدون إنترنت.'),
            h('div', { class: 'btn-row', style: { marginTop: '18px' } },
              h('button', { class: 'btn btn-primary', type: 'button', onclick: () => location.reload() }, 'حاول مرة ثانية'),
              h('button', { class: 'btn', type: 'button', onclick: L.goHome }, 'ارجع للرئيسية'))));
        } else if (!main.childElementCount || main.dataset.k === 'fail') { main.dataset.k = ''; main.replaceChildren(h('p', { class: 'empty' }, 'جاري الدخول للغرفة…')); }
        return;
      }
      if (!lastView.g) return lobby();
      const game = L.online.games[lastView.g];
      if (!game) return;
      if (main.dataset.k !== 'g-' + lastView.g) { stopLocal(); main.replaceChildren(); main.dataset.k = 'g-' + lastView.g; main._st = {}; }
      const ctx = { me: myPid, host: isHost(), players, hostPid, rerender: () => render(), endGame: () => L.modal({ title: 'ننهي اللعبة؟', body: 'بترجعون كلكم للغرفة.', actions: [{ label: 'أنهِ اللعبة', primary: true, onClick: () => send({ sys: 'end' }) }, { label: 'كمّل' }] }) };
      try { game.render(main, lastView, send, ctx); } catch (e) { console.error(e); }
    }
    render();

    return () => { api.clear(); stopLocal(); unLive(); clearTimeout(slowT); L.live.setStatus('متاح'); net && net.close(); };
  }

  L.onlineRoute = function (app, hash) {
    if (hash === '/online') return onlineHome(app);
    const m = hash.match(/^\/room\/(\d{5})$/);
    if (m) return roomScreen(app, m[1]);
    location.hash = '#/online';
    return null;
  };

  /* أدوات مشتركة لعرض الألعاب أونلاين */
  L.online.hostBar = (ctx) => (ctx.host ? h('div', { class: 'host-bar' }, h('button', { class: 'chip-btn ghost', type: 'button', onclick: ctx.endGame }, '⏹ أنهِ اللعبة وارجع للغرفة')) : null);
  L.online.nameOf = (players, pid) => { const p = players.find((x) => x.pid === pid); return p ? p.name : '؟'; };
})();
