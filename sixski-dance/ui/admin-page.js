// =====================================================================
// sixski-dance v1.0.0: หน้า 💃 ห้องเต้น ในเมนู ADMIN (sixski-admin)
// แท็บ: 🎵 เพลง (BPM / เวลา / ▶ ฟัง) · 💃 ท่าเต้น (▶ ลองท่า / เรียง) · ⚙️ ตั้งค่า · 🏆 อันดับ
// =====================================================================
(() => {
  const ID = "dance";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  const BASE = "/sixski-dance/ui/songs/";
  let X = null, tab = "songs", audio = null, playing = "";
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
  const askNum = (title, sub, cur, lo, hi, fn) => SX.askText(title, sub, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" });
  function stopAudio() { try { if (audio) audio.pause(); } catch { /* ไม่เป็นไร */ } audio = null; playing = ""; }
  function play(file, from) {
    if (playing === file + "@" + (from || 0)) { stopAudio(); SX.renderAll(); return; }
    stopAudio();
    try { audio = new Audio(BASE + encodeURIComponent(file)); audio.volume = 0.7; if (from) audio.currentTime = from; audio.play().catch(() => SX.toast("เล่นไฟล์นี้ไม่ได้", false)); audio.onended = () => { playing = ""; SX.renderAll(); }; playing = file + "@" + (from || 0); } catch { SX.toast("เล่นไฟล์นี้ไม่ได้", false); }
    SX.renderAll();
  }
  function tabs() {
    const T = [["songs", "🎵 เพลง", P("danceSongs")], ["moves", "💃 ท่าเต้น", P("danceSongs")], ["set", "⚙️ ตั้งค่า", P("danceSettings")], ["rank", "🏆 อันดับ", P("danceScores")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "songs";
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-dn="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  function songsTab() {
    const out = [`<div class="dn-tip">ผู้เล่นพิมพ์ <b>/dance</b> เพื่อเปิดห้อง · ไฟล์เพลงอยู่ในโฟลเดอร์ <b>sixski-dance\\ui\\songs</b> ของ repo (ใส่ไฟล์ .mp3 แล้ว commit + update ก่อน ถึงจะขึ้นให้เพิ่ม)</div>`];
    if (X.rooms.length) out.push(`<div class="sec h">🟢 ห้องที่เปิดอยู่</div>` + X.rooms.map((r) => `<div class="dn-card"><div class="dn-ch"><b>${r.state === "play" ? "💃 กำลังเต้น" : "⏸ รอเริ่ม"} · ${esc(r.song)}</b><span class="dn-mu">${r.members.map((m) => (m.host ? "👑" : "") + esc(m.name)).join(", ")}</span>${P("danceSettings") ? `<button class="btn sm d" data-dn="roomClose" data-id="${r.id}">ปิดห้อง</button>` : ""}</div></div>`).join(""));
    out.push(`<div class="sec h">🎵 เพลงในห้องเต้น</div>`);
    if (!X.songs.length) out.push(`<div class="empty">ยังไม่มีเพลง</div>`);
    for (const s of X.songs) {
      const k = (f, label, v) => `<button class="dn-f" data-dn="sf" data-id="${esc(s.id)}" data-k="${f}"><small>${label}</small><b>${v}</b></button>`;
      out.push(`<div class="dn-card${s.ok ? "" : " bad"}">
        <div class="dn-ch"><b data-dn="sname" data-id="${esc(s.id)}" title="กดเพื่อเปลี่ยนชื่อ">🎵 ${esc(s.name)} ✎</b><span class="dn-mu">${esc(s.file)}${s.ok ? "" : " · ❌ ไม่พบไฟล์"}</span>
          <button class="btn sm" data-dn="play" data-f="${esc(s.file)}">${playing === s.file + "@0" ? "■" : "▶"} ฟัง</button>
          <button class="btn sm" data-dn="play" data-f="${esc(s.file)}" data-from="${s.start}">${playing === s.file + "@" + s.start ? "■" : "▶"} รอบแรก</button>
          <button class="btn sm" data-dn="play" data-f="${esc(s.file)}" data-from="${Math.max(0, s.beatEnd - 4)}">${playing === s.file + "@" + Math.max(0, s.beatEnd - 4) ? "■" : "▶"} ก่อนท่อนจบ</button>
          <button class="btn sm d" data-dn="songDel" data-id="${esc(s.id)}">ลบ</button></div>
        <div class="dn-fs">${k("bpm", "BPM", s.bpm)}${k("phase", "บีตแรก (วิ)", s.phase)}${k("start", "รอบแรกเริ่ม", fmt(s.start))}${k("beatEnd", "ท่อนจบเริ่ม", fmt(s.beatEnd))}${k("end", "เพลงจบ", fmt(s.end))}<span class="dn-r">${s.rounds} รอบ</span></div>
      </div>`);
    }
    if (X.files.length) out.push(`<div class="sec h">📁 ไฟล์ใหม่ในโฟลเดอร์ songs</div>` + X.files.map((f) => SX.row("", `<span class="ic">🎵</span>`, esc(f), "ยังไม่ได้เพิ่มเข้าห้องเต้น", `<button class="btn sm" data-dn="play" data-f="${esc(f)}">▶</button> <button class="btn sm" data-dn="songAdd" data-f="${esc(f)}">+ เพิ่ม</button>`, false)).join(""));
    out.push(`<div class="dn-tip">วิธีตั้งเวลา: <b>บีตแรก</b> = วินาทีของบีตแรกในเพลง · <b>รอบแรกเริ่ม</b> = ตรงเลข "1" ของรอบแรก (หลังท่อนขึ้น) · <b>ท่อนจบเริ่ม</b> = ตรงที่บีตหยุด ลากยาว · หนึ่งรอบ = 8 จังหวะ กด Space ที่จังหวะที่ 8</div>`);
    return out.join("");
  }
  function movesTab() {
    const s = X.settings;
    return `<div class="dn-tip">เริ่มเพลงด้วยท่าแรก · กดติดเต้นท่าเดิมต่อเนื่อง · กดพลาดหยุดเต้น แล้วกดติดครั้งถัดไปเริ่มท่าถัดไป · ครบแล้ววนกลับท่าแรก · ▶ ลอง = เล่นท่าบนตัวคุณ 4 วินาทีตามความเร็วที่ตั้ง · กดตัวเลข ×1 เพื่อเปลี่ยนความเร็ว</div>
      ${SX.row("", `<span class="ic">🔀</span>`, "ลำดับท่า", s.moveOrder === "shuffle" ? "สุ่มใหม่ทุกเพลง" : "เรียงตามรายการ", SX.sw(s.moveOrder === "shuffle", `data-dn="order"`), false)}
      <div class="sec h">💃 ท่าเต้น (${X.moves.length})</div>
      ${X.moves.map((m, i) => `<div class="dn-mv"><span class="dn-n">${i + 1}</span><b data-dn="mname" data-i="${i}" title="กดเพื่อเปลี่ยนชื่อ">${esc(m.name)} ✎</b><span class="dn-mu dn-clip">${esc(String(m.clip).split("/").pop().split(".")[0])}</span>
        <button class="btn sm" data-dn="mrate" data-i="${i}" title="ความเร็วท่า (1 = ปกติของเกม)">×${esc(String(m.rate || 1))}</button><button class="btn sm" data-dn="try" data-clip="${esc(m.clip)}" data-rate="${esc(String(m.rate || 1))}">▶ ลอง</button><button class="btn sm" data-dn="moveUp" data-i="${i}"${i ? "" : " disabled"}>↑</button><button class="btn sm d" data-dn="moveDel" data-i="${i}">ลบ</button></div>`).join("")}
      <div style="margin:8px 4px;display:flex;gap:6px"><button class="btn" data-dn="moveAdd">+ เพิ่มท่า</button><button class="btn" data-dn="moveReset">↺ ใช้ชุดท่าตั้งต้น</button></div>
      <div class="sec h">🙌 ท่าจบเพลง</div>
      ${SX.row(`data-dn="endClip"`, `<span class="ic">🙌</span>`, "ท่าที่ทุกคนเล่นตอนจบเพลง", esc(String(s.endClip || "ไม่มี").split("/").pop().split(".")[0]), `<button class="btn sm" data-dn="try" data-clip="${esc(s.endClip || "")}">▶ ลอง</button><span class="ch">›</span>`)}
      <div class="dn-tip">หาที่อยู่ท่าได้จากเมนู F6 › ท่าทาง (Portkey_Emote) แล้วคัดลอกมาวาง</div>`;
  }
  function setTab() {
    const s = X.settings, r = (k, i, a, b, v) => SX.row(`data-dn="set" data-v="${k}"`, `<span class="ic">${i}</span>`, a, b, `<span class="v">${v}</span><span class="ch">›</span>`);
    return `<div class="sec h">👥 ห้อง</div>
      ${r("maxRoom", "👥", "คนต่อห้องสูงสุด", "2–16 คน", `${s.maxRoom} คน`)}
      ${r("nearM", "📡", "ระยะ \"คนใกล้ ๆ\" ให้ชวน", "", `${s.nearM} ม.`)}
      ${r("inviteSec", "✉️", "เวลาตอบคำชวน", "", `${s.inviteSec} วิ`)}
      ${r("volume", "🔊", "เสียงเพลงเริ่มต้น", "ผู้เล่นปรับเองได้ในห้อง", `${s.volume}%`)}
      <div class="sec h">⌨️ ปุ่ม</div>
      ${r("rankKey", "🏆", "ปุ่มเปิดอันดับทั้งเซิร์ฟ", "เปลี่ยนแล้วมีผลทันที", String(s.rankKey || "u").toUpperCase())}
      ${r("roomKey", "💃", "ปุ่มเปิดห้องเต้น", "ว่าง = ใช้ /dance อย่างเดียว", s.roomKey ? String(s.roomKey).toUpperCase() : "ไม่มี")}
      <div class="sec h">🎯 คะแนน</div>
      ${r("pts_pf", "🌟", "PERFECT", "", `${s.pts.pf} คะแนน`)}${r("pts_gr", "✨", "GREAT", "", `${s.pts.gr} คะแนน`)}${r("pts_gd", "👍", "GOOD", "", `${s.pts.gd} คะแนน`)}
      ${r("comboStep", "🔥", "คอมโบเพิ่มคะแนน", "ต่อคอมโบ 1 ครั้ง", `${s.comboStep}%`)}
      ${r("comboMax", "🔥", "คอมโบสูงสุดที่ยังเพิ่ม", "", `x${s.comboMax}`)}
      <div class="sec h">⏱ ความกว้างของจังหวะ (ห่างจากจังหวะไม่เกิน)</div>
      ${r("win_pf", "🌟", "PERFECT", "", `±${s.win.pf} ms`)}${r("win_gr", "✨", "GREAT", "", `±${s.win.gr} ms`)}${r("win_gd", "👍", "GOOD", "เกินนี้ = MISS", `±${s.win.gd} ms`)}
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "ห้องเต้น"</div>`;
  }
  function rankTab() {
    const out = [`<div class="dn-tip">คะแนนสะสมจากทุกเพลง ผูกกับตัวละคร · ไม่มีรางวัล มีแค่อันดับ (ผู้เล่นกด ${esc(String(X.settings.rankKey || "u").toUpperCase())} เพื่อดู)</div>`];
    if (!X.rank.length) out.push(`<div class="empty">ยังไม่มีใครเต้น</div>`);
    out.push(X.rank.map((x) => `<div class="dn-mv${x.place <= 3 ? " r" + x.place : ""}"><span class="dn-n">${x.place}</span><b>${esc(x.name)}</b><span class="dn-mu">${x.plays} เพลง</span><span class="dn-sc">${x.total.toLocaleString()}</span><button class="btn sm d" data-dn="scoreDel" data-acc="${esc(x.acc)}" data-n="${esc(x.name)}">ล้าง</button></div>`).join(""));
    if (X.rank.length) out.push(`<div style="margin:10px 4px"><button class="btn d" data-dn="scoreReset">ล้างอันดับทั้งเซิร์ฟ</button></div>`);
    return out.join("");
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="dng">${tabs()}${tab === "moves" ? movesTab() : tab === "set" ? setTab() : tab === "rank" ? rankTab() : songsTab()}<div class="dn-ver">sixski-dance v${esc(X.version)}</div></div>`;
  }
  const SONG_ASK = { bpm: ["BPM ของเพลง", "จำนวนจังหวะต่อนาที เช่น 120", 40, 240], phase: ["บีตแรก (วินาที)", "วินาทีของบีตแรกในเพลง เช่น 0.025", 0, 10], start: ["รอบแรกเริ่ม (วินาที)", "ตรงเลข \"1\" ของรอบแรก หลังท่อนขึ้น", 0, 3600], beatEnd: ["ท่อนจบเริ่ม (วินาที)", "ตรงที่บีตหยุด เพลงลากยาว · รอบสุดท้ายต้องกดก่อนเวลานี้", 0, 7200], end: ["เพลงจบ (วินาที)", "ขึ้นหน้าสรุปผลตอนนี้", 0, 7200] };
  function click(e) {
    const el = e.target.closest("[data-dn]");
    if (!el || el.disabled) return !!e.target.closest(".dng");
    const d = el.dataset, a = d.dn;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "play") { play(d.f, Number(d.from) || 0); return true; }
    if (a === "songAdd") { act("songAdd", { file: d.f }); return true; }
    if (a === "songDel") { SX.askText("ลบเพลงออกจากห้องเต้น", "ไฟล์เพลงยังอยู่ในโฟลเดอร์ เพิ่มกลับได้", null, () => act("songDel", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    if (a === "sname") { const s = X.songs.find((x) => x.id === d.id); if (s) SX.askText("ชื่อเพลง", "ชื่อที่ผู้เล่นเห็น", s.name, (v) => { if (!v) return false; act("songSet", { id: d.id, name: v }); }, { value: s.name, max: 60, ok: "บันทึก" }); return true; }
    if (a === "sf") { const s = X.songs.find((x) => x.id === d.id), q = SONG_ASK[d.k]; if (s && q) askNum(q[0], q[1], s[d.k], q[2], q[3], (n) => act("songSet", { id: d.id, [d.k]: n })); return true; }
    if (a === "roomClose") { act("roomClose", { id: Number(d.id) }); return true; }
    if (a === "order") { act("settings", { moveOrder: X.settings.moveOrder === "shuffle" ? "order" : "shuffle" }); return true; }
    if (a === "try") { if (d.clip) act("tryClip", { clip: d.clip, rate: d.rate ? Number(d.rate) : 1 }); return true; }
    if (a === "mrate") { const m = X.moves[Number(d.i)]; if (m) askNum("ความเร็วท่า", "1 = ปกติของเกม · 1.4 = เร็วขึ้น 40% · 0.5–2.5", m.rate || 1, 0.5, 2.5, (n) => act("moveRate", { i: Number(d.i), rate: n })); return true; }
    if (a === "moveReset") { SX.askText("ใช้ชุดท่าตั้งต้น", "รายการท่าเต้นทั้งหมดจะถูกแทนด้วยชุดตั้งต้น 4 ท่า (ท่าจบเพลงไม่เปลี่ยน)", null, () => act("moveReset", {}), { ok: "ใช้ชุดตั้งต้น", danger: true }); return true; }
    if (a === "moveUp" || a === "moveDel") { act(a, { i: Number(d.i) }); return true; }
    if (a === "mname") { const m = X.moves[Number(d.i)]; if (m) SX.askText("ชื่อท่า", "ชื่อที่ขึ้นบนจอตอนเต้น", m.name, (v) => { if (!v) return false; act("moveName", { i: Number(d.i), name: v }); }, { value: m.name, max: 40, ok: "บันทึก" }); return true; }
    if (a === "moveAdd") {
      SX.askText("เพิ่มท่าเต้น (1/2)", "ที่อยู่ท่า เช่น /Game/Animation/Human/....anm.....anm", "/Game/", (clip) => {
        if (!/^\/Game\/.+\..+/.test(String(clip || ""))) { SX.toast("ที่อยู่ท่าไม่ถูกต้อง", false); return false; }
        setTimeout(() => SX.askText("เพิ่มท่าเต้น (2/2)", "ชื่อท่าที่ขึ้นบนจอ", "", (name) => act("moveAdd", { clip, name: name || "ท่าเต้น" }), { ok: "เพิ่ม", max: 40 }), 50);
      }, { ok: "ต่อไป", max: 300 });
      return true;
    }
    if (a === "endClip") { const s = X.settings; SX.askText("ท่าจบเพลง", "ที่อยู่ท่า /Game/... · ว่าง = ไม่เล่นท่าจบ", s.endClip || "", (v) => act("settings", { endClip: v || "" }), { value: s.endClip || "", max: 300, ok: "บันทึก" }); return true; }
    if (a === "scoreDel") { SX.askText(`ล้างคะแนนของ ${d.n}`, "คะแนนสะสมของคนนี้จะเป็น 0", null, () => act("scoreDel", { acc: d.acc }), { ok: "ล้าง", danger: true }); return true; }
    if (a === "scoreReset") { SX.askText("ล้างอันดับทั้งเซิร์ฟ", "คะแนนสะสมของทุกคนจะหายหมด ย้อนกลับไม่ได้", null, () => act("scoreReset", {}), { ok: "ล้างทั้งหมด", danger: true }); return true; }
    if (a === "set") {
      const s = X.settings, k = d.v;
      if (k === "rankKey" || k === "roomKey") { const cur = String(s[k] || ""); SX.askText(k === "rankKey" ? "ปุ่มเปิดอันดับ" : "ปุ่มเปิดห้องเต้น", k === "rankKey" ? "ตัวอักษรหรือตัวเลข เช่น u" : "ตัวอักษรหรือตัวเลข · ว่าง = ไม่มีปุ่ม ใช้ /dance", cur, (v) => { if (!v && k === "rankKey") return false; act("settings", { [k]: v || "" }); }, { value: cur, max: 3, ok: "บันทึก" }); return true; }
      const map = { maxRoom: ["คนต่อห้องสูงสุด", 2, 16, "คน"], nearM: ["ระยะคนใกล้ ๆ", 3, 500, "เมตร"], inviteSec: ["เวลาตอบคำชวน", 5, 300, "วินาที"], volume: ["เสียงเพลงเริ่มต้น", 0, 100, "%"], comboStep: ["คอมโบเพิ่มคะแนน", 0, 100, "% ต่อครั้ง"], comboMax: ["คอมโบสูงสุดที่ยังเพิ่ม", 0, 999, "ครั้ง"],
        pts_pf: ["คะแนน PERFECT", 0, 10000, "คะแนน"], pts_gr: ["คะแนน GREAT", 0, 10000, "คะแนน"], pts_gd: ["คะแนน GOOD", 0, 10000, "คะแนน"], win_pf: ["ความกว้าง PERFECT", 10, 1200, "ms"], win_gr: ["ความกว้าง GREAT", 10, 1200, "ms"], win_gd: ["ความกว้าง GOOD", 10, 1200, "ms"] };
      const cur = k.startsWith("pts_") ? s.pts[k.slice(4)] : k.startsWith("win_") ? s.win[k.slice(4)] : s[k];
      if (map[k]) { const [t, lo, hi, u] = map[k]; askNum(t, `ตัวเลข ${lo}–${hi} ${u}`, cur, lo, hi, (n) => act("settings", { [k]: n })); }
      return true;
    }
    return true;
  }
  SX.registerPage(ID, { render, click, data(d) { X = d; return true; } });
})();
