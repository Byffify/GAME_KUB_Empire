import { laneInfo, spells, relics, bank, asset } from "./game/systems.js";
import { toy } from "./toys";
import { icon as I, flag, item } from "./art";
import {
  nations,
  goods,
  perks,
  homes,
  title,
  contract,
  ranking,
  total,
  production,
  reason,
  cost,
  options,
  planDelivery,
  support,
} from "./game/voyage";
import { homesFor } from "./game/engine.js";
import { lanesFor } from "./game/map/board.mjs";
import { muted } from "./audio/player";
export const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const B = (key, label, cls = "", disabled = false) =>
  `<button type="button" class="${cls}" data-a="${key}" ${disabled ? "disabled" : ""}>${label}</button>`;
export const tool = (key, label, i) =>
  `<button type="button" class="tool" aria-label="${label}" title="${label}" data-a="${key}">${I(i, 21)}</button>`;
const captain = (r, p) => {
  const m = r.members.find((m) => m.seat === p);
  return m ? esc(m.name) + (m.online ? "" : " (away)") : "Bot";
};
export function standings(r) {
  const s = r.game;
  return ranking(s)
    .map(
      (p, i) =>
        `<div class="score">${i + 1} ${flag(p)}${nations[p]} <small>${captain(r, p)} · ${total(s.cargo[p])} goods · ${s.hands[p].length} cards</small><b>${s.vp[p]} VP</b></div>`,
    )
    .join("");
}
export function raid(r, id) {
  const s = r.game;
  return (
    "<p>" +
    title(id) +
    " · 2 Silver + 1 Gold</p><p>Attacker · d6 + " +
    support(s, id, r.me) +
    "<br>Defender · d6 + " +
    support(s, id, s.ports[id]) +
    "</p><p>Defender wins ties. A captured colony becomes a port.</p>" +
    B("raid:" + id, "Confirm raid", "red wide") +
    B("close", "Cancel", "wide")
  );
}
const sound = () =>
  tool(
    "sound",
    muted ? "Enable sound" : "Mute sound",
    muted ? "VolumeX" : "Volume2",
  );
export const tools = () =>
  `<div class="tools">${sound()}${tool("settings", "Settings", "Settings")}</div>`;
export function home(resume) {
  const link = (a, i, t) =>
    B(
      a,
      toy(i, 38) + "<span>" + t + "</span>" + I("ChevronRight", 24),
      "menuitem",
    );
  return (
    tools() +
    `<div class="titlepage"><div class="wordmark"><div class="crest">${toy("wheel", 76)}</div><h1 aria-label="Empires">${[..."EMPIRES"].map((c, i) => `<span aria-hidden="true" style="--i:${i}">${c}</span>`).join("")}</h1><div class="subtitle">OF THE NEW WORLD</div></div>
 <nav>${resume ? link("resume", "wheel", "Resume voyage") : ""}${link("online", "online", "Play online")}${link("solo", "solo", "Solo voyage")}${link("tutorial", "guide", "Tutorial")}${link("guide", "guide", "How to play")}</nav></div>`
  );
}
const frame = (back, tag, h, body) =>
  tools() +
  `<div class="sheet">${B(back, I("ArrowLeft", 17) + " Back", "back")}<div class="eyebrow">${tag}</div><h2>${h}</h2>${body}</div>`;
export function online(nick, code) {
  return frame(
    "home",
    "Multiplayer   /   1 – 4 players",
    "Find a room",
    `
 <label>Captain name<input id="nick" maxlength="18" value="${esc(nick)}" placeholder="Your name" autocomplete="nickname"></label>
 <div class="join-grid"><div><h3>Play with friends</h3>
 ${B("create", I("Plus") + " Create room", "red wide")}
 <label for="code">Or use a room code</label><form id="join"><input id="code" aria-label="Room code" maxlength="6" placeholder="ABC123" value="${esc(code)}"><button class="gold">Join</button></form></div>
 <div><div class="line"><h3>Open rooms</h3>${tool("refresh", "Refresh", "RefreshCw")}</div><div id="list">Searching the harbor…</div></div></div>`,
  );
}
export const list = (rooms) =>
  rooms.length
    ? rooms
        .map((r) =>
          B(
            "join:" + r.code,
            `${esc(r.name)} <small>${r.count}/4 &nbsp; ${r.code}</small>${I("ChevronRight", 16)}`,
            "listing",
          ),
        )
        .join("")
    : '<p class="quiet">No open rooms. Create one to invite friends.</p>';
export function lobby(r) {
  const isHost = r.members[0].seat === r.me,
    me = r.members.find((m) => m.seat === r.me);
  return frame(
    "leave",
    r.solo ? "Solo voyage" : (r.hidden ? "Private" : "Public") + " room",
    "Choose your nation",
    `
 ${r.solo ? "" : `<div class="line code"><span>${r.code}</span>${B("copy", I("Copy", 16) + " Copy invite")}</div>`}
 <p class="instruction">Pick one flag to choose your home port and bonus. ${r.solo ? "Bots take the other three seats." : "Each nation has one captain."}</p><div class="nations">${nations
   .map((n, p) => {
     const m = r.members.find((t) => t.seat === p);
     return B(
       "seat:" + p,
       `<div class="portrait"><img src="/captain-${p}.webp" alt="">${flag(p)}</div><span>${n}<small>${title(homesFor(r.config)[p])} · Home port</small></span><p>${perks[p]}</p><em>${m ? (m.seat === r.me ? I("Check", 16) + " You" : esc(m.name)) + (r.solo ? "" : " · " + (!m.online ? "Away" : m === r.members[0] ? "Host" : m.ready ? "Ready" : "Waiting")) : "Choose"}</em>`,
       "seat " + (p === r.me ? "mine" : ""),
       !!m,
     );
   })
   .join("")}
 </div>${configuration(r, isHost)}<p class="quiet">${isHost && r.members.some((m, i) => i && !m.ready) ? "Waiting for other captains to ready up." : "You sail from " + title(homesFor(r.config)[r.me]) + (". First to " + (r.config?.quick ? 5 : 8) + " VP wins.")}</p>
 ${
   isHost
     ? B(
         "start",
         "Sail as " + nations[r.me] + " " + I("ArrowRight"),
         "red wide",
         r.members.some((m, i) => !m.online || (i && !m.ready)),
       )
     : B("ready", me.ready ? "Cancel ready" : "Ready up", "red wide")
 }`,
  );
}
export function result(r) {
  const s = r.game,
    order = ranking(s),
    w = order[0],
    host = r.members[0].seat === r.me;
  return frame(
    "leave",
    "Final standings   /   Round " + s.round,
    w === r.me ? "Victory at sea" : "Voyage ended",
    `
 <p>${captain(r, w)} led ${nations[w]} to victory with ${s.vp[w]} VP. Your fleet fulfilled ${s.delivered[r.me]} contract${s.delivered[r.me] === 1 ? "" : "s"} in ${s.round} round${s.round === 1 ? "" : "s"}.</p>
 ${standings(r)}
 <p>Most deliveries · ${nations[order.slice().sort((a, b) => s.delivered[b] - s.delivered[a])[0]]} (${Math.max(...s.delivered)})</p>
 ${B("log", "Read the ship’s log", "wide")}
 ${r.receipt ? B("receipt", "Save match record · JSON", "wide") + "<small>Local record · Chain offline</small>" : ""}
 ${host ? B("return", r.solo ? "Play again" : "Return crew to lobby", "red wide") : "<p>Waiting for the host to reopen the lobby.</p>"}
 ${B("exit", "Main menu", "wide")}`,
  );
}
export function board(r, points, wrap) {
  const s = r.game,
    p = r.me,
    my = s.turn === p,
    [dest, a, b] = contract(s),
    off = s.deals.find((o) => o.to === p);
  const plan = planDelivery(s, p),
    next = plan?.build[0];
  const line = ([a, b], owner, block, usable, recommended) =>
    `<line x1="${a[0]}%" y1="${a[1]}%" x2="${b[0]}%" y2="${b[1]}%" class="${block ? "blocked" : owner == null ? (usable ? (recommended ? "recommended" : "possible") : "empty") : "p" + owner}"/>`;
  const routes = lanesFor(s)
    .map((l) => {
      const pair = [points[l.from], points[l.to]];
      if (r.paths)
        return r.paths[l.id]
          .map(
            (path) =>
              `<polyline vector-effect="non-scaling-stroke" points="${path}" class="${s.blocks[l.id] >= s.round ? "blocked" : s.edges[l.id] != null ? "p" + s.edges[l.id] : my && !off && !reason(s, "route", l.id) ? (next?.id === l.id ? "recommended" : "possible") : "empty"}"/>`,
          )
          .join("");
      const parts =
        l.id === "mexico--canton"
          ? (wrap ?? [
              [pair[0], [0, 43]],
              [[100, 40], pair[1]],
            ])
          : [pair];
      return parts
        .map((pair) =>
          line(
            pair,
            s.edges[l.id],
            s.blocks[l.id] >= s.round,
            my && !reason(s, "route", l.id) && !off,
            next?.id === l.id,
          ),
        )
        .join("");
    })
    .join("");
  const candidates = new Set();
  if (my && s.dice.length && !off)
    for (const l of options(s, p))
      if (!reason(s, "route", l.id)) {
        candidates.add(l.from);
        candidates.add(l.to);
      }
  const cities = Object.entries(points)
    .map(([id, [x, y]]) => {
      const q = s.ports[id],
        prod = s.production[id],
        visible = dest === id;
      const marker =
        q != null
          ? flag(q) +
            (prod
              ? `<i title="${goods[prod[0]]} on ${prod[1]}">${item(prod[0])}${prod[1]}</i>`
              : "")
          : prod
            ? `<i title="${goods[prod[0]]} on ${prod[1]}">${item(prod[0])}${prod[1]}</i>`
            : toy("star", 18);
      return `${r.paths ? `<i data-stem="${id}" style="left:${x}%;top:${y}%"></i><button class="port-dot p${q ?? "none"}" aria-label="Inspect ${title(id)}" data-a="city:${id}" style="left:${x}%;top:${y}%"></button>` : ""}<button aria-label="${title(id)}" data-a="city:${id}" style="left:${x}%;top:${y}%" class="pin ${visible ? "target" : ""} ${candidates.has(id) ? "candidate" : ""} p${q ?? "none"}">${marker}${title(id)}${s.colonies[id] ? " ★" : ""}</button>`;
    })
    .join("");
  const ready = my && !off && !reason(s, "deliver");
  const direct = my && !off && next && !reason(s, "route", next.id);
  const hint = ready
    ? "Deliver now"
    : direct
      ? "Build route"
      : my && !s.dice.length
        ? "View order"
        : "Order details";
  const hintAction = ready ? "quick:" + dest : "order:" + dest;
  const mask = Object.values(points)
    .map(
      ([u, v]) =>
        `<ellipse cx="${u}%" cy="${v - 6.1}%" rx="5.1%" ry="6.25%" fill="black"/>`,
    )
    .join("");
  return `<header>${tool("pause", "Voyage menu", "Menu")}<div class="round">Round ${s.round}<small> / ${s.limit}</small></div>
 <strong>${flag(s.turn)} ${my ? "Your turn" : nations[s.turn] + "’s turn"}</strong>${r.solo ? "" : "<time></time>"}
 <div class="crew">${nations.map((name, i) => `<div class="standing ${i === s.turn ? "active" : ""}" title="${name} · ${captain(r, i)}">${flag(i)}${i === p ? "You" : captain(r, i) === "Bot" ? name : captain(r, i)} <b>${toy("star", 17)}${s.vp[i]} VP</b></div>`).join("")}</div>
 <div class="right">${r.solo ? "" : tool("chat", "Room chat", "MessageCircle") + tool("mic", "Join voice chat", "MicOff")}${tool("log", "Scores & ship’s log", "NotebookText")}${sound()}${tool("guide", "Rules", "CircleHelp")}</div></header>
 <div class="table"><div id="map"><div id="world"><svg class="roads" ${r.paths ? 'viewBox="0 0 100 100" preserveAspectRatio="none"' : ""}><defs><mask id="coast"><rect width="100%" height="100%" fill="white"/>${r.customMap ? "" : mask}</mask></defs><g mask="url(#coast)">${routes}</g></svg>${cities}</div>
 <div class="zoom">${r.paths ? tool("rotate", "Rotate board", "RotateCw") + tool("table", "Table view", "Layers") : ""}${tool("locate:" + dest, "Find destination", "MapPin")}${tool("plus", "Zoom in", "Plus")}${tool("minus", "Zoom out", "Minus")}${tool("center", "Reset map", "Maximize")}</div></div>
 <aside><small>Order · ${s.left} round${s.left === 1 ? "" : "s"} left</small><h3>${title(dest)} <b>+2 VP</b></h3>
 <div class="price">${item(a)}2 ${goods[a]} ${item(b)}1 ${goods[b]}</div>
 ${B(hintAction, hint + I("ChevronRight", 16), "gold wide")}</aside></div>
 <footer><button class="self" data-a="hand"><img src="/captain-${p}.webp" alt=""><span>${nations[p]} · ${s.vp[p]} VP<small>Cards (${s.hands[p].length}) & relics</small></span></button><div class="stock">${goods.map((n, i) => `<button class="cargo-slot" data-a="collection:${i}" title="View ${n} collection" data-good="${i}">${item(i)}${s.cargo[p][i]}<small>${n}</small></button>`).join("")}</div>
 <div class="actions">${off?.to === p ? B("incoming", "Trade offer", "gold") : B("trade", toy("chest") + " Trade" + (s.deals.length ? " •" : ""), "")}
 ${B("actions", toy("build") + " Build", "", !my || !s.dice.length || !!off)}
 ${B(s.dice.length ? "end" : "roll", !my ? "Waiting…" : s.dice.length ? s.dice.join(" + ") + " · End turn" : toy("dice", 36) + " Roll dice", "red", !my)}</div></footer>`;
}
export function actions(r, id, orderOnly = false) {
  const s = r.game,
    p = r.me,
    prod = s.production[id],
    q = s.ports[id];
  const choice = (type, x, label) => {
    const why = p !== s.turn ? "Wait for your turn" : reason(s, type, x);
    const price =
      cost(s, type, x)
        .map((v, i) => (v ? v + " " + goods[i] : ""))
        .filter(Boolean)
        .join(" · ") || "Free";
    let extra = "";
    if (type === "route") {
      const { kind, count, done, left } = laneInfo(s, x);
      label =
        kind +
        " · " +
        label.replace("Route · ", "") +
        " (" +
        done +
        "/" +
        count +
        ")";
      if (left > 1) extra = choice("step", x, "Build one segment");
    }
    return (
      B(
        "do:" + type + ":" + x,
        `${toy(type === "deliver" ? "chest" : type === "route" ? "solo" : "build", 28)}<span>${label}<small>${price}${why ? " — " + why : ""}</small></span>${I("ChevronRight", 16)}`,
        "choice",
        !!why,
      ) + extra
    );
  };
  let html = id
    ? `<p>${q != null ? nations[q] + (s.colonies[id] ? " colony" : " port") : "Unclaimed"} ${prod ? " · " + goods[prod[0]] + " on " + prod[1] : ""}</p>`
    : "";
  if (id === contract(s)[0]) {
    const plan = planDelivery(s, p),
      next = plan?.build[0];
    const missing = cost(s, "deliver")
      .map((n, i) =>
        n > s.cargo[p][i] ? n - s.cargo[p][i] + " " + goods[i] : "",
      )
      .filter(Boolean);
    html +=
      '<div class="order-info">' +
      (plan
        ? next
          ? plan.build.length +
            " route" +
            (plan.build.length === 1 ? "" : "s") +
            " to build"
          : "Connected to home"
        : "No open path this round") +
      " · " +
      (missing.length ? "Need " + missing.join(", ") : "Cargo ready") +
      "</div>";
    if (next && p === s.turn && s.dice.length) {
      html += choice(
        "route",
        next.id,
        "Build " + title(next.from) + " → " + title(next.to),
      );
      const after = cost(s, "route", next.id).some(
        (n, i) => s.cargo[p][i] - n < cost(s, "deliver")[i],
      );
      if (after && !missing.length)
        html += "<small>Building uses some of your order cargo.</small>";
    }
    if (orderOnly)
      return (
        html +
        choice("deliver", id, "Deliver cargo · +2 VP") +
        B("locate:" + id, I("MapPin", 18) + " Find on map", "wide")
      );
  }
  if (!id || id === contract(s)[0])
    html += choice(
      "deliver",
      contract(s)[0],
      "Deliver to " + title(contract(s)[0]) + " · +2 VP",
    );
  for (const l of options(s, p))
    if (
      (!id || [l.from, l.to].includes(id)) &&
      !(
        id === contract(s)[0] &&
        s.dice.length &&
        s.turn === p &&
        planDelivery(s, p)?.build[0]?.id === l.id
      )
    )
      html += choice(
        "route",
        l.id,
        "Route · " + title(l.from) + " – " + title(l.to),
      );
  for (const x of id ? [id] : Object.keys(r.points)) {
    const owner = s.ports[x];
    if (homesFor(s).includes(x)) continue;
    if (
      owner == null &&
      (id ||
        !reason(s, "port", x) ||
        reason(s, "port", x) === "Insufficient cargo")
    )
      html += choice("port", x, "Build port · " + title(x));
    if (owner === p && !s.colonies[x])
      html += choice("colony", x, "Colony · " + title(x));
    if (owner != null && owner !== p && support(s, x, p))
      html += choice(
        "attack",
        x,
        "Attack " +
          title(x) +
          " · d6 +" +
          support(s, x, p) +
          " vs d6 +" +
          support(s, x, owner),
      );
  }
  for (const l of lanesFor(s))
    if (
      (!id || [l.from, l.to].includes(id)) &&
      s.edges[l.id] != null &&
      s.edges[l.id] !== p &&
      reason(s, "block", l.id) !==
        "Requires an adjacent rival route off cooldown"
    )
      html += choice(
        "block",
        l.id,
        "Block · " + title(l.from) + " – " + title(l.to),
      );
  return html;
}
export function collection(r, i) {
  const s = r.game,
    p = r.me;
  const sources = Object.entries(s.production).filter(([, a]) => a[0] === i);
  const need = cost(s, "deliver")[i],
    held = s.cargo[p][i];
  const uses = [
    "Build routes and ports",
    "Build routes and ports, raid or blockade",
    "Build ports and colonies",
    "Build ports",
    "Upgrade a port, raid or blockade",
  ];
  return `<div class="goods-tabs">${goods.map((n, j) => B("collection:" + j, item(j) + s.cargo[p][j], j === i ? "picked" : "")).join("")}</div>
 <h4>${goods[i]} · ${held} in hold</h4><p>${uses[i]}.</p>
 <div class="order-info">${title(contract(s)[0])} needs ${need} · ${held >= need ? "Enough aboard" : "Short by " + (need - held)}</div>
 <h4>Production</h4>
 ${sources
   .map(([id, [, n]]) => {
     const owner = s.ports[id];
     const count =
       (s.colonies[id] ? 2 : 1) +
       Number((i === 4 && p === 2) || (i === 3 && p === 3));
     return B(
       "city:" + id,
       title(id) +
         " · Roll " +
         n +
         "<small>" +
         (owner === p
           ? "You collect " + count
           : owner == null
             ? "Build a port"
             : nations[owner]) +
         "</small>",
       "choice",
     );
   })
   .join("")}
 ${B("trade", "Trade cargo", "gold wide")}`;
}
export function configuration(r, host) {
  const c = r.config || { seconds: 180 };
  return (
    '<div class="ruleset">' +
    (host
      ? B(
          "config",
          (c.spread ? "World · " : "Europe · ") +
            (c.quick ? "Quick Voyage · 5 VP" : "Classic · 8 VP") +
            "  /  " +
            (r.solo ? "Solo" : c.seconds + "s") +
            "  /  " +
            (c.shuffle ? "Shuffled" : "Fixed") +
            " · Edit",
          "wide",
        )
      : (c.quick ? "Quick Voyage" : "Classic") +
        " · " +
        c.seconds +
        "s · " +
        (c.shuffle ? "Shuffled" : "Fixed")) +
    "</div>"
  );
}
export function config(r) {
  const c = r.config || { seconds: 180 };
  return (
    '<label>Mode<select id="mode"><option>Classic</option><option ' +
    (c.quick ? "selected" : "") +
    ">Quick Voyage</option></select></label><label " +
    (r.solo ? "hidden" : "") +
    '>Seconds per turn<select id="seconds">' +
    [45, 90, 180, 300]
      .map(
        (n) =>
          "<option " +
          (c.seconds === n ? "selected" : "") +
          ">" +
          n +
          "</option>",
      )
      .join("") +
    '</select></label><label>Production numbers<select id="shuffle"><option>Fixed</option><option ' +
    (c.shuffle ? "selected" : "") +
    ">Shuffled</option></select></label>" +
    '<label>Starting ports<select id="starts"><option>European capitals</option><option ' +
    (c.spread ? "selected" : "") +
    ">World · spread out</option></select></label>" +
    B("save", "Save rules", "gold wide")
  );
}
export function hand(r) {
  const s = r.game,
    p = r.me,
    locked = s.turn !== p || !s.dice.length;
  let body =
    "<p>" +
    nations[p] +
    " · " +
    s.hands[p].length +
    "/5 cards · " +
    (locked
      ? "Play after rolling"
      : s.used
        ? "Spell played"
        : "Play one spell per turn") +
    "</p>";
  body += s.hands[p]
    .map((id) =>
      B(
        "spell:" + id,
        "✦ " + id + "<small>" + spells[id] + "</small>",
        "choice spell",
        locked || s.used,
      ),
    )
    .join("");
  body += B(
    "buy",
    "Draw · 1 Silver + 1 Sugar",
    "wide gold",
    locked || s.hands[p].length >= 5 || !s.cargo[p][1] || !s.cargo[p][2],
  );
  body += "<h4>Unique relics · +1 VP to creator</h4>";
  for (const [id, [info, price]] of Object.entries(relics)) {
    const held = s.relics[id];
    body += B(
      "craft:" + id,
      id +
        "<small>" +
        info +
        "<br>" +
        (held
          ? "Held by " + nations[held.owner]
          : price
              .map((n, i) => (n ? n + " " + goods[i] : ""))
              .filter(Boolean)
              .join(" · ")) +
        "</small>",
      "choice",
      locked || !!held || price.some((v, i) => v > s.cargo[p][i]),
    );
  }
  return body;
}
export const nameOf = (k) => goods[k] ?? k;
export function trade(r) {
  const p = r.me,
    s = r.game;
  const opts = (i) =>
    [...goods, ...Object.keys(spells), ...Object.keys(relics)]
      .map(
        (n, j) =>
          '<option value="' +
          (j < 5 ? j : n) +
          '" ' +
          (j === i ? "selected" : "") +
          ">" +
          n +
          "</option>",
      )
      .join("");
  return (
    s.deals
      .map((o) =>
        o.from === p
          ? B(
              "cancel:" + o.id,
              "Withdraw · " +
                nations[o.to] +
                " · " +
                nameOf(o.give) +
                " → " +
                nameOf(o.take),
              "wide",
            )
          : B("incoming:" + o.id, "Offer from " + nations[o.from], "gold wide"),
      )
      .join("") +
    '<label>Trade with<select id="partner"><option value="-1">Bank · ' +
    bank(s, p) +
    " for 1</option>" +
    r.members
      .filter((m) => m.online && m.seat !== p)
      .map(
        (m) =>
          '<option value="' +
          m.seat +
          '">' +
          esc(m.name) +
          " · " +
          nations[m.seat] +
          "</option>",
      )
      .join("") +
    '</select></label><div class="trade-fields"><label>Give<select id="give">' +
    opts(0) +
    '</select><input type="number" id="qty" min="1" max="99" value="1"></label><label>Receive<select id="take">' +
    opts(1) +
    '</select><input type="number" id="want" min="1" max="99" value="1"></label></div><div id="deal"></div><p id="issue" role="status"></p>' +
    B("offer", "Send offer", "red wide")
  );
}
