const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_FILE = path.join(__dirname, "messages.json");

const DEFAULT_STORE = {
  seq: 0,
  channels: ["general", "dev-lab", "random"],
  friends: ["Alex", "Maya", "Devon", "Sora"],
  friendRequests: [
    { id: "fr-1", from: "Nova", note: "Wants to test co-op scripts" },
    { id: "fr-2", from: "Kael", note: "Sent a UI build link" }
  ],
  notifications: [
    { id: "nt-1", kind: "chat", text: "Maya mentioned you in #dev-lab", read: false },
    { id: "nt-2", kind: "other", text: "Sync & De-Sync engine ready on port 3000", read: false }
  ],
  messages: {
    general: [],
    "dev-lab": [],
    random: []
  },
  dms: {
    Alex: [],
    Maya: [],
    Devon: [],
    Sora: []
  },
  profiles: {
    Alex: {
      name: "Alex",
      bio: "Testing local builds and fast chunked text transfers.",
      joinedSince: "2026-06-14",
      frame: "frame-ring-cyan",
      nameColor: "#2563eb",
      badge: "BUILDER",
      pfp: ""
    },
    Maya: {
      name: "Maya",
      bio: "Rounded UI layouts, motion tweens, and clean themes.",
      joinedSince: "2026-07-02",
      frame: "frame-ring-gold",
      nameColor: "#d97706",
      badge: "DESIGN",
      pfp: ""
    },
    Devon: {
      name: "Devon",
      bio: "Running local node servers and sync/de-sync tests.",
      joinedSince: "2026-08-19",
      frame: "frame-ring-emerald",
      nameColor: "#059669",
      badge: "HOST",
      pfp: ""
    },
    Sora: {
      name: "Sora",
      bio: "Rapid scripting, stress payloads, and UI inspection.",
      joinedSince: "2026-09-05",
      frame: "frame-ring-violet",
      nameColor: "#7c3aed",
      badge: "SCRIPTER",
      pfp: ""
    }
  },
  tombstones: []
};

const chunkBuffers = new Map();

function readStore() {
  if (!fs.existsSync(DATA_FILE)) {
    const fresh = structuredClone(DEFAULT_STORE);
    fs.writeFileSync(DATA_FILE, JSON.stringify(fresh, null, 2), "utf8");
    return fresh;
  }
  const raw = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  const base = Array.isArray(raw)
    ? { ...structuredClone(DEFAULT_STORE), messages: { general: raw, "dev-lab": [], random: [] } }
    : { ...structuredClone(DEFAULT_STORE), ...raw };

  base.seq = Number(base.seq) || 0;
  base.messages = base.messages && typeof base.messages === "object" ? base.messages : { general: [] };
  base.dms = base.dms && typeof base.dms === "object" ? base.dms : {};
  base.friends = Array.isArray(base.friends) ? base.friends : [];
  base.friendRequests = Array.isArray(base.friendRequests) ? base.friendRequests : [];
  base.notifications = Array.isArray(base.notifications) ? base.notifications : [];
  base.profiles = base.profiles && typeof base.profiles === "object" ? base.profiles : {};
  base.tombstones = Array.isArray(base.tombstones) ? base.tombstones : [];
  return base;
}

function writeStore(store) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), "utf8");
}

readStore();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": MIME[".json"] });
  res.end(JSON.stringify(payload));
}

function collectDeltas(store, sinceSeq) {
  const deltas = [];
  for (const [ch, list] of Object.entries(store.messages)) {
    for (const m of list) {
      if ((m.s || 0) > sinceSeq) deltas.push({ scope: "ch", key: ch, msg: m, del: false });
    }
  }
  for (const [peer, list] of Object.entries(store.dms)) {
    for (const m of list) {
      if ((m.s || 0) > sinceSeq) deltas.push({ scope: "dm", key: peer, msg: m, del: false });
    }
  }
  for (const tb of store.tombstones) {
    if ((tb.s || 0) > sinceSeq) {
      deltas.push({ scope: tb.scope, key: tb.key, id: tb.id, s: tb.s, del: true });
    }
  }
  deltas.sort((a, b) => (a.s || a.msg?.s || 0) - (b.s || b.msg?.s || 0));
  return deltas;
}

function commitMessagePayload(p) {
  const text = String(p.t ?? p.text ?? "").trim().slice(0, 60000);
  if (!text) return { error: "Empty text" };

  const store = readStore();
  store.seq += 1;

  const entry = {
    id: store.seq.toString(36) + Math.random().toString(36).slice(2, 5),
    s: store.seq,
    u: String(p.u ?? p.user ?? "User").slice(0, 24),
    r: String(p.r ?? p.role ?? "Member").slice(0, 16),
    t: text,
    rep: p.rep ? { u: String(p.rep.u || "").slice(0, 24), t: String(p.rep.t || "").slice(0, 140) } : null,
    ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    rx: { "👍": 0, "🔥": 0, "⚡": 0, "😂": 0, "❤️": 0 }
  };

  const dmTarget = String(p.m ?? p.to ?? "").trim();
  if (dmTarget) {
    if (!store.friends.includes(dmTarget)) store.friends.push(dmTarget);
    store.dms[dmTarget] = store.dms[dmTarget] || [];
    store.dms[dmTarget].push(entry);
    store.notifications.unshift({
      id: "nt-" + Date.now().toString(36),
      kind: "chat",
      text: `DM to ${dmTarget}: ${text.slice(0, 48)}`,
      read: false
    });
    store.notifications = store.notifications.slice(0, 30);
    writeStore(store);
    return { seq: store.seq, scope: "dm", key: dmTarget, msg: entry };
  }

  const ch = String(p.c ?? p.channel ?? "general").trim() || "general";
  if (!store.channels.includes(ch)) store.channels.push(ch);
  store.messages[ch] = store.messages[ch] || [];
  store.messages[ch].push(entry);
  writeStore(store);
  return { seq: store.seq, scope: "ch", key: ch, msg: entry };
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = urlObj.pathname;

    if (req.method === "POST" && pathname === "/api/auth/signup") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const { username, role, bio, badge } = JSON.parse(body);
        const cleanUser = String(username || "").trim().slice(0, 24);
        if (!cleanUser) return sendJson(res, 400, { error: "Username required" });

        const store = readStore();
        store.users = store.users || {};
        store.profiles = store.profiles || {};

        const token = "tok-" + Buffer.from(cleanUser + ":" + Date.now()).toString("base64url");
        store.users[cleanUser.toLowerCase()] = {
          username: cleanUser,
          role: String(role || "Builder").slice(0, 16),
          token
        };

        if (!store.profiles[cleanUser]) {
          store.profiles[cleanUser] = {
            name: cleanUser,
            bio: String(bio || "Joined via ChatApp Sign Up.").slice(0, 240),
            joinedSince: new Date().toISOString().slice(0, 10),
            frame: "frame-ring-blue",
            nameColor: "#2563eb",
            badge: String(badge || "MEMBER").toUpperCase().slice(0, 18),
            pfp: ""
          };
        }

        writeStore(store);
        return sendJson(res, 201, {
          ok: true,
          user: {
            username: cleanUser,
            role: store.users[cleanUser.toLowerCase()].role,
            token
          },
          profile: store.profiles[cleanUser]
        });
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/auth/login") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const { username, role } = JSON.parse(body);
        const cleanUser = String(username || "").trim().slice(0, 24);
        if (!cleanUser) return sendJson(res, 400, { error: "Username required" });

        const store = readStore();
        store.users = store.users || {};
        store.profiles = store.profiles || {};

        const existing = store.users[cleanUser.toLowerCase()];
        const token = existing?.token || ("tok-" + Buffer.from(cleanUser + ":" + Date.now()).toString("base64url"));
        const resolvedRole = String(role || existing?.role || "Builder").slice(0, 16);

        store.users[cleanUser.toLowerCase()] = {
          username: cleanUser,
          role: resolvedRole,
          token
        };

        if (!store.profiles[cleanUser]) {
          store.profiles[cleanUser] = {
            name: cleanUser,
            bio: "Auto-logged session member.",
            joinedSince: new Date().toISOString().slice(0, 10),
            frame: "frame-ring-blue",
            nameColor: "#2563eb",
            badge: "MEMBER",
            pfp: ""
          };
        }

        writeStore(store);
        return sendJson(res, 200, {
          ok: true,
          user: { username: cleanUser, role: resolvedRole, token },
          profile: store.profiles[cleanUser]
        });
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }
    if (req.method === "GET" && pathname === "/api/page") {
    const scope = urlObj.searchParams.get("scope") === "dm" ? "dm" : "ch";
    const key = String(urlObj.searchParams.get("key") || (scope === "dm" ? "Alex" : "general")).trim();
    const limit = Math.max(1, Math.min(25, Number(urlObj.searchParams.get("limit") || "10") || 10));
    const beforeSeq = urlObj.searchParams.get("beforeSeq");
    const mode = urlObj.searchParams.get("mode") || "latest";

    const store = readStore();
    const bucket = scope === "dm" ? (store.dms[key] || []) : (store.messages[key] || []);
    const total = bucket.length;

    let items = [];
    let hasMoreOlder = false;

    if (mode === "older" && beforeSeq !== null && beforeSeq !== "") {
      const cutoff = Number(beforeSeq);
      const olderAll = bucket.filter(m => (m.s || 0) < cutoff);
      items = olderAll.slice(-limit);
      hasMoreOlder = olderAll.length > items.length;
    } else {
      items = bucket.slice(-limit);
      hasMoreOlder = total > items.length;
    }

    return sendJson(res, 200, {
      scope,
      key,
      total,
      items,
      hasMoreOlder
    });
  }  if (req.method === "POST" && pathname === "/api/typing") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const { username, scope, key, typing } = JSON.parse(body);
        const user = String(username || "").trim().slice(0, 24);
        const thread = `${scope === "dm" ? "dm" : "ch"}:${String(key || "general").trim()}`;
        if (!user) return sendJson(res, 400, { error: "Username required" });

        global.__typingMap = global.__typingMap || new Map();
        const roomMap = global.__typingMap.get(thread) || new Map();
        if (typing) {
          roomMap.set(user, Date.now() + 3000);
        } else {
          roomMap.delete(user);
        }
        global.__typingMap.set(thread, roomMap);
        return sendJson(res, 200, { ok: true });
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }

  if (req.method === "GET" && pathname === "/api/sync") {
    const since = Number(urlObj.searchParams.get("since") || "0") || 0;
    const store = readStore();
    const totalMessages =
      Object.values(store.messages).reduce((a, b) => a + b.length, 0) +
      Object.values(store.dms).reduce((a, b) => a + b.length, 0);
    const dataBytes = fs.existsSync(DATA_FILE) ? fs.statSync(DATA_FILE).size : 0;
    const freeMemMB = Math.round(os.freemem() / (1024 * 1024));

    return sendJson(res, 200, {
      seq: store.seq,
      deltas: collectDeltas(store, since),
      channels: store.channels,
      friends: store.friends,
      friendRequests: store.friendRequests,
      notifications: store.notifications,
      profiles: store.profiles,
      typingUsers,
      telemetry: { totalMessages, dataBytes, freeMemMB }
    });
  }

  if (req.method === "GET" && pathname === "/api/state") {
    const store = readStore();
    const totalMessages =
      Object.values(store.messages).reduce((a, b) => a + b.length, 0) +
      Object.values(store.dms).reduce((a, b) => a + b.length, 0);
    const dataBytes = fs.existsSync(DATA_FILE) ? fs.statSync(DATA_FILE).size : 0;
    const freeMemMB = Math.round(os.freemem() / (1024 * 1024));
    const totalMemMB = Math.round(os.totalmem() / (1024 * 1024));

    return sendJson(res, 200, {
      seq: store.seq,
      channels: store.channels,
      friends: store.friends,
      friendRequests: store.friendRequests,
      notifications: store.notifications,
      profiles: store.profiles,
      typingUsers,
      messages: store.messages,
      dms: store.dms,
      telemetry: {
        totalMessages,
        dataBytes,
        freeMemMB,
        totalMemMB,
        uptimeSec: Math.floor(process.uptime())
      }
    });
  }

    if (req.method === "POST" && pathname === "/api/admin/badge") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const { actor, targetUser, badge } = JSON.parse(body);
        const caller = String(actor || "").trim().toLowerCase();
        if (caller !== "itsdev") {
          return sendJson(res, 403, { error: "Access denied: ItsDev only" });
        }

        const cleanTarget = String(targetUser || "").trim().slice(0, 24);
        const cleanBadge = String(badge || "").trim().toUpperCase().slice(0, 18);
        if (!cleanTarget) return sendJson(res, 400, { error: "Target username required" });

        const store = readStore();
        store.profiles = store.profiles || {};
        const prev = store.profiles[cleanTarget] || {
          name: cleanTarget,
          bio: "Member in local ChatApp workspace.",
          joinedSince: new Date().toISOString().slice(0, 10),
          frame: "frame-ring-blue",
          nameColor: "",
          badge: "MEMBER",
          pfp: ""
        };

        store.profiles[cleanTarget] = {
          ...prev,
          name: cleanTarget,
          badge: cleanBadge || "MEMBER"
        };

        store.seq += 1;
        store.notifications = Array.isArray(store.notifications) ? store.notifications : [];
        store.notifications.unshift({
          id: "nt-" + Date.now().toString(36),
          kind: "other",
          text: `ItsDev set badge [${store.profiles[cleanTarget].badge}] for ${cleanTarget}`,
          read: false
        });
        store.notifications = store.notifications.slice(0, 30);
        writeStore(store);

        return sendJson(res, 200, {
          ok: true,
          seq: store.seq,
          profile: store.profiles[cleanTarget],
          profiles: store.profiles,
      typingUsers,
          notifications: store.notifications
        });
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }
  if (req.method === "POST" && pathname === "/api/profile") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const incoming = JSON.parse(body);
        const name = String(incoming.name || "").trim().slice(0, 24);
        if (!name) return sendJson(res, 400, { error: "Missing profile name" });

        const store = readStore();
        const prev = store.profiles[name] || {
          name,
          bio: "Local ChatApp member.",
          joinedSince: new Date().toISOString().slice(0, 10),
          frame: "frame-ring-blue",
          nameColor: "",
          badge: "MEMBER",
          pfp: ""
        };

        store.profiles[name] = {
          name,
          bio: String(incoming.bio ?? prev.bio ?? "").slice(0, 240),
          joinedSince: String(incoming.joinedSince ?? prev.joinedSince ?? new Date().toISOString().slice(0, 10)).slice(0, 20),
          frame: String(incoming.frame ?? prev.frame ?? "frame-ring-blue").slice(0, 32),
          nameColor: String(incoming.nameColor ?? prev.nameColor ?? "").slice(0, 24),
          badge: String(incoming.badge ?? prev.badge ?? "MEMBER").slice(0, 18),
          pfp: typeof incoming.pfp === "string" && incoming.pfp.length < 350000 ? incoming.pfp : (prev.pfp || "")
        };
        writeStore(store);
        return sendJson(res, 200, { profile: store.profiles[name], profiles: store.profiles });
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/channels") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const { name } = JSON.parse(body);
        const clean = String(name || "")
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, "-")
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 24);
        if (!clean) return sendJson(res, 400, { error: "Invalid channel" });

        const store = readStore();
        if (!store.channels.includes(clean)) {
          store.channels.push(clean);
          store.messages[clean] = store.messages[clean] || [];
          writeStore(store);
        }
        return sendJson(res, 201, { channels: store.channels });
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }

  // Fast chunked send endpoint for large text payloads
  if (req.method === "POST" && pathname === "/api/send-chunk") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const pkt = JSON.parse(body);
        const streamKey = String(pkt.k || "");
        const idx = Number(pkt.i || 0);
        const total = Number(pkt.n || 1);
        const part = String(pkt.d || "");

        if (!streamKey || total < 1) {
          return sendJson(res, 400, { error: "Invalid chunk metadata" });
        }

        const bucket = chunkBuffers.get(streamKey) || { parts: new Array(total), meta: pkt };
        bucket.parts[idx] = part;
        bucket.meta = { ...bucket.meta, ...pkt };
        chunkBuffers.set(streamKey, bucket);

        const complete = bucket.parts.every(p => typeof p === "string");
        if (!complete) {
          return sendJson(res, 202, { ok: true, streamKey, idx, total, done: false });
        }

        const fullText = bucket.parts.join("");
        chunkBuffers.delete(streamKey);
        const result = commitMessagePayload({ ...bucket.meta, t: fullText });
        if (result.error) return sendJson(res, 400, { error: result.error });
        return sendJson(res, 201, { ...result, done: true });
      } catch {
        return sendJson(res, 400, { error: "Bad chunk JSON" });
      }
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/send") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const p = JSON.parse(body);
        const result = commitMessagePayload(p);
        if (result.error) return sendJson(res, 400, { error: result.error });
        return sendJson(res, 201, result);
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/react") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const { scope, key, id, emoji } = JSON.parse(body);
        const store = readStore();
        const bucket = scope === "dm" ? store.dms[key] : store.messages[key];
        const msg = (bucket || []).find(m => m.id === id);
        if (!msg) return sendJson(res, 404, { error: "Not found" });

        msg.rx = msg.rx || { "👍": 0, "🔥": 0, "⚡": 0, "😂": 0, "❤️": 0 };
        if (Object.prototype.hasOwnProperty.call(msg.rx, emoji)) {
          msg.rx[emoji] += 1;
          store.seq += 1;
          msg.s = store.seq;
        }
        writeStore(store);
        return sendJson(res, 200, { seq: store.seq, scope, key, msg });
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/delete") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const { scope, key, id } = JSON.parse(body);
        const store = readStore();
        const bucket = scope === "dm" ? store.dms[key] : store.messages[key];
        if (!Array.isArray(bucket)) return sendJson(res, 404, { error: "Bucket not found" });

        const idx = bucket.findIndex(m => m.id === id);
        if (idx === -1) return sendJson(res, 404, { error: "Message not found" });

        bucket.splice(idx, 1);
        store.seq += 1;
        store.tombstones.push({ scope, key, id, s: store.seq });
        store.tombstones = store.tombstones.slice(-200);
        writeStore(store);
        return sendJson(res, 200, { ok: true, seq: store.seq, scope, key, id });
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/inbox/request") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const { id, action } = JSON.parse(body);
        const store = readStore();
        const idx = store.friendRequests.findIndex(r => r.id === id);
        if (idx === -1) return sendJson(res, 404, { error: "Request not found" });

        const [reqItem] = store.friendRequests.splice(idx, 1);
        if (action === "accept") {
          if (!store.friends.includes(reqItem.from)) store.friends.push(reqItem.from);
          store.dms[reqItem.from] = store.dms[reqItem.from] || [];
          store.notifications.unshift({
            id: "nt-" + Date.now().toString(36),
            kind: "other",
            text: `Accepted friend request from ${reqItem.from}`,
            read: false
          });
        } else {
          store.notifications.unshift({
            id: "nt-" + Date.now().toString(36),
            kind: "other",
            text: `Declined friend request from ${reqItem.from}`,
            read: false
          });
        }
        store.notifications = store.notifications.slice(0, 30);
        writeStore(store);
        return sendJson(res, 200, {
          friends: store.friends,
          friendRequests: store.friendRequests,
          notifications: store.notifications
        });
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/inbox/read") {
    const store = readStore();
    store.notifications.forEach(n => { n.read = true; });
    writeStore(store);
    return sendJson(res, 200, { notifications: store.notifications });
  }

  if (req.method === "POST" && pathname === "/api/clear") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const { channel } = JSON.parse(body || "{}");
        const store = readStore();
        if (channel && store.messages[channel]) {
          store.messages[channel] = [];
        } else {
          Object.keys(store.messages).forEach(k => { store.messages[k] = []; });
          Object.keys(store.dms).forEach(k => { store.dms[k] = []; });
        }
        store.seq += 1;
        writeStore(store);
        return sendJson(res, 200, { ok: true, seq: store.seq });
      } catch {
        return sendJson(res, 400, { error: "Bad JSON" });
      }
    });
    return;
  }

  const cleanPath = pathname === "/" ? "/Main.html" : pathname;
  const filePath = path.join(PUBLIC_DIR, cleanPath);
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    return res.end("Not found");
  }

  const ext = path.extname(filePath);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`ChatApp v5 running at http://localhost:${PORT}`);
});






