import {
  chainSeatByGameSeat,
  nationsById,
  uniqueGoods,
  skins,
} from "./game/chain-data.js";
import chartBackdrop from "../art/World/spread-preview.png?url";
import {
  laneInfo,
  spells,
  relics,
  bank,
  asset,
  tradeLines,
} from "./game/systems.js";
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
  eventRounds,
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
        `<div class="score" data-rank="${i + 1}"><span class="rank">${i + 1}</span> ${flag(p)}${nations[p]} <small>${captain(r, p)} · ${total(s.cargo[p])} goods · ${s.hands[p].length} cards</small><b>${s.vp[p]} VP</b></div>`,
    )
    .join("");
}
const cargoPrice = (price) =>
  price
    .map((n, i) => (n ? `<span>${item(i)} ${n} ${goods[i]}</span>` : ""))
    .join("");
export function conflictPreview(r, action, id) {
  const s = r.game,
    block = action === "block";
  const lane = block && lanesFor(s).find((l) => l.id === id);
  const rival = block ? s.edges[id] : s.ports[id];
  const side = (p, label, info) =>
    `<div class="conflict-side"><img src="/captain-${p}.webp" alt=""><div><small>${label}</small><strong>${flag(p)} ${nations[p]}</strong><span>${info}</span></div></div>`;
  const why = reason(s, action, id);
  return `<div class="conflict-label">${lane ? title(lane.from) + " – " + title(lane.to) : title(id)}</div>
    ${
      block
        ? side(rival, "Route owner", "Route closes for the rest of this round.")
        : side(r.me, "Attacker", "1d6 + " + support(s, id, r.me)) +
          '<div class="versus"><b>VS</b></div>' +
          side(
            rival,
            "Defender",
            "1d6 + " +
              support(s, id, rival) +
              (s.colonies[id] ? " · Colony" : ""),
          ) +
          '<p class="quiet">Defender wins ties. A captured colony becomes a port.</p>'
    }
    <div class="offer-price">${cargoPrice(cost(s, action, id))}</div>
    ${why ? `<p role="status">${esc(why)}</p>` : ""}
    ${B(block ? "confirm:block:" + id : "raid:" + id, block ? "Place blockade" : "Launch attack", "red wide", !!why)}`;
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
 <nav>${resume ? link("resume", "wheel", "Resume voyage") : ""}${link("online", "online", "Play online")}${link("solo", "solo", "Solo voyage")}${link("store", "star", "Store")}${link("tutorial", "guide", "Tutorial")}${link("guide", "guide", "How to play")}</nav></div>`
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
 ${B("leaderboard", I("Trophy") + " Leaderboard", "wide leaderboard-open")}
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
  return (
    `<div class="ref-screen lobby-ref" style="--chart:url('${chartBackdrop}')"><div class="voyage-brand">${toy("wheel", 55)}<b>Empires</b><span>of the New World</span></div>` +
    frame(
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
       `<div class="seat-badge">${p === r.me ? "Your captain" : "Player " + (p + 1)}</div><div class="portrait"><img src="/captain-${p}.webp" alt="">${flag(p)}</div><span>${n}<small>${title(homesFor(r.config)[p])} · Home port</small></span><p>${perks[p]}</p><em>${m ? (m.seat === r.me ? I("Check", 16) + " You" : esc(m.name)) + (r.solo ? "" : " · " + (!m.online ? "Away" : m === r.members[0] ? "Host" : m.ready ? "Ready" : "Waiting")) : "Choose"}</em>`,
       "seat " + (p === r.me ? "mine" : ""),
       !!m,
     );
   })
   .join("")}
 </div>${configuration(r, isHost)}${r.solo ? `<p class="quiet">Practice with bots. ${B("online", "Play with friends", "compact-link")}</p>` : `<div class="lobby-chat">${B("chat", I("MessageCircle", 18) + " Room chat", "wide")}</div>`}<p class="quiet">${isHost && r.members.some((m, i) => i && !m.ready) ? "Waiting for other captains to ready up." : "You sail from " + title(homesFor(r.config)[r.me]) + (". First to " + (r.config?.long ? 10 : r.config?.quick ? 5 : 8) + " VP wins.")}</p>
 ${
   isHost
     ? B(
         "start",
         toy("solo", 28) + " Start expedition " + I("ArrowRight"),
         "red wide",
         r.members.some((m, i) => !m.online || (i && !m.ready)),
       )
     : B("ready", me.ready ? "Cancel ready" : "Ready up", "red wide")
 }
 ${chainLobby(r)}`,
    ) +
    "</div>"
  );
}
export function result(r) {
  const s = r.game,
    ranks = ranking(s),
    winner = ranks[0],
    host = r.members[0].seat === r.me;
  const place = ranks.indexOf(r.me) + 1;
  const lastEvent = s.worldEvents?.at(-1);
  return `<div class="ref-screen result-ref" style="--chart:url('${chartBackdrop}')">
    <main class="end-paper results-summary">
      <header class="results-hero"><span>Expedition complete · ${s.round} rounds</span>
        <h1>${winner === r.me ? "You won" : nations[winner] + " wins"}</h1>
        <p>${flag(winner)} ${nations[winner]} finished with ${s.vp[winner]} VP</p>
      </header>
      <div class="result-stats"><div><strong>#${place}</strong><small>Your rank</small></div>
        <div><strong>${s.vp[r.me]} VP</strong><small>Your score</small></div>
        <div><strong>${s.delivered[r.me]}</strong><small>Orders delivered</small></div></div>
      <section aria-label="Final standings" class="rank-list">${ranks
        .map(
          (seat, i) => `
        <div class="rank-line ${seat === r.me ? "your-rank" : ""}"><strong>${i + 1}</strong>${flag(seat)}
        <span>${nations[seat]} ${seat === r.me ? "<small>YOU</small>" : ""}</span><b>${s.vp[seat]} VP</b></div>`,
        )
        .join("")}</section>
      <div class="final-actions">
        ${B("view-board", "View board", "wide")}
        ${host ? B("return", r.solo ? "Play again" : "Return to lobby", "gold wide") : B("exit", "Main menu", "gold wide")}</div>
      ${!host ? '<p class="quiet">The host can reopen this room for a rematch.</p>' : ""}
      <details class="result-details"><summary>Match details & records</summary>
        ${lastEvent ? `<p><b>Round ${lastEvent.round} · ${esc(lastEvent.title)}</b><br>${esc(lastEvent.detail)}</p>` : ""}
        ${B("log", "Read ship’s log", "wide")}${chainResult(r)}</details>
      ${host ? B("exit", "Main menu", "exit-result") : ""}
    </main></div>`;
}

export function eventsPanel(s) {
  const active = s.worldEvent?.round === s.round;
  const next = eventRounds(s).find((round) => round > s.round);
  return `${
    active
      ? `<section class="active-event"><small>Round ${s.round} · Active event</small><h4>${esc(s.worldEvent.title)}</h4><p>${esc(s.worldEvent.detail)}</p></section>`
      : `<p>${next ? "The next event starts when round " + next + " begins." : "All scheduled events for this voyage have happened."}</p>`
  }
    <p><strong>Event rounds</strong> ${eventRounds(s).join(" · ")}</p>
    ${
      (s.worldEvents ?? []).length
        ? "<h4>Event history</h4>" +
          s.worldEvents
            .slice()
            .reverse()
            .map(
              (e) =>
                `<p><b>Round ${e.round} · ${esc(e.title)}</b><br>${esc(e.detail)}</p>`,
            )
            .join("")
        : ""
    }`;
}
export function crewPanel(r) {
  return `<p>${r.solo ? "Solo practice uses bots. Human chat and trade are available in an online room." : "Talk to captains in this room or open their score and trade options."}</p>
    <div class="crew-menu">${nations.map((nation, p) => B("captain:" + p, `<img src="/captain-${p}.webp" alt=""><span>${flag(p)} ${nation}<small>${captain(r, p)}</small></span><b>${r.game.vp[p]} VP</b>`, "choice")).join("")}</div>
    ${r.solo ? "" : B("chat", I("MessageCircle", 18) + " Room chat", "gold wide")}`;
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
              `<polyline data-from="${l.from}" data-to="${l.to}" vector-effect="non-scaling-stroke" points="${path}" class="${s.blocks[l.id] >= s.round ? "blocked" : s.edges[l.id] != null ? "p" + s.edges[l.id] : my && !off && !reason(s, "route", l.id) ? (next?.id === l.id ? "recommended" : "possible") : "empty"}"/>`,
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
              ? `<i class="pin-roll" title="${goods[prod[0]]} on ${prod[1]}">${item(prod[0])}<b>${prod[1]}</b></i>`
              : "")
          : prod
            ? `<i class="pin-roll" title="${goods[prod[0]]} on ${prod[1]}">${item(prod[0])}<b>${prod[1]}</b></i>`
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
 <strong>${flag(s.turn)} ${s.over ? "Expedition complete" : my ? "Your turn" : nations[s.turn] + "’s turn"}</strong>${r.solo ? "" : "<time></time>"}
 <div class="crew">${nations.map((name, i) => `<button type="button" data-a="captain:${i}" class="standing ${i === s.turn ? "active" : ""}" data-nation="${i}" title="${name} · ${captain(r, i)}"><img class="stand-portrait" src="/captain-${i}.webp" alt="" data-skin="${s.skinIds?.[i] ?? ""}"><span class="stand-name">${flag(i)}<span>${i === p ? "You" : name}</span></span><b>${toy("star", 17)}${s.vp[i]} VP</b></button>`).join("")}</div>
 <div class="right">${tool("crew-panel", "Players & communication", "Users")}${r.solo ? "" : B("chat", I("MessageCircle", 18) + "<span>Chat</span>", "room-chat") + tool("mic", "Join voice chat", "MicOff")}${tool("log", "Scores & ship’s log", "NotebookText")}${sound()}${tool("guide", "Rules", "CircleHelp")}</div></header>
 <div class="table"><div id="map">
 ${s.worldEvent?.round === s.round ? `<button class="world-event" data-a="world-event">${I("Bell", 20)} <span><small>Round ${s.round} event</small><b>${esc(s.worldEvent.title)}</b><span class="event-detail">${esc(s.worldEvent.detail)}</span></span></button>` : !s.over ? `<button class="world-event upcoming-event" data-a="world-event">${I("Bell", 18)} <span><b>Events</b><small>${eventRounds(s).find((round) => round > s.round) ? "Next · Round " + eventRounds(s).find((round) => round > s.round) : "View history"}</small></span></button>` : ""}
 ${!s.over && !my && !r.members.some((m) => m.seat === s.turn && m.online) ? `<div class="bot-turn" role="status"><img src="/captain-${s.turn}.webp" alt=""><span><b>${nations[s.turn]}</b><small>Bot is taking its turn</small></span><i></i></div>` : ""}
<div id="world"><svg class="roads" ${r.paths ? 'viewBox="0 0 100 100" preserveAspectRatio="none"' : ""}><defs><mask id="coast"><rect width="100%" height="100%" fill="white"/>${r.customMap ? "" : mask}</mask></defs><g mask="url(#coast)">${routes}</g></svg>${cities}</div>
 <div class="zoom">${r.paths ? tool("rotate", "Rotate board", "RotateCw") + tool("table", "Table view", "Layers") : ""}${tool("locate:" + dest, "Find destination", "MapPin")}${tool("plus", "Zoom in", "Plus")}${tool("minus", "Zoom out", "Minus")}${tool("center", "Reset map", "Maximize")}${tool("routes", "Show or hide full route network", "Layers")}</div></div>
 <aside><small>Order · ${s.left} round${s.left === 1 ? "" : "s"} left</small><h3>${title(dest)} <b>+2 VP</b></h3>
 <div class="price">${item(a)}2 ${goods[a]} ${item(b)}1 ${goods[b]}</div>
 ${B(hintAction, hint + I("ChevronRight", 16), "gold wide")}</aside></div>
 <footer><button class="self" data-a="hand"><img src="/captain-${p}.webp" alt=""><span>${nations[p]} · ${s.vp[p]} VP<small>Cards (${s.hands[p].length}) & relics</small></span></button><div class="stock">${goods.map((n, i) => `<button class="cargo-slot" data-a="collection:${i}" title="View ${n} collection" data-good="${i}">${item(i)}<b>${s.cargo[p][i]}</b><small>${n}</small></button>`).join("")}</div>
 <div class="actions">${
   s.over
     ? B("back-result", "Back to results", "gold")
     : `${off?.to === p ? B("incoming", "Trade offer", "gold") : B("trade", toy("chest") + " Trade" + (s.deals.length ? " •" : ""), "")}
 ${B("actions", toy("build") + " Build", "")}
 ${B("relics", toy("chest", 22) + " Goods", "hud-relics")}
 ${B("sabotage", I("Swords", 20) + " Sabotage", "hud-sabotage", !my || !s.dice.length || !!off)}
 ${B(s.dice.length ? "end" : "roll", !my ? "Waiting…" : s.dice.length ? s.dice.join(" + ") + " · End turn" : toy("dice", 36) + " Roll dice", "red", !my)}`
 }</div></footer>`;
}
export function construction(r, action, city) {
  const s = r.game,
    p = r.me,
    block = s.turn !== p ? "Wait for your turn" : reason(s, action, city);
  return `<section class="build-confirm"><h4>${title(city)}</h4><p>${action === "port" ? "Claim the port and earn +1 VP." : "Double the port’s base production."}</p>
    <div class="offer-price">${cargoPrice(cost(s, action, city))}</div>
    ${block ? `<p>${esc(block)}</p>` : ""}
    ${B("confirm:" + action + ":" + city, "Confirm construction", "gold wide", !!block)}${B("close", "Cancel", "wide")}</section>`;
}
export function actions(
  r,
  id,
  orderOnly = false,
  sabotage = false,
  buildOnly = false,
) {
  const s = r.game,
    p = r.me,
    prod = s.production[id],
    q = s.ports[id];
  const groups = { route: [], port: [], colony: [] };
  const choice = (type, x, label, nested = false) => {
    const why = p !== s.turn ? "Wait for your turn" : reason(s, type, x);
    const quote = cost(s, type, x);
    const price = cargoPrice(quote) || "Free";
    const missing = cargoPrice(
      quote.map((n, i) => Math.max(0, n - s.cargo[p][i])),
    );
    const help =
      why === "Insufficient cargo" && missing ? "Missing " + missing : why;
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
      if (left > 1) extra = choice("step", x, "Build one segment", true);
    }
    const row =
      B(
        "do:" + type + ":" + x,
        `${toy(type === "deliver" ? "chest" : type === "route" ? "solo" : "build", 28)}<span>${label}<small class="build-price">${price}</small>${help ? `<small class="build-help">${help}</small>` : ""}</span>${I("ChevronRight", 16)}`,
        "choice",
        !!why,
      ) + extra;
    if (buildOnly && !nested && groups[type]) {
      groups[type].push(row);
      return "";
    }
    return row;
  };
  let html = id
    ? `<section class="city-brief">${prod ? `<span class="city-roll">${prod[1]}</span>` : ""}<p>${q != null ? nations[q] + (s.colonies[id] ? " colony" : " port") : "Unclaimed"} ${prod ? " · " + goods[prod[0]] + " on " + prod[1] : ""}</p>${B("focus:" + id, I("MapPin", 18) + " Focus city", "focus-city")}</section>`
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
  if (!buildOnly && !sabotage && (!id || id === contract(s)[0]))
    html += choice(
      "deliver",
      contract(s)[0],
      "Deliver to " + title(contract(s)[0]) + " · +2 VP",
    );
  for (const l of options(s, p))
    if (
      !sabotage &&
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
      !sabotage &&
      owner == null &&
      (id ||
        !reason(s, "port", x) ||
        reason(s, "port", x) === "Insufficient cargo")
    )
      html += choice("port", x, "Build port · " + title(x));
    if (!sabotage && owner === p && !s.colonies[x])
      html += choice("colony", x, "Colony · " + title(x));
    if (!buildOnly && owner != null && owner !== p && support(s, x, p))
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
      !buildOnly &&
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
  if (buildOnly)
    return `<p class="build-intro">${s.turn !== p ? "Browse plans while another captain plays." : !s.dice.length ? "Roll first to build. You can check costs here now." : "Choose an option to build from your network."}</p>
    ${[
      [
        "route",
        "Routes & bridges",
        "Connect to new ports and order destinations.",
      ],
      ["port", "New ports", "Settle a reachable city for +1 VP."],
      ["colony", "Colonies", "Upgrade your port to double its output."],
    ]
      .map(
        ([key, label, note]) =>
          `<section class="build-section"><h4>${label}</h4><p>${note}</p>${groups[key].join("") || "<small>No available locations in your network.</small>"}</section>`,
      )
      .join("")}`;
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
const modeName = (c) =>
  c.long ? "Long Voyage" : c.quick ? "Quick Voyage" : "Classic";
export function configuration(r, host) {
  const c = r.config || { seconds: 180 };
  const rounds = c.long ? 15 : c.quick ? 5 : 10;
  const goal = c.long ? 10 : c.quick ? 5 : 8;
  return `<div class="ruleset"><span class="rules-summary"><strong>${modeName(c)}</strong>
    <small>${rounds} rounds · ${goal} VP · ${c.spread ? "World map" : "Europe"}</small></span>
    ${host ? B("config", "Change rules", "wide") : ""}</div>`;
}
export function config(r) {
  const c = r.config || { seconds: 180 };
  return `<div class="mode-picker" aria-label="Voyage preset">${[
    ["Classic", "10 rounds · 8 VP"],
    ["Quick Voyage", "5 rounds · 5 VP"],
    ["Long Voyage", "15 rounds · 10 VP"],
  ]
    .map(([name, description], i) =>
      B(
        "mode:" + i,
        `<b>${name}</b><small>${description}</small>`,
        "mode-card",
      ),
    )
    .join("")}</div>
  <select id="mode" class="native-partner" aria-label="Voyage preset">
    <option>Classic</option><option ${c.quick ? "selected" : ""}>Quick Voyage</option><option ${c.long ? "selected" : ""}>Long Voyage</option>
  </select>
  <details class="advanced-rules"><summary>Advanced settings</summary>
  <label ${r.solo ? "hidden" : ""}>Seconds per turn<select id="seconds">
    ${[45, 90, 180, 300].map((n) => `<option ${c.seconds === n ? "selected" : ""}>${n}</option>`).join("")}
  </select></label>
  <label>Production numbers<select id="shuffle"><option>Fixed</option><option ${c.shuffle ? "selected" : ""}>Shuffled</option></select></label>
  <label>Starting ports<select id="starts"><option>European capitals</option><option ${c.spread ? "selected" : ""}>World · spread out</option></select></label>
  </details>${B("save", "Save rules", "gold wide")}`;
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
  return body + B("relics", "Browse national goods", "wide");
}
export function nationalCatalog(r) {
  const s = r.game,
    p = r.me,
    locked = s.turn !== p || !s.dice.length;
  return `<p class="catalog-reward">${toy("star", 22)} +1 VP for the first craft. One per match.</p>
    <div class="relic-catalog signature-goods">${Object.entries(uniqueGoods)
      .map(([name, good]) => {
        const owned = s.relics[name];
        const homeland = chainSeatByGameSeat.indexOf(good.nation);
        const enough = good.recipe.every((cost, i) => cost <= s.cargo[p][i]);
        return `<article class="relic-card"><h4>${flag(homeland)} ${name}</h4>
        <div class="relic-art">${toy(good.art, 76)}</div>
        <div class="offer-price">${cargoPrice(good.recipe)}</div>
        ${
          owned
            ? `<div class="relic-held">${flag(owned.owner)} Held by ${nations[owned.owner]}</div>`
            : B(
                "craft:" + name,
                locked
                  ? "Craft after rolling"
                  : enough
                    ? "Craft"
                    : "Need cargo",
                "gold wide",
                locked || !enough,
              )
        }
      </article>`;
      })
      .join("")}</div>${B("legacy-relics", "Browse utility relics", "wide")}`;
}
function seatBinding(r) {
  if (!r || r.solo || !r.chain?.walletAvailable || localStorage.walletOut) return "";
  if (r.game)
    return `<p class="wallet-note">${r.wallet ? "Your wallet is locked to this match." : "No wallet is bound to this match. Rewards go only to bound wallets."}</p>`;
  return `<div class="wallet-seat"><b>Match rewards</b>
    <p class="wallet-note">${r.wallet ? "Bound to your seat: " + esc(r.wallet.slice(0, 6)) + "…" + esc(r.wallet.slice(-4)) : "Sign once, with no gas, to receive CROWN for this match. Bind before the host starts."}</p>
    ${r.wallet ? B("wallet-clear", "Unbind wallet", "wide") : B("bind-wallet", "Bind wallet to my seat", "gold wide")}</div>`;
}
function chainLobby(r) {
  return `<section class="wallet-entry"><div class="wallet-emblem">${I("Wallet", 23)}</div>
    <div><strong>KUB Wallet</strong><small>${r?.wallet ? "Wallet bound to your seat ✓" : "Balances · bind a wallet for match rewards"}</small></div>
    ${B("wallet", "Open wallet", "wallet-open")}</section>`;
}
// The server says which chain it records on (room.chain.chainId); the labels follow it so Mainnet never reads "Testnet".
let activeChain = 25925;
export const useChain = (id) => { if (id) activeChain = Number(id); };
const net = () => activeChain === 96
  ? { name: "KUB Chain", symbol: "KUB", explorer: "https://www.kubscan.com" }
  : { name: "KUB Testnet", symbol: "tKUB", explorer: "https://testnet.kubscan.com" };
export function walletBalances(state) {
  const { status, address, kub, crown } = state;
  const text = {
    loading: "Checking your wallet…",
    unavailable:
      "Open this page in a browser with a compatible wallet extension.",
    disconnected: "Connect a wallet to see your balances and buy skins.",
    loggedout: "You are logged out of this game. Your wallet app is unchanged.",
    rejected: "The wallet request was cancelled.",
    "wrong-network": `Switch to ${net().name} in your wallet, then refresh.`,
    error: "Could not read the wallet. Try again.",
    connected:
      kub == null || crown == null
        ? "Some balances could not be loaded. You can retry."
        : "Balances from your wallet provider.",
  }[status];
  const supported = status === "connected";
  return `<div class="wallet-network"><b>${net().name}</b><span>${supported ? "Connected" : status === "wrong-network" ? "Wrong network" : "Balance viewer"}</span></div>
    ${address ? `<code class="wallet-address" title="${esc(address)}">${esc(address)}</code>` : ""}
    <div class="wallet-amounts">${[
      [net().symbol, kub],
      ["CROWN", crown],
    ]
      .map(
        ([ticker, value]) => `
      <div><small>${ticker}</small><strong>${value == null ? "—" : esc(value)}</strong></div>`,
      )
      .join("")}</div>
    <p class="wallet-note" role="status">${text}</p>
    <div class="wallet-buttons">
      ${["disconnected", "loggedout", "rejected", "error"].includes(status) ? B("connect-wallet", I("Wallet", 18) + " Connect wallet", "gold wide wallet-connect") : ""}
      ${["connected", "wrong-network", "error"].includes(status) ? B("refresh-wallet", "Refresh balances", "") : ""}
      ${["connected", "wrong-network"].includes(status) ? B("logout-wallet", "Logout wallet", "wallet-logout") : ""}
    </div>`;
}
export function walletPanel(r) {
  return `<div id="wallet-balances">${walletBalances({ status: "loading" })}</div>
    ${seatBinding(r)}
    <p class="wallet-disclosure">Balance viewing is free. Skins are sold in the Store.</p>
    <div class="wallet-links">${B("skins", "Store", "")}${B("leaderboard", "Leaderboard", "")}</div>`;
}
function chainResult(r) {
  const c = r.receipt?.chain ?? { status: "off" };
  const hash =
    typeof c.hash === "string" && /^0x[0-9a-f]{64}$/i.test(c.hash)
      ? c.hash
      : null;
  const status =
    c.status === "confirmed" && hash
      ? "Recorded on KUB"
      : c.status === "pending"
        ? "Recording on KUB…"
        : c.status === "failed"
          ? "KUB recording failed · Local record available"
          : r.receipt?.audit
            ? "Local record · KUB recording offline"
            : "Practice match";
  return `<section class="chain-result"><b>${status}</b>
    ${c.status === "confirmed" && hash ? `<a target="_blank" rel="noopener noreferrer" href="${/^https:\/\//.test(c.explorer ?? "") ? esc(c.explorer) : net().explorer}/tx/${hash}">View on KUB Scan</a>` : ""}
    ${r.receipt?.audit ? B("dice-audit", "Dice & seat audit", "wide") : ""}
    ${r.receipt ? B("receipt", "Save match record · JSON", "wide") : ""}</section>`;
}
const price = (wei) => String(Number(BigInt(wei)) / 1e18);
const look = ["Harbor Brass", "Ocean Blue", "Admiral Crimson"];
/**
 * st = { seat, selected, info: null | {error} | {prices, chainId, shop}, wallet: null | readWallet result,
 *        owned: {skinId: bool}, busy: "", note: "" }
 */
export function store(st) {
  const nation = nationsById[chainSeatByGameSeat[st.seat]];
  const list = skins.filter((x) => x.nation === nation);
  const sel = list.find((x) => x.id === st.selected) ?? list[0];
  const live = st.info?.prices;
  const w = st.wallet;
  const connected = w?.status === "connected";
  const cost = (x) => live?.[x.id];
  const balance = (v) => (v == null ? "—" : esc(String(Number(v))));
  const bar = `<div class="store-wallet">
    <div class="store-balance"><small>CROWN</small><b>${connected ? balance(w.crown) : "—"}</b></div>
    <div class="store-balance"><small>${net().symbol}</small><b>${connected ? balance(w.kub) : "—"}</b></div>
    ${connected ? "" : B("store-connect", I("Wallet", 18) + " Connect wallet", "gold store-connect")}</div>`;
  const owned = st.owned?.[sel.id];
  const c = cost(sel);
  let action;
  if (!live) action = `<p class="store-note">${st.info?.error ? "Purchases are offline. You can still preview skins." : "Loading prices…"}</p>`;
  else if (!connected) action = `<p class="store-note">${({ unavailable: "No wallet found. Install KUB Wallet or MetaMask in this browser, then reload.", "wrong-network": `Switch to ${net().name} in your wallet.`, rejected: "The wallet request was cancelled. Press Connect wallet to try again.", error: "Could not read the wallet. Try again.", loggedout: "You are logged out of this game. Press Connect wallet to sign in." })[w?.status] ?? "Connect your wallet to buy."}</p>`;
  else if (owned) action = `<p class="store-owned">${I("Check", 18)} Owned</p>`;
  else
    action = `<div class="store-buy">
      ${B("buy-skin:" + sel.id + ":crown", "Buy · " + price(c.crown) + " CROWN", "gold", st.busy || Number(w.crown) < Number(price(c.crown)))}
      ${B("buy-skin:" + sel.id + ":kub", "Buy · " + price(c.kub) + " KUB", "", st.busy || Number(w.kub) < Number(price(c.kub)))}</div>`;
  return `<div class="store">
    <div class="store-top"><h3>Store</h3>
      <div class="store-tabs">${nations.map((n, g) => B("store-nation:" + g, flag(g) + " " + n, g === st.seat ? "on" : "")).join("")}</div>${bar}</div>
    <section class="store-featured" data-look="${list.indexOf(sel)}">
      <img src="/captain-${st.seat}.webp" alt="">
      <div class="store-copy"><small>FEATURED</small><h4>${esc(sel.name)}</h4><span>${esc(nations[st.seat])} · Skin #${sel.id}</span>
        ${c ? `<div class="store-price">${price(c.crown)} CROWN <i>or</i> ${price(c.kub)} KUB</div>` : ""}
        ${st.busy ? `<p class="store-note" role="status">${esc(st.busy)}</p>` : st.note ? `<p class="store-note" role="status">${esc(st.note)}</p>` : ""}
        ${action}</div></section>
    <div class="store-offers-title"><b>OFFERS</b><small>Skins for ${esc(nations[st.seat])}</small></div>
    <div class="store-offers">${list
      .map((x, i) => {
        const p = cost(x);
        return `<button type="button" data-a="skin-preview:${x.id}" data-look="${i}" class="store-offer ${x.id === sel.id ? "on" : ""}">
          <img src="/captain-${st.seat}.webp" alt=""><span>${esc(x.name)}</span>
          <em>${st.owned?.[x.id] ? "Owned" : p ? price(p.crown) + " CROWN" : "—"}</em></button>`;
      })
      .join("")}</div>
    <p class="quiet">Skins are tied to your wallet and cannot be transferred. KUB payments cannot be refunded.</p></div>`;
}
const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
export function leaderboard(rows, me) {
  if (!rows.length) return "<p>No matches settled yet. Finish a match with a bound wallet to appear here.</p>";
  return `<ol class="leaderboard">${rows
    .map(
      (x, i) => `<li${me && x.address.toLowerCase() === me.toLowerCase() ? ' class="me"' : ""}><b>${i + 1}</b>
      <code title="${esc(x.address)}">${esc(short(x.address))}</code><span>${esc(String(Number(x.earned) / 1e18))} CROWN</span><small>${x.wins} win${x.wins === 1 ? "" : "s"}</small></li>`,
    )
    .join("")}</ol><p class="quiet">Top 10 by CROWN earned. Updates every 30 seconds.</p>`;
}
export function relicCatalog(r) {
  const s = r.game,
    p = r.me,
    locked = s.turn !== p || !s.dice.length;
  const icon = { Compass: "wheel", Ledger: "guide", Crown: "star" };
  return `<p class="catalog-reward">${toy("star", 22)} 1 VP for the first craft</p><div class="relic-catalog">
    ${Object.entries(relics)
      .map(([id, [info, price]]) => {
        const held = s.relics[id],
          affordable = price.every((n, i) => n <= s.cargo[p][i]);
        return `<article class="relic-card"><h4>${id}</h4><div class="relic-art">${toy(icon[id], 102)}</div>
        <p>${info}</p><div class="offer-price">${cargoPrice(price)}</div>
        ${
          held
            ? `<div class="relic-held">${flag(held.owner)} Held by ${nations[held.owner]}</div>`
            : B(
                "craft:" + id,
                locked
                  ? "Craft after rolling"
                  : affordable
                    ? "Craft relic"
                    : "Need cargo",
                "gold wide",
                locked || !affordable,
              )
        }
      </article>`;
      })
      .join("")}</div>`;
}
export const nameOf = (k) => goods[k] ?? k;
export const describeBundle = (lines) =>
  lines.map(({ key, quantity }) => `${quantity} ${nameOf(key)}`).join(" + ");
const tradeOptions = (key) =>
  [
    ...goods,
    ...Object.keys(spells),
    ...Object.keys(relics),
    ...Object.keys(uniqueGoods),
  ]
    .map((n, j) => {
      const v = j < 5 ? j : n;
      return `<option value="${v}" ${v === key ? "selected" : ""}>${n}</option>`;
    })
    .join("");
export function tradeRow(side, index, line) {
  const id = index ? side + "-" + index : side;
  const countId = index ? id + "-qty" : side === "give" ? "qty" : "want";
  return `<div class="bundle-row" data-side="${side}">
  <span class="trade-art" id="${id}-art" aria-hidden="true"></span>
  <select id="${id}" aria-label="${side === "give" ? "You give" : "You receive"} item">${tradeOptions(line.key)}</select>
  <span class="trade-quantity">${B("qty:" + countId + ":-1", "−", "trade-step")}<input type="number" id="${countId}" min="1" max="99" value="${line.quantity}" aria-label="${side === "give" ? "Give" : "Receive"} quantity">${B("qty:" + countId + ":1", "+", "trade-step")}</span>
  ${index ? B("trade-remove", "Remove", "trade-remove") : ""}</div>`;
}
export function chatFeed() {
  return `<div id="feed" aria-live="polite"></div><div class="quick-pings">
    ${["Need Timber", "Need Gold", "Open for trade", "Ceasefire?"].map((label, i) => B("ping:" + i, label)).join("")}
    </div><form id="message"><input id="msg" placeholder="Message your crew" maxlength="180" aria-label="Message">
    <button class="gold">Send</button></form>`;
}
export function trade(r, draft = {}) {
  const p = r.me,
    s = r.game;
  const peers = r.members.filter((m) => m.online && m.seat !== p);
  const partner = draft.to ?? peers[0]?.seat ?? -1;
  const side = (id, label) => `<section class="trade-field"><h4>${label}</h4>
    <div id="list-${id}">${(draft[id] ?? [{ key: id === "give" ? 0 : 1, quantity: 1 }]).map((line, i) => tradeRow(id, i, line)).join("")}</div>
    ${B("trade-add:" + id, "+ Add item", "trade-add")}</section>`;
  return `${s.deals.map((o) => (o.from === p ? B("cancel:" + o.id, "Withdraw offer · " + nations[o.to], "wide") : B("incoming:" + o.id, "Offer from " + nations[o.from], "gold wide"))).join("")}
  <fieldset class="trade-picker"><legend>Trading partner</legend>
    ${peers.map((m) => B("partner:" + m.seat, flag(m.seat) + "<span>" + nations[m.seat] + "</span>", "trade-peer")).join("")}
    ${B("partner:-1", toy("chest", 28) + "<span>Bank · " + bank(s, p) + ":1</span>", "trade-peer")}
    <select id="partner" aria-label="Trade partner" class="native-partner">
      <option value="-1" ${partner === -1 ? "selected" : ""}>Bank</option>
      ${peers.map((m) => `<option value="${m.seat}" ${m.seat === partner ? "selected" : ""}>${esc(m.name)} · ${nations[m.seat]}</option>`).join("")}
    </select>
  </fieldset>
  ${peers.length ? "" : '<p class="quiet">No other captains online. Bank exchanges are available after your roll.</p>'}
  <p id="trade-explainer" class="trade-explainer"></p>
  <div class="trade-fields">${side("give", "You give")}${side("take", "You receive")}</div>
  <div id="deal"></div><p id="issue" role="status"></p>${B("offer", "Send offer", "gold wide")}
  ${peers.length ? `<details class="trade-chat"><summary>Negotiate with your crew</summary>${chatFeed()}</details>` : ""}`;
}
export function captainPanel(r, p) {
  const s = r.game,
    member = r.members.find((m) => m.seat === p),
    ports = Object.values(s.ports).filter((owner) => owner === p).length;
  const deliveries = s.delivered[p] * 2;
  const discoveries = Object.values(s.discoveredBy).filter(
    (owner) => owner === p,
  ).length;
  const crafted = [...new Set((s.history ?? []).map((h) => h.id))].filter(
    (id) => s.history.find((h) => h.id === id).owner === p,
  ).length;
  const other = s.vp[p] - ports - deliveries - discoveries - crafted;
  return `<div class="conflict-side"><img src="/captain-${p}.webp" alt=""><div><strong>${flag(p)} ${nations[p]} · ${s.vp[p]} VP</strong>
    <span>${member ? esc(member.name) + (member.online ? " · Online" : " · Away") : "Bot"}</span></div></div>
    <dl class="score-source"><dt>Home and held ports</dt><dd>${ports}</dd><dt>Contracts delivered</dt><dd>${deliveries}</dd>
    <dt>Discoveries</dt><dd>${discoveries}</dd><dt>Relics crafted</dt><dd>${crafted}</dd>${other ? `<dt>Other scoring</dt><dd>${other}</dd>` : ""}</dl>
    ${!r.solo && member?.online && r.me !== p ? B("trade:" + p, "Make offer", "gold wide") + B("chat", "Open crew chat", "wide") : ""}`;
}
