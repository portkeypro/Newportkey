// เทสหน้าแอดมิน sixski-dance v1.0.0 (Playwright + SX จำลอง): node sixski-dance/test/admin.test.js
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const JS = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
const CSS = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.css"), "utf8");
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "expected true"); };
const STATE = {
  version: "1.0.0", perms: { danceSongs: true, danceSettings: true, danceScores: true },
  settings: { maxRoom: 8, nearM: 30, inviteSec: 30, rankKey: "u", roomKey: "", pts: { pf: 10, gr: 7, gd: 4 }, comboStep: 5, comboMax: 20, win: { pf: 80, gr: 150, gd: 250 }, moveOrder: "order", endClip: "/Game/A/End_anm.End_anm", volume: 80 },
  songs: [{ id: "legasu", file: "legasu.mp3", name: "ร่ายมนตร์เลกาซู", bpm: 120, phase: 0.025, start: 10.525, beatEnd: 88.6, end: 95.5, ok: true, rounds: 19 }],
  files: ["new song.mp3"], moves: [{ name: "เต้นสเต็ป 1", clip: "/Game/X/Step1_anm.Step1_anm", rate: 1.4 }, { name: "เต้นรำ", clip: "/Game/X/Dance_anm.Dance_anm" }],
  rooms: [{ id: 1, state: "play", song: "ร่ายมนตร์เลกาซู", members: [{ name: "A", host: true }, { name: "B" }] }],
  rank: [{ place: 1, acc: "a1", name: "A", total: 300, plays: 3 }, { place: 2, acc: "a2", name: "B", total: 200, plays: 2 }],
};
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  await pg.setContent(`<style>${CSS}</style><div id="root"></div>`);
  await pg.evaluate((st) => {
    window.__acts = []; window.__answer = null;
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    window.SX = {
      esc, toast: (m) => { window.__toast = m; },
      act: (id, t, d) => window.__acts.push([id, t, d]),
      row: (attrs, ic, a, b2, right) => `<div class="rw" ${attrs}>${ic}<div class="t"><div class="a">${a}</div><div class="b">${b2}</div></div>${right || ""}</div>`,
      sw: (on, attrs) => `<span class="sw${on ? " on" : ""}" ${attrs}>${on ? "●" : "○"}</span>`,
      askText: (title, text, ph, fn) => { window.__asked = title; const v = window.__answer; if (v !== null) fn(v); },
    };
    window.__state = st;
  }, STATE);
  // โหลดหน้าแอดมิน · registerPage เก็บ page ไว้ที่ window.__page
  await pg.evaluate((js) => {
    window.SX.registerPage = (id, p) => { window.__page = p; };
    (0, eval)(js);
    window.__page.data(window.__state);
    window.SX.renderAll = () => { document.getElementById("root").innerHTML = window.__page.render(); };
    window.SX.renderAll();
    document.getElementById("root").addEventListener("click", (e) => { window.__page.click(e); });
  }, JS);
  const acts = () => pg.evaluate(() => window.__acts.splice(0));
  const answer = (v) => pg.evaluate((v) => { window.__answer = v; }, v);

  await t("songs tab: song card, fields, new file, open room", async () => {
    ok(await pg.isVisible("text=ร่ายมนตร์เลกาซู ✎")); ok(await pg.isVisible("text=19 รอบ")); ok(await pg.isVisible("text=new song.mp3")); ok(await pg.isVisible("text=กำลังเต้น"));
    ok(await pg.isVisible(".dn-f >> text=0:10.5"), "start shown as m:ss");
  });
  await t("edit BPM asks number then sends songSet", async () => {
    await answer("128"); await pg.click(".dn-f[data-k=bpm]");
    const a = await acts(); ok(a.some((x) => x[1] === "songSet" && x[2].bpm === 128), JSON.stringify(a));
    await answer("999"); await pg.click(".dn-f[data-k=bpm]"); ok(!(await acts()).length, "out of range refused");
  });
  await t("add new file sends songAdd", async () => { await pg.click("[data-dn=songAdd]"); ok((await acts()).some((x) => x[1] === "songAdd" && x[2].file === "new song.mp3")); });
  await t("moves tab: list, try, up, order switch, add (2 steps)", async () => {
    await pg.click("[data-dn=tab][data-v=moves]");
    ok(await pg.isVisible("text=เต้นรำ ✎"));
    await pg.click("[data-dn=try] >> nth=0"); await pg.click("[data-dn=moveUp][data-i='1']"); await pg.click("[data-dn=order]");
    const a = await acts(); ok(a.some((x) => x[1] === "tryClip") && a.some((x) => x[1] === "moveUp" && x[2].i === 1) && a.some((x) => x[1] === "settings" && x[2].moveOrder === "shuffle"), JSON.stringify(a));
    await answer("/Game/New/Spin_anm.Spin_anm"); await pg.click("[data-dn=moveAdd]"); await pg.waitForTimeout(120);
    ok((await acts()).some((x) => x[1] === "moveAdd" && x[2].clip === "/Game/New/Spin_anm.Spin_anm"));
  });
  await t("moves tab: speed button, try sends speed, reset", async () => {
    ok(await pg.isVisible("[data-dn=mrate][data-i='0'] >> text=×1.4"), "speed shown");
    await answer("1.8"); await pg.click("[data-dn=mrate][data-i='0']");
    await answer("7"); await pg.click("[data-dn=mrate][data-i='0']");
    let a = await acts(); ok(a.filter((x) => x[1] === "moveRate").length === 1 && a.some((x) => x[1] === "moveRate" && x[2].rate === 1.8), JSON.stringify(a));
    await pg.click("[data-dn=try][data-rate] >> nth=0"); a = await acts(); ok(a.some((x) => x[1] === "tryClip" && x[2].rate > 0), JSON.stringify(a));
    await answer("ok"); await pg.click("[data-dn=moveReset]"); ok((await acts()).some((x) => x[1] === "moveReset"));
  });
  await t("settings tab: points and keys", async () => {
    await pg.click("[data-dn=tab][data-v=set]"); ok(await pg.isVisible("text=±80 ms"));
    await answer("12"); await pg.click("[data-dn=set][data-v=pts_pf]"); await answer("k"); await pg.click("[data-dn=set][data-v=rankKey]");
    const a = await acts(); ok(a.some((x) => x[2].pts_pf === 12) && a.some((x) => x[2].rankKey === "k"), JSON.stringify(a));
  });
  await t("rank tab: coloured top rows, clear", async () => {
    await pg.click("[data-dn=tab][data-v=rank]"); ok((await pg.$$eval(".dn-mv.r1, .dn-mv.r2", (e) => e.length)) === 2);
    await answer(""); await pg.click("[data-dn=scoreDel] >> nth=0"); ok((await acts()).some((x) => x[1] === "scoreDel" && x[2].acc === "a1"));
    await pg.screenshot({ path: path.join(require("os").tmpdir(), "dance-admin-rank.png") });
  });
  await t("no page errors", async () => { ok(!errs.length, errs.join("\n")); });
  await b.close();
  console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
})();
