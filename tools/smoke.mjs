import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
process.env.PORT = "0";
process.env.HOST = "127.0.0.1";
const { server } = await import("../server/start.js");
if (!server.listening)
  await new Promise((res) => server.once("listening", res));
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
const errors = [];
try {
  const url = "http://127.0.0.1:" + server.address().port;
  const page = async (width, height) => {
    const p = await browser.newPage({ viewport: { width, height } });
    p.on("pageerror", (e) => errors.push(e));
    p.on("console", (m) => {
      if (m.text().includes("WebGL unavailable")) console.log(m.text());
    });
    p.setDefaultTimeout(15000);
    await p.goto(url, { waitUntil: "networkidle" });
    return p;
  };
  const a = await page(1366, 768),
    b = await page(390, 844);
  const snap = async (p, n) => {
    await p.evaluate(() => document.fonts.ready);
    if (n.startsWith("preview")) await p.waitForTimeout(950);
    if (process.env.SKIP_SNAPSHOTS) return;
    await p.screenshot({ path: "docs/previews/" + n + ".jpg", quality: 88 });
  };
  const hit = async (p, ...keys) => {
    for (const k of keys)
      await p
        .locator(
          (k.startsWith("do:") ? "dialog " : "") + '[data-a="' + k + '"]',
        )
        .first()
        .click();
  };
  const wait = (p, sel) => p.locator(sel).first().waitFor();
  await wait(a, ".sea-scene");
  await snap(a, "preview-1366");
  await snap(b, "preview-390");
  await hit(a, "tutorial");
  await wait(a, "canvas[data-engine=three]");
  await hit(a, "hand");
  await snap(a, "spells");
  await hit(a, "close", "roll", "hand", "spell:Builder", "cast:Builder");
  await hit(a, "pause", "leave", "exit", "solo", "config");
  await a.selectOption("#mode", { index: 1 });
  await hit(a, "save", "config");
  await a.selectOption("#mode", { index: 0 });
  await a.locator(".advanced-rules summary").click();
  await a.selectOption("#starts", { index: 0 });
  await hit(a, "save");
  await snap(a, "solo");
  await hit(a, "start");
  await wait(a, "#world canvas");
  await wait(a, "canvas[data-engine=three]");
  await snap(a, "board");
  await hit(a, "actions");
  await a.getByText("Routes & bridges", { exact: true }).waitFor();
  await hit(a, "close", "world-event");
  await a.getByText(/round 2 begins/).waitFor();
  await hit(a, "close");
  await a.setViewportSize({ width: 844, height: 390 });
  await a.waitForTimeout(400);
  await snap(a, "landscape");
  assert.ok(
    await a
      .locator("[data-a=roll]")
      .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
  );
  await a.setViewportSize({ width: 1366, height: 768 });
  await hit(a, "rotate", "rotate", "rotate", "rotate", "table");
  await snap(a, "table");
  await hit(a, "table", "collection:0");
  await snap(a, "collection");
  await hit(a, "close");
  assert.equal(await a.locator(".pin").count(), 18);
  assert.equal(await a.locator(".roads polyline").count(), 27);
  for (const box of await a.locator(".pin").all()) {
    const clear = await box.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return (
        document
          .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          ?.closest("button") === el
      );
    });
    assert.ok(clear, await box.innerText());
  }
  await hit(
    a,
    "roll",
    "city:gold_coast",
    "do:route:lisbon--gold_coast",
    "city:gold_coast",
    "do:deliver:gold_coast",
  );
  assert.match(await a.locator(".standing.active").innerText(), /3 VP/);
  await hit(a, "end");
  await wait(a, ".bot-turn");
  for (let i = 0; i < 9 && (await a.locator(".board").count()); i++)
    await hit(a, "roll", "end");
  await wait(a, ".result");
  await a.locator(".results-summary .result-stats").waitFor();
  await snap(a, "result");
  await hit(a, "return", "start", "pause", "leave", "exit");
  await hit(a, "online");
  await snap(a, "rooms");
  await hit(a, "create", "host:public");
  await wait(a, ".code");
  await snap(a, "lobby");

  const code = await a.locator(".code span").innerText();
  await hit(b, "online", "join:" + code, "seat:2", "ready");
  await a.getByText(/· Ready/).waitFor();
  await hit(a, "start");
  await wait(b, ".board");
  for (const p of [a, b]) {
    await wait(p, "#world canvas[data-board=world]");
    assert.equal(await p.locator(".pin").count(), 18);
    assert.equal(await p.locator(".roads polyline").count(), 27);
  }
  await snap(b, "board-mobile");
  await hit(b, "crew-panel");
  assert.equal(await b.locator("dialog .crew-menu button").count(), 4);
  await b.locator('dialog [data-a="captain:0"]').click();
  await b.getByText("Home and held ports", { exact: true }).waitFor();
  await hit(b, "close");
  await hit(a, "chat");
  await a.fill("#msg", "Ready to trade?");
  await a.locator("#message button").click();
  await hit(a, "close");
  await hit(b, "chat");
  await b.getByText("Ready to trade?", { exact: false }).waitFor();
  await hit(b, "close");
  await hit(a, "mic");
  await hit(b, "mic");
  await Promise.all(
    [a, b].map((p) =>
      p
        .locator("[data-a=mic] small")
        .getByText("1", { exact: true })
        .or(p.locator('[data-a=mic][title="Leave voice · 1 connected"]'))
        .first()
        .waitFor({ timeout: 12000 }),
    ),
  );
  await hit(a, "mic");
  await hit(b, "mic");
  await hit(a, "roll");
  await a.waitForTimeout(850);
  await snap(a, "dice");
  await hit(a, "order:caribbean");
  await snap(a, "route-guide");
  await hit(a, "do:route:caribbean--brazil", "quick:caribbean");
  await b
    .getByText("3 VP", { exact: true })
    .first()
    .waitFor({ state: "attached" });
  await wait(b, 'canvas[data-ships="1"]');
  await hit(a, "trade");
  await a.selectOption("#partner", "2");
  await a.selectOption("#give", { index: 2 });
  await hit(a, "trade-add:give");
  await a.locator("#list-give .bundle-row select").last().selectOption("3");
  await hit(a, "trade-add:take");
  await snap(a, "trade");
  await hit(a, "offer");
  await b.getByText(/Sugar.*Spice/).waitFor();
  await b.locator('dialog [data-a^="counter:"]').click();
  await hit(b, "offer");
  await a.locator('dialog [data-a^="accept:"]').click();
  await wait(a, "[data-a=trade]");
  await hit(a, "end");
  await hit(b, "roll");
  await b.reload();
  await wait(b, '[data-a="end"]:enabled');
  await hit(b, "end");
  await wait(a, '[data-a="roll"]:enabled');
  assert.match(await a.locator("header").innerText(), /Round 2/);
  assert.deepEqual(errors, []);
  console.log(
    "Hero, rotation, collection, solo, results, replay, online seats, chat, synthetic voice, trade, reconnect, turn sync passed",
  );
} finally {
  await browser.close();
  server.close();
  server.closeAllConnections();
}
