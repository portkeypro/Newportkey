// =====================================================================
// Portkey_Bag v2.25.0 (ฝั่งผู้เล่น): หากระดูกหลัง และวัดว่ามันหันทางไหน ให้เซิร์ฟวางเป้ได้ตรง (server/pack.js)
// v2.29.0: วัดกระดูกเอว/สะโพกพร้อมกันได้ (กระเป๋าสะพายข้าง) · วัดทิศมือตอนปล่อยแขน (กระเป๋าถือห้อยตรงใต้มือ)
// =====================================================================
(() => {
  // ชื่อกระดูกของแต่ละโครงตัวไม่เหมือนกัน ลองไปทีละชื่อ
  const BACK = ["spine_03", "Spine3", "Spine2", "spine_02", "Spine1", "Spine_03", "Spine_02", "Bip01_Spine2", "Bip01_Spine1", "Chest", "UpperChest", "spine_01", "Spine", "Bip01_Spine"];
  const LOW = { waist: ["spine_01", "Spine", "Spine_01", "Bip01_Spine", "Spine1"], hip: ["pelvis", "Hips", "Pelvis", "Bip01_Pelvis", "hips", "Hip", "Bip01"] };
  const HAND = { r: ["SKT_RightHandSocket", "RightHand", "hand_r"], l: ["SKT_LeftHandSocket", "LeftHand", "hand_l"] };
  const NECK = ["neck_01", "Neck", "Neck1", "Neck_01", "Bip01_Neck"];
  const ARM = [["upperarm_l", "LeftArm", "LeftUpArm", "L_UpperArm", "UpperArm_L", "clavicle_l", "LeftShoulder"], ["upperarm_r", "RightArm", "RightUpArm", "R_UpperArm", "UpperArm_R", "clavicle_r", "RightShoulder"]];
  const KIT_CM = 45, TICK = 200, BONE_MS = 60000, LIVE_MS = 10000, STILL_MS = 45000, RAD = Math.PI / 180;
  const quiet = (fn) => { try { return fn(); } catch { return undefined; } };
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const vec = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) ? [p.x, p.y, p.z] : null);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], size = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = size(a) || 1; return a.map((v) => v / l); };
  const bone = (n) => vec(quiet(() => LocalPlayer.getBonePosition(n))), first = (list) => list.find((n) => bone(n)) || "";
  let timer = null, back = "", low = "", handTimer = null;
  const stop = () => { if (timer !== null) { clearInterval(timer); timer = null; } };
  const every = (fn) => { stop(); timer = setInterval(fn, TICK); };

  Events.on("pkbag:pack", (raw) => {
    stop(); back = low = ""; const want = parse(raw); if (!want.on) return;
    const from = Date.now();
    every(() => {
      const n = first(BACK);
      if (!n) { if (Date.now() - from > BONE_MS) { stop(); Events.emitServer("pkbag:packBone", {}); } return; }
      stop(); back = n; low = Array.isArray(LOW[want.at]) ? first(LOW[want.at]) : ""; const a = bone(n), b = bone(first(NECK) || "-");
      Events.emitServer("pkbag:packBone", { bone: n, ...(b ? { neck: Math.round((b[2] - a[2]) * 10) / 10 } : {}), ...(low ? { low } : {}) });
    });
  });

  /** ทิศตัวคน [หน้า, ขวา, บน] ในโลก: จากแนวไหล่ · ไม่มี = ทิศที่ตัวละครหัน */
  function body() {
    const l = bone(first(ARM[0]) || "-"), r = bone(first(ARM[1]) || "-"); let right = null;
    if (l && r && Math.hypot(r[0] - l[0], r[1] - l[1]) > 8) right = unit([r[0] - l[0], r[1] - l[1], 0]);
    else { const q = quiet(() => LocalPlayer.getRotation()); if (!q || !Number.isFinite(q.yaw)) return null; right = [-Math.sin(q.yaw * RAD), Math.cos(q.yaw * RAD), 0]; }
    return [[right[1], -right[0], 0], right, [0, 0, 1]];
  }
  /** แกนของกระดูกจากของจิ๋ว 4 ชิ้น หรือบอกว่าติดอะไร */
  function frame(ids, at) {
    const p = ids.map((id) => { const s = quiet(() => World.worldObjectState(id)); return s && s.actorLive ? vec(s.actorPosition) : null; });
    if (p.some((v) => !v) || !at) return "missing";
    if (size(sub(p[0], at)) > 15) return "far";
    const m = [1, 2, 3].map((i) => sub(p[i], p[0]));
    if (m.some((v) => Math.abs(size(v) - KIT_CM) > 5)) return "odd";
    const u = m.map(unit), x = [u[0][1] * u[1][2] - u[0][2] * u[1][1], u[0][2] * u[1][0] - u[0][0] * u[1][2], u[0][0] * u[1][1] - u[0][1] * u[1][0]];
    if (Math.abs(dot(u[0], u[1])) > 0.05 || dot(x, u[2]) < 0.95) return "odd";
    if (u[0][0] > 0.9994 && u[1][1] > 0.9994) return "still";   // ตรงกับแกนโลกเป๊ะ = ไม่ได้หมุนตามตัว
    return u;
  }
  const inBone = (b, u) => b.map((v) => u.map((a) => Math.round(dot(a, v) * 1e4) / 1e4));   // [หน้า, ขวา, บน] ของตัวคนในกรอบกระดูก
  const okIds = (ids) => Array.isArray(ids) && ids.length === 4;
  Events.on("pkbag:packKit", (raw) => {
    const m = parse(raw), ids = m.ids, lowIds = low && okIds(m.low) ? m.low : null; if (!back || !okIds(ids)) return;
    const from = Date.now(); let last = null, calm = 0, why = "missing";
    const end = (d) => { stop(); Events.emitServer("pkbag:packFrame", d); };
    every(() => {
      const age = Date.now() - from, at = vec(quiet(() => LocalPlayer.getPosition())), u = frame(ids, bone(back)), u2 = lowIds ? frame(lowIds, bone(low)) : null;
      const moved = !at || !last || size(sub(at, last)) > 1; last = at;
      if (typeof u === "string") { why = u; calm = 0; if (age > LIVE_MS) end({ why }); return; }
      if (typeof u2 === "string" && age < LIVE_MS) { calm = 0; return; }   // รอเอว/สะโพกอีกนิด ไม่มาจริงๆ = ใช้หลังอย่างเดียว
      calm = moved ? 0 : calm + 1;
      if (calm < 4 && age < STILL_MS) return;   // ยืนนิ่งก่อน หลังตรงถึงจะวัดแม่น · วิ่งไม่หยุดเลย = วัดเท่าที่ได้
      const b = body(); if (!b) return;
      const out = { k: inBone(b, u) };
      if (Array.isArray(u2)) { const v = sub(bone(low), bone(back)); out.k2 = inBone(b, u2); out.lowAt = b.map((a) => Math.round(dot(a, v) * 10) / 10); }
      end(out);
    });
  });
  // ---- กระเป๋าถือ: วัดทิศมือตอนยืนปล่อยแขน ----
  const handStop = () => { if (handTimer !== null) { clearInterval(handTimer); handTimer = null; } };
  Events.on("pkbag:hangKit", (raw) => {
    handStop(); const m = parse(raw), list = HAND[m.hand]; if (!m.on || !list || !okIds(m.ids)) return;
    const from = Date.now(); let last = null, calm = 0;
    const end = (d) => { handStop(); Events.emitServer("pkbag:hangFrame", { n: m.n, ...d }); };
    handTimer = setInterval(() => {
      const age = Date.now() - from, at = bone(first(list) || "-"), u = frame(m.ids, at);
      const moved = !at || !last || size(sub(at, last)) > 1; last = at;
      if (typeof u === "string") { calm = 0; if (age > LIVE_MS) end({ why: u }); return; }
      calm = moved ? 0 : calm + 1;
      if (age < 1200 || (calm < 4 && age < STILL_MS)) return;   // แขนลงจากท่าเดิมให้สุดก่อน
      const b = body(); if (b) end({ k: inBone(b, u) });
    }, TICK);
  });
  Events.on("resourceStop", (n) => { if (n === "Portkey_Bag") { stop(); handStop(); } });
})();
