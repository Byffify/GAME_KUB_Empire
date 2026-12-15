import { settings, spells, tradeLines } from "./game/systems.js";
import { lanesFor } from "./game/map/board.mjs";
import { offerData } from "./effects";
import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/nunito/latin-800.css";
import "@fontsource/nunito/latin-900.css";
import "./style.css";
import "./table.css";
import "./release.css";
import "./navigation.css";
import { animateHarbor } from "./scene/landing";
import { arrangeLabels } from "./scene/hexBoard";
import { effects, updateTrade } from "./effects";
import { voiceButton, stopVoice, startVoice } from "./audio/voice";
import { signWithWallet, findProvider, ensureChain } from "./wallet";
import { readOwned, buy } from "./shop";
let angle = 0,
  table = false,
  unread = false,
  fullRoutes = false,
  tradeRowId = 12;

import * as ui from "./screens";
import { B, tool, esc } from "./screens";
import { icon as I } from "./art";
import {
  fresh,
  command,
  bot,
  goods,
  nations,
  title,
  ranking,
  planDelivery,
} from "./game/voyage";
import { terrain, chart } from "./scene/view";
import {
  play,
  muted,
  toggle,
  speak,
  fx,
  ambient,
  captainVoice,
} from "./audio/player";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  dialog = $("dialog");
let room = null,
  page = "home",
  model,
  boards = new Map(),
  loading = new Set(),
  zoom = 1,
  focusedCity = null,
  reviewingBoard = false,
  x = 0,
  y = 0,
  drag,
  notice,
  busy = false,
  clock = 0,
  invitation = new URLSearchParams(location.search).get("room") || "";
let nick =
  localStorage.captain || "Captain " + Math.floor(100 + Math.random() * 900);
const positions = () => model?.points || chart;
const session = () => JSON.parse(sessionStorage.voyage || "null");
function notify(text) {
  const node = $("#toast");
  (dialog.open ? dialog : document.body).append(node);
  node.textContent = text;
  clearTimeout(notice);
  notice = setTimeout(() => ($("#toast").textContent = ""), 3300);
}
function modal(h, body) {
  dialog.classList.remove(
    "preview",
    "city-sheet",
    "trade-sheet",
    "chat-sheet",
    "relic-sheet",
    "conflict-sheet",
    "chat-collapsed",
    "build-sheet",
    "event-sheet",
    "wallet-sheet",
    "store-sheet",
  );
  document.querySelectorAll(".rollfx").forEach((el) => el.remove());
  document.body.append($("#toast"));
  $("#toast").textContent = "";
  dialog.innerHTML = tool("close", "Close", "X") + "<h3>" + h + "</h3>" + body;
  if (!dialog.open) {
    dialog.showModal();
    fx("ui-open");
  }
  dialog.scrollTop = 0;
}
async function api(data) {
  const response = await fetch("/api/room", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.headers.get("Content-Type")?.includes("application/json"))
    throw Error("Online server unavailable. Run npm start or try solo.");
  const r = await response.json();
  if (r.error) throw Error(r.error);
  return r;
}
async function refresh() {
  try {
    const { rooms } = await api({ op: "list" });
    if ($("#list")) $("#list").innerHTML = ui.list(rooms);
  } catch {
    $("#list") &&
      ($("#list").textContent =
        "Harbor offline. Check connection or play solo.");
  }
}
function tick() {
  if ($("time") && room?.game)
    $("time").textContent =
      Math.max(0, Math.ceil((room.game.deadline - Date.now() - clock) / 1000)) +
      "s";
}
function render() {
  const r = room;
  document.body.className = page;
  if (page === "home") {
    app.innerHTML = ui.home(session());
    animateHarbor();
  }
  if (page === "online") {
    app.innerHTML = ui.online(nick, invitation);
    refresh();
  }
  if (page === "lobby") app.innerHTML = ui.lobby(r);
  if (page === "result") app.innerHTML = ui.result(r);
  if (page === "board") {
    const spread = !!r.game.spread;
    model = boards.get(spread);
    if (!model?.live) model?.orient?.(angle);
    app.innerHTML = ui.board(
      { ...r, customMap: !!model?.wrap || model?.hex, paths: model?.paths },
      positions(),
      model?.wrap,
    );
    if (model) {
      model.update?.(r.game);
      $("#world").prepend(model.canvas);
    }
    if (!model && !loading.has(spread)) {
      loading.add(spread);
      (spread
        ? import("./scene/spread.js").then((m) => m.spreadBoard())
        : terrain()
      )
        .then((m) => {
          if (!m) return;
          boards.set(spread, m);
          if (page === "board" && !!room.game.spread === spread) render();
        })
        .catch((err) => {
          console.warn(err);
          notify("Using the lightweight island map.");
        })
        .finally(() => loading.delete(spread));
    }
    $("#world").classList.toggle("hex", !!model?.hex);
    $("#map").classList.toggle("tilted", table);
    $("#world").classList.toggle("live", !!model?.live);
    $("#world").classList.toggle("all-routes", fullRoutes);
    voiceButton();
    document.querySelector("[data-a=chat]")?.classList.toggle("unread", unread);
    pan();
    tick();
    if (r.tutorial) lesson(); // the world map finishes loading after the first render and replaces the map element
  }
}
function go(to) {
  if (to !== page) {
    document.querySelectorAll(".rollfx,.cargo-fx").forEach((el) => el.remove());
    $("#toast").textContent = "";
    dialog.close();
    if (page === "board") stopVoice();
    ambient(to === "board" ? "ocean" : to === "home" ? "wind" : null);
    model?.reset?.();
    angle = innerWidth < 700 ? 1 : 0;
    table = false;
    fullRoutes = false;
    zoom = 1;
    focusedCity = null;
    x = y = 0;
    window.scrollTo(0, 0);
  }
  page = to;
  render();
}
function show(r, oldGame) {
  const prev = oldGame ?? room?.game;
  room = r;
  if (!r.solo) {
    sessionStorage.voyage = JSON.stringify({ code: r.code, token: r.token });
    clock = r.now - Date.now();
  }
  const s = r.game;
  if (!s?.over) reviewingBoard = false;
  const to = !s ? "lobby" : s.over && !reviewingBoard ? "result" : "board";
  if (to === "result" && page !== "result") {
    if (ranking(s)[0] === r.me && captainVoice(r.me, "victory")) fx("victory");
    else play(ranking(s)[0] === r.me ? "win" : "lose");
  }
  if (
    prev &&
    s &&
    ((prev.turn !== s.turn && !dialog.matches(".trade-sheet,.chat-sheet")) ||
      (dialog.querySelector("[data-a^=accept]") &&
        !s.deals.some(
          (o) =>
            "accept:" + o.id ===
            dialog.querySelector("[data-a^=accept]").dataset.a,
        )))
  )
    dialog.close();
  go(to);
  if (to === "board") {
    if (dialog.open && $("#partner")) updateTrade(r);
    effects(prev, r);
    import("./scene/captain")
      .then(({ portrait }) =>
        portrait(
          r.me,
          !prev
            ? "Wave"
            : prev.vp[r.me] < s.vp[r.me]
              ? "Jump"
              : prev.turn !== s.turn && s.turn === r.me
                ? "Yes"
                : "Idle",
        ),
      )
      .catch(() => {});
    if (prev && s.limit === s.round && prev.round !== s.round)
      speak("final-round");
    else if (prev && s.turn === r.me && prev.turn !== s.turn) speak("turn");
    if (prev && s.discoveries.length > prev.discoveries.length) {
      fx("discovery");
      speak("discovery");
    }
    if (prev && s.hands[r.me].length > prev.hands[r.me].length) fx("card-draw");
    if (prev && s.event !== prev.event && s.event?.includes("treasure")) {
      fx("treasure");
      speak("treasure");
    }
    if (
      prev &&
      s.log[0] !== prev.log[0] &&
      s.log[0]?.endsWith("played Storm")
    ) {
      fx("storm");
      speak("storm");
    }
  }
  const received = s?.deals.find(
    (o) => o.to === r.me && !prev?.deals?.some((x) => x.id === o.id),
  );
  if (to === "board" && received && !dialog.open) {
    fx("notification");
    incoming(received.id);
  } else if (to === "board" && r.tutorial) lesson();
  else if (to === "board" && !prev) play("start");
  else if (s?.event && s.event !== prev?.event && to === "board")
    notify(s.event);
}
let lost = false;
async function send(op, extra = {}) {
  if (busy && op !== "sync") return;
  if (op !== "sync") busy = true;
  const old = room;
  try {
    const r = await api({
      op,
      ...(op === "create" || op === "join" ? {} : session()),
      rev: room?.rev,
      ...extra,
    });
    if (op === "sync" && (room !== old || busy)) return;
    if (r.chat?.at(-1)?.at !== old?.chat?.at(-1)?.at && old) {
      old.chat = r.chat;
      updateMessages(r.chat);
    }
    if (lost) {
      lost = false;
      document.body.removeAttribute("data-offline");
      notify("Reconnected");
    }
    if (r.left) {
      exit();
      return;
    }
    if (
      op === "sync" &&
      old?.rev === r.rev &&
      JSON.stringify(old?.receipt?.chain) ===
        JSON.stringify(r.receipt?.chain) &&
      JSON.stringify(old.members) === JSON.stringify(r.members)
    )
      return;
    if (op !== "sync") dialog.close();
    if (extra.action) {
      play(extra.action.type);
      if (["accept", "decline"].includes(extra.action.type))
        captainVoice(r.me, extra.action.type);
      if (!["end", "roll"].includes(extra.action.type) && r.game?.log[0])
        notify(r.game.log[0]);
    }
    show(r);
    const chain = r.receipt?.chain;
    if (
      chain?.status === "confirmed" &&
      old?.receipt?.chain?.hash !== chain.hash
    )
      notify("Recorded on KUB ✓");
  } catch (e) {
    if (
      ["Room not found", "Seat expired"].includes(e.message) &&
      !["create", "join"].includes(op)
    ) {
      exit();
      notify("Room closed or seat expired");
      return;
    }
    if (op === "sync") {
      if (!lost) notify("Connection lost. Retrying…");
      lost = true;
      document.body.dataset.offline = "Reconnecting…";
    } else notify(e.message);
  } finally {
    if (op !== "sync") busy = false;
  }
}
function exit() {
  lost = false;
  document.body.removeAttribute("data-offline");
  stopVoice();
  unread = false;
  sessionStorage.removeItem("voyage");
  room = null;
  invitation = "";
  history.replaceState({}, "", location.pathname);
  dialog.close();
  go("home");
}
function move(type, id = "", extra = {}) {
  const action = { type, id, ...extra };
  if (!room.solo) return send("play", { action });
  try {
    const s = room.game,
      last = s.event;
    const before = structuredClone(s);
    command(s, room.me, action);
    const text = s.log[0];

    dialog.close();
    play(type);
    show(room, before);
    if (!s.over && s.turn !== room.me) playSoloBot(room);
    if (!s.over && type !== "roll")
      notify(
        s.event && s.event !== last
          ? s.event
          : type === "end"
            ? "Round " + s.round + " · Supplies aboard"
            : text,
      );
  } catch (e) {
    notify(e.message);
  }
}
function playSoloBot(current) {
  const game = current.game;
  const currentTurn = game.turn;
  const active = () =>
    room === current &&
    page === "board" &&
    !game.over &&
    game.turn === currentTurn &&
    currentTurn !== room.me;
  setTimeout(() => {
    if (!active()) return;
    if (!game.dice.length) {
      const before = structuredClone(game);
      command(game, currentTurn, { type: "roll" });
      show(current, before);
    }
    setTimeout(() => {
      if (!active()) return;
      const before = structuredClone(game);
      const actionCount = game.chronicle.length;
      bot(game);
      show(current, before);
      if (page === "board") {
        const actions = game.chronicle.slice(actionCount).map((e) => e.text);
        notify(actions.join(" · ") || nations[currentTurn] + " ended its turn");
      }
      if (!game.over && game.turn !== current.me) playSoloBot(current);
    }, 900);
  }, 320);
}
function lesson() {
  const s = room.game;
  $(".lesson")?.remove();
  const tip = document.createElement("div");
  tip.className = "lesson";
  // The first order depends on the home port, so name the route from the live plan instead of a fixed pair of cities.
  const route = planDelivery(s, room.me)?.build?.[0];
  tip.textContent = s.delivered[0]
    ? "Order delivered! End your turn to keep playing."
    : !s.dice.length
      ? "1 / 3 · Roll the dice to collect supplies."
      : route
        ? "2 / 3 · Open Build route on the order. Connect " +
          title(route.from) +
          " to " +
          title(route.to) +
          "."
        : "3 / 3 · Press Deliver now for 2 VP.";
  $("#map").append(tip);
}
function incoming(id) {
  const s = room.game,
    o = s.deals.find((o) => o.to === room.me && (!id || o.id === +id));
  if (!o) return dialog.close();
  const ready = [o.from, o.to].includes(s.turn);
  modal(
    "Incoming trade",
    "<p>" +
      nations[o.from] +
      " offers " +
      ui.describeBundle(tradeLines(o, "give")) +
      " for " +
      ui.describeBundle(tradeLines(o, "take")) +
      ".</p>" +
      B(
        "accept:" + o.id,
        ready ? "Accept" : "Wait for either turn",
        "gold wide",
        !ready,
      ) +
      B("counter:" + o.id, "Counter offer", "wide") +
      B("decline:" + o.id, "Decline", "wide") +
      B("trade", "All offers", "wide"),
  );
}
function join(code) {
  nick = $("#nick").value.trim();
  if (!nick) return notify("Enter your captain name");
  localStorage.captain = nick;
  if (!code) return notify("Enter a room code");
  send("join", { name: nick, code: code.toUpperCase() });
}
function updateMessages(messages = []) {
  const feed = $("#feed");
  if (!feed) {
    unread = true;
    document.querySelector("[data-a=chat]")?.classList.add("unread");
    return;
  }
  feed.innerHTML =
    messages
      .map((m) => "<p><b>" + esc(m.name) + "</b> " + esc(m.text) + "</p>")
      .join("") || "<p>Send your crew a message.</p>";
  feed.scrollTop = feed.scrollHeight;
}
document.addEventListener("change", (e) => {
  if (e.target.id === "mode") {
    $("#seconds").value = e.target.selectedIndex === 1 ? 45 : 180;
    dialog
      .querySelectorAll(".mode-card")
      .forEach((el, i) =>
        el.setAttribute("aria-pressed", i === e.target.selectedIndex),
      );
  }
  if (e.target.matches("#partner,.bundle-row select,.bundle-row input"))
    updateTrade(room);
});
document.addEventListener("input", (e) => {
  if (e.target.matches(".bundle-row input")) updateTrade(room);
});
document.addEventListener("submit", async (e) => {
  if (e.target.id === "message") {
    e.preventDefault();
    const input = $("#msg"),
      message = input.value.trim();
    if (!message) return;
    try {
      const r = await api({ op: "chat", ...session(), message });
      input.value = "";
      room.chat = r.chat;
      updateMessages(r.chat);
      input.focus();
    } catch (e) {
      notify(e.message);
    }
    return;
  }
  e.preventDefault();
  if (e.target.id === "join") join($("#code").value.trim());
});
document.addEventListener("click", async (e) => {
  const key = e.target.closest("[data-a]")?.dataset.a;
  if (!key || drag?.moved || busy) return;
  const [a, id, target] = key.split(":");
  switch (a) {
    case "close":
      fx("ui-close");
      dialog.close();
      break;
    case "home":
      invitation = "";
      history.replaceState({}, "", location.pathname);
      go("home");
      break;
    case "online":
      go("online");
      break;
    case "tutorial":
      show({
        solo: true,
        tutorial: true,
        config: settings({ spread: true }),
        me: 0,
        members: [{ name: "You", seat: 0, online: true }],
        game: fresh(0, settings({ spread: true })),
      });
      break;
    case "config":
      modal("Voyage rules", ui.config(room));
      dialog
        .querySelectorAll(".mode-card")
        .forEach((el, i) =>
          el.setAttribute("aria-pressed", i === $("#mode").selectedIndex),
        );
      break;
    case "mode":
      $("#mode").selectedIndex = +id;
      $("#mode").dispatchEvent(new Event("change", { bubbles: true }));
      break;
    case "crew-panel":
      modal("Players", ui.crewPanel(room));
      break;
    case "captain":
      modal("Captain", ui.captainPanel(room, +id));
      break;
    case "world-event":
      modal("Voyage events", ui.eventsPanel(room.game));
      dialog.classList.add("event-sheet");
      break;
    case "routes":
      fullRoutes = !fullRoutes;
      $("#world").classList.toggle("all-routes", fullRoutes);
      e.target.closest("button").setAttribute("aria-pressed", fullRoutes);
      break;
    case "save": {
      const config = settings({
        spread: !!$("#starts").selectedIndex,
        quick: $("#mode").selectedIndex === 1,
        long: $("#mode").selectedIndex === 2,
        shuffle: !!$("#shuffle").selectedIndex,
        seconds: +$("#seconds").value,
      });
      if (room.solo) {
        room.config = config;
        dialog.close();
        render();
      } else send("config", { config });
      break;
    }
    case "view-board":
      reviewingBoard = true;
      go("board");
      break;
    case "back-result":
      reviewingBoard = false;
      go("result");
      break;
    case "bind-wallet": {
      try {
        notify("Check your wallet to sign. This costs no gas.");
        const { nonce, message } = await api({ op: "wallet-challenge", ...session() });
        const { address, signature } = await signWithWallet(room.chain?.chainId, message);
        await send("wallet-verify", { nonce, address, signature });
        notify("Wallet bound ✓");
        refreshWalletPanel();
      } catch (err) {
        notify(err.message);
      }
      break;
    }
    case "wallet-clear":
      await send("wallet-clear");
      refreshWalletPanel();
      break;
    case "wallet":
      modal("KUB Wallet", ui.walletPanel(room));
      dialog.classList.add("wallet-sheet");
      updateWallet();
      break;
    case "logout-wallet":
      await logoutWallet();
      break;
    case "connect-wallet":
    case "refresh-wallet":
      updateWallet(a === "connect-wallet");
      break;
    case "store":
    case "skins":
      openStore();
      break;
    case "skin-preview":
      storeState.selected = +id;
      paintStore();
      break;
    case "store-nation":
      storeState.seat = +id;
      storeState.selected = null;
      paintStore();
      break;
    case "store-connect":
      await loadStore(true);
      break;
    case "buy-skin": {
      const st = storeState;
      st.busy = "Confirm in your wallet…";
      paintStore();
      try {
        await buy(st.info.shop, st.info.chainId, +id, target);
        st.note = "Skin purchased ✓";
        notify("Skin purchased ✓");
      } catch (err) {
        st.note = err.message;
      }
      st.busy = "";
      await loadStore();
      break;
    }
    case "leaderboard":
      modal("KUB leaderboard", "<p>Loading…</p>");
      try {
        const { rows } = await api({ op: "leaderboard" });
        modal("KUB leaderboard", ui.leaderboard(rows, room?.wallet));
      } catch (err) {
        modal("KUB leaderboard", "<p>" + esc(err.message) + "</p>");
      }
      break;
    case "dice-audit": {
      const audit = room.receipt?.audit;
      if (!audit) break;
      modal(
        "Match audit",
        "<p>Local deterministic dice · " +
          audit.dice.rolls.length +
          " dice logged</p>" +
          "<p>Commitment<br><code>" +
          esc(audit.start.seedHash) +
          "</code></p>" +
          "<p>Seed revealed at the end<br><code>" +
          esc(audit.dice.seed) +
          "</code></p>" +
          "<p>Finished seats · " +
          audit.end.finished
            .map((x) => (x ? "Finished" : "Ineligible"))
            .join(" · ") +
          "</p>" +
          B("receipt", "Download full audit", "gold wide"),
      );
      break;
    }
    case "relics":
    case "legacy-relics":
      modal(
        a === "relics" ? "National unique goods" : "Utility relics",
        a === "relics" ? ui.nationalCatalog(room) : ui.relicCatalog(room),
      );
      dialog.classList.add("relic-sheet");
      break;
    case "sabotage":
      modal(
        "Sabotage",
        ui.actions({ ...room, points: positions() }, null, false, true) ||
          "<p>No enemy cities or routes in reach.</p>",
      );
      dialog.classList.add("conflict-sheet");
      break;
    case "hand":
      modal("Cards & relics", ui.hand(room));
      break;
    case "spell":
      if (id === "Storm")
        modal(
          "Choose a rival sea lane",
          lanesFor(room.game)
            .filter(
              (l) =>
                room.game.edges[l.id] != null &&
                room.game.edges[l.id] !== room.me &&
                laneInfo(room.game, l.id).kind === "Sea",
            )
            .map((l) =>
              B("storm:" + l.id, title(l.from) + " – " + title(l.to), "wide"),
            )
            .join("") || "<p>No rival sea lanes yet.</p>",
        );
      else
        modal(
          id,
          "<p>" +
            spells[id] +
            "</p>" +
            B("cast:" + id, "Play spell", "wide gold"),
        );
      break;
    case "storm":
      move("spell", "Storm", { target: id });
      break;
    case "cast":
      move("spell", id);
      break;
    case "craft":
    case "buy":
      move(a, id);
      break;
    case "solo":
      show({
        solo: true,
        config: settings({ spread: true }),
        me: 0,
        members: [{ name: "You", seat: 0, online: true }],
        game: null,
      });
      break;
    case "resume":
      send("sync");
      break;
    case "join":
      join(id);
      break;
    case "refresh":
      refresh();
      break;
    case "create":
      nick = $("#nick").value.trim();
      if (!nick) return notify("Enter your captain name");
      localStorage.captain = nick;
      modal(
        "Create room",
        "<p>Public rooms appear in the harbor. Private rooms require your invite or code.</p>" +
          B("host:public", "Public room", "gold wide") +
          B("host:private", "Private room", "wide"),
      );
      break;
    case "host":
      send("create", { hidden: id === "private", name: nick });
      break;
    case "seat":
      captainVoice(+id, "select");
      if (room.solo) {
        room.me = +id;
        room.members[0].seat = +id;
        render();
      } else send("seat", { seat: +id });
      break;
    case "copy": {
      if (["127.0.0.1", "localhost"].includes(location.hostname)) {
        modal(
          "Local room",
          "<p>Room " +
            room.code +
            " runs on this computer. Use a second browser here, or start the game server and open its LAN address before inviting another device.</p>" +
            B("close", "Got it", "wide"),
        );
        break;
      }
      const link = location.origin + "/?room=" + room.code;
      try {
        await navigator.clipboard.writeText(link);
        notify("Invite copied · " + room.code);
      } catch {
        modal("Invite crew", '<input readonly value="' + esc(link) + '">');
      }
      break;
    }
    case "ready":
      captainVoice(room.me, "ready");
      send("ready");
      break;
    case "start":
      if (room.solo) {
        room.tutorial = false;
        room.game = fresh(room.me, room.config);
        show(room);
      } else send("start");
      break;
    case "return":
      if (room.solo) {
        room.game = null;
        show(room);
      } else send("return");
      break;
    case "sound":
      if (page === "online") {
        nick = $("#nick").value;
        invitation = $("#code").value;
      }
      toggle();
      render();
      if (dialog.open) dialog.close();
      notify(muted ? "Sound off" : "Sound on");
      break;
    case "settings":
      modal(
        "Settings",
        B("sound", muted ? "Sound · Off" : "Sound · On", "wide") +
          B("test", "Test narrator", "wide") +
          B("fullscreen", "Toggle fullscreen", "wide"),
      );
      break;
    case "test":
      if (muted) notify("Turn on sound first");
      else play("test");
      break;
    case "fullscreen":
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        notify("Fullscreen unavailable");
      }
      break;
    case "guide":
      modal(
        "How to play",
        `<p>Reach 8 VP or lead after 10 rounds. Ties favor cargo, then turn order. Your home port is worth 1 VP.</p><h4>01 · Roll</h4><p>Matching ports produce for every captain. Roll 7 to draw a spell or 12 to draw and produce. Open your captain panel to play one spell per turn or craft a unique relic for 1 VP. Quick Voyage ends at 5 VP or 5 rounds. Each new round adds timber, silver and sugar or spice.</p><h4>02 · Chart a route</h4><p>Tap the order to see your next route. Build the full route or one segment. Finish it before delivery. Two unfinished routes per nation. Use the pin button to find the destination. Extend from home using your own lines. Portugal’s first segment each turn is free. Rival ports stop onward travel.</p><h4>03 · Deliver or settle</h4><p>Connect to the contract and pay the cargo for 2 VP. No port required. Ports earn 1 VP. Cape, Peru and Spice Islands award 1 extra on first settlement. Colonies double output.</p><h4>04 · Negotiate</h4><p>Exchange cargo at the bank after rolling. Negotiate at any time. For a player trade to settle it must be either partner’s turn. Once per turn you may raid an adjacent port or block a rival route for the round. Select End turn to pass.</p>`,
      );
      break;
    case "pause":
      modal(
        "Voyage menu",
        "<p>" +
          (room.solo
            ? "Solo voyage"
            : "Room " + room.code + " · Online clock continues") +
          "</p>" +
          B("close", "Resume", "gold wide") +
          B("settings", "Settings", "wide") +
          B("leave", "Leave voyage", "wide"),
      );
      break;
    case "leave":
      if (page === "board")
        modal(
          "Leave voyage?",
          (room.solo
            ? "Progress will be lost."
            : "A bot will take your seat.") +
            B("exit", "Leave voyage", "red wide") +
            B("close", "Stay", "wide"),
        );
      else if (page === "result" || page === "lobby") {
        if (room.solo) exit();
        else send("leave");
      }
      break;
    case "exit":
      if (room.solo) exit();
      else send("leave");
      break;
    case "receipt": {
      if (!room?.receipt) break;
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(room.receipt, null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "match-" + room.game.matchId + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      break;
    }
    case "log":
      modal(
        "Ship’s log",
        ui.standings(room) +
          (room.game.worldEvents?.length
            ? "<h4>Round events</h4>" +
              room.game.worldEvents
                .map(
                  (e) =>
                    "<p><strong>Round " +
                    e.round +
                    " · " +
                    esc(e.title) +
                    "</strong><br>" +
                    esc(e.detail) +
                    "</p>",
                )
                .join("")
            : "") +
          "<h4>Recent actions</h4>" +
          (room.game.log.map((t) => "<p>" + esc(t) + "</p>").join("") ||
            "No entries yet."),
      );
      break;
    case "roll":
    case "end":
      move(a);
      break;
    case "accept":
    case "decline":
    case "cancel":
      move(a, "", { deal: +id });
      break;
    case "mic": {
      const auth = session();
      await startVoice(
        (data) => api({ op: "voice", ...auth, ...data }),
        notify,
        () => page === "board" && auth.token === session()?.token,
      );
      break;
    }
    case "chat":
      if (room.solo) {
        modal(
          "Room chat",
          "<p>Join an online room to talk with other players.</p>",
        );
        break;
      }
      unread = false;
      e.target.closest("button").classList.remove("unread");
      modal(
        "Room chat",
        '<p class="comms-note">Messages go to everyone in this room.</p>' +
          ui.chatFeed(),
      );
      dialog.classList.add("chat-sheet");
      dialog
        .querySelector("h3")
        .insertAdjacentHTML(
          "beforeend",
          tool("collapse-comms", "Collapse chat", "Minus"),
        );
      if (page === "board")
        dialog.insertAdjacentHTML(
          "beforeend",
          '<div class="comms-mic">' +
            tool("mic", "Join voice chat", "MicOff") +
            "<span>Voice · everyone who joins can hear you</span></div>",
        );
      voiceButton();
      updateMessages(room.chat);
      $("#msg").focus();
      break;
    case "collapse-comms": {
      const collapsed = dialog.classList.toggle("chat-collapsed");
      const button = dialog.querySelector('[data-a="collapse-comms"]');
      button.setAttribute("aria-expanded", String(!collapsed));
      button.setAttribute(
        "aria-label",
        collapsed ? "Expand chat" : "Collapse chat",
      );
      button.innerHTML = I(collapsed ? "Plus" : "Minus", 16);
      break;
    }
    case "ping": {
      const message = [
        "Need Timber!",
        "Need Gold!",
        "Open for trade!",
        "Temporary ceasefire?",
      ][+id];
      try {
        const response = await api({ op: "chat", ...session(), message });
        room.chat = response.chat;
        updateMessages(response.chat);
      } catch (err) {
        notify(err.message);
      }
      break;
    }
    case "rotate":
      if (model?.live) {
        model.orbit(Math.PI / 2);
        pan();
        break;
      }
      angle = (angle + 1) % 4;
      x = y = 0;
      zoom = 1;
      focusedCity = null;
      render();
      break;
    case "table":
      table = !table;
      model?.tilt?.(table);
      render();
      break;
    case "collection":
      modal("Cargo collection", ui.collection(room, +id));
      break;
    case "partner":
      $("#partner").value = id;
      $("#partner").dispatchEvent(new Event("change", { bubbles: true }));
      break;
    case "qty": {
      const input = $("#" + id);
      if (input && !input.disabled) {
        input.value = Math.max(1, Math.min(99, (+input.value || 1) + +target));
        updateTrade(room);
      }
      break;
    }
    case "trade-add": {
      const list = $("#list-" + id);
      if (list.children.length >= 12) break;
      const taken = new Set(
        [...dialog.querySelectorAll(".bundle-row select")].map(
          (el) => el.value,
        ),
      );
      const options = [...list.querySelector("select").options];
      const option = options.find((el) => !taken.has(el.value));
      if (!option) break;
      const key = /^\d+$/.test(option.value) ? +option.value : option.value;
      list.insertAdjacentHTML(
        "beforeend",
        ui.tradeRow(id, ++tradeRowId, { key, quantity: 1 }),
      );
      updateTrade(room);
      break;
    }
    case "trade-remove":
      e.target.closest(".bundle-row").remove();
      updateTrade(room);
      break;
    case "trade":
      captainVoice(room.me, "trade");
      modal("Trade & negotiate", ui.trade(room, id ? { to: +id } : {}));
      dialog.classList.add("trade-sheet");
      if ($("#feed")) updateMessages(room.chat);
      updateTrade(room);
      break;
    case "incoming":
      incoming(id);
      break;
    case "counter": {
      const o = room.game.deals.find((x) => x.id === +id);
      if (!o) return dialog.close();
      modal(
        "Counter offer",
        ui.trade(room, {
          to: o.from,
          give: tradeLines(o, "take"),
          take: tradeLines(o, "give"),
        }),
      );
      dialog.classList.add("trade-sheet");
      if ($("#feed")) updateMessages(room.chat);
      updateTrade(room);
      break;
    }
    case "offer":
      move("trade", "", offerData());
      break;
    case "quick":
      move("deliver", id);
      break;
    case "focus":
    case "locate": {
      dialog.close();
      if (model?.live) {
        focusSite(id);
        break;
      }
      const [u, v] = positions()[id];
      const world = $("#world");
      x = (0.5 - u / 100) * world.offsetWidth;
      y = (0.55 - v / 100) * world.offsetHeight;
      pan();
      $(".pin.target").animate(
        [{ filter: "brightness(1.65)" }, { filter: "brightness(1)" }],
        { duration: 550, iterations: 2 },
      );
      break;
    }
    case "order":
    case "actions":
    case "city":
      if (id)
        ambient(
          room.game.colonies[id]
            ? "village"
            : room.game.ports[id] != null
              ? "harbor"
              : room.game.production[id]?.[0] === 0
                ? "forest"
                : "ocean",
        );
      modal(
        id ? title(id) : "Construction",
        ui.actions(
          { ...room, points: positions() },
          id,
          a === "order",
          false,
          a === "actions",
        ),
      );
      if (a === "city") dialog.classList.add("city-sheet");
      if (a === "actions") dialog.classList.add("build-sheet");
      break;
    case "do":
      if (id === "attack" || id === "block") {
        if (model?.live)
          focusSite(id === "attack" ? target : target.split("--")[0]);
        modal(
          id === "attack" ? "Attack city preview" : "Route blockade",
          ui.conflictPreview(room, id, target),
        );
        dialog.classList.add("conflict-sheet");
        const city = id === "attack" ? target : target.split("--")[0];
        document
          .querySelectorAll('[data-a="city:' + city + '"]')
          .forEach((el) => el.classList.add("conflict-target"));
      } else if (id === "port" || id === "colony") {
        if (model?.live) {
          focusSite(target);
          model.preview(target, id);
        }
        modal(
          id === "port" ? "Build port" : "Upgrade colony",
          ui.construction(room, id, target),
        );
        dialog.classList.add("build-sheet");
        if (model?.live) dialog.classList.add("preview");
      } else move(id, target);
      break;
    case "confirm":
      move(id, target);
      break;
    case "raid":
      move("attack", id);
      break;
    case "plus":
    case "minus":
    case "center":
      if (a === "center") {
        model?.reset?.();
        table = false;
        zoom = 1;
        focusedCity = null;
        x = y = 0;
      } else {
        zoomAt(a === "plus" ? 1.25 : 0.8);
        break;
      }
      pan();
      break;
  }
});
function refreshWalletPanel() {
  modal("KUB Wallet", ui.walletPanel(room));
  dialog.classList.add("wallet-sheet");
  updateWallet();
}
const storeState = { seat: 0, selected: null, info: null, wallet: null, owned: {}, busy: "", note: "" };
const storeOpen = () => dialog.open && $(".store");
function paintStore() {
  if (storeOpen()) dialog.querySelector(".store").outerHTML = ui.store(storeState);
}
async function openStore() {
  Object.assign(storeState, { seat: room?.me ?? storeState.seat, selected: null, busy: "", note: "" });
  modal("", ui.store(storeState));
  dialog.classList.add("store-sheet");
  if (!storeState.info?.prices) {
    try {
      storeState.info = await api({ op: "store" });
      ui.useChain(storeState.info.chainId);
    } catch (err) {
      storeState.info = { error: err.message };
    }
    paintStore();
  }
  await loadStore();
}
// Reads balances and ownership through the player's wallet. Without connect=true it never opens a wallet prompt.
async function loadStore(connect = false) {
  const st = storeState;
  const info = st.info;
  if (connect) delete localStorage.walletOut;
  if (!info?.prices) return;
  if (localStorage.walletOut && !connect) {
    st.wallet = { status: "loggedout" };
    return paintStore();
  }
  const { readWallet } = await import("./game/wallet.js");
  // Wallets such as KUB Wallet announce themselves (EIP-6963) and may not set window.ethereum.
  const provider = await findProvider();
  const opts = { connect, crown: info.crown, chainId: info.chainId };
  st.wallet = await readWallet(provider, opts);
  if (connect && st.wallet.status === "wrong-network") {
    try {
      await ensureChain(provider, info.chainId); // asks the wallet to switch or add the KUB network
      st.wallet = await readWallet(provider, opts);
    } catch {}
  }
  st.owned = {};
  if (st.wallet.status === "connected") {
    try {
      const ids = Object.keys(info.prices).map(Number);
      st.owned = (await readOwned(info.shop, info.chainId, ids)).owned;
    } catch (err) {
      st.note = err.message;
    }
  }
  paintStore();
}
let walletRequest = 0;
let observedWallet;
function onWalletChange() {
  if (dialog.open && $("#wallet-balances")) updateWallet();
}
// Logging out only forgets the wallet inside this game; the wallet app itself is not touched.
async function logoutWallet() {
  localStorage.walletOut = "1";
  if (room?.wallet && !room.game) await send("wallet-clear");
  try {
    await (await findProvider())?.request?.({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] });
  } catch {}
  notify("Wallet logged out");
  refreshWalletPanel();
}
async function updateWallet(connect = false) {
  const panel = $("#wallet-balances");
  if (!panel) return;
  const request = ++walletRequest;
  ui.useChain(room?.chain?.chainId);
  panel.innerHTML = ui.walletBalances({ status: "loading" });
  const provider = await findProvider();
  if (observedWallet !== provider) {
    for (const event of ["accountsChanged", "chainChanged"])
      observedWallet?.removeListener?.(event, onWalletChange);
    observedWallet = provider;
    for (const event of ["accountsChanged", "chainChanged"])
      observedWallet?.on?.(event, onWalletChange);
  }
  if (connect) delete localStorage.walletOut;
  if (localStorage.walletOut) {
    panel.innerHTML = ui.walletBalances({ status: "loggedout" });
    return;
  }
  const { readWallet } = await import("./game/wallet.js");
  const opts = {
    connect,
    ...(room?.chain?.crown && { crown: room.chain.crown }),
    ...(room?.chain?.chainId && { chainId: room.chain.chainId }),
  };
  let result = await readWallet(provider, opts);
  if (connect && result.status === "wrong-network") {
    try {
      await ensureChain(provider, opts.chainId ?? 25925);
      result = await readWallet(provider, opts);
    } catch {}
  }
  if (
    request === walletRequest &&
    dialog.open &&
    $("#wallet-balances") === panel
  )
    panel.innerHTML = ui.walletBalances(result);
}
function focusSite(id) {
  if (model?.live) {
    focusedCity = id;
    zoom = Math.max(zoom, model.canvas.dataset.board === "world" ? 5 : 2.6);
    pan();
    return;
  }
  zoom = Math.max(zoom, 1.65);
  pan();
  const [u, v] = positions()[id],
    el = $("#world");
  x = (0.43 - u / 100) * el.offsetWidth;
  y = (0.47 - v / 100) * el.offsetHeight;
  pan();
}
function zoomAt(factor, clientX, clientY) {
  const map = $("#map");
  if (!map) return;
  const before = zoom;
  zoom = Math.max(1, Math.min(model?.live ? 12 : 3, zoom * factor));
  if (model?.live && before !== zoom) {
    if (clientX != null) {
      const rect = map.getBoundingClientRect();
      const dx = clientX - rect.left - rect.width / 2;
      const dy = clientY - rect.top - rect.height / 2;
      x = dx + ((x - dx) * zoom) / before;
      y = dy + ((y - dy) * zoom) / before;
      focusedCity = null;
    } else {
      x *= zoom / before;
      y *= zoom / before;
    }
    if (zoom === 1) {
      x = y = 0;
      focusedCity = null;
    }
  }
  pan();
}
function pan() {
  const map = $("#map"),
    world = $("#world");
  if (!map) return;
  if (model?.live) {
    const w = map.clientWidth,
      h = map.clientHeight;
    if (!w || !h) return;
    Object.assign(world.style, {
      width: w + "px",
      height: h + "px",
      transform: "translate(-50%,-50%)",
    });
    if (!focusedCity) {
      x = Math.max((-w * zoom) / 2, Math.min((w * zoom) / 2, x));
      y = Math.max((-h * zoom) / 2, Math.min((h * zoom) / 2, y));
    }
    for (const el of world.querySelectorAll("polyline[data-from]"))
      el.classList.toggle(
        "near-city",
        !!focusedCity && [el.dataset.from, el.dataset.to].includes(focusedCity),
      );
    const offset = model.fit(world, w, h, { zoom, x, y, site: focusedCity });
    if (offset) ({ x, y } = offset);
    return;
  }
  const portrait = model?.live
    ? map.clientHeight > map.clientWidth
    : model?.hex && angle % 2;
  const inset = portrait && map.clientWidth < 600 ? 24 : 0;
  const compact = model?.live && innerHeight <= 530 && innerWidth > innerHeight;
  const w = compact
      ? Math.max(map.clientWidth, 615) * zoom
      : (portrait
          ? Math.max(335, Math.min(map.clientWidth, map.clientHeight * 0.66))
          : Math.max(
              Math.min(map.clientWidth, map.clientHeight * 2.32),
              900,
              map.clientHeight * 1.52,
            )) * zoom,
    h = compact
      ? Math.max(210, map.clientHeight) * zoom
      : (portrait
          ? Math.max(map.clientHeight, 500)
          : Math.max(map.clientHeight, 470, w / zoom / 2.32)) * zoom;
  const clamp = (v, n) => (n <= 0 ? 0 : Math.min(n, Math.max(-n, v)));
  x = clamp(x, (w - map.clientWidth) / 2);
  y = clamp(y, (h - map.clientHeight) / 2);
  Object.assign(world.style, {
    width: w + "px",
    height: h + "px",
    transform:
      "translate(calc(-50% + " +
      x +
      "px),calc(-50% + " +
      (y - inset) +
      "px))" +
      (table && !model?.live
        ? " perspective(1900px) rotateX(22deg) scale(.90)"
        : ""),
  });
  if (model?.hex && world.dataset.measure !== w + "-" + h) {
    arrangeLabels(world, model.points);
    world.dataset.measure = w + "-" + h;
  }
}
window.onresize = pan;
window.addEventListener("contextmenu", (e) => {
  if (e.target.closest(".live")) e.preventDefault();
});
window.onpointerdown = (e) => {
  if (e.target.closest("#world"))
    drag = {
      orbit: model?.live && (e.button === 2 || e.shiftKey || zoom === 1),
      u: e.clientX,
      v: e.clientY,
      x,
      y,
    };
};
window.onpointermove = (e) => {
  if (!drag || !e.buttons) return;
  const dx = e.clientX - drag.u,
    dy = e.clientY - drag.v;
  if (Math.hypot(dx, dy) > 5) {
    drag.moved = true;
    if (drag.orbit) {
      model.orbit(-dx * 0.008, dy * 0.005);
      drag.u = e.clientX;
      drag.v = e.clientY;
      pan();
      return;
    }
    focusedCity = null;
    x = drag.x + dx;
    y = drag.y + dy;
    pan();
  }
};
window.onpointerup = () => setTimeout(() => (drag = null), 0);
window.onpointercancel = () => (drag = null);
window.addEventListener(
  "wheel",
  (e) => {
    if (!dialog.open && e.target.closest("#world")) {
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
    }
  },
  { passive: false },
);
window.addEventListener("dblclick", (e) => {
  if (!dialog.open && e.target.closest("#world") && !e.target.closest("button"))
    zoomAt(1.55, e.clientX, e.clientY);
});
dialog.addEventListener("close", () => {
  document
    .querySelectorAll(".conflict-target")
    .forEach((el) => el.classList.remove("conflict-target"));
  if (dialog.classList.contains("preview")) {
    dialog.classList.remove("preview");
    model?.preview?.();
  }
  if (page === "board") ambient("ocean");
});
document.addEventListener(
  "pointerdown",
  () => {
    if (page === "home") speak("intro");
  },
  { once: true },
);
let syncing = false;
setInterval(async () => {
  tick();
  if (room && !room.solo && !busy && !syncing) {
    syncing = true;
    await send("sync");
    syncing = false;
  }
}, 900);
setInterval(() => {
  if (page === "online" && !dialog.open) refresh();
}, 6000);
if (invitation) go("online");
else if (session()) {
  render();
  send("sync");
} else render();
