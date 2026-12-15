import { auditedRoll, markSeat, startAudit } from "./chain-match.js";
import { bindDice } from "../src/game/engine.js";
import { receipt } from "./finish.js";
import { chainFromEnv, diceFor } from "./chain-live.js";
import { chainSeatByGameSeat, nationsById, skinInfo } from "../src/game/chain-data.js";
import { createHmac } from "node:crypto";
function ice(id) {
  const { TURN_SECRET, TURN_URLS } = process.env;
  if (!TURN_SECRET || !TURN_URLS) return [];
  const username = Math.floor(Date.now() / 1000 + 10800) + ":" + id;
  return [
    {
      urls: TURN_URLS.split(",").map((x) => x.trim()),
      username,
      credential: createHmac("sha1", TURN_SECRET)
        .update(username)
        .digest("base64"),
    },
  ];
}
import { settings, privateView } from "../src/game/systems.js";
import { randomBytes, randomInt } from "node:crypto";
import { fresh, command, bot, end, roll } from "../src/game/voyage.js";

const fail = (msg) => {
  throw Error(msg);
};
const clean = (text) =>
  String(text ?? "")
    .trim()
    .replace(/[^\p{L}\p{M}\p{N} ._-]/gu, "")
    .slice(0, 18);
const connected = (m) => Date.now() - m.seen < 20000;
function advance(r) {
  const s = r.game;
  if (!s || s.over) return;
  if (Date.now() >= s.deadline) {
    if (!r.members.some((m) => m.seat === s.turn && connected(m)))
      markSeat(s, s.turn, "replaced");
    if (!s.dice.length) roll(s);
    end(s);
    r.rev++;
  }
  if (
    !s.over &&
    !r.members.some((m) => m.seat === s.turn && connected(m)) &&
    r.members.some(connected)
  ) {
    r.botDue ??= Date.now() + 750;
    if (Date.now() >= r.botDue) {
      markSeat(s, s.turn, "replaced");
      if (s.dice.length) {
        bot(s);
        r.botDue = null;
      } else {
        roll(s);
        r.botDue = Date.now() + 950;
      }
      r.rev++;
    }
  } else r.botDue = null;
  const valid = s.deals.filter((o) =>
    [o.from, o.to].every((p) =>
      r.members.some((m) => m.seat === p && connected(m)),
    ),
  );
  if (valid.length !== s.deals.length) {
    s.deals = valid;
    r.rev++;
  }
}
export function service({ chain } = {}) {
  const live = chain === undefined ? chainFromEnv() : Promise.resolve(chain);
  const rooms = new Map();
  const quotas = new Map();
  function limit(req, op) {
    const key =
      process.env.TRUST_PROXY === "1"
        ? req.headers["x-forwarded-for"]?.split(",").at(-1)?.trim() ||
          req.socket.remoteAddress
        : req.socket.remoteAddress;
    const now = Date.now();
    if (quotas.size > 2000)
      for (const [ip, q] of quotas) if (q.until <= now) quotas.delete(ip);
    let budget = quotas.get(key);
    if (!budget || budget.until <= now) {
      budget = { until: now + 60000, count: 0, create: 0, join: 0 };
      quotas.set(key, budget);
    }
    if (
      ++budget.count > 1800 ||
      (op === "create" && ++budget.create > 15) ||
      (op === "join" && ++budget.join > 60)
    )
      fail("Too many requests. Try again shortly.");
  }
  async function handle({
    op,
    code,
    token,
    name,
    hidden,
    seat,
    action,
    rev,
    message,
    voice,
    target,
    description,
    config,
    nonce,
    address,
    signature,
    skin,
    kind,
  }) {
    const now = Date.now();
    const liveChain = await live;
    for (const r of rooms.values()) {
      if (now - r.last > 1800000) {
        rooms.delete(r.code);
        continue;
      }
      if (!r.game) {
        const active = r.members.filter((m) => now - m.seen < 60000);
        if (active.length !== r.members.length) {
          r.members = active;
          r.rev++;
        }
        if (!active.length) rooms.delete(r.code);
      }
    }
    if (op === "store") {
      if (!liveChain?.store) fail("Store is offline");
      return await liveChain.store();
    }
    if (op === "leaderboard") {
      if (!liveChain?.leaderboard) fail("Leaderboard is offline");
      return { rows: await liveChain.leaderboard() };
    }
    if (op === "list")
      return {
        rooms: [...rooms.values()]
          .filter(
            (r) =>
              !r.hidden &&
              !r.game &&
              r.members.length < 4 &&
              r.members.some(connected),
          )
          .map((r) => ({
            code: r.code,
            name: r.members[0].name,
            count: r.members.length,
          })),
      };
    const joining = op === "create" || op === "join";
    if (joining && !clean(name)) fail("Enter your captain name");
    if (op === "create") {
      if (rooms.size >= 150) fail("Harbor full. Try again later.");
      do {
        code = Array.from(
          { length: 6 },
          () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)],
        ).join("");
      } while (rooms.has(code));
      rooms.set(code, {
        code,
        members: [],
        chat: [],
        config: settings({ spread: true }),
        hidden: !!hidden,
        last: now,
        rev: 0,
        game: null,
      });
    }
    const r = rooms.get(code);
    if (!r) fail("Room not found");
    if (joining) {
      if (r.game) fail("Voyage already underway");
      if (r.members.length >= 4) fail("Room full");
      const free = [0, 1, 2, 3].find(
        (i) => !r.members.some((m) => m.seat === i),
      );
      token = randomBytes(24).toString("hex");
      r.members.push({
        token,
        name: clean(name),
        seat: free,
        ready: false,
        seen: now,
      });
      r.rev++;
    }
    const m = r.members.find((t) => t.token === token);
    if (!m) fail("Seat expired");
    m.seen = now;
    r.last = now;
    const host = m === r.members[0];
    if (op === "chat") {
      const text = String(message ?? "")
        .trim()
        .slice(0, 180);
      if (!text || now - m.lastChat < 450) fail("Wait a moment before sending");
      m.lastChat = now;
      r.chat.push({ name: m.name, text, at: now });
      if (r.chat.length > 40) r.chat.shift();
      return { chat: r.chat };
    }
    if (op === "voice") {
      if (!r.game) fail("Start the game first");
      if (!voice) {
        delete m.voice;
        return {};
      }
      if (voice === "join") {
        m.voice = { id: randomBytes(12).toString("hex"), inbox: [] };
      } else if (voice !== m.voice?.id) fail("Voice session ended");
      if (description) {
        const recipient = r.members.find((t) => t.voice?.id === target);
        if (
          target &&
          recipient?.voice &&
          recipient !== m &&
          recipient.voice.inbox.length < 8 &&
          ["offer", "answer"].includes(description.type) &&
          typeof description.sdp === "string"
        )
          recipient.voice.inbox.push({ from: m.voice.id, description });
      }
      return {
        id: m.voice.id,
        iceServers: voice === "join" ? ice(m.voice.id) : undefined,
        peers: r.members
          .filter((t) => t !== m && t.voice && connected(t))
          .map((t) => t.voice.id),
        messages: description ? [] : m.voice.inbox.splice(0),
      };
    }
    if (op === "leave") {
      markSeat(r.game, m.seat, "left");
      if (m.wallet) liveChain?.auth?.release(r.code, m.seat);
      r.members = r.members.filter((t) => t !== m);
      r.rev++;
      if (!r.members.length) rooms.delete(code);
      else advance(r);
      return { left: true };
    }
    if (op === "wallet-challenge" || op === "wallet-verify" || op === "wallet-clear") {
      const auth = liveChain?.auth;
      if (!auth) fail("Wallet rewards are offline");
      if (r.game) fail("Bind your wallet before the match starts");
      if (op === "wallet-challenge") return auth.challenge(r.code, m.seat);
      if (op === "wallet-clear") {
        auth.release(r.code, m.seat);
        delete m.wallet;
        delete m.equip;
      } else {
        const bound = await auth.verify({ nonce, address, signature });
        if (bound.room !== r.code || bound.seat !== m.seat) fail("Signature is for another seat");
        m.wallet = bound.address;
        delete m.equip; // a different wallet may own different skins
      }
      r.rev++;
      op = "sync"; // answer with the normal room view so the client updates in one step
    }
    if (
      host === false &&
      !connected(r.members[0]) &&
      now - r.members[0].seen > 30000
    ) {
      r.members = [m, ...r.members.filter((t) => t !== m)];
      r.rev++;
    }
    advance(r);
    if (!joining && op !== "sync") {
      if (rev !== r.rev) fail("Room changed. Try again.");
      if (op === "return" && host && r.game?.over) {
        r.game = null;
        r.receipt = null;
        r.members.forEach((t) => (t.ready = false));
      } else if (!r.game) {
        if (op === "seat") {
          if (
            !Number.isInteger(seat) ||
            seat < 0 ||
            seat > 3 ||
            r.members.some((t) => t.seat === seat)
          )
            fail("Nation taken");
          if (m.wallet) liveChain?.auth?.release(r.code, m.seat);
          delete m.wallet;
          delete m.equip;
          m.seat = seat;
          m.ready = false;
        } else if (op === "equip") {
          // Equip is a preference, so the server proves ownership on chain before it accepts one.
          if (skin == null) {
            if (m.equip) delete m.equip[kind === "ship" ? "ship" : "character"];
          } else {
            const info = skinInfo(skin);
            if (!info) fail("Unknown skin");
            if (info.nation !== nationsById[chainSeatByGameSeat[m.seat]]) fail("This skin belongs to another nation");
            if (!m.wallet) fail("Bind your wallet before equipping");
            if (!liveChain?.owns) fail("Skins are offline");
            if (!(await liveChain.owns(m.wallet, skin))) fail("You do not own this skin");
            (m.equip ??= {})[info.kind] = skin;
          }
        } else if (op === "ready" && !host) m.ready = !m.ready;
        else if (op === "config" && host && config) {
          r.config = settings(config);
          r.members.forEach((t) => (t.ready = false));
        } else if (op === "start" && host) {
          if (!r.members.every((t) => (t === m || t.ready) && connected(t)))
            fail("Wait for everyone to ready up");
          r.game = fresh(m.seat, r.config);
          r.game.humans = r.members.map((t) => t.seat);
          r.game.matchId = randomBytes(16).toString("hex");
          const game = r.game;
          const source = diceFor(liveChain);
          startAudit(game, source);
          for (const t of r.members) {
            // equipped skins are snapshotted with the wallets and cannot change mid-match
            game.skinIds[t.seat] = t.equip?.character ?? null;
            game.shipSkinIds[t.seat] = t.equip?.ship ?? null;
            game.auditSeats[t.seat].skinId = game.skinIds[t.seat];
          }
          bindDice(game, (p, source) => auditedRoll(game, p, source));
          const players = [null, null, null, null];
          for (const t of r.members) if (t.wallet) players[chainSeatByGameSeat[t.seat]] = t.wallet;
          liveChain?.start(game, source, players); // wallets are snapshotted here and cannot change mid-match
        } else fail("Action unavailable");
      } else if (op === "play" && action) {
        if (
          action.type === "trade" &&
          action.to !== -1 &&
          !r.members.some((t) => t.seat === action.to && connected(t))
        )
          fail("Choose a connected captain");
        command(r.game, m.seat, action);
      } else fail("Action unavailable");
      r.rev++;
      advance(r);
    }
    const result = {
      code,
      token,
      rev: r.rev,
      hidden: r.hidden,
      me: m.seat,
      wallet: m.wallet ?? null,
      now,
      config: r.config,
      chain: {
        status: liveChain ? "ready" : "off",
        walletAvailable: !!liveChain?.auth,
        chainId: liveChain?.chainId ?? null,
        crown: liveChain?.crown ?? null,
        shop: liveChain?.shop ?? null,
        shopAvailable: false,
        leaderboardAvailable: false,
      },
      game: privateView(r.game, m.seat),
      chat: r.chat,
      members: r.members.map(({ name, seat, ready, seen, wallet, equip }) => ({
        name,
        seat,
        ready,
        bound: !!wallet,
        equip: equip ?? {},
        online: connected({ seen }),
      })),
    };
    if (r.game?.over) {
      if (!r.receipt)
        r.receipt = receipt(
          r.game,
          r.members.filter(connected).map((member) => member.seat),
        );
      const done = await r.receipt;
      liveChain?.finish(r.game, done);
      result.receipt = liveChain ? { ...done, chain: liveChain.status(r.game.matchId) } : done;
    }
    return result;
  }
  return async function api(req, res, next) {
    if (req.url !== "/api/room") return next();
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    try {
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json"
      )
        fail("Invalid request");
      if (
        req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host
      )
        fail("Origin mismatch");
      let data = "";
      if (req.body !== undefined) {
        // Vercel has already read the stream and parsed the body.
        data = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
        if (data.length > 16384) fail("Request too large");
      } else {
        req.setEncoding("utf8");
        for await (const part of req) {
          data += part;
          if (data.length > 16384) fail("Request too large");
        }
      }
      const payload = JSON.parse(data);
      if (!payload || typeof payload.op !== "string") fail("Invalid request");
      limit(req, payload.op);
      res.end(JSON.stringify(await handle(payload)));
    } catch (e) {
      res.statusCode = e.message.startsWith("Too many") ? 429 : 400;
      res.end(JSON.stringify({ error: e.message }));
    }
  };
}
