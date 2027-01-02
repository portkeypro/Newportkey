// ฟอนต์กลาง: ทุกหน้าจอใช้ sixski-hud/ui/font ที่เดียว ไม่มี resource ไหนพกฟอนต์ข้อความของตัวเอง
"use strict";
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert");
const R = path.join(__dirname, ".."), skip = new Set(["node_modules", ".git", "data"]);
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (skip.has(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else out.push(p); } return out; };
const dirs = fs.readdirSync(R).filter((n) => fs.existsSync(path.join(R, n, "package.json")) && fs.existsSync(path.join(R, n, "ui")));
const files = dirs.flatMap((n) => walk(path.join(R, n, "ui"))), rel = (f) => path.relative(R, f).replace(/\\/g, "/");
const WEB = new Set(["sixski-admin/ui/pridi.css", "sixski-hud/ui/note/pridi-x.css"]);   // เว็บคุมเซิร์ฟ (นอกเกม)
const OLD = /(font-family\s*:|font\s*:[^;{}]*px[^;{}]*?)\s*[^;{}]*\b(Pridi|Sarabun|Taviraj|Trirong|Cinzel|Georgia|Tahoma)\b/;
let n = 0;
for (const f of files) {
  const r = rel(f), b = path.basename(f);
  if (/\.(ttf|otf|woff2?)$/i.test(b)) { assert.ok(/^(HomemadeApple-Regular|GreatVibes-Regular|NotoSerifThai-SemiBold)\.ttf$/.test(b), `${r}: ฟอนต์ซ้ำ ใช้ไฟล์กลาง`); continue; }
  if (!/\.(css|html)$/.test(b) || WEB.has(r) || r.startsWith("sixski-hud/ui/font/")) continue;
  const s = fs.readFileSync(f, "utf8");
  for (const l of s.split("\n")) if (OLD.test(l) && !/"Segoe UI", Tahoma, sans-serif !important|"Portkey Read", Pridi/.test(l)) assert.fail(`${r}: ยังใช้ฟอนต์เก่า ${l.trim().slice(0, 120)}`);
  for (const [, h] of s.matchAll(/href="([^"]*sixski-hud\/ui\/font\/[^"]+|font\/[^"]+\.css)"/g)) { assert.ok(fs.existsSync(path.resolve(path.dirname(f), h)), `${r}: ลิงก์ฟอนต์ผิด ${h}`); n++; }
  if (b.endsWith(".html") && /Portkey, Leelawadee/.test(s)) assert.ok(/font\/font\.css"/.test(s), `${r}: ไม่ได้ลิงก์ฟอนต์กลาง`);
}
for (const [f, b] of [["font.css", "base.css"], ["font-read.css", "base-read.css"]]) assert.match(fs.readFileSync(path.join(R, "sixski-hud/ui/font", f), "utf8"), new RegExp(`@import url\\("${b}"\\);\\s*@import url\\("font-pick/${f}"\\);`));
for (const f of ["base.css", "base-read.css"]) assert.match(fs.readFileSync(path.join(R, "sixski-hud/ui/font", f), "utf8"), /font-family: "?Portkey[\s\S]*data:font\/woff2;base64,/);
console.log(`ok - ฟอนต์กลาง ${n} ลิงก์ · ไม่มีฟอนต์เก่าค้าง`);
