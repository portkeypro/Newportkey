// เทสหน้าต่าง sixski-dance v1.3.0 (Playwright): node sixski-dance/test/ui.test.js
const { chromium } = require("playwright");
const path = require("path");
const FILE = "file://" + path.join(__dirname, "..", "ui", "dance.html");
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "expected true"); };
(async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  async function page() {
    const pg = await b.newPage({ viewport: { width: 1280, height: 800 } });
    const errs = []; pg.on("pageerror", (e) => errs.push(e.message)); pg.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
    await pg.addInitScript(() => { window.__out = []; window.callEvent = (n, d) => window.__out.push([n, d ? JSON.parse(d) : null]); });
    await pg.goto(FILE);
    const fire = (n, d) => pg.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
    const out = () => pg.evaluate(() => window.__out);
    return { pg, errs, fire, out };
  }
  const room = (isHost) => ({ room: { id: 1, state: "lobby", song: "s", host: 1, max: 8, me: isHost ? 1 : 2, isHost, members: [{ id: 1, name: "Host", host: true, me: isHost }, { id: 2, name: "Bee", me: !isHost }], last: null },
    songs: [{ id: "s", name: "ร่ายมนตร์เลกาซู", bpm: 120, len: 99 }], invite: null, cfg: { rankKey: "u", max: 8, volume: 80 }, nearby: [{ id: 7, name: "Neville", d: 4 }] });

  await t("ready event sent; lobby without room shows create", async () => {
    const { fire, pg, out, errs } = await page();
    ok((await out()).some((x) => x[0] === "dn:ready"));
    await fire("dn:win", { room: null, cfg: { max: 8 } });
    ok(await pg.isVisible("button[data-a=create]")); await pg.click("button[data-a=create]");
    ok((await out()).some((x) => x[0] === "dn:act" && x[1].type === "create")); ok(!errs.length, errs.join("\n"));
  });
  await t("host lobby: members, songs, invite nearby, start; member waits", async () => {
    const { fire, pg, out } = await page();
    await fire("dn:win", room(true));
    ok(await pg.isVisible("text=Neville")); await pg.click("button[data-a=invite]");
    ok(await pg.isVisible("button[data-a=start]")); await pg.click("button[data-a=start]");
    const o = await out(); ok(o.some((x) => x[1] && x[1].type === "invite" && x[1].id === 7)); ok(o.some((x) => x[1] && x[1].type === "start"));
    await fire("dn:win", room(false)); ok(await pg.isVisible("text=รอหัวห้องกดเริ่ม"));
  });
  await t("leave needs two clicks", async () => {
    const { fire, pg, out } = await page(); await fire("dn:win", room(false));
    await pg.click("button[data-a=leave]"); ok(!(await out()).some((x) => x[1] && x[1].type === "leave"));
    await pg.click("button[data-a=leave]"); ok((await out()).some((x) => x[1] && x[1].type === "leave"));
  });
  await t("invite card shows countdown and accept/decline", async () => {
    const { fire, pg, out } = await page(); await fire("dn:win", { room: null, invite: { from: "Bee", sec: 20 }, invited: true, cfg: {} });
    ok(await pg.isVisible("text=Bee ชวนมาเต้น")); ok(/^(19|20) วิ$/.test(await pg.textContent("[data-inv-left]")), await pg.textContent("[data-inv-left]"));
    await pg.waitForTimeout(1100); ok(/^(18|19) วิ$/.test(await pg.textContent("[data-inv-left]")), "counts down");
    await pg.click("button[data-a=accept]"); ok((await out()).some((x) => x[1] && x[1].type === "accept"));
  });
  await t("play: countdown, arrows + Space on the 4 → PERFECT result sent; outro; end card", async () => {
    const { fire, pg, out, errs } = await page(); await fire("dn:win", room(true));
    await fire("dn:begin", { song: { name: "T", src: "songs/legasu.mp3", bpm: 120, phase: 0, start: 1, beatEnd: 9, end: 10 }, rounds: 2, seqs: [["u", "l"], ["d", "r", "u"]], cycle: [{ name: "เต้นรำ", clip: "/Game/A" }, { name: "เต้นสเต็ป 2", clip: "/Game/B" }], startIn: 600, win: { pf: 80, gr: 150, gd: 250 }, volume: 0, board: [] });
    ok(await pg.isVisible("#game"));
    const map = { u: "ArrowUp", d: "ArrowDown", l: "ArrowLeft", r: "ArrowRight" };
    ok(!(await pg.$("#count")) && !/\d/.test(await pg.textContent("#lane")), "no beat numbers");
    for (let r = 0; r < 2; r++) {
      await pg.waitForFunction((n) => document.querySelectorAll("#arrows .ar").length === n && !document.querySelector("#arrows .ar.ok"), r ? 3 : 2, { timeout: 8000 });
      for (const a of await pg.$$eval("#arrows .ar", (e) => e.map((x) => x.dataset.k))) await pg.keyboard.press(map[a]);
      await pg.waitForFunction(() => parseFloat(document.getElementById("cursor").style.left) >= 87.3 && !document.querySelector("#arrows .ar.cur"), null, { timeout: 6000, polling: "raf" });
      await pg.keyboard.press(" ");
      if (!r) { ok(/ท่าต่อไป เต้นรำ/.test(await pg.textContent("#next")), "next move shown"); ok(/รอบ 1 \/ 2/.test(await pg.textContent("#ground")), "round shown");
        await fire("dn:move", { name: "เต้นรำ", on: true }); ok(/กำลังเต้น เต้นรำ/.test(await pg.textContent("#next")), await pg.textContent("#next")); }
    }
    const res = (await out()).filter((x) => x[0] === "dn:res").map((x) => x[1]);
    ok(res.length === 2 && res.every((x) => ["pf", "gr"].includes(x.res)), JSON.stringify(res));
    await pg.waitForFunction(() => /ท่อนจบ/.test(document.getElementById("next").textContent), null, { timeout: 6000 });
    await pg.screenshot({ path: path.join(require("os").tmpdir(), "dance-ui-play.png") });
    await fire("dn:end", { board: [{ id: 1, name: "Host", score: 21 }, { id: 2, name: "Bee", score: 4 }], mine: { id: 1, score: 21, maxc: 2, cnt: { pf: 2, gr: 0, gd: 0, ms: 0 }, total: 121, best: true }, place: 1, rank: { place: 3, of: 9 } });
    ok(await pg.isVisible("text=จบเพลง")); ok(await pg.isVisible("text=อันดับเซิร์ฟ 3"));
    await pg.click("text=กลับห้อง"); ok(await pg.isVisible("#lobby"));
    ok(!errs.filter((e) => !/audio/.test(e)).length, errs.join("\n"));
  });
  await t("wrong arrow resets sequence; Space before arrows done = MISS", async () => {
    const { fire, pg, out } = await page(); await fire("dn:win", room(true));
    await fire("dn:begin", { song: { name: "T", src: "songs/legasu.mp3", bpm: 120, phase: 0, start: 0.6, beatEnd: 9, end: 10 }, rounds: 1, seqs: [["u", "u"]], moves: ["m1"], startIn: 300, win: { pf: 80, gr: 150, gd: 250 }, volume: 0, board: [] });
    await pg.waitForFunction(() => document.querySelectorAll("#arrows .ar").length === 2, null, { timeout: 6000 });
    await pg.keyboard.press("ArrowUp"); await pg.keyboard.press("ArrowDown");
    ok((await pg.$$eval("#arrows .ar.ok", (e) => e.length)) === 0, "reset after wrong arrow");
    await pg.keyboard.press(" ");
    ok((await out()).some((x) => x[0] === "dn:res" && x[1].res === "ms"));
  });
  await t("Esc during song asks twice before leaving", async () => {
    const { fire, pg, out } = await page(); await fire("dn:win", room(true));
    await fire("dn:begin", { song: { name: "T", src: "", bpm: 120, phase: 0, start: 5, beatEnd: 30, end: 40 }, rounds: 4, seqs: [["u"], ["u"], ["u"], ["u"]], moves: [], startIn: 300, win: { pf: 80, gr: 150, gd: 250 }, volume: 0, board: [] });
    await pg.keyboard.press("Escape"); ok(!(await out()).some((x) => x[1] && x[1].type === "leave"));
    await pg.keyboard.press("Escape"); ok((await out()).some((x) => x[1] && x[1].type === "leave"));
  });
  await t("rank card: top 3 coloured, U toggles, me shown when outside top", async () => {
    const { fire, pg, out } = await page();
    await fire("dn:win", room(false));
    await fire("dn:rank", { top: [{ place: 1, name: "A", total: 300 }, { place: 2, name: "B", total: 200 }, { place: 3, name: "C", total: 100 }, { place: 4, name: "D", total: 50 }], me: { place: 12, total: 5, name: "Bee" } });
    ok(await pg.isVisible("text=คะแนนสะสมทั้งเซิร์ฟ"));
    ok((await pg.$$eval("#card .pl.r1, #card .pl.r2, #card .pl.r3", (e) => e.length)) === 3);
    ok(await pg.isVisible("#card .pl.me >> text=Bee"));
    await pg.screenshot({ path: path.join(require("os").tmpdir(), "dance-ui-rank.png") });
    await pg.keyboard.press("u"); ok(await pg.isHidden("#over"));
    await pg.keyboard.press("u"); ok((await out()).some((x) => x[1] && x[1].type === "rank"));
  });
  await t("dark mode toggles; every screen fits small and large displays; long names do not overflow", async () => {
    const { fire, pg, errs } = await page(), long = "Bartholomew-Maximilian Featherstonehaugh";
    await fire("dn:dark", { on: true }); ok(await pg.evaluate(() => document.body.classList.contains("dark")));
    const S = room(true); S.room.members = Array.from({ length: 16 }, (_, i) => ({ id: i + 1, name: long, host: !i, me: !i })); S.songs = Array.from({ length: 12 }, (_, i) => ({ ...S.songs[0], id: "s" + i, name: long }));
    S.room.last = { song: long, board: [{ name: long, score: 12345 }] };
    const fits = (sel) => pg.evaluate((sel) => [...document.querySelectorAll(sel)].every((e) => { const r = e.getBoundingClientRect(), z = 1; return r.width > 0 && r.left >= -1 && r.top >= -1 && r.right / z <= innerWidth + 1 && r.bottom / z <= innerHeight + 1; }), sel);
    for (const [w, h] of [[1024, 768], [1280, 720], [2560, 1440], [3440, 1440]]) {
      await pg.setViewportSize({ width: w, height: h });
      await fire("dn:win", S); ok(await fits("#lobby .win"), `lobby ${w}x${h}`); ok(await fits("#lobby .ft button"), `lobby buttons ${w}x${h}`);
      await fire("dn:begin", { song: { name: long, src: "", bpm: 120, start: 5, end: 40 }, rounds: 4, seqs: [], cycle: [], startIn: 9000, board: S.room.members.map((m, i) => ({ id: 16 - i, name: long, score: 99999 - i, combo: 3 })) });
      ok(await pg.isVisible(".stage"), "stage back on new song"); ok(await fits("#game .bar, #game .stage"), `game ${w}x${h}`); ok((await pg.$$("#gboard .pl")).length === 8 && (await pg.textContent("#gboard .pl:last-child i")) === "16", "me is last row");
      await fire("dn:end", { board: S.room.members.map((m, i) => ({ id: i + 1, name: long, score: 5 })), mine: { id: 1, score: 5, maxc: 2, cnt: { pf: 2, gr: 0, gd: 0, ms: 0 }, total: 121 }, place: 1 }); ok(await fits("#card, #card .ft button"), `end ${w}x${h}`); ok(!(await pg.isVisible(".stage")), "arrows hidden behind result card");
      await fire("dn:rank", { top: Array.from({ length: 30 }, (_, i) => ({ name: long, total: 100 - i })), me: { place: 99, total: 1, name: long } }); ok(await fits("#card, #card .hd button, #card .pl.me"), `rank ${w}x${h}`);
      await pg.keyboard.press("Escape");
    }
    ok(!errs.length, errs.join("\n"));
  });
  await b.close();
  console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
})();
