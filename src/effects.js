import { uniqueGoods } from "./game/chain-data.js";
import { spells, relics, bank, asset, offerIssue } from "./game/systems.js";
import { item } from "./art";
import { goods, nations } from "./game/voyage";
import { fx } from "./audio/player";
const sides = ["", "5", "19", "159", "1379", "13579", "134679"];
const rotations = [
  [0, 0],
  [0, -90],
  [-90, 0],
  [90, 0],
  [0, 90],
  [0, 180],
];
const die = (value, index) =>
  `<div class="die" style="--rx:${-rotations[value - 1][0]}deg;--ry:${-rotations[value - 1][1]}deg;--dir:${index ? -1 : 1}">${rotations.map(([x, y], i) => `<div style="transform:rotateX(${x}deg) rotateY(${y}deg) translateZ(25px)">${[...sides[i + 1]].map((n) => `<i style="grid-area:${Math.ceil(n / 3)}/${((n - 1) % 3) + 1}"></i>`).join("")}</div>`).join("")}</div>`;
export function effects(prev, r) {
  const s = r.game;
  if (!prev || !s || s.over) return;
  document.querySelectorAll(".rollfx,.cargo-fx").forEach((el) => el.remove());
  const rolled =
    s.dice.length &&
    (!prev.dice.length || prev.turn !== s.turn || prev.round !== s.round);
  const diff = s.cargo[r.me].map((v, i) => v - prev.cargo[r.me][i]);
  const trade =
    !rolled &&
    diff.some((x) => x > 0) &&
    diff.some((x) => x < 0) &&
    prev.turn === s.turn;
  if (rolled) {
    // Your own roll already plays through play("roll"); other captains rolls are heard here.
    if (s.turn !== r.me) {
      fx("dice-roll");
      setTimeout(() => fx("dice-stop"), 720);
    }
    const result = document.createElement("div");
    document.querySelector(".rollfx")?.remove();
    result.className = "rollfx";
    result.setAttribute("role", "status");
    const collected = s.cargo
      .map((row, p) =>
        row.some((v, i) => v > prev.cargo[p][i])
          ? nations[p] +
            " +" +
            row.reduce((n, v, i) => n + Math.max(0, v - prev.cargo[p][i]), 0)
          : "",
      )
      .filter(Boolean);
    result.innerHTML = `<div>${s.dice.map(die).join("")}</div><strong>${nations[s.turn]} rolled ${s.dice[0] + s.dice[1]}</strong><small>${[7, 12].includes(s.dice[0] + s.dice[1]) ? [s.event, ...collected].join(" · ") : collected.join(" · ") || "No matching ports"}</small>`;
    document.body.append(result);
    const dice = s.dice[0] + s.dice[1];
    for (const [id, [, n]] of Object.entries(s.production))
      if (n === dice) {
        const el = document.querySelector('.pin[data-a="city:' + id + '"]');
        if (el)
          setTimeout(() => {
            el.classList.add("hit");
            setTimeout(() => el.classList.remove("hit"), 1500);
          }, 850);
      }
    setTimeout(() => result.remove(), 2050);
  }
  if (diff.some(Boolean)) {
    const delay = rolled ? 800 : 0;
    diff.forEach((change, i) => {
      if (!change) return;
      const el = document.querySelector('[data-good="' + i + '"]');
      if (!el) return;
      const rect = el.getBoundingClientRect(),
        coin = document.createElement("div");
      coin.className = "cargo-fx";
      coin.innerHTML = item(i) + (change > 0 ? "+" : "") + change;
      coin.title = goods[i];
      coin.style.left = rect.left + rect.width / 2 + "px";
      coin.style.top = rect.top + "px";
      coin.style.setProperty("--delay", delay + "ms");
      if (change < 0) coin.classList.add("spent");
      document.body.append(coin);
      setTimeout(() => coin.remove(), delay + 1450);
    });
    if (trade) {
      const summary = (sign) =>
        diff
          .map((n, i) => (sign * n > 0 ? Math.abs(n) + " " + goods[i] : ""))
          .filter(Boolean)
          .join(" + ");
      const exchange = document.createElement("div");
      exchange.className = "rollfx exchange";
      exchange.innerHTML =
        "<strong>Trade complete</strong><small>" +
        summary(-1) +
        " → " +
        summary(1) +
        "</small>";
      document.body.append(exchange);
      setTimeout(() => exchange.remove(), 1800);
    }
  }
}
const get = (id) => document.getElementById(id);
function key(id) {
  const v = get(id).value;
  return /^\d+$/.test(v) ? Number(v) : v;
}
export function offerData() {
  const to = +get("partner").value;
  if (to === -1)
    return {
      to,
      give: key("give"),
      take: key("take"),
      qty: +get("qty").value,
      want: +get("want").value,
    };
  const lines = (side) =>
    [...document.querySelectorAll('.bundle-row[data-side="' + side + '"]')].map(
      (row) => ({
        key: key(row.querySelector("select").id),
        quantity: +row.querySelector("input").value,
      }),
    );
  return { to, giveItems: lines("give"), takeItems: lines("take") };
}
export function updateTrade(r) {
  const s = r.game,
    p = r.me,
    to = +get("partner").value,
    isBank = to === -1;
  const sheet = document.querySelector(".trade-sheet");
  if (isBank && !sheet.classList.contains("bank-trade")) {
    for (const id of ["qty", "want"])
      get(id).dataset.peerQuantity = get(id).value;
  } else if (!isBank && sheet.classList.contains("bank-trade")) {
    for (const id of ["qty", "want"])
      get(id).value = get(id).dataset.peerQuantity ?? "1";
  }
  sheet.classList.toggle("bank-trade", isBank);
  get("trade-explainer").textContent = isBank
    ? "Exchange " +
      bank(s, p) +
      " of one resource for 1 of another. The bank opens after your roll."
    : "Offer any bundle to another captain. The exchange happens only when they accept.";
  for (const el of document.querySelectorAll(".bundle-row")) {
    const select = el.querySelector("select"),
      input = el.querySelector("input"),
      k = key(select.id);
    input.disabled = isBank || typeof k === "string";
    if (input.disabled && (!isBank || !el.querySelector(".trade-remove")))
      input.value = isBank && input.id === "qty" ? bank(s, p) : 1;
    for (const option of select.options)
      option.disabled = isBank && !/^\d+$/.test(option.value);
    if (isBank && typeof k !== "number" && !el.querySelector(".trade-remove"))
      select.selectedIndex = select.id === "give" ? 0 : 1;
    const selected = key(select.id);
    get(select.id + "-art").innerHTML =
      typeof selected === "number" ? item(selected) : "✦";
    if (el.dataset.side === "give" && !el.querySelector(".trade-remove")) {
      if (!el.querySelector(".trade-stock"))
        el.insertAdjacentHTML(
          "beforeend",
          '<small class="trade-stock"></small>',
        );
      el.querySelector(".trade-stock").textContent =
        "In your hold: " + asset(s, p, selected);
    }
  }
  for (const button of document.querySelectorAll(".trade-peer"))
    button.setAttribute("aria-pressed", button.dataset.a === "partner:" + to);
  for (const button of document.querySelectorAll(".trade-step")) {
    const [, id, change] = button.dataset.a.split(":"),
      input = get(id);
    button.disabled =
      input.disabled || (+change < 0 ? +input.value <= 1 : +input.value >= 99);
    button.setAttribute(
      "aria-label",
      (change === "1" ? "Increase " : "Decrease ") +
        input.getAttribute("aria-label"),
    );
  }
  const data = offerData();
  let issue;
  if (isBank) {
    const { give, take, qty } = data;
    issue =
      s.turn !== p || !s.dice.length
        ? "Bank opens after your roll."
        : give === take
          ? "Choose different items."
          : [give, take].some((x) => typeof x === "string")
            ? "Bank accepts cargo only."
            : asset(s, p, give) < qty
              ? "Not enough cargo at this exchange rate."
              : "";
  } else
    issue = r.members.some((m) => m.seat === to && m.online)
      ? offerIssue(s, p, data.giveItems, data.takeItems)
      : "This captain is away. Choose another partner.";
  get("issue").textContent = issue;
  const button = document.querySelector("dialog [data-a=offer]");
  button.disabled = !!issue;
  button.textContent = isBank ? "Exchange with bank" : "Send offer";
  const render = (lines) =>
    lines
      .map(({ key, quantity }) =>
        typeof key === "number"
          ? item(key) + goods[key] + " × " + quantity
          : Object.hasOwn(spells, key) ||
              Object.hasOwn(relics, key) ||
              Object.hasOwn(uniqueGoods, key)
            ? key
            : "",
      )
      .join(" · ");
  get("deal").innerHTML =
    "<div>" +
    render(data.giveItems ?? [{ key: data.give, quantity: data.qty }]) +
    "</div>→<div>" +
    render(data.takeItems ?? [{ key: data.take, quantity: data.want }]) +
    "</div>";
}
