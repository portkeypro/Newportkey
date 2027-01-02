// =====================================================================
// sixski-hud v3.20.0: หน้า "ฟอนต์" ในเมนูแอดมิน (Head_Admin เท่านั้น)
// เลือกแล้วเขียน ui/font/font-pick/*.css ทับค่าเริ่มต้น · เกมแพ็กไฟล์ให้ผู้เล่นตอน resource เริ่ม จึงมีผลหลัง restart sixski-hud
// =====================================================================
"use strict";
const fs = require("fs"), path = require("path");
const FONTS = [["noto-serif", "Noto Serif Thai"], ["pridi", "Pridi"], ["trirong", "Trirong"], ["sarabun", "Sarabun"], ["noto-sans", "Noto Sans Thai"], ["prompt", "Prompt"]].map(([id, name]) => ({ id, name }));
const DEF = { id: "noto-serif", head: 700, text: 600 };
const clean = (o) => { const d = o && typeof o === "object" ? o : {}; return { id: FONTS.some((f) => f.id === d.id) ? d.id : DEF.id, head: Number(d.head) === 600 ? 600 : 700, text: Number(d.text) === 400 ? 400 : 600 }; };
const key = (c) => `${c.id} ${c.head} ${c.text}`;
/** แปลงไฟล์ใน lib (pkf-<id> 400/600/700) เป็น @font-face ของ family กลาง · ranges = [[ความหนาใน lib, ช่วงที่ใช้]] */
function faces(lib, family, ranges) {
  const all = lib.split("\n").filter((l) => l.startsWith("@font-face"));
  return ranges.flatMap(([w, range]) => all.filter((l) => l.includes(`font-weight: ${w};`)).map((l) => l.replace(/font-family: "[^"]+"/, `font-family: "${family}"`).replace(`font-weight: ${w};`, `font-weight: ${range};`))).join("\n");
}
function createFontPage({ file, uiDir, readJson, writeJson, res, version, api, nameOf }) {
  const PAGE_ID = "font", dir = path.join(uiDir, "font", "font-pick"), F = { a: path.join(dir, "font.css"), b: path.join(dir, "font-read.css") };
  let cur = clean(readJson(file, null)), err = "";
  const inFile = () => { try { const m = /^\/\* pick: (\S+ \d+ \d+) \*\//.exec(fs.readFileSync(F.a, "utf8")); return m && fs.existsSync(F.b) ? m[1] : ""; } catch { return ""; } };
  function build(c) {
    const head = `/* pick: ${key(c)} */\n`;
    if (key(c) === key(DEF)) return [head, head];
    const lib = fs.readFileSync(path.join(uiDir, "font", "lib", `${c.id}.css`), "utf8");
    const a = faces(lib, "Portkey", [[c.text, "100 500"], [c.head, "600 900"]]);
    const b = c.id === DEF.id ? "" : faces(lib, "Portkey Read", [[400, "300 500"], [600, "501 650"], [700, "651 900"]]);
    return [`${head}${a}\n`, `${head}${b}\n`];
  }
  function write(c) {
    try {
      const [a, b] = build(c); fs.mkdirSync(dir, { recursive: true });
      for (const [f, s] of [[F.b, b], [F.a, a]]) { fs.writeFileSync(`${f}.tmp`, s); fs.renameSync(`${f}.tmp`, f); }
      err = ""; return true;
    } catch (e) { err = e.message; console.error(`[${res}] font file save failed: ${err}`); return false; }
  }
  // live = ที่ผู้เล่นได้รับอยู่ตอนนี้ (ไฟล์ตอน resource เริ่ม) · ไม่มีไฟล์ = ค่าเริ่มต้น
  const live = inFile() || key(DEF);
  if (inFile() !== key(cur)) write(cur);
  const can = (p) => { const a = api("sixski-admin", "isHead"); try { return !!(a && a.isHead(p)); } catch { return false; } };
  const state = () => ({ cur, def: DEF, fonts: FONTS, wait: key(cur) !== live, err });
  const refresh = () => { const a = api("sixski-admin", "refreshPage"); if (a) { try { a.refreshPage(PAGE_ID); } catch { /* เมนูปิดอยู่ */ } } };
  function save(p, d) {
    const c = clean(d);
    if (!write(c)) { refresh(); return { error: `บันทึกไฟล์ฟอนต์ไม่ได้: ${err}` }; }
    cur = c; let e = ""; try { writeJson(file, cur); } catch (x) { e = x.message; } refresh();
    console.log(`[${res}] font set to ${key(c)} by ${nameOf(p)} (restart ${res} to apply)`);
    if (e) return { error: `บันทึกไฟล์ไม่ได้: ${e}` };
    return key(c) === live ? "บันทึกแล้ว ใช้แบบเดิมอยู่ ไม่ต้อง restart" : `บันทึกแล้ว restart ${res} แล้วออกเกมเข้าใหม่ จะเห็นทั้งเซิร์ฟ`;
  }
  function register() {
    const a = api("sixski-admin", "registerPage"); if (!a) return false;
    try {
      return a.registerPage({ id: PAGE_ID, name: "ฟอนต์", resource: res, script: `/${res}/ui/admin-font.js?v=${version}`, style: `/${res}/ui/admin-font.css?v=${version}`, show: can, state,
        act(p, type, d) { if (type !== "save") return null; return can(p) ? save(p, d) : { error: "เปลี่ยนฟอนต์ได้เฉพาะ Head_Admin" }; } });
    } catch (e) { console.error(`[${res}] register font page failed: ${e.message}`); return false; }
  }
  function unregister() { const a = api("sixski-admin", "unregisterPage"); if (a) { try { a.unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } } }
  const check = () => `Font: ${key(cur)} - ${err ? `FAIL ${err}` : key(cur) === live ? "in use" : `saved, restart ${res} to apply`}`;
  return { register, unregister, state, save, check };
}
module.exports = { createFontPage, clean, faces, FONTS, DEF };
