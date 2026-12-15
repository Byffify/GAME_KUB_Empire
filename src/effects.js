import { spells, relics, bank, asset } from "./game/systems.js";
import { item } from "./art";
import { goods, nations } from "./game/voyage";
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
      const outgoing = diff.findIndex((v) => v < 0),
        incoming = diff.findIndex((v) => v > 0);
      const exchange = document.createElement("div");
      exchange.className = "rollfx exchange";
      exchange.innerHTML =
        "<div>" +
        item(outgoing) +
        " → " +
        item(incoming) +
        "</div><strong>Trade complete</strong><small>" +
        -diff[outgoing] +
        " " +
        goods[outgoing] +
        " for " +
        diff[incoming] +
        " " +
        goods[incoming] +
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
  return {
    to: +get("partner").value,
    give: key("give"),
    take: key("take"),
    qty: +get("qty").value,
    want: +get("want").value,
  };
}
export function updateTrade(r) {
  const s = r.game,
    p = r.me,
    { give, take, to } = offerData(),
    isBank = to === -1;
  for (const [id, k] of [
    ["qty", give],
    ["want", take],
  ]) {
    const el = get(id);
    el.disabled = isBank || typeof k === "string";
    if (el.disabled) el.value = isBank && id === "qty" ? bank(s, p) : 1;
  }
  const { qty, want } = offerData();
  const issue =
    isBank && (s.turn !== p || !s.dice.length)
      ? "Bank opens after your roll."
      : give === take
        ? "Choose different items."
        : isBank && [give, take].some((x) => typeof x === "string")
          ? "Bank accepts cargo only."
          : ![qty, want].every((n) => Number.isInteger(n) && n > 0 && n <= 99)
            ? "Select a quantity."
            : asset(s, p, give) < qty
              ? "Not enough to offer."
              : "";
  get("issue").textContent = issue;
  const button = document.querySelector("dialog [data-a=offer]");
  button.disabled = !!issue;
  button.textContent = isBank ? "Exchange with bank" : "Send offer";
  const label = (x) =>
    typeof x === "number"
      ? item(x) + goods[x]
      : Object.hasOwn(spells, x) || Object.hasOwn(relics, x)
        ? x
        : "";
  get("deal").innerHTML =
    "<div>" +
    label(give) +
    " × " +
    qty +
    "</div>→<div>" +
    label(take) +
    " × " +
    want +
    "</div>";
}
