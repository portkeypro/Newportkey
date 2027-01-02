// v1.23.0 Log ในเซิร์ฟ (หน้า Log ของเว็บควบคุมเซิร์ฟ อ่านไฟล์พวกนี้)
//   data/sixski-admin/log/2026-12-29.txt   วันละไฟล์ (เวลาไทย) เก็บ 30 วัน
//   data/sixski-admin/log/house.txt        คัดบ้าน เก็บตลอด
//   data/sixski-admin/log/img/             v1.24.0 สำเนารูปจากบอร์ดประกาศ เก็บ 30 วัน รวมไม่เกิน 300 MB
// บรรทัดละรายการ คั่นด้วย tab: เวลา ms, หัวข้อ, ชื่อคนทำ, ข้อความ, บรรทัดเล็ก, บ้าน, คนทำ (ตัวละคร c12 / บัญชี), คนที่ถูกทำ, (ถ้ามี) ชื่อรูป
"use strict";
const fs = require("fs");
const path = require("path");

const KEEP_DAYS = 30, DAY = 86400e3, TH = 7 * 3600e3, HOUSE_FILE = "house.txt";
const TOPICS = ["admin.give", "admin.move", "admin.bag", "admin.rank", "admin.set", "admin.place", "admin.world", "admin.news",
  "safe.punish", "safe.banned", "safe.cheat", "safe.mic",
  "item.give", "item.money", "item.drop", "item.use", "item.buy", "item.sell", "item.cash",
  "school.house", "school.wand", "school.year", "school.lesson", "school.quest", "school.points", "school.spell", "school.card",
  "play.farm", "play.fish", "play.potion", "play.treasure", "play.pet", "play.race", "play.travel", "play.clothes", "play.morph",
  "fight.down", "fight.duel", "fight.dungeon", "fight.level", "player.door", "player.new", "player.letter", "player.board"];
const HOUSES = { gryffindor: ["Gryffindor", "กริฟฟินดอร์"], slytherin: ["Slytherin", "สลิธีริน"], ravenclaw: ["Ravenclaw", "เรเวนคลอ"], hufflepuff: ["Hufflepuff", "ฮัฟเฟิลพัฟ"] };
const houseOf = (h) => HOUSES[String(h || "").toLowerCase()] || ["", String(h || "")];
const thDay = (t) => new Date(t + TH).toISOString().slice(0, 10);
const cell = (s, max) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").trim().slice(0, max);
/** ข้อความหลายบรรทัดในช่องเดียว: ขึ้นบรรทัดใหม่เก็บเป็น ␤ (หน้าเว็บแปลงกลับ) */
const lines = (s, max) => String(s == null ? "" : s).split("\n").map((x) => cell(x, max)).filter(Boolean).join("\u2424").slice(0, max);
const PIC_RE = /^[a-z0-9]{1,30}-[a-z0-9]{1,12}$/, PIC_BYTES = 300 * 1024 * 1024;
const n = (v) => Number(v) || 0;
const join = (...x) => x.filter(Boolean).join(" · ");

// ---------------------------------------------------------------------
// รายการดิบ (type + detail จาก api.log) -> { k: หัวข้อ, x: ข้อความ, s: บรรทัดเล็ก, h: บ้าน, who: ชื่อคนทำถ้าไม่ใช่คนสั่ง }
// คืน null = ไม่ต้องเก็บ
// c = { t: ชื่อคนที่ถูกทำ, admin: คนทำมียศ, item(id), name(ชนิด, id), diff(ก่อน, หลัง), rest(d) คำอธิบายทั่วไป, sys(ชื่อ resource) }
// ---------------------------------------------------------------------
const why = (r) => (r ? `เหตุผล: ${r}` : "");
const MOVE = { heal: "เติมเลือด", needs: "ฟื้นฟูอาหารและน้ำ", revive: "ช่วยชีวิต", goto: "ไปหา", bring: "ดึงมาหา" };
const CASH = { "Portkey_Book quest": "รางวัลภารกิจ", "sixski-pets:buy": "ซื้อของสัตว์เลี้ยง", "sixski-pets:refund": "คืนเงินของสัตว์เลี้ยง", "sixski-pets:sell": "ขายของสัตว์เลี้ยง", api: "" };
const set = (x, s) => ({ k: "admin.set", x, s });
const place = (x, s) => ({ k: "admin.place", x, s });
const BY_TYPE = {
  // แอดมิน
  item: (d, c) => ({ k: "admin.give", x: `${n(d.qty) < 0 ? "ยึดคืน" : "เสกของ"} ${d.label || c.item(d.itemId)} x${Math.abs(n(d.qty))} ${n(d.qty) < 0 ? "จาก" : "ให้"} ${c.t}`, s: d.after == null ? "" : `เดิมมี ${n(d.before)} ตอนนี้ ${n(d.after)}` }),
  money: (d, c) => (c.t ? { k: "admin.give", x: `${n(d.amount) < 0 ? "หักเงิน" : "ให้เงิน"} ${Math.abs(n(d.amount))} ${d.currency || ""} ${n(d.amount) < 0 ? "จาก" : "แก่"} ${c.t}`, s: d.after == null ? "" : `เดิมมี ${n(d.before)} ตอนนี้ ${n(d.after)}` }
    : { k: "item.cash", x: `${n(d.amount) < 0 ? "จ่ายเงิน" : "ได้เงิน"} ${Math.abs(n(d.amount))}`, s: join(d.reason in CASH ? CASH[d.reason] : d.reason, d.after == null ? "" : `เหลือ ${n(d.after)}`) }),
  giftPack: (d) => ({ k: "admin.give", x: `${d.del ? "ลบ" : d.edit ? "แก้" : "สร้าง"}แพ็กเกจ ${d.name}`, s: d.what || "" }),
  giftSend: (d) => ({ k: "admin.give", x: d.stop ? `หยุดแจก ${d.what}` : `แจก ${d.what} ${d.all ? "ให้ทุกคนที่เข้าเกม" : `ให้ ${n(d.n)} คน`}` }),
  giftCode: (d) => ({ k: "admin.give", x: `${d.del ? "ลบ" : d.edit ? "แก้" : "สร้าง"}โค้ด ${d.code}`, s: d.del ? "" : join(d.name, n(d.limit) ? `จำกัด ${n(d.limit)} ครั้ง` : "ไม่จำกัดจำนวน") }),
  giftOpen: (d) => ({ k: "item.use", x: `เปิดกล่อง ${d.name}`, s: d.what || "" }), giftUse: (d) => ({ k: "item.use", x: `ใช้โค้ด ${d.code}`, s: `ได้ ${d.name}` }),
  boxBurn: (d) => ({ k: "admin.give", x: `ทำลายของทั้งกล่องแอดมิน ${n(d.n)} ชิ้น`, s: d.what || "" }),
  viewBag: (d, c) => ({ k: "admin.bag", x: `ดูกระเป๋าของ ${c.t}` }),
  rank: (d, c) => ({ k: "admin.rank", x: `ตั้งยศ ${c.t} เป็น ${d.rank}` }), ranks: (d) => ({ k: "admin.rank", x: d.msg || "แก้ยศ" }),
  teleport: (d, c) => ({ k: "admin.move", x: `วาร์ป ${c.t || "ตัวเอง"} ไป ${d.place || `พิกัด ${Math.round(n(d.x))}, ${Math.round(n(d.y))}, ${Math.round(n(d.z))}`}` }),
  bringAll: (d) => ({ k: "admin.move", x: `ดึงผู้เล่น ${n(d.n)} คนไป ${d.place || "ที่ตัวเอง"}` }),
  self: (d) => { const k = ["god", "invisible", "fly"].find((x) => d[x] != null); return { k: "admin.move", x: `${d[k] ? "เปิด" : "ปิด"}${{ god: "อมตะ", invisible: "ล่องหน", fly: "บิน" }[k] || "คำสั่งตัวเอง"}` }; },
  announce: (d) => ({ k: "admin.news", x: `ประกาศ: ${d.text || ""}`, s: d.web ? "จากเว็บ" : "" }),
  time: (d) => ({ k: "admin.world", x: d.sync ? "ตั้งเวลาให้ตรงกับเวลาจริง" : `ตั้งเวลาเป็น ${d.time}` }), day: (d) => ({ k: "admin.world", x: `ตั้ง 1 วันในเกมเป็น ${d.day}` }), freeze: (d) => ({ k: "admin.world", x: d.on ? "หยุดเวลา" : "ให้เวลาเดินต่อ" }),
  timeScale: (d) => ({ k: "admin.world", x: `ตั้งความเร็วเวลา ${d.scale}` }), weather: (d) => ({ k: "admin.world", x: `เปลี่ยนอากาศเป็น ${d.weather}` }), season: (d) => ({ k: "admin.world", x: `เปลี่ยนฤดูเป็น ${d.season}` }),
  preset: (d) => set(`ใช้ค่าชุด ${d.name}`, d.done), menu: (d) => set(d.msg || "แก้เมนู"), snapSave: (d) => set("บันทึกค่าทั้งเซิร์ฟ", d.msg), snapRestore: (d) => set("คืนค่าทั้งเซิร์ฟ", d.msg),
  tags: (d) => set(`ป้ายบนหัว: ${d.mode}`), voices: (d) => set(`${d.on ? "เปิด" : "ปิด"}เสียงพูด${d.name}`), needsCfg: (d) => set(d.what || "ตั้งค่าสถานะตัวละคร"), dcstatus: (d, c) => (/^(สั่งปิดเซิร์ฟ|สั่งรีสตาร์ท|ยกเลิกการ|Update Database:|แจ้งว่ากำลัง|ยกเลิกแจ้ง)/.test(d.msg || "") ? null : set("ตั้งค่าสถานะ Discord", c.rest(d))),   // รี / ปิด เว็บจดเองแล้ว
  shop: (d, c) => (d.npc || d.move ? place(`${d.create ? "สร้างร้าน" : "ย้ายร้าน"} ${d.create || d.move}`) : set(`${d.delete ? "ลบ" : "แก้"}ร้าน ${d.edit || d.delete || ""}`, join(d.by, c.stock(d.before, d.after)))),
  restock: (d, c) => set(`เติมสต็อก ${c.item(d.itemId)} ร้าน ${d.shop}`, `${d.before} → ${d.after}`),
  // ความปลอดภัย
  warn: (d, c) => ({ k: "safe.punish", x: `เตือน ${c.t}${d.n ? ` ครั้งที่ ${d.n}` : ""}`, s: why(d.reason) }), kick: (d, c) => ({ k: "safe.punish", x: `เตะ ${c.t}`, s: why(d.reason), who: d.by }),
  ban: (d, c) => ({ k: "safe.punish", x: `แบน ${c.t}${d.len ? ` ${d.len}` : ""}`, s: why(d.reason), who: d.by }), unban: (d, c) => ({ k: "safe.punish", x: `ปลดแบน ${c.t}${d.auto ? " (ครบกำหนด)" : ""}`, who: d.by === "console" ? "หน้าจอเซิร์ฟ" : d.by }),
  banTry: (d, c) => ({ k: "safe.banned", x: "พยายามเข้าแต่โดนแบนอยู่", s: join(d.as && d.as !== c.t ? `ตรงกับ ${d.as}` : "", `ลองมาแล้ว ${n(d.n)} ครั้ง`, why(d.reason)), who: c.t }),
  cheat: (d) => ({ k: "safe.cheat", x: d.what, s: join(d.detail, `คะแนนเสี่ยง ${n(d.score)}`, { kick: "เตะออกแล้ว", ban: "แบนแล้ว" }[d.action]) }),
  mic: (d, c) => (d.mute ? { k: "safe.mic", x: `${d.mute === "ใบ้" ? "ปิดไมค์" : "เปิดไมค์คืน"} ${c.t || d.name}` } : d.layout ? null : set("ตั้งค่าไมค์", c.rest(d))),
  // ของและเงิน
  give: (d, c) => ({ k: "item.give", x: `ส่ง ${d.label || c.item(d.itemId)} x${n(d.qty)} ให้ ${c.t}` }), giveMoney: (d, c) => ({ k: "item.money", x: `ส่งเงิน ${n(d.amount)} ${d.currency || ""} ให้ ${c.t}` }),
  drop: (d, c) => ({ k: "item.drop", x: `ทิ้ง ${d.label || c.item(d.itemId)} x${n(d.qty)}` }), use: (d, c) => ({ k: "item.use", x: `ใช้ ${d.label || c.item(d.itemId)}`, s: d.got ? `ได้ ${d.got}` : "" }),
  buy: (d, c) => ({ k: "item.buy", x: `ซื้อ ${d.label || c.item(d.itemId)} x${n(d.qty)} จ่าย ${n(d.cost)}`, s: d.shop }), sell: (d, c) => ({ k: "item.sell", x: `ขาย ${d.label || c.item(d.itemId)} x${n(d.qty)} ได้ ${n(d.gain)}`, s: d.shop }),
  fishBaitBuy: (d, c) => ({ k: "item.buy", x: `ซื้อ ${c.item(d.item)} x${n(d.n)} จ่าย ${n(d.cost)}`, s: "ร้านปลา" }), fishSell: (d) => ({ k: "item.sell", x: `ขายปลา ${n(d.n)} ตัว ได้ ${n(d.total)}`, s: "ร้านปลา" }),
  // โรงเรียน
  sorted: (d) => { const h = houseOf(d.house); return { k: "school.house", x: `ได้บ้าน${h[1]}`, s: d.given ? "แอดมินให้บ้าน" : d.moved ? "ย้ายบ้านแล้ว" : "หมวกคัดสรร", h: h[0] }; },
  dormGive: (d, c) => ({ k: "school.house", x: `ให้ ${c.t} อยู่บ้าน${houseOf(d.to)[1]}`, h: houseOf(d.to)[0] }),
  dormMove: (d, c) => ({ k: "school.house", x: `ย้าย ${c.t} ไปบ้าน${houseOf(d.to)[1]}`, s: `เดิมอยู่บ้าน${houseOf(d.from)[1]}`, h: houseOf(d.to)[0] }),
  dormReset: (d, c) => ({ k: "school.house", x: `ล้างผลคัดบ้านของ ${c.t}`, s: `เดิมอยู่บ้าน${houseOf(d.house)[1]}`, h: houseOf(d.house)[0] }),
  bookTeach: (d) => ({ k: "school.lesson", x: d.msg || "" }), quest: (d) => set(d.msg || "แก้ภารกิจ"), bookSet: (d) => set(d.msg || "ตั้งค่าสมุดเวทมนตร์"),
  questDone: (d) => ({ k: "school.quest", x: `ทำภารกิจเสร็จ ${d.quest}`, s: join(d.kind, d.reward ? `ได้ ${d.reward}` : "", d.by), who: d.name }),
  points: (d) => { const h = houseOf(d.house), a = n(d.amount); return { k: "school.points", x: `${a < 0 ? "ถูกหัก" : "ได้"} ${Math.abs(a)} คะแนน${d.self ? "" : `${a < 0 ? "จาก" : "ให้"}บ้าน${h[1]}`}`, s: join(d.reason, d.after == null ? "" : `รวม ${d.after}`), h: h[0], who: d.name }; },
  // การเล่น
  farmPlant: (d) => ({ k: "play.farm", x: `ปลูก ${d.plant} x${n(d.n)}`, s: d.point }),
  farmHarvest: (d, c) => ({ k: "play.farm", x: `เก็บเกี่ยว ${d.plant} ${n(d.n)} ต้น`, s: join(Array.isArray(d.got) && d.got.length ? `ได้ ${d.got.map((g) => `${c.item(g.itemId)} x${g.qty}`).join(", ")}` : "", d.point) }),
  farmGone: (d) => ({ k: "play.farm", x: `${d.plant} หายไปจากแปลง`, s: d.reason, who: d.owner }), farmRemove: (d) => ({ k: "play.farm", x: `ถอน ${d.plant}${d.owner ? ` ของ ${d.owner}` : ""}`, s: d.refund ? "คืนของให้แล้ว" : "" }),
  fishCatch: (d, c) => ({ k: "play.fish", x: `จับ ${c.item(`fish_${d.fish}`)} ได้` }),
  potionBrew: (d, c) => ({ k: "play.potion", x: `เริ่มปรุง ${c.name("potion", d.potion)}` }), potionCancel: (d, c) => ({ k: "play.potion", x: `${d.fail ? "ปรุงเสีย" : "ยกเลิกปรุง"} ${c.name("potion", d.potion)}` }), potionDrink: (d, c) => ({ k: "play.potion", x: `ดื่ม ${c.name("potion", d.potion)}` }),
  potionCollect: (d, c) => ({ k: "play.potion", x: `เก็บยาที่ปรุงเสร็จ`, s: c.things(d.got) }), potionForage: (d, c) => ({ k: "play.potion", x: `เก็บ ${c.item(d.item)} x${n(d.n)}` }), potionKit: () => ({ k: "play.potion", x: "ใช้ชุดปรุงยา" }),
  treasureOpen: (d) => ({ k: "play.treasure", x: "เปิดแผนที่สมบัติ", s: d.spot }), treasureChest: (d) => ({ k: "play.treasure", x: `เปิดหีบสมบัติ ${d.grade || ""}`, s: d.spot }), treasurePick: (d) => ({ k: "play.treasure", x: `เก็บห่อสมบัติ ${d.grade || ""}` }), treasureDrop: (d) => ({ k: "play.treasure", x: `ทำห่อสมบัติหล่น ${d.grade || ""}`, s: d.why }),
  treasureFail: (d) => ({ k: "play.treasure", x: "ล่าสมบัติไม่สำเร็จ", s: join(d.spot, d.why) }), treasureDeliver: (d) => ({ k: "play.treasure", x: `ส่งสมบัติถึงที่ ${d.grade || ""}` }), treasureReward: (d) => ({ k: "play.treasure", x: `ได้รางวัลสมบัติ`, s: d.got }),
  race: (d) => ({ k: "play.race", x: `แข่งจบ ${d.track} ใช้เวลา ${Math.floor(n(d.ms) / 60000)}:${(n(d.ms) % 60000 / 1000).toFixed(1).padStart(4, "0")}`, s: join(d.record ? "สถิติใหม่" : "", d.paid ? `ได้ ${d.paid}` : "") }),
  clothesBuy: (d) => ({ k: "play.clothes", x: `ซื้อชุด ${d.name || d.gear}${d.price != null ? ` จ่าย ${d.price}` : ""}`, s: d.shop }), clothesBarber: (d) => ({ k: "play.clothes", x: "เข้าร้านทำผม", s: d.name || d.point }),
  clothesSet: (d) => ({ k: "play.clothes", x: `จัดชุด ${d.create || ""}` }), clothesWear: (d, c) => ({ k: "play.clothes", x: d.gear === "off" ? "ถอดชุด" : `ใส่ชุด ${c.gear(d.gear)}` }), clothesWearTest: () => null,
  // ต่อสู้ / ผู้เล่น
  down: (d) => ({ k: "fight.down", x: "หมดสติ", s: d.why }),
  duel: (d, c) => ({ k: "fight.duel", x: `ชนะดวล ${c.t}`, s: d.score }),
  join: (d) => ({ k: "player.door", x: d.swap ? "เปลี่ยนมาเล่นตัวละครนี้" : "เข้าเซิร์ฟ" }), leave: (d) => ({ k: "player.door", x: "ออกจากเซิร์ฟ", s: join(d.min == null ? "" : `เล่นไป ${d.min >= 60 ? `${Math.floor(d.min / 60)} ชั่วโมง ` : ""}${d.min % 60} นาที`, d.noChar ? "ยังไม่ได้เลือกตัวละคร" : "") }),
  charNew: (d) => ({ k: "player.new", x: "สร้างตัวละครใหม่", who: d.name }),
  letter: (d, c) => ({ k: "player.letter", x: `ส่งจดหมายถึง ${c.t}` }),
  // v1.24.0 บอร์ดประกาศ: ใครแปะ แก้ ลบ ปัก (จุดบอร์ดที่แอดมินวาง = จัดของในฉาก · ลบ / ปักแผ่น มาทาง boardNote แล้ว ไม่จดซ้ำ)
  boardNote: (d) => {
    const h = houseOf(d.scope), at = h[0] ? `บนบอร์ด${h[1]}` : "บนบอร์ด HOGWARTS", what = d.img && !d.title && !d.text ? "รูป" : "ประกาศ", of = `ของ ${d.owner || "?"}`;
    const x = { edit: `แก้${what}${at}`, del: `ลบ${what}ของตัวเอง${at}`, adminDel: `ลบ${what}${of} ${at}`, pin: `ปัก${what}${of} ไว้บนสุด ${at}`, unpin: `เลิกปัก${what}${of} ${at}` }[d.act] || `แปะ${what}${at}`;
    return { k: "player.board", x: `${x}${d.title ? ` “${d.title}”` : ""}`, s: [d.text, join(d.act === "post" && d.days ? `แปะไว้ ${n(d.days)} วัน` : "", d.img && !d.pic ? "มีรูป" : "")].filter(Boolean).join("\n"), h: h[0], g: d.pic };
  },
  board: (d) => (d.owner || d.pin || d.unpin ? null : place(d.add ? `ตั้งจุดบอร์ดประกาศ ${d.add}` : d.del ? `ลบ${d.del}` : "จัดจุดบอร์ดประกาศ")),
};
function byDetail(type, d, c) {
  if (MOVE[type]) return { k: "admin.move", x: type === "bring" ? `ดึง ${c.t} มาหา` : `${MOVE[type]} ${c.t}` };
  if (type === "skills") {
    const id = d.learn || d.lesson || d.grant || d.revoke || d.scroll, nm = id ? c.name(d.kind === "talent" ? "talent" : "spell", id) : "";
    if (d.learn) return { k: "school.spell", x: `เรียน ${nm}`, s: "จากคัมภีร์" };
    if (d.lesson) return { k: "school.spell", x: `เรียน ${nm}`, s: "จากคาบเรียน", self: true };
    if (d.grant || d.revoke) return { k: "admin.give", x: `${d.grant ? "ให้" : "ถอน"}สกิล ${nm} ${d.grant ? "แก่" : "จาก"} ${c.t}` };
    if (d.bulk) return { k: "admin.give", x: `${d.bulk === "grant" ? "ให้" : "ถอน"}สกิลทั้งหมวด ${n(d.n)} อย่าง ${d.bulk === "grant" ? "แก่" : "จาก"} ${c.t}` };
    if (d.scroll && c.t) return { k: "admin.give", x: `ให้คัมภีร์ ${nm} x${n(d.n) || 1} แก่ ${c.t}` };
    if (d.scrollMissing) return { k: "admin.give", x: `ให้คัมภีร์ที่ยังไม่มี ${n(d.n)} ม้วน แก่ ${c.t}` };
    return set("ตั้งค่าคาถา", c.rest(d));
  }
  if (type === "dungeon") {
    if (d.levelUp != null) return { k: "fight.level", x: `ขึ้นเลเวล ${d.levelUp}` };
    if (d.boss != null) return { k: "fight.dungeon", x: `${n(d.players) > 1 ? `และเพื่อนอีก ${n(d.players) - 1} คน ` : ""}ล้มบอส`, s: d.dungeon };
    if (d.exp != null || d.setLv != null) return { k: "admin.give", x: d.exp != null ? `${n(d.exp) < 0 ? "หัก" : "ให้"} ${Math.abs(n(d.exp))} EXP ${n(d.exp) < 0 ? "จาก" : "แก่"} ${c.t}` : `ตั้งเลเวล ${c.t} เป็น ${d.setLv}` };
    return place(`${d.dunDel ? "ลบ" : "วาง"}ดันเจี้ยน ${d.dunAdd || d.dunDel || ""}`);
  }
  if (type === "school") {
    if (d.wandResult) return null;   // ผลแบบทดสอบ รับไม้จริงมีรายการ wand อยู่แล้ว
    if (d.wand || d.buySkin || d.wandSkin) return { k: "school.wand", x: d.wand ? `รับไม้กายสิทธิ์ ${d.wand}` : `${d.buySkin ? "ซื้อแบบไม้" : "เปลี่ยนเป็นไม้"} ${d.buySkin || d.wandSkin}`, s: d.price ? `จ่าย ${d.price}` : "" };
    if (d.resetWand) return { k: "school.wand", x: `ล้างไม้กายสิทธิ์ของ ${d.resetWand}` };
    if (d.giveSkin) return { k: "admin.give", x: `ให้แบบไม้ ${d.giveSkin} แก่ ${c.t}` };
    if (d.enroll) return { k: "school.year", x: `ลงเรียน ${d.enroll}`, s: d.year };
    if (d.promote || d.promoteRequest) return { k: "school.year", x: `${d.promoteRequest ? "ขอเลื่อนชั้น" : "เลื่อนชั้น"} ${d.promote || d.promoteRequest}` };
    if (d.unenroll) return { k: "school.year", x: `ถอนวิชาของ ${d.unenroll}` };
    if (d.addPoint || d.pointHere || d.savePoint || d.delPoint) return place(`${d.delPoint ? "ลบ" : d.addPoint ? "เพิ่ม" : "แก้"}จุดลงทะเบียน ${d.addPoint || d.pointHere || d.savePoint || d.delPoint}`);
    return set("ตั้งค่าโรงเรียน", c.rest(d));
  }
  if (type === "studentCard") {
    if (d.changes && !d.position) return { k: "school.year", x: `${d.undo ? "ย้อนกลับชั้นปี" : `ตั้งชั้นปีเป็น ${d.year}`} ${n(d.count)} คน`, s: d.changes };
    if (d.position) return { k: "school.card", x: `ตั้งตำแหน่ง ${d.position} ${n(d.count)} คน`, s: d.changes };
    if (d.year) return { k: "school.year", x: `${c.t || d.name} อยู่${d.year}` };
    if (d.give === "auto") return { k: "school.card", x: "ได้รับบัตรนักเรียน", self: true };
    if (d.give) return { k: "admin.give", x: `แจกบัตรนักเรียนให้ ${c.t || "ทุกคนที่ออนไลน์"}` };
    if (d.photo) return { k: "school.card", x: d.name ? `ลบรูปบัตรของ ${d.name}` : d.photo === "set" ? "เปลี่ยนรูปบัตรนักเรียน" : "ลบรูปบัตรนักเรียน" };
    return set("ตั้งค่าบัตรนักเรียน", c.rest(d));
  }
  if (type === "pets") {
    const pet = (id) => c.name("pet", id), p = (x, s) => ({ k: "play.pet", x, s });
    if (d.buy) return { k: "item.buy", x: `ซื้อ ${c.item(d.buy)} x${n(d.qty)} จ่าย ${n(d.total)}`, s: "ร้านสัตว์เลี้ยง" };
    if (d.sellDrops != null) return { k: "item.sell", x: `ขายของจากสัตว์เลี้ยง ${n(d.sellDrops)} ชิ้น ได้ ${n(d.got)}` };
    if (d.hatchStart) return p(`เริ่มฟักไข่ ${pet(d.hatchStart)}`); if (d.hatch) return p(`ฟักไข่ได้ ${pet(d.hatch)}`); if (d.named) return p(`รับ ${pet(d.named)} มาเลี้ยง`, d.star ? `${d.star} ดาว` : "");
    if (d.compDied) return p(`${pet(d.compDied)} ตาย`, d.why); if (d.compRelease || d.oldRelease) return p(`ปล่อย ${pet(d.compRelease || d.oldRelease)}`); if (d.compDrop) return p(`${pet(d.compDrop)} ให้ของ`);
    if (d.compCollect != null) return p(`เก็บของจากสัตว์เลี้ยง ${n(d.compCollect)} ชิ้น`); if (d.feedAll != null) return p(`ให้อาหารสัตว์เลี้ยง ${n(d.pets)} ตัว`); if (d.honey) return p(`ให้น้ำผึ้ง ${pet(d.honey)}`); if (d.honeyTrade) return p("แลกน้ำผึ้ง"); if (d.oldToBook) return p("ย้ายสัตว์เลี้ยงเดิมเข้าสมุด");
    if (d.petAttack) return p(`ส่ง ${pet(d.petAttack)} โจมตี ${c.t}`); if (d.removeComp) return p(`เอา ${pet(d.removeComp)} ออกจาก ${c.t}`);
    if (d.npcAdd || d.npcDel || d.wild || d.clearWild != null || d.clearWildAll != null) return place(d.npcAdd || d.npcDel ? `${d.npcDel ? "ลบ" : "วาง"} NPC สัตว์เลี้ยง ${d.npcDel || ""}` : d.wild ? `เสกสัตว์ป่า ${n(d.count)} ตัว` : `ลบสัตว์ป่า ${n(d.clearWild) + n(d.clearWildAll)} ตัว`);
    return set("ตั้งค่าสัตว์เลี้ยง", c.rest(d));
  }
  if (type === "warp") {
    if (d.to) return { k: "play.travel", x: `เดินทางไป ${d.to}` }; if (d.refundFailed) return { k: "play.travel", x: `เดินทางไป ${d.refundFailed} ไม่สำเร็จ`, s: "คืนเงินไม่ได้" };
    if (d.placeAdd || d.placeDel || d.stationAdd || d.stationDel) return place(`${d.placeDel || d.stationDel ? "ลบ" : "เพิ่ม"}${d.placeAdd || d.placeDel ? "ที่เดินทาง" : "จุดเดินทาง"} ${d.placeAdd || d.placeDel || d.stationAdd || d.stationDel}`);
    return set("ตั้งค่าการเดินทาง", c.rest(d));
  }
  if (type === "morph") {
    // v1.40.0 บอกแยกว่าแปลงแบบไหน: แอดมินแปลงให้ / แปลงตัวเอง / กินช็อกโกแลตกบ / คืนร่าง
    if (d.back) return { k: "play.morph", x: `[คืนร่าง] คืนร่างเดิมให้${c.t ? ` ${c.t}` : "ตัวเอง"}` };
    if (d.how) { const to = d.name || (d.transmog && c.name("morph", d.transmog)) || d.form || d.transmog; return { k: "play.morph", x: d.how === "frog" ? `[กินช็อกโกแลตกบ] เป็น ${to}` : d.how === "admin" ? `[แอดมินแปลงให้] แปลง ${c.t} เป็น ${to}` : `[แปลงตัวเอง] เป็น ${to}` }; }
    return set("ตั้งค่าแปลงร่าง", c.rest(d));
  }
  if (type === "clothesFly" && d.on != null) return { k: "play.clothes", x: d.on ? "ใส่ชุดบิน" : "ถอดชุดบิน", s: d.why };
  if (type === "clothesYear" && d.from != null) return { k: "play.clothes", x: `ได้ชุดนักเรียนปี ${d.to}` };
  if (type === "clothesPoint" && d.seat != null) return null;
  if (type === "pkcreator") return /เปิดหน้า/.test(d.msg || "") ? { k: "player.new", x: `เปิดหน้าสร้างตัวละครให้ ${c.t}` } : set("ตั้งค่าหน้าสร้างตัวละคร", d.msg);
  if (type === "props") return ["editStart", "levelGrab"].some((k) => d[k] != null) ? null : d.settings ? set("ตั้งค่าของตกแต่ง") : place(d.place != null ? `วางของตกแต่ง ${d.name || ""}` : d.remove != null ? `ลบของตกแต่ง ${d.name || ""}` : d.edit != null ? `ย้ายของตกแต่ง ${d.name || ""}` : "จัดของตกแต่ง", d.place != null || d.remove != null || d.edit != null ? "" : c.rest(d));
  if (type === "settings" && d.emote) return set("ตั้งค่าท่าทาง", c.rest(d));
  if (type === "settings") return set(`ตั้งค่า ${c.sys(d.resource)}`, c.diff(d.before, d.after) || c.rest({ ...d, resource: "" }));
  if (/^(npc|mounts|race(?!$)|fx|dormPoint|dormVoice|farmPoint|clothesPoint|fishSpot|fishShop|potionStation)/.test(type)) return place(c.head, c.rest(d));
  return set(c.head, c.diff(d.before, d.after) || c.rest(d));
}
/** ทุกอย่างที่ระบบไหนก็ตามจดเข้ามา ต้องมีหัวข้อเสมอ (type ใหม่ที่ไม่รู้จัก = ตั้งค่าระบบ หรือไม่เก็บถ้าไม่ใช่แอดมินทำ) */
function describe(type, d, c) {
  d = d || {};
  const f = Object.prototype.hasOwnProperty.call(BY_TYPE, type) ? BY_TYPE[type](d, c) : byDetail(type, d, c);
  return f && f.k === "admin.set" && !c.admin && c.byPlayer ? null : f;
}

// ---------------------------------------------------------------------
// ไฟล์
// ---------------------------------------------------------------------
function createServerLog({ dir, res = "sixski-admin", now = () => Date.now(), err = console.error, timers = { setTimeout }, picBytes = PIC_BYTES }) {
  const wait = new Map();   // ชื่อไฟล์ -> บรรทัดที่รอเขียน
  let armed = false, pruned = "", bad = "", houses = null;
  const fresh = !fs.existsSync(dir);
  const line = (r) => [Math.round(r.t), r.k, cell(r.n, 80), cell(r.x, 300), r.k === "player.board" ? lines(r.s, 700) : cell(r.s, 300), r.h || "", cell(r.a, 60), cell(r.b, 60), ...(PIC_RE.test(r.g || "") ? [r.g] : [])].join("\t") + "\n";
  function prune() {
    const day = thDay(now()); if (pruned === day) return; pruned = day;
    const old = thDay(now() - KEEP_DAYS * DAY);
    try { for (const f of fs.readdirSync(dir)) if (/^\d{4}-\d\d-\d\d\.txt$/.test(f) && f.slice(0, 10) < old) fs.unlinkSync(path.join(dir, f)); } catch (e) { err(`[${res}] server log: delete old days failed: ${e.message}`); }
    prunePics();
  }
  function flush() {
    armed = false; if (!wait.size) return;
    try {
      fs.mkdirSync(dir, { recursive: true });
      for (const [f, text] of wait) { fs.appendFileSync(path.join(dir, f), text); wait.delete(f); }
      bad = ""; prune();
    } catch (e) {
      if (!bad) err(`[${res}] server log: write failed: ${e.message}`);
      bad = e.message; for (const [f, text] of wait) if (text.length > 1e6) wait.delete(f);   // ดิสก์เต็มนานๆ ไม่ให้กินแรม
    }
  }
  // ---- สำเนารูปจากบอร์ดประกาศ: ลบประกาศแล้วยังดูใน Log ได้ ----
  const picDir = path.join(dir, "img");
  /** ลบรูปที่เกิน 30 วัน · รวมกันเกินที่กำหนด = ลบเก่าสุดก่อน */
  function prunePics() {
    const by = new Map();   // ชื่อรูป -> { files, t, size } (รูปเต็มกับรูปย่ออยู่หรือไปด้วยกัน)
    try {
      for (const f of fs.readdirSync(picDir)) {
        const m = /^(.+)-(?:full|thumb)\.jpg$/.exec(f); if (!m) continue;
        const st = fs.statSync(path.join(picDir, f)), x = by.get(m[1]) || { files: [], t: 0, size: 0 };
        x.files.push(f); x.t = Math.max(x.t, st.mtimeMs); x.size += st.size; by.set(m[1], x);
      }
    } catch { return; }
    let sum = [...by.values()].reduce((k, x) => k + x.size, 0);
    for (const x of [...by.values()].sort((p, q) => p.t - q.t)) {
      if (x.t >= now() - (KEEP_DAYS + 1) * DAY && sum <= picBytes) continue;
      for (const f of x.files) { try { fs.unlinkSync(path.join(picDir, f)); } catch { /* ถูกใช้อยู่ ลบรอบหน้า */ } }
      sum -= x.size;
    }
  }
  /** pic = { id, full, thumb } ที่อยู่ไฟล์ต้นทาง · คืนชื่อรูปที่เก็บไว้ หรือ "" ถ้าไม่มีไฟล์ */
  function keepPic(pic) {
    if (!pic || !PIC_RE.test(pic.id || "")) return "";
    try {
      let added = false;
      for (const k of ["full", "thumb"]) {
        const to = path.join(picDir, `${pic.id}-${k}.jpg`), t = now() / 1000;
        if (!fs.existsSync(to)) { fs.mkdirSync(picDir, { recursive: true }); fs.copyFileSync(pic[k], to); added = true; }
        fs.utimesSync(to, t, t);   // นับ 30 วันจากรายการล่าสุดที่ใช้รูปนี้
      }
      if (added) prunePics();
      return pic.id;
    } catch (e) { if (e.code !== "ENOENT") err(`[${res}] server log: keep picture failed: ${e.message}`); return ""; }
  }
  /** r = { t เวลา, k หัวข้อ, n ชื่อ, x ข้อความ, s บรรทัดเล็ก, h บ้าน, a คนทำ, b คนที่ถูกทำ, g ชื่อรูป } */
  function add(r) {
    if (!r || !TOPICS.includes(r.k) || !(r.t > 0)) return false;
    const f = r.k === "school.house" ? HOUSE_FILE : `${thDay(r.t)}.txt`;
    if (r.k === "school.house") houseRows().push({ t: r.t, who: [r.n, r.a, r.b].map((x) => cell(x, 80)) });
    wait.set(f, (wait.get(f) || "") + line(r));
    if (!armed) { armed = true; timers.setTimeout(flush, 1000); }
    return true;
  }
  function houseRows() {
    if (houses) return houses;
    houses = [];
    try { for (const l of fs.readFileSync(path.join(dir, HOUSE_FILE), "utf8").split("\n")) { const p = l.split("\t"); if (p.length === 8) houses.push({ t: Number(p[0]), who: [p[2], p[6], p[7]] }); } } catch { /* ยังไม่มี */ }
    return houses;
  }
  /** มีรายการคัดบ้านของคนนี้เวลานี้อยู่แล้วไหม (ดึงของเก่าซ้ำได้ ไม่เพิ่มซ้ำ) */
  const hasHouse = (t, ids) => houseRows().some((r) => Math.abs(r.t - t) < 5000 && ids.some((i) => i && r.who.includes(cell(i, 80))));
  const status = () => ({ ok: !bad, error: bad, days: (() => { try { return fs.readdirSync(dir).filter((f) => /^\d{4}-/.test(f)).length; } catch { return 0; } })() });
  return { add, flush, keepPic, hasHouse, status, fresh, keepMs: KEEP_DAYS * DAY };
}
module.exports = { createServerLog, describe, TOPICS, houseOf, thDay };
