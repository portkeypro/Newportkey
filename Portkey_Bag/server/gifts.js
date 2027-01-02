// =====================================================================
// Portkey_Bag v2.37.0 🎁 หน้า แจกของ: แพ็กเกจ (กล่องของขวัญ) · แจกทั้งเซิร์ฟ · โค้ด
// - แพ็กเกจ = ไอเท็ม gift_<เลข> ในกระเป๋า ผู้เล่นกดเปิดเอง ได้ของข้างในทั้งหมดหรือไม่ได้เลย (กระเป๋าเต็ม = กล่องไม่หาย)
// - การแจก (drops) ส่งให้ทีละคนเมื่อกระเป๋าใส่ได้ จำตามบัญชี (กระเป๋าผูกกับบัญชี) · โค้ดจำตามตัวละคร
// ข้อมูล: data/Portkey_Bag/gifts.json
// =====================================================================
"use strict";
const DAY = 864e5, MAX_PACKS = 60, MAX_IN = 12, MAX_CODES = 200, MAX_DROPS = 60, KEEP_DAYS = 7;
const CODE_RX = /^[A-Z0-9]{4,20}$/, ICONS = ["🎁", "📦", "🧰", "🎀", "🏆", "🎒", "🎃", "🎄"];

module.exports = function createGifts(D) {
  const { store, save, catalog, settings, acct, acctKey, accounts, canAdd, refreshBag, noteTo, itemNote, moneyNote, chat, log, can, outranks, online, bySid, nameOf, charId, label, pic, clampInt, now = Date.now } = D;
  const X = store("gifts", { seq: 0, packs: [], drops: [], codes: [] });
  for (const k of ["packs", "drops", "codes"]) if (!Array.isArray(X[k])) X[k] = [];
  X.seq = Math.max(0, Math.trunc(Number(X.seq) || 0));
  const err = (e) => ({ error: e }), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const text = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
  const itemOf = (p) => `gift_${p.id}`, packOf = (id) => X.packs.find((p) => String(p.id) === String(id)) || null;
  const stackOf = (id) => Math.max(1, Number((catalog[id] || {}).maxStack) || 10);
  const livePack = (id) => { const p = packOf(id); return p && !p.gone ? p : null; };
  const keep = () => { save("gifts"); D.refresh(); };

  // ---------------- แพ็กเกจ ----------------
  const held = (id) => Object.values(accounts).reduce((t, a) => t + (a && a.items && own(a.items, id) ? Math.max(0, Number(a.items[id]) || 0) : 0) + (a && a.store ? Object.values(a.store).reduce((s, st) => s + (st && own(st, id) ? Number(st[id]) || 0 : 0), 0) : 0), 0);
  function syncItem(p) {
    const inside = [...p.items.map((x) => `${label(x.itemId)} x${x.n}`), ...(p.money ? [`${p.money.toLocaleString("en-US")} ${settings.currency}`] : []), ...(p.galleon ? [`${p.galleon.toLocaleString("en-US")} ${settings.galleonName}`] : [])].join(" · ");
    D.registerItem(itemOf(p), { label: p.name, icon: p.icon, category: "other", weight: 0, maxStack: 99, desc: `กดเปิดเพื่อรับ: ${inside}`, managedBy: "gifts" });
  }
  function packSave(actor, d) {
    const old = d.id ? livePack(d.id) : null; if (d.id && !old) return err("แพ็กเกจนี้ถูกลบไปแล้ว");
    const name = text(d.name, 30); if (!name) return err("ใส่ชื่อแพ็กเกจก่อน");
    const items = [], seen = new Set();
    for (const x of Array.isArray(d.items) ? d.items : []) {
      const id = String((x && x.itemId) || ""); if (!own(catalog, id) || seen.has(id) || id.startsWith("gift_")) continue;
      seen.add(id); items.push({ itemId: id, n: clampInt(x.n, 1, stackOf(id), 1) });
    }
    if (items.length > MAX_IN) return err(`ใส่ได้ไม่เกิน ${MAX_IN} อย่างต่อแพ็กเกจ`);
    const money = clampInt(d.money, 0, 1e7, 0), galleon = clampInt(d.galleon, 0, 1e6, 0);
    if (!items.length && !money && !galleon) return err("ใส่ของหรือเงินอย่างน้อย 1 อย่าง");
    const cashUp = money > (old ? old.money : 0) || galleon > (old ? old.galleon : 0);
    if (cashUp && !can(actor, "money")) return err("คุณไม่มีสิทธิ์ให้เงิน ใส่ได้เฉพาะไอเท็ม");
    if (!old && X.packs.filter((p) => !p.gone).length >= MAX_PACKS) return err(`มีแพ็กเกจครบ ${MAX_PACKS} แบบแล้ว`);
    const p = old || { id: ++X.seq, sent: 0 };
    Object.assign(p, { name, icon: ICONS.includes(d.icon) ? d.icon : ICONS[0], items, money, galleon });
    if (!old) X.packs.unshift(p);
    syncItem(p); keep();
    log("giftPack", actor, null, { name, edit: !!old, what: catalog[itemOf(p)].desc });
    return old ? `บันทึก ${name} แล้ว` : `สร้าง ${name} แล้ว`;
  }
  function packDel(actor, d) {
    const p = livePack(d.id); if (!p) return err("แพ็กเกจนี้ถูกลบไปแล้ว");
    const c = X.codes.find((x) => String(x.pack) === String(p.id)); if (c) return err(`โค้ด ${c.code} ยังใช้แพ็กเกจนี้ ลบโค้ดก่อน`);
    const w = X.drops.find((x) => String(x.pack) === String(p.id) && !done(x)); if (w) return err("กำลังแจกแพ็กเกจนี้อยู่ หยุดแจกก่อน");
    p.gone = true; sweep(); keep();
    log("giftPack", actor, null, { name: p.name, del: true });
    return `ลบ ${p.name} แล้ว`;
  }
  /** แพ็กเกจที่ลบแล้วและไม่มีใครถือกล่องเหลือ = เอาไอเท็มออกจากคลัง */
  function sweep() {
    for (const p of X.packs.filter((q) => q.gone)) { const id = itemOf(p); if (held(id) > 0) continue; delete catalog[id]; save("items"); X.packs.splice(X.packs.indexOf(p), 1); save("gifts"); }
  }
  /** เปิดกล่อง: ตรวจให้ครบทุกอย่างก่อน แล้วค่อยหักกล่อง */
  function open(player, itemId) {
    const p = packOf(String(itemId).slice(5)), a = acct(player); if (!p || !(a.items[itemId] > 0)) return false;
    const items = p.items.filter((x) => own(catalog, x.itemId)).map((x) => ({ itemId: x.itemId, qty: x.n }));
    if (!items.length && !p.money && !p.galleon) { chat(player, "ของในกล่องนี้ถูกลบออกจากระบบแล้ว แจ้งแอดมินด้วย", false); return false; }
    if (items.length) { const r = D.giveMany(player, items); if (!r.ok) { chat(player, `เปิดกล่องไม่ได้: ${r.msg}`, false); return false; } }
    D.takeItem(a, itemId, 1);
    a.money = (Number(a.money) || 0) + p.money; a.galleon = (Number(a.galleon) || 0) + p.galleon;
    save("players");
    const notes = [...items.flatMap((x) => itemNote(x.itemId, x.qty).items), ...(p.money ? moneyNote(settings.currency, p.money).items : []), ...(p.galleon ? moneyNote(settings.galleonName, p.galleon).items : [])];
    noteTo(player, "gain", { items: notes }, `เปิด ${p.name} แล้ว`);
    log("giftOpen", player, null, { name: p.name, what: notes.map((x) => `${x.label} x${x.qty}`).join(", ") });
    refreshBag(player);
    return true;
  }
  const menu = { list: (_, itemId) => (String(itemId).startsWith("gift_") && packOf(String(itemId).slice(5)) ? [{ key: "open", name: "เปิดกล่อง" }] : []), run: (player, itemId) => open(player, itemId) };

  // ---------------- แจก ----------------
  const isOver = (x) => now() > x.until;
  const left = (x) => (x.to ? x.to.filter((k) => !own(x.got, k)) : []);
  const done = (x) => isOver(x) || !!x.stop || (!!x.to && !left(x).length);
  const thing = (x) => (x.pack ? packOf(x.pack) && itemOf(packOf(x.pack)) : x.itemId);
  function dropMake(actor, x, what) {
    const d = { id: ++X.seq, at: now(), by: nameOf(actor), got: {}, ...x };
    X.drops.unshift(d);
    while (X.drops.length > MAX_DROPS) { let i = X.drops.length - 1; while (i >= 0 && !done(X.drops[i])) i--; if (i < 0) break; X.drops.splice(i, 1); }
    tick(); keep();
    log("giftSend", actor, null, { what, n: d.to ? d.to.length : 0, all: !d.to, until: d.to ? 0 : d.until });
    const ok = Object.keys(d.got).length, wait = left(d).length;
    return !d.to ? `เริ่มแจก ${what} แล้ว ได้ไปแล้ว ${ok} คน` : `แจก ${what} แล้ว ${ok} คน${wait ? ` · อีก ${wait} คนกระเป๋าเต็ม จะได้เองเมื่อมีที่ว่าง (ภายใน ${KEEP_DAYS} วัน)` : ""}`;
  }
  const busy = () => X.drops.filter((x) => !done(x)).length >= MAX_DROPS;
  /** แจกแพ็กเกจให้คนที่เลือก (ต้องออนไลน์) */
  function packSend(actor, d) {
    const p = livePack(d.id); if (!p) return err("แพ็กเกจนี้ถูกลบไปแล้ว"); if (busy()) return err("มีรายการที่ยังแจกไม่จบมากเกินไป หยุดบางรายการก่อน");
    if ((p.money || p.galleon) && !can(actor, "money")) return err("แพ็กเกจนี้มีเงิน คุณไม่มีสิทธิ์ให้เงิน");
    const to = [];
    for (const sid of Array.isArray(d.sids) ? d.sids.slice(0, 300) : []) {
      const t = bySid(sid); if (!t) continue;
      const k = acctKey(t.player); if (k !== acctKey(actor) && !outranks(actor, t.accountId)) return err(`ให้ ${nameOf(t.player)} ไม่ได้ เพราะยศสูงกว่าคุณ`);
      if (!to.includes(k)) to.push(k);
    }
    if (!to.length) return err("เลือกผู้เล่นที่ออนไลน์อย่างน้อย 1 คน");
    return dropMake(actor, { pack: p.id, n: 1, to, until: now() + KEEP_DAYS * DAY }, p.name);
  }
  /** แจกทั้งเซิร์ฟ: who "online" = คนที่ออนไลน์ตอนนี้ · "all" = ทุกคนที่เข้าเกมก่อนหมดเวลา */
  function allSend(actor, d) {
    if (busy()) return err("มีรายการที่ยังแจกไม่จบมากเกินไป หยุดบางรายการก่อน");
    const p = d.pack ? livePack(d.pack) : null, id = String(d.itemId || "");
    if (d.pack ? !p : !own(catalog, id) || id.startsWith("gift_")) return err("เลือกของที่จะแจกก่อน");
    if (p && (p.money || p.galleon) && !can(actor, "money")) return err("แพ็กเกจนี้มีเงิน คุณไม่มีสิทธิ์ให้เงิน");
    const n = clampInt(d.n, 1, p ? 99 : stackOf(id), 1), what = `${p ? p.name : label(id)} x${n}`, base = p ? { pack: p.id, n } : { itemId: id, n };
    if (d.who !== "all") {
      const to = [...new Set(online().map(acctKey))]; if (!to.length) return err("ไม่มีใครออนไลน์");
      return dropMake(actor, { ...base, to, until: now() + KEEP_DAYS * DAY }, what);
    }
    return dropMake(actor, { ...base, until: now() + clampInt(d.days, 1, 30, 7) * DAY }, what);
  }
  function dropStop(actor, d) {
    const x = X.drops.find((y) => String(y.id) === String(d.id)); if (!x || done(x)) return err("รายการนี้จบแล้ว");
    x.stop = now(); keep(); log("giftSend", actor, null, { stop: true, what: label(thing(x)) });
    return "หยุดแจกแล้ว คนที่ได้ไปแล้วยังมีของอยู่";
  }
  const told = new Map();   // รายการ|บัญชี -> บอกแล้วว่ากระเป๋าเต็ม
  function tick() {
    let n = 0; const live = X.drops.filter((x) => !done(x)); if (!live.length) return 0;
    for (const player of online()) {
      if (!charId(player)) continue;   // ยังเลือกตัวละครไม่เสร็จ
      const k = acctKey(player);
      for (const x of live) {
        if (own(x.got, k) || (x.to && !x.to.includes(k))) continue;
        const id = thing(x); if (!id || !own(catalog, id)) continue;
        const a = acct(player), r = canAdd(a, id, x.n);
        if (!r.ok) { const key = `${x.id}|${k}`; if (!told.has(key)) { told.set(key, 1); chat(player, `มีของแจกรอคุณอยู่: ${label(id)} x${x.n} · ${r.msg} จัดที่ว่างแล้วจะได้เอง`, false); } continue; }
        a.items[id] = (a.items[id] || 0) + x.n; x.got[k] = now(); n++;
        if (x.pack) packOf(x.pack).sent += x.n;
        noteTo(player, "gift", itemNote(id, x.n), `ได้รับของแจก: ${label(id)} x${x.n}`);
        refreshBag(player);
      }
    }
    if (n) { save("players"); keep(); }
    return n;
  }

  // ---------------- โค้ด ----------------
  const codeState = (c) => (c.from && now() < c.from ? "wait" : c.to && now() > c.to ? "over" : c.limit && c.used >= c.limit ? "full" : "on");
  function codeSave(actor, d) {
    const code = String(d.code || "").trim().toUpperCase(); if (!CODE_RX.test(code)) return err("โค้ดใช้ A-Z และ 0-9 ยาว 4-20 ตัว");
    const old = d.id ? X.codes.find((c) => String(c.id) === String(d.id)) : null; if (d.id && !old) return err("โค้ดนี้ถูกลบไปแล้ว");
    if (X.codes.some((c) => c !== old && c.code === code)) return err("มีโค้ดนี้อยู่แล้ว");
    if (!old && X.codes.length >= MAX_CODES) return err(`มีโค้ดครบ ${MAX_CODES} แล้ว ลบอันเก่าก่อน`);
    const p = livePack(d.pack); if (!p) return err("เลือกแพ็กเกจก่อน");
    if ((p.money || p.galleon) && !can(actor, "money")) return err("แพ็กเกจนี้มีเงิน คุณไม่มีสิทธิ์ให้เงิน");
    const time = (v) => { const t = Math.trunc(Number(v) || 0); return t > 0 && t < 4e12 ? t : 0; }, from = time(d.from), to = time(d.to);
    if (to && to <= (from || now())) return err(from ? "เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม" : "เวลาสิ้นสุดผ่านไปแล้ว");
    const c = old || { id: ++X.seq, used: 0, got: {}, at: now(), by: nameOf(actor) };
    Object.assign(c, { code, pack: p.id, limit: clampInt(d.limit, 0, 1e6, 0), once: d.once !== false, from, to });
    if (!old) X.codes.unshift(c);
    keep(); log("giftCode", actor, null, { code, name: p.name, edit: !!old, limit: c.limit });
    return old ? `บันทึกโค้ด ${code} แล้ว` : `สร้างโค้ด ${code} แล้ว`;
  }
  function codeDel(actor, d) {
    const i = X.codes.findIndex((c) => String(c.id) === String(d.id)); if (i < 0) return err("โค้ดนี้ถูกลบไปแล้ว");
    const [c] = X.codes.splice(i, 1); keep(); log("giftCode", actor, null, { code: c.code, del: true });
    return `ลบโค้ด ${c.code} แล้ว`;
  }
  const at = (t) => { const d = new Date(t + 7 * 36e5), z = (n) => String(n).padStart(2, "0"); return `${z(d.getUTCDate())}/${z(d.getUTCMonth() + 1)} ${z(d.getUTCHours())}:${z(d.getUTCMinutes())}`; };   // เวลาไทย
  const miss = new Map();   // บัญชี -> เวลาที่พิมพ์ผิด (กันเดาโค้ด: ผิด 5 ครั้ง พัก 1 นาที)
  function redeem(player, raw) {
    const k = acctKey(player), bad = (miss.get(k) || []).filter((t) => now() - t < 6e4);
    if (bad.length >= 5) return [`พิมพ์ผิดหลายครั้ง รออีก ${Math.ceil((6e4 - (now() - bad[0])) / 1000)} วินาที`, false];
    const code = String(raw || "").trim().toUpperCase(); if (!code) return ["พิมพ์ /code ตามด้วยโค้ด เช่น /code NEWYEAR2027", false];
    const c = X.codes.find((x) => x.code === code);
    if (!c) { bad.push(now()); miss.set(k, bad); return ["ไม่มีโค้ดนี้ ตรวจตัวสะกดอีกครั้ง", false]; }
    const s = codeState(c);
    if (s === "wait") return [`โค้ดนี้ใช้ได้ตั้งแต่ ${at(c.from)} น.`, false];
    if (s === "over") return ["โค้ดนี้หมดอายุแล้ว", false];
    const who = charId(player); if (!who) return ["รอตัวละครโหลดเสร็จก่อน แล้วลองใหม่", false];
    if (c.once && own(c.got, who)) return ["ตัวละครนี้ใช้โค้ดนี้ไปแล้ว", false];
    if (s === "full") return ["โค้ดนี้มีคนใช้ครบจำนวนแล้ว", false];
    const p = livePack(c.pack); if (!p) return ["แพ็กเกจของโค้ดนี้ถูกลบแล้ว แจ้งแอดมินด้วย", false];
    const id = itemOf(p), a = acct(player), r = canAdd(a, id, 1); if (!r.ok) return [`ยังไม่เสียสิทธิ์ใช้โค้ด: ${r.msg}`, false];
    a.items[id] = (a.items[id] || 0) + 1; c.used++; c.got[who] = (Number(c.got[who]) || 0) + 1; p.sent++;
    save("players"); keep();
    noteTo(player, "gift", itemNote(id, 1), `ได้รับ ${p.name}`);
    log("giftUse", player, null, { code, name: p.name }); refreshBag(player);
    return [`ใช้โค้ดสำเร็จ ได้ ${p.name} · กด ${String(settings.keys.bag || "F5").toUpperCase()} แล้วเปิดกล่องในกระเป๋า`, true, p.name];
  }

  // ---------------- หน้าแอดมิน ----------------
  const ACTS = { packSave, packDel, packSend, allSend, dropStop, codeSave, codeDel };
  function state(player) {
    const face = (id) => { const d = catalog[id] || {}; return { label: d.label || id, icon: d.icon || "📦", image: pic(d.image) }; };
    return {
      currency: settings.currency, galleonName: settings.galleonName, money: can(player, "money"), icons: ICONS, maxIn: MAX_IN, now: now(),
      categories: settings.categories.map((c) => ({ id: c.id, label: c.label, icon: c.icon || "" })),
      catalog: Object.fromEntries(Object.entries(catalog).filter(([id]) => !id.startsWith("gift_")).map(([id, d]) => [id, { label: d.label, icon: d.icon || "", image: pic(d.image), category: d.category, maxStack: stackOf(id) }])),
      packs: X.packs.filter((p) => !p.gone).map((p) => ({ ...p, held: held(itemOf(p)) })),
      drops: X.drops.slice(0, 30).map((x) => ({ id: x.id, at: x.at, by: x.by, n: x.n, all: !x.to, until: x.until, done: done(x), got: Object.keys(x.got).length, want: x.to ? x.to.length : 0, ...face(thing(x)) })),
      codes: X.codes.map((c) => ({ id: c.id, code: c.code, pack: c.pack, limit: c.limit, once: c.once, from: c.from, to: c.to, used: c.used, state: codeState(c), name: (packOf(c.pack) || {}).name || "" })),
    };
  }
  function act(player, type, d) {
    if (!own(ACTS, type)) return null;
    if (!can(player, "items")) return err("คุณไม่มีสิทธิ์แจกของ");
    return ACTS[type](player, d || {});
  }
  return { menu, state, act, tick, redeem, open, setup() { for (const p of X.packs) syncItem(p); sweep(); } };
};
