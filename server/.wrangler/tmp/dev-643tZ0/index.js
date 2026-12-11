var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.js
var ALLOWED_ORIGINS = [
  "https://belalpark.github.io",
  "http://localhost:8765",
  "http://127.0.0.1:8765"
];
var MAX_SNAPSHOT = 12e4;
var IDLE_CLEANUP_MS = 12 * 60 * 60 * 1e3;
var json = /* @__PURE__ */ __name((obj, status = 200) => new Response(JSON.stringify(obj), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*" }
}), "json");
var src_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/(room|family)\/(\d{5,6})$/);
    if (m) {
      const origin = request.headers.get("Origin") || "";
      if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ error: "origin not allowed" }, 403);
      const name = m[1] === "family" ? "fam:" + m[2] : m[2];
      const stub = env.ROOMS.get(env.ROOMS.idFromName(name));
      return stub.fetch(request);
    }
    if (url.pathname === "/" || url.pathname === "/health") return json({ ok: true, service: "lamma-rooms" });
    return json({ error: "not found" }, 404);
  }
};
var Room = class {
  static {
    __name(this, "Room");
  }
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
  sockets() {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === 1 || ws.readyState === 0);
  }
  roster() {
    const seen = /* @__PURE__ */ new Map();
    for (const ws of this.sockets()) {
      const a = ws.deserializeAttachment();
      if (a && a.pid && !seen.has(a.pid)) seen.set(a.pid, a);
    }
    return [...seen.values()].sort((x, y) => x.joined - y.joined);
  }
  send(ws, obj) {
    try {
      ws.send(JSON.stringify(obj));
    } catch (e) {
    }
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
    let host = await this.ctx.storage.get("host");
    if (!players.length) return null;
    if (!host || !players.some((p) => p.pid === host)) {
      host = players[0].pid;
      await this.ctx.storage.put("host", host);
      const snap = await this.ctx.storage.get("snap") || null;
      this.sendTo(host, { t: "host", host, snap });
    }
    return host;
  }
  async announce() {
    const host = await this.ensureHost();
    this.broadcast({ t: "roster", players: this.roster(), host });
  }
  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") return json({ error: "expected websocket" }, 426);
    const url = new URL(request.url);
    const clean = /* @__PURE__ */ __name((v, n) => String(v || "").replace(/[<>]/g, "").slice(0, n), "clean");
    const pid = clean(url.searchParams.get("pid"), 40);
    if (!/^[a-z0-9]{6,40}$/i.test(pid)) return json({ error: "bad pid" }, 400);
    const age = ["small", "mid", "big"].includes(url.searchParams.get("age")) ? url.searchParams.get("age") : "mid";
    const family = url.pathname.startsWith("/family/");
    const info = {
      pid,
      name: clean(url.searchParams.get("name"), 20) || "\u0644\u0627\u0639\u0628",
      avatar: clean(url.searchParams.get("avatar"), 12) || "\u{1F642}",
      age,
      status: clean(url.searchParams.get("status"), 40),
      joined: Date.now()
    };
    for (const old of this.ctx.getWebSockets(pid)) {
      const a = old.deserializeAttachment();
      if (a && a.joined) info.joined = Math.min(info.joined, a.joined);
      try {
        old.close(4e3, "replaced");
      } catch (e) {
      }
    }
    if (this.roster().length >= (family ? 40 : 12) && !this.ctx.getWebSockets(pid).length) return json({ error: "room full" }, 403);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [pid]);
    server.serializeAttachment(info);
    let host = await this.ctx.storage.get("host");
    const others = this.roster().filter((p) => p.pid !== pid);
    if (!host || !others.some((p) => p.pid === host) && host !== pid) {
      host = others.length ? others[0].pid : pid;
      await this.ctx.storage.put("host", host);
    }
    const snap = host === pid ? await this.ctx.storage.get("snap") || null : null;
    this.send(server, { t: "welcome", you: pid, host, snap, players: this.roster() });
    this.broadcast({ t: "roster", players: this.roster(), host }, pid);
    await this.ctx.storage.deleteAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > MAX_SNAPSHOT + 2e3) return;
    let m;
    try {
      m = JSON.parse(raw);
    } catch (e) {
      return;
    }
    const me = ws.deserializeAttachment();
    if (!me) return;
    if (m.t === "ping") return this.send(ws, { t: "pong", at: Date.now() });
    if (m.t === "info") {
      me.status = String(m.status || "").replace(/[<>]/g, "").slice(0, 40);
      ws.serializeAttachment(me);
      return this.announce();
    }
    if (m.t === "to") {
      const msg = { t: "msg", from: me.pid, d: m.d };
      if (m.to === "all") this.broadcast(msg);
      else if (m.to === "others") this.broadcast(msg, me.pid);
      else if (m.to === "host") {
        const host = await this.ctx.storage.get("host");
        if (host) this.sendTo(host, msg);
      } else if (typeof m.to === "string") this.sendTo(m.to, msg);
      return;
    }
    if (m.t === "save") {
      const host = await this.ctx.storage.get("host");
      if (host !== me.pid) return;
      if (m.s == null) await this.ctx.storage.delete("snap");
      else if (JSON.stringify(m.s).length <= MAX_SNAPSHOT) await this.ctx.storage.put("snap", m.s);
    }
  }
  async webSocketClose(ws) {
    try {
      ws.close(1e3, "bye");
    } catch (e) {
    }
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
};

// ../../tools/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../tools/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-cp3MoX/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// ../../tools/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-cp3MoX/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Room,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
