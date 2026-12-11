/* لَمّة — خادم الغرف
   كل غرفة = Durable Object واحد باسم رمز الغرفة.
   الخادم يمرّر الرسائل بين الأجهزة فقط؛ منطق اللعب يعمل على جهاز المضيف.
   إذا انقطع المضيف يصير أقدم لاعب متصل هو المضيف ويستلم آخر نسخة محفوظة من اللعبة. */

const ALLOWED_ORIGINS = [
  'https://belalpark.github.io',
  'http://localhost:8765',
  'http://127.0.0.1:8765'
];
const MAX_SNAPSHOT = 120000;
const IDLE_CLEANUP_MS = 12 * 60 * 60 * 1000;

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/(room|family)\/(\d{5,6})$/);
    if (m) {
      const origin = request.headers.get('Origin') || '';
      if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ error: 'origin not allowed' }, 403);
      /* غرفة لعب: room/12345 — قائمة العائلة المباشرة: family/123456 */
      const name = m[1] === 'family' ? 'fam:' + m[2] : m[2];
      const stub = env.ROOMS.get(env.ROOMS.idFromName(name));
      return stub.fetch(request);
    }
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: 'lamma-rooms' });
    return json({ error: 'not found' }, 404);
  }
};

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  sockets() {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === 1 || ws.readyState === 0);
  }

  roster() {
    const seen = new Map();
    for (const ws of this.sockets()) {
      const a = ws.deserializeAttachment();
      if (a && a.pid && !seen.has(a.pid)) seen.set(a.pid, a);
    }
    return [...seen.values()].sort((x, y) => x.joined - y.joined);
  }

  send(ws, obj) {
    try { ws.send(JSON.stringify(obj)); } catch (e) { /* socket gone */ }
  }

  sendTo(pid, obj) {
    for (const ws of this.ctx.getWebSockets(pid)) this.send(ws, obj);
  }

  broadcast(obj, exceptPid) {
    for (const ws of this.sockets()) {
      const a = ws.deserializeAttachment();
      if (a && a.pid !== exceptPid) this.send(ws, obj);
    }
  }

  async ensureHost() {
    const players = this.roster();
    let host = await this.ctx.storage.get('host');
    if (!players.length) return null;
    if (!host || !players.some((p) => p.pid === host)) {
      host = players[0].pid;
      await this.ctx.storage.put('host', host);
      const snap = (await this.ctx.storage.get('snap')) || null;
      this.sendTo(host, { t: 'host', host, snap });
    }
    return host;
  }

  async announce() {
    const host = await this.ensureHost();
    this.broadcast({ t: 'roster', players: this.roster(), host });
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'expected websocket' }, 426);
    const url = new URL(request.url);
    const clean = (v, n) => String(v || '').replace(/[<>]/g, '').slice(0, n);
    const pid = clean(url.searchParams.get('pid'), 40);
    if (!/^[a-z0-9]{6,40}$/i.test(pid)) return json({ error: 'bad pid' }, 400);
    const age = ['small', 'mid', 'big'].includes(url.searchParams.get('age')) ? url.searchParams.get('age') : 'mid';
    const family = url.pathname.startsWith('/family/');
    const info = {
      pid,
      name: clean(url.searchParams.get('name'), 20) || 'لاعب',
      avatar: clean(url.searchParams.get('avatar'), 12) || '🙂',
      age,
      status: clean(url.searchParams.get('status'), 40),
      joined: Date.now()
    };

    for (const old of this.ctx.getWebSockets(pid)) {
      const a = old.deserializeAttachment();
      if (a && a.joined) info.joined = Math.min(info.joined, a.joined);
      try { old.close(4000, 'replaced'); } catch (e) { /* */ }
    }
    if (this.roster().length >= (family ? 40 : 12) && !this.ctx.getWebSockets(pid).length) return json({ error: 'room full' }, 403);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [pid]);
    server.serializeAttachment(info);

    let host = await this.ctx.storage.get('host');
    const others = this.roster().filter((p) => p.pid !== pid);
    if (!host || (!others.some((p) => p.pid === host) && host !== pid)) {
      host = others.length ? others[0].pid : pid;
      await this.ctx.storage.put('host', host);
    }
    const snap = host === pid ? (await this.ctx.storage.get('snap')) || null : null;
    this.send(server, { t: 'welcome', you: pid, host, snap, players: this.roster() });
    this.broadcast({ t: 'roster', players: this.roster(), host }, pid);
    await this.ctx.storage.deleteAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_SNAPSHOT + 2000) return;
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    const me = ws.deserializeAttachment();
    if (!me) return;
    if (m.t === 'ping') return this.send(ws, { t: 'pong', at: Date.now() });
    if (m.t === 'info') {
      me.status = String(m.status || '').replace(/[<>]/g, '').slice(0, 40);
      ws.serializeAttachment(me);
      return this.announce();
    }
    if (m.t === 'to') {
      const msg = { t: 'msg', from: me.pid, d: m.d };
      if (m.to === 'all') this.broadcast(msg);
      else if (m.to === 'others') this.broadcast(msg, me.pid);
      else if (m.to === 'host') { const host = await this.ctx.storage.get('host'); if (host) this.sendTo(host, msg); }
      else if (typeof m.to === 'string') this.sendTo(m.to, msg);
      return;
    }
    if (m.t === 'save') {
      const host = await this.ctx.storage.get('host');
      if (host !== me.pid) return;
      if (m.s == null) await this.ctx.storage.delete('snap');
      else if (JSON.stringify(m.s).length <= MAX_SNAPSHOT) await this.ctx.storage.put('snap', m.s);
    }
  }

  async webSocketClose(ws) {
    try { ws.close(1000, 'bye'); } catch (e) { /* already closed */ }
    await this.afterLeave();
  }

  async webSocketError() {
    await this.afterLeave();
  }

  async afterLeave() {
    await this.announce();
    if (!this.roster().length) await this.ctx.storage.setAlarm(Date.now() + IDLE_CLEANUP_MS);
  }

  async alarm() {
    if (!this.roster().length) await this.ctx.storage.deleteAll();
  }
}
