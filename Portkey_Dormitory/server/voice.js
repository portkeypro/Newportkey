// =====================================================================
// Portkey_Dormitory v0.5.0: 🔊 เสียงหมวกคัดสรร (22 เสียงตามสคริปต์ที่อัด)
// - ไฟล์ .mp3 อยู่ใน data\Portkey_Dormitory\voice\ ชื่อไฟล์ = ชื่อช่อง เช่น h02_pre.mp3
// - อัปโหลดจากเมนูแอดมิน หรือวางไฟล์ในโฟลเดอร์แล้วกด "โหลดเสียงใหม่"
// - ความยาวเสียงอ่านจากไฟล์เอง ใช้คำนวณเวลานั่งให้พอดีกับเสียง
// - v0.12.1 ชุดเสียงเริ่มต้นมากับ resource (voice-default/) ช่องไหนไม่มีไฟล์ใน data ใช้เสียงเริ่มต้นแทน
// =====================================================================
const fs = require("fs");
const path = require("path");

const MAX_BYTES = 500 * 1024;   // แปลงเป็นข้อความแล้วต้องไม่เกิน 1 MB ต่อครั้งที่เกมส่งได้
const HOUSE_ID = { Gryffindor: "gryffindor", Hufflepuff: "hufflepuff", Ravenclaw: "ravenclaw", Slytherin: "slytherin" };
const TRAIT_ID = { B: "daring", D: "direct", A: "ambitious", F: "farsighted", C: "curious", K: "thoughtful", L: "loyal", P: "patient" };

/** ความยาวเสียง mp3 (วินาที) จากการไล่ทีละเฟรม · 0 = ไม่ใช่ mp3 */
const RATE1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const RATE2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
function mp3Seconds(b) {
  let i = 0, sec = 0, frames = 0;
  if (b.length > 10 && b.toString("latin1", 0, 3) === "ID3") i = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | (b[9] & 127));
  while (i + 4 <= b.length) {
    const ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, br = b[i + 2] >> 4, sr = (b[i + 2] >> 2) & 3;
    if (b[i] !== 255 || (b[i + 1] & 0xe0) !== 0xe0 || ver === 1 || layer !== 1 || !br || br === 15 || sr === 3) { i += 1; continue; }
    const v1 = ver === 3, hz = [44100, 48000, 32000][sr] / (v1 ? 1 : ver === 2 ? 2 : 4), samples = v1 ? 1152 : 576;
    const len = Math.floor(((samples / 8) * (v1 ? RATE1 : RATE2)[br] * 1000) / hz) + ((b[i + 2] >> 1) & 1);
    sec += samples / hz; frames += 1; i += len;
  }
  return frames >= 3 ? sec : 0;
}

/** opt = { dir, defaultDir?, traits: { B: "กล้าเสี่ยง" }, houses: { Gryffindor: "กริฟฟินดอร์" }, warn(text) } */
function createVoice(opt) {
  const { dir, defaultDir, traits, houses, warn } = opt;
  const HOUSES = Object.keys(houses);
  const SLOTS = [
    ["h02_pre", "เจ้าเป็นคน", "ประโยคหลัก"], ["h03_and", "และ", "ประโยคหลัก"], ["h04_end", "ข้ารู้แล้วว่าเจ้าควรอยู่ที่ไหน", "ประโยคหลัก"],
    ...Object.keys(TRAIT_ID).map((k) => [`h05_trait_${TRAIT_ID[k]}`, traits[k], "นิสัย"]),
    ["h06_tie_suit", "เจ้าเหมาะทั้ง", "คะแนนเสมอ"], ["h07_tie_but", "แต่", "คะแนนเสมอ"], ["h08_tie_want", "ต้องการคนอย่างเจ้ามากกว่า", "คะแนนเสมอ"],
    ...HOUSES.map((h) => [`h09_house_${HOUSE_ID[h]}`, houses[h], "ชื่อบ้าน (พูดธรรมดา)"]),
    ...HOUSES.map((h) => [`h10_shout_${HOUSE_ID[h]}`, `${houses[h]}!`, "ชื่อบ้าน (ประกาศ)"]),
  ];
  const TEXT = new Map(SLOTS.map(([id, text]) => [id, text]));
  const clips = new Map();   // ช่อง -> { b64, sec, ver, kb }
  let serial = 0;

  /** ชื่อไฟล์ -> ช่อง (ตัวพิมพ์เล็กใหญ่ ช่องว่าง ขีด และ "(1)" ต่อท้ายไม่มีผล) */
  function slotOfFile(name) {
    const n = String(name || "").toLowerCase().replace(/\.mp3$/, "").replace(/[\s-]+/g, "_");
    if (TEXT.has(n)) return n;
    return SLOTS.map((s) => s[0]).find((id) => new RegExp(`(^|[^a-z0-9])${id}([^a-z0-9]|$)`).test(n.replace(/_(?=\(|\d+$)/g, " "))) || "";
  }
  function keep(slot, buf, def) {
    if (buf.length > MAX_BYTES) return `ไฟล์ใหญ่เกิน ${MAX_BYTES / 1024} KB`;
    const sec = mp3Seconds(buf);
    if (!sec) return "ไม่ใช่ไฟล์ .mp3";
    clips.set(slot, { b64: buf.toString("base64"), sec: Math.round(sec * 100) / 100, ver: `${slot}@${Date.now().toString(36)}.${++serial}`, kb: Math.ceil(buf.length / 1024), def: !!def });
    return "";
  }
  /** อ่านทุกไฟล์ในโฟลเดอร์ใหม่ · คืน { ok: จำนวนช่อง, bad: [ข้อความ] } */
  function load() {
    clips.clear();
    const bad = [];
    let names = [];
    try { fs.mkdirSync(dir, { recursive: true }); names = fs.readdirSync(dir).filter((f) => /\.mp3$/i.test(f)); } catch (e) { bad.push(e.message); }
    // ชื่อตรงช่องพอดีมาก่อน ไฟล์อื่นที่ตรงช่องเดียวกันจะไม่ทับ
    names.sort((a, b) => Number(TEXT.has(b.slice(0, -4).toLowerCase())) - Number(TEXT.has(a.slice(0, -4).toLowerCase())));
    for (const f of names) {
      const slot = slotOfFile(f);
      if (!slot) { bad.push(`${f}: ชื่อไม่ตรงช่องไหน`); continue; }
      if (clips.has(slot)) continue;
      try { const why = keep(slot, fs.readFileSync(path.join(dir, f))); if (why) bad.push(`${f}: ${why}`); } catch (e) { bad.push(`${f}: ${e.message}`); }
    }
    // v0.12.1 ช่องที่ยังไม่มีเสียง = ใช้ชุดเสียงเริ่มต้นที่มากับ resource
    if (defaultDir) {
      let defs = [];
      try { defs = fs.readdirSync(defaultDir).filter((f) => /\.mp3$/i.test(f)); } catch { /* ไม่มีชุดเริ่มต้น */ }
      for (const f of defs) {
        const slot = slotOfFile(f);
        if (!slot || clips.has(slot)) continue;
        try { const why = keep(slot, fs.readFileSync(path.join(defaultDir, f)), true); if (why) bad.push(`(เริ่มต้น) ${f}: ${why}`); } catch (e) { bad.push(`(เริ่มต้น) ${f}: ${e.message}`); }
      }
    }
    for (const b of bad) warn(`เสียงหมวก ${b}`);
    return { ok: clips.size, bad };
  }
  /** ลบทุกไฟล์ของช่องนี้ (รวมไฟล์ที่วางเองด้วยชื่อใกล้เคียง) */
  function drop(slot) { for (const f of fs.readdirSync(dir)) if (/\.mp3$/i.test(f) && slotOfFile(f) === slot) fs.unlinkSync(path.join(dir, f)); }
  /** บันทึกเสียงลงช่อง · คืน "" = สำเร็จ หรือข้อความเหตุผล */
  function put(slot, b64) {
    if (!TEXT.has(slot)) return "ไม่รู้จักช่องนี้";
    const raw = String(b64 || "");
    if (raw.length > MAX_BYTES * 1.4) return `ไฟล์ใหญ่เกิน ${MAX_BYTES / 1024} KB`;
    const buf = Buffer.from(raw, "base64");
    const why = keep(slot, buf);
    if (why) return why;
    try { fs.mkdirSync(dir, { recursive: true }); drop(slot); fs.writeFileSync(path.join(dir, `${slot}.mp3`), buf); } catch (e) { return `บันทึกไฟล์ไม่ได้: ${e.message}`; }
    return "";
  }
  function remove(slot) {
    if (!clips.has(slot)) return "ช่องนี้ไม่มีเสียง";
    if (clips.get(slot).def) return "ช่องนี้ใช้เสียงเริ่มต้นอยู่ (ลบไม่ได้ อัปโหลดเสียงใหม่ทับได้)";
    try { drop(slot); } catch (e) { return `ลบไฟล์ไม่ได้: ${e.message}`; }
    clips.delete(slot);
    load();   // v0.12.1 ลบเสียงที่อัปโหลดเอง = กลับไปใช้เสียงเริ่มต้น (ถ้ามี)
    return "";
  }

  /** ประโยคของหมวกเป็นท่อนๆ ตามผลของคนนั้น [{ slot, text }] */
  function sentence(r) {
    const seg = (slot) => ({ slot, text: TEXT.get(slot) }), house = (h) => seg(`h09_house_${HOUSE_ID[h]}`);
    // v0.12.2 think = หยุดคิดหลังท่อนนี้ (นานกว่าเว้นปกติ) ให้หมวกฟังเหมือนครุ่นคิด
    const think = (x) => ({ ...x, think: true });
    const out = [think(seg("h02_pre")), seg(`h05_trait_${TRAIT_ID[r.top[0]]}`), seg("h03_and"), think(seg(`h05_trait_${TRAIT_ID[r.top[1]]}`))];
    const tied = Array.isArray(r.tied) && r.tied.length > 1 && r.tied.includes(r.house) ? r.tied : null;
    if (!tied) return [...out, seg("h04_end")];
    out.push(seg("h06_tie_suit"));
    tied.forEach((h, i) => { if (i && i === tied.length - 1) out.push(seg("h03_and")); out.push(i === tied.length - 1 ? think(house(h)) : house(h)); });
    return [...out, think(seg("h07_tie_but")), house(r.house), seg("h08_tie_want")];
  }
  /** ท่อนเสียงพร้อมเล่น [{ slot, text, ver, sec }] · ขาดแม้แต่เสียงเดียว = null (ขึ้นเป็นตัวหนังสืออย่างเดียว) */
  function ready(segs) {
    const out = segs.map((s) => { const c = clips.get(s.slot); return c ? { ...s, ver: c.ver, sec: c.sec } : null; });
    return out.every(Boolean) ? out : null;
  }
  /** ความยาวรวม (วินาที) · เว้นหลังทุกท่อนยกเว้นท่อนสุดท้าย · ท่อนที่มี think เว้น thinkMs แทน */
  const seconds = (segs, gapMs, thinkMs = gapMs) => segs.reduce((n, s, i) => n + s.sec + (i < segs.length - 1 ? (s.think ? thinkMs : gapMs) / 1000 : 0), 0);
  return {
    load, put, remove, sentence, ready, seconds, slotOfFile,
    speech: (r) => ready(sentence(r)),
    shout: (h) => ready([{ slot: `h10_shout_${HOUSE_ID[h]}`, text: `${houses[h]}!` }]),
    one: (slot) => (TEXT.has(slot) ? ready([{ slot, text: TEXT.get(slot) }]) : null),
    data: (ver) => { for (const c of clips.values()) if (c.ver === ver) return c.b64; return ""; },
    state: () => SLOTS.map(([id, text, group]) => { const c = clips.get(id); return { id, text, group, sec: c ? c.sec : 0, kb: c ? c.kb : 0, def: !!(c && c.def) }; }),
    count: () => clips.size, total: SLOTS.length, dir,
  };
}
module.exports = { createVoice, mp3Seconds, MAX_BYTES };
