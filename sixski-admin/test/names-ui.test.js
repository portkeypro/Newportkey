// เทส v1.21.0 หน้าแอดมินจริง: ชื่อตัวละคร + Discord บรรทัดสอง ในหน้าผู้เล่น คัดสรรบ้าน ไมค์ บัตรนักเรียน · ค้นได้ทั้งสองชื่อ
// NODE_PATH=<ที่มี playwright> node sixski-admin/test/names-ui.test.js [โฟลเดอร์ภาพ]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const REPO = path.join(__dirname, "..", "..");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : i); } };
const E = "Elena Whitmore", D = "Discord: pepm8etter", X = "<img src=x onerror=window.hacked=1>";
const STATES = {
  dorm: { perms: { view: true, reset: true }, counts: {}, total: 1, testing: 0, queue: ["Tom"], now: { name: "Tom", sub: "Discord: tom", stage: "turn" }, points: {},
    queueList: [{ key: "q", name: "Tom", sub: "Discord: tom" }], testingList: [{ key: "t", name: "Ann", sub: "Discord: ann", note: "กำลังทำ", online: true }],
    noHouse: [{ key: "a1", name: E, acc: "pc-b", sub: D, id: "2", note: "ยังไม่ได้คัดสรร" }, { key: "a2", name: "Old", acc: "oldacc", id: "3", note: "" }],
    records: [{ key: "r1", name: "Draco", acc: "x", sub: "Discord: " + X, house: "Slytherin", houseTh: "สลิธีริน", at: 1, scores: {}, id: null }] },
  mic: { ranges: { whisper: 150, normal: 1000, shout: 2000 }, limits: { whisper: [50, 500], normal: [100, 2000], shout: [500, 5000] }, defaults: {}, voice: true, online: [{ key: "c1", sid: 2, name: E, sub: D, tier: 1, loaded: true }], offMuted: [{ key: "c2", name: "Draco", sub: "Discord: malfoy" }], volume: {}, vol: 4 },
  studenid: { version: "1", list: [{ key: "c1", name: E, sub: D, house: "Ravenclaw", year: 1, online: true, sid: 2, studentId: "1234" }, { key: "c2", name: "Draco", sub: "Discord: malfoy", house: "Slytherin", year: 2 }], undo: null, bag: {}, settings: { range: 3, pos: {}, size: 1 }, maxYear: 7, sizeMin: .5, sizeMax: 2 },
};
(async () => {
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 860 } });
  page.setDefaultTimeout(4000); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url()); if (u.host !== "sx.test") return route.abort();
    const f = /^\/(Portkey_|sixski-)/.test(u.pathname) ? path.join(REPO, u.pathname) : path.join(REPO, "sixski-admin", u.pathname);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: { ".css": "text/css", ".html": "text/html", ".js": "application/javascript" }[path.extname(f)] || "application/octet-stream" });
  });
  await page.addInitScript((S) => {
    window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d && d.action === "xGet") setTimeout(() => window.dispatchEvent(new CustomEvent("ui:data", { detail: { kind: "ext", data: { id: d.ext, data: S[d.ext] } } })), 5); };
  }, STATES);
  await page.goto("http://sx.test/ui/index.html");
  const pages = [["dorm", "Portkey_Dormitory", "admin-page", "คัดสรรบ้าน"], ["mic", "Portkey_Mic", "admin-page", "ไมค์"], ["studenid", "Portkey_studenid", "admin-page", "บัตรนักเรียน"]];
  await page.evaluate((d) => window.dispatchEvent(new CustomEvent("ui:boot", { detail: d })), { head: true, perms: {}, me: { name: "Minerva", sub: "Discord: minnie", id: "1" }, state: {},
    players: [{ id: "1", nickname: "Minerva", sub: "Discord: minnie", rank: "Head_Admin", lv: 0 }, { id: "2", nickname: E, sub: D, rank: "", lv: null }, { id: "3", nickname: "Hack", sub: X, rank: "", lv: null }],
    exts: pages.map(([id, r, f]) => ({ id, script: `/${r}/ui/${f}.js`, style: `/${r}/ui/${f}.css` })), menu: { items: [{ id: "players", kind: "page", page: "players", name: "ผู้เล่น", ranks: [] }, ...pages.map(([id, , , name]) => ({ id, kind: "page", page: id, name, ranks: [] }))], shortcuts: {} } });
  await page.waitForTimeout(500);
  const text = () => page.$eval("#content", (e) => e.innerText), subs = () => page.$$eval("#content .nm-sub", (l) => l.map((e) => e.textContent));
  const shot = (n) => (process.argv[2] ? page.screenshot({ path: path.join(process.argv[2], n + ".png") }) : null);
  const open = async (id) => { await page.evaluate((i) => go(i), id); await page.waitForTimeout(200); };
  await open("players"); await shot("players");
  ok("players: both names", new RegExp(E).test(await text()) && (await subs()).includes(D), await subs());
  ok("second line really is on its own line, smaller", await page.$eval("#content .nm-sub", (e) => getComputedStyle(e).display === "block" && parseFloat(getComputedStyle(e).fontSize) < 14));
  const q = await page.$('#content input[placeholder*="Discord"]');
  if (q) { await q.fill("pepm8"); await page.waitForTimeout(200); const vis = await page.$$eval("#content .pl", (l) => l.filter((e) => e.offsetParent).map((e) => e.innerText).join("|")); ok("players: search by Discord", /Elena/.test(vis) && !/Hack/.test(vis), vis); } else ok("players: search box", false);
  await open("dorm");
  if (!(await subs()).length) { const t = await page.$('#content [data-sub]:has-text("ผล")'); if (t) { await t.click(); await page.waitForTimeout(150); } }
  await shot("dorm");
  ok("house sorting: queue, testing, no house, results", (await subs()).join("|") === ["Discord: tom", "Discord: ann", D, "Discord: " + X].join("|"), await subs());
  ok("older sixski-admin rows still show the account name", /oldacc/.test(await text()));
  await page.fill("#pd-find", "pepm8"); await page.waitForTimeout(150); ok("house sorting: search by Discord", /Elena/.test(await text()) && !/Draco/.test(await text()));
  await open("mic"); await shot("mic"); ok("mic: online and muted", (await subs()).join() === D + ",Discord: malfoy", await subs());
  await open("studenid"); await shot("studenid"); ok("student cards: both names", (await subs()).includes(D) && (await subs()).includes("Discord: malfoy"), await subs());
  ok("Discord name cannot run code", !(await page.evaluate(() => window.hacked)));
  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
