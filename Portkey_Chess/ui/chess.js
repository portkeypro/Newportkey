// =====================================================================
// Portkey_Chess v1.5.1: หน้าต่างหมากรุก (ตั้งเกม รับคำท้า ตอนเล่น จบเกม อันดับ วิธีเดิน)
// แสดงผลและส่งปุ่มอย่างเดียว
// =====================================================================
(() => {
  const $ = (id) => document.getElementById(id), send = (n, d) => { if (typeof callEvent === "function") callEvent(`c:${n}`, d === undefined ? null : JSON.stringify(d)); };
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const int = (v) => Math.max(0, Math.floor(Number(v) || 0)), num = (v) => int(v).toLocaleString("en-US");
  const mmss = (ms) => { const s = Math.ceil(Math.max(0, ms) / 1000); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
  const SYM = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
  let setup = null, dare = null, G = null, at = 0, top = null, help = "", ask = false, promo = null, pick = { mode: "free", n: 50, mins: 10, lv: "easy" }, sent = 0;
  const head = (t, x, chip) => `<header><h1>${t}</h1>${chip ? `<span class="chip gold">${chip}</span>` : ""}${x ? `<button class="x" data-a="${x}">✕</button>` : ""}</header>`;
  const btn = (a, l, cls = "", more = "") => `<button class="btn ${cls}" data-a="${a}" ${more}>${l}</button>`;

  // ---------------- วิธีเดินหมาก (กระดานเล็ก 5x5 ตัวหมากอยู่กลาง) ----------------
  const line = (dirs) => dirs.flatMap(([x, y]) => [12 + x + y * 5, 12 + 2 * x + 2 * y * 5]);
  const D = [[1, 1], [1, -1], [-1, 1], [-1, -1]], L = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const HELP = {
    p: ["เบี้ย", [7, 2], "เดินหน้า 1 ช่อง ครั้งแรกเดิน 2 ช่องได้<br>กินเฉียงหน้า 1 ช่อง (จุดแดง)<br>ถึงแถวสุดท้ายเลื่อนขั้นเป็นตัวอื่นได้<br>เบี้ยอีกฝั่งเพิ่งเดิน 2 ช่องมาหยุดข้างเรา กินผ่านได้ในตานั้น", [6, 8]],
    r: ["เรือ", line(L), "เดินตรง หน้า หลัง ซ้าย ขวา ไกลเท่าไหร่ก็ได้<br>ข้ามตัวอื่นไม่ได้"],
    n: ["ม้า", [1, 3, 5, 9, 15, 19, 21, 23], "เดินเป็นรูปตัว L คือ ไป 2 ช่อง แล้วเลี้ยว 1 ช่อง<br>กระโดดข้ามตัวอื่นได้"],
    b: ["บิชอป", line(D), "เดินเฉียง ไกลเท่าไหร่ก็ได้<br>ข้ามตัวอื่นไม่ได้"],
    q: ["ควีน", line([...D, ...L]), "เดินตรงหรือเฉียง ไกลเท่าไหร่ก็ได้<br>ข้ามตัวอื่นไม่ได้"],
    k: ["คิง", [6, 7, 8, 11, 13, 16, 17, 18], "เดินได้รอบตัว 1 ช่อง ห้ามเดินไปช่องที่โดนกิน<br>เข้าป้อม: คิงกับเรือยังไม่เคยเดิน และไม่มีตัวขวาง คลิกคิงแล้วคลิกช่องที่ห่างไป 2 ช่อง<br>คิงโดนรุกแล้วหนีไม่ได้ = แพ้"],
  };
  const helpBox = () => { const [n, go, text, x = []] = HELP[help]; return `<div class="panel mid" style="width:620px">${head("วิธีเดินหมาก", "nohelp")}<div class="body"><div class="row" style="gap:6px;margin:4px 0 16px">${Object.entries(HELP).map(([k, [t]]) => btn("help", t, k === help ? "gold" : "", `data-v="${k}"`)).join("")}</div>
    <div class="row" style="gap:20px;align-items:flex-start"><div class="mini">${Array.from({ length: 25 }, (_, i) => `<i class="${go.includes(i) ? "m" : x.includes(i) ? "hit" : ""}">${i === 12 ? SYM[help] : ""}</i>`).join("")}</div><div style="line-height:1.65"><b style="font-size:19px">${n}</b><br>${text}<br><span class="mu">จุดฟ้าคือช่องที่ไปได้</span></div></div></div></div>`; };

  // ---------------- อันดับ ----------------
  function topBox() {
    const row = (r) => `<tr class="${r.me ? "me" : ""}"><td>${int(r.n)}<td>${esc(r.name)}${r.me ? " (คุณ)" : ""}<td>${num(r.w)}<td>${num(r.l)}<td>${num(r.d)}</tr>`;
    return `<div class="panel mid" style="width:640px">${head("อันดับนักหมากรุก", "notop")}<div class="body">${top.list.length ? `<table><tr><th>อันดับ<th>ชื่อ<th>ชนะ<th>แพ้<th>เสมอ</tr>${top.list.map(row).join("")}${top.me ? `<tr><td colspan="5">...</td></tr>${row(top.me)}` : ""}</table>` : `<div class="card" style="text-align:center">ยังไม่มีใครเล่นจบเกม</div>`}
      <div class="mu" style="margin-top:10px">นับคู่เดิมวันละครั้งเดียว เกมที่หลุดเกินเวลาไม่นับ</div></div></div>`;
  }

  // ---------------- ตั้งเกม / รับคำท้า ----------------
  function setupBox() {
    const s = setup, bad = pick.mode === "bet" && (s.noBet || (pick.n < 1 || pick.n > s.betMax ? `วางได้ 1 ถึง ${num(s.betMax)}` : pick.n > s.money ? `${esc(s.coin)}ไม่พอ` : ""));
    const quick = [...new Set([50, 100, 500].filter((n) => n < s.betMax).concat(s.betMax))].slice(0, 4);
    return `<div class="panel mid" style="width:600px">${head("หมากรุกพ่อมด", "close", `มี ${num(s.money)} ${esc(s.coin)}`)}<div class="body">
      ${s.kit ? `<div class="mu">นั่งลงตรงนี้เลย กระดานอยู่ข้างหน้า เพื่อนกด Alt ที่กระดานเพื่อเล่นด้วย</div>` : ""}<div class="lb">เล่นแบบไหน</div><div class="row" style="align-items:stretch">${btn("mode", `<b>เล่นเฉยๆ</b><span>เล่นสนุก ไม่มีเงิน</span>`, `opt ${pick.mode === "free" ? "gold" : ""}`, `data-v="free"`)}${btn("mode", `<b>เดิมพัน</b><span>${s.noBet ? esc(s.noBet) : "ผู้ชนะได้เงินทั้งกอง"}</span>`, `opt ${pick.mode === "bet" ? "gold" : ""}`, `data-v="bet" ${s.noBet ? "disabled" : ""}`)}${(s.bots || []).length ? btn("mode", "<b>เล่นกับบอท</b><span>เริ่มได้เลย ไม่มีเงิน ไม่นับอันดับ</span>", `opt ${pick.mode === "bot" ? "gold" : ""}`, `data-v="bot"`) : ""}</div>
      ${pick.mode === "bot" ? `<div class="lb">ระดับบอท</div><div class="row">${s.bots.map(([k, n]) => btn("lv", esc(n), k === pick.lv ? "gold" : "", `data-v="${esc(k)}"`)).join("")}</div>` : ""}
      ${pick.mode === "bet" ? `<div class="lb">วางเงินคนละ (สูงสุด ${num(s.betMax)} ${esc(s.coin)})</div><div class="row">${btn("add", "−10", "fix", `data-v="-10"`)}<input id="n" inputmode="numeric" maxlength="9" value="${pick.n}">${btn("add", "+10", "fix", `data-v="10"`)}${quick.map((n) => btn("bet", num(n), "", `data-v="${n}"`)).join("")}</div>` : ""}
      <div class="lb">เวลาต่อคน</div><div class="row">${s.mins.map((m) => btn("mins", `${int(m)} นาที`, m === pick.mins ? "gold" : "", `data-v="${int(m)}"`)).join("")}</div>
      <div class="mu bad-t" id="bad" style="min-height:20px;margin-top:8px">${bad || ""}</div>
      <div class="row" style="margin-top:6px">${btn("top", "อันดับ", "fix")}${btn("help", "วิธีเดินหมาก", "fix", `data-v="p"`)}${btn("open", pick.mode === "bot" ? "เริ่มเล่นกับบอท" : s.kit ? "กางกระดาน รอเพื่อน" : "เปิดโต๊ะ รอคู่แข่ง", "gold", `id="go" ${bad ? "disabled" : ""}`)}</div></div></div>`;
  }
  function dareBox() {
    const d = dare, c = esc(d.coin);
    return `<div class="panel mid" style="width:560px">${head(d.bet ? "คำท้าเดิมพัน" : "คำท้า", "close", `มี ${num(d.money)} ${c}`)}<div class="body">
      <div class="who" style="margin:6px 0 12px"><span class="pc b">♚</span><div><b>${esc(d.name)}</b><span class="mu">รออยู่ที่โต๊ะ</span></div></div>
      <div class="st"><div class="card"><b>${num(d.w)}</b>ชนะ</div><div class="card"><b>${num(d.l)}</b>แพ้</div><div class="card"><b>${num(d.d)}</b>เสมอ</div><div class="card"><b class="${d.drop ? "bad-t" : ""}">${num(d.drop)}</b>หลุดกลางเกม</div></div>
      <div class="card" style="margin-top:12px;line-height:1.7">${d.bet ? `วางเงินคนละ <span class="g">${num(d.bet)} ${c}</span> ผู้ชนะได้ <span class="g">${num(d.bet * 2)} ${c}</span>` : "เล่นเฉยๆ ไม่ต้องวางเงิน"}<br>เวลาคนละ <span class="g">${int(d.mins)} นาที</span> สุ่มว่าใครได้หมากขาว<br><span class="mu">${d.bet ? "เสมอหรือหลุดเกินเวลาคืนเงินทั้งคู่ " : ""}ลุกจากโต๊ะเองนับว่าแพ้</span></div>
      <div class="mu bad-t" style="min-height:20px;margin-top:6px">${esc(d.no)}</div>
      <div class="row" style="margin-top:4px">${btn("decline", "ไม่รับ", "bad")}${btn("accept", d.bet ? `รับคำท้า วาง ${num(d.bet)} ${c}` : "รับคำท้า", "gold", `style="flex:2" ${d.no ? "disabled" : ""}`)}</div></div></div>`;
  }

  // ---------------- ตอนเล่น ----------------
  const clock = (c) => Math.max(0, G.clock[c] - (G.run && G.turn === c ? Date.now() - at : 0));
  const myTurn = () => G.side && G.phase === "play" && !G.away && G.turn === G.side;
  const asking = () => ask && G.phase === "play" && !G.away;
  /** หน้า Esc: ซ่อนจอเล่นทั้งหมด เหลือกล่องเดียว เกมยังเดินต่อ */
  const askNote = () => `<div class="panel note mid-n"><b>ยอมแพ้จริงไหม</b><span class="mu">${G.bet ? `อีกฝั่งได้ ${num(G.bet * 2)} ${esc(G.coin)}` : "นับว่าแพ้เกมนี้"}<br>เกมยังเดินอยู่ เวลาคิดของคุณยังนับต่อ</span><div class="row" style="margin-top:12px">${btn("noask", "เล่นต่อ")}${btn("resign", "ยอมแพ้", "bad")}</div></div>`;
  function hud() {
    if (asking()) return askNote();
    const near = G.side || (flip ? "b" : "w"), far = near === "w" ? "b" : "w", on = G.phase === "play";
    const tag = (c) => `<div class="panel hs ${on && G.turn === c ? "turn" : ""}"><span class="pc ${c}">♚</span><b>${esc(G.names[c])}</b><span class="time" data-c="${c}">${mmss(clock(c))}</span></div>`;
    const strip = `<div class="panel hs auto"><span>${G.bet ? `เดิมพัน <b class="g">${num(G.bet * 2)} ${esc(G.coin)}</b>` : G.bot ? "เล่นกับบอท" : "เล่นเฉยๆ"}</span>${G.watchers ? `<span class="mu">คนดู ${int(G.watchers)}</span>` : ""}</div>`;
    const btns = !G.side ? btn("flip", "สลับฝั่งดู") + btn("leave", "เลิกดู") : on ? btn("help", "วิธีเดิน", "", `data-v="p"`) + (G.floor ? btn("pose", "เปลี่ยนท่า") : "") + btn("draw", G.offer === "me" ? "ขอเสมอแล้ว" : "ขอเสมอ", "", G.offer ? "disabled" : "") + btn("ask", "ยอมแพ้", "bad") : "";
    let n = "";
    if (on && G.away) n = `<div class="panel note"><div class="who"><div><b>${G.away.me ? "กำลังกลับไปนั่ง" : `รอ ${esc(G.away.name)} กลับเข้ามา`}</b><span class="mu">ถ้าไม่กลับ จบเกม${G.bet ? "และคืนเงินทั้งคู่" : " ไม่นับผล"}</span></div><span class="time" data-away>${mmss(G.away.left - (Date.now() - at))}</span></div></div>`;
    else if (promo) n = `<div class="panel note"><b style="margin-bottom:8px">เลื่อนขั้นเบี้ยเป็นตัวไหน</b><div class="row">${[["q", "ควีน"], ["r", "เรือ"], ["b", "บิชอป"], ["n", "ม้า"]].map(([k, t]) => btn("promo", `<span class="sym">${SYM[k]}</span>${t}`, k === "q" ? "gold" : "", `data-v="${k}"`)).join("")}</div></div>`;
    else if (G.offer === "them") n = `<div class="panel note"><div class="row"><div style="flex:2"><b>${esc(G.names[far])} ขอเสมอ</b><br><span class="mu">${G.bet ? "ถ้ารับ คืนเงินทั้งคู่" : "ถ้ารับ จบเกมเสมอกัน"}</span></div>${btn("no", "เล่นต่อ")}${btn("yes", "รับเสมอ", "gold")}</div></div>`;
    const check = on && G.check >= 0 ? `<div class="panel note up"><b class="bad-t">${G.side && G.turn === G.side ? "รุก! คิงของคุณโดนโจมตี" : "รุก!"}</b></div>` : "";
    return `<div class="bar top">${tag(far)}${strip}</div>${check}${flat ? flatBoard(near) : ""}<div class="bar bot">${tag(near)}${btns ? `<div class="panel hs auto" style="gap:5px;padding:5px">${btns}</div>` : ""}</div>` + n;
  }
  /** กระดานบนจอ: ใช้ตอนกล้องของเกมไม่ก้มมองกระดานจริง */
  function flatBoard(near) {
    const on = new Map(hi.map((m) => [m.sq, m.k]));
    return `<div class="flat">${Array.from({ length: 64 }, (_, i) => { const sq = near === "w" ? (7 - (i >> 3)) * 8 + (i & 7) : (i >> 3) * 8 + 7 - (i & 7), p = G.board[sq], k = on.get(sq); return `<i data-sq="${sq}" class="${((sq >> 3) + sq) % 2 ? "" : "dk"} ${p === "." ? "" : p < "a" ? "w" : "b"}">${k ? `<u class="${esc(k)}"></u>` : ""}${p === "." ? "" : `<s>${SYM[p.toLowerCase()]}</s>`}</i>`; }).join("")}</div>`;
  }
  const WHY = { mate: "รุกฆาต", resign: "ยอมแพ้", left: "ลุกจากโต๊ะ", time: "หมดเวลา", timebare: "หมดเวลา แต่อีกฝั่งเหลือแค่คิง", stalemate: "อับ เดินต่อไม่ได้", material: "หมากเหลือไม่พอรุกฆาต", repeat: "ตำแหน่งซ้ำ 3 ครั้ง", fifty: "50 ตาไม่มีการกินหรือเดินเบี้ย", agree: "ตกลงเสมอกัน", drop: "เกมนี้ไม่นับผล" };
  function overBox() {
    const o = G.over, lose = o.win && (o.win === "w" ? "b" : "w");
    const title = o.why === "drop" ? "จบเกม" : !o.win ? "เสมอ" : o.you === "win" ? "คุณชนะ" : o.you === "lose" ? "คุณแพ้" : `${esc(G.names[o.win])} ชนะ`;
    const sub = o.why === "mate" ? `รุกฆาต คิงของ ${esc(G.names[lose])} ล้มแล้ว` : ["resign", "left", "time"].includes(o.why) ? `${esc(G.names[lose])} ${WHY[o.why]}` : WHY[o.why] || "";
    const money = o.you && o.gain ? `<div class="card"><span class="mu">${o.you === "win" ? "ได้เงินเดิมพันทั้งกอง" : "คืนเงินเดิมพัน"}</span><div class="g" style="font-size:32px;line-height:1.3">${num(o.gain)} ${esc(G.coin)}</div></div>` : "";
    return `<div class="panel mid" style="width:540px;text-align:center"><header style="justify-content:center"><h1 style="font-size:34px!important">${title}</h1></header><div class="body">
      <div style="font-size:17px;margin:4px 0 12px">${sub}</div>${money}
      <div class="st three" style="margin-top:12px"><div class="card"><b>${num(Math.ceil(o.plies / 2))}</b>จำนวนตา</div><div class="card"><b>${mmss(o.ms)}</b>เวลาที่เล่น</div><div class="card"><b>${o.rank ? `#${int(o.rank)}` : "-"}</b>${G.side ? "อันดับของคุณ" : "อันดับ"}</div></div>
      <div class="row" style="margin-top:16px">${btn("leave", G.side ? "ลุกจากโต๊ะ" : "เลิกดู")}${G.side ? btn("top", "อันดับ", "fix") + btn("rematch", o.asked ? "รออีกฝั่งกด" : o.other ? "อีกฝั่งชวนเล่นอีกตา" : "เล่นอีกตา สลับสี", "gold", `style="flex:2" ${!o.can || o.asked ? "disabled" : ""}`) : ""}</div>
      ${G.side ? `<div class="mu" style="margin-top:8px">${o.can ? `${G.bet ? `เดิมพันเท่าเดิม ${num(G.bet)} ${esc(G.coin)} ` : ""}${G.bot ? "เล่นกับบอทไม่นับสถิติและอันดับ" : "เริ่มเมื่อกดทั้งคู่"}` : "คู่แข่งลุกไปแล้ว"}</div>` : ""}</div></div>`;
  }
  let flip = false, flat = false, hi = [];
  function render() {
    $("hud").innerHTML = G ? hud() : "";
    $("win").innerHTML = help ? helpBox() : top ? topBox() : G ? (G.over && G.phase === "over" && !late ? overBox() : "") : dare ? dareBox() : setup ? setupBox() : "";
  }
  // หน้าผลขึ้นหลังคิงล้มนิดนึง จะได้เห็นบนกระดาน
  let late = 0;

  // ---------------- จากเกม ----------------
  const hear = (n, fn) => addEventListener(`c:${n}`, (e) => { let d = e.detail; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } } fn(d || {}); });
  hear("setup", (d) => { setup = d; dare = null; if ((d.noBet && pick.mode === "bet") || (!(d.bots || []).length && pick.mode === "bot")) pick.mode = "free"; pick.n = Math.min(pick.n, d.betMax); if (!d.mins.includes(pick.mins)) pick.mins = d.mins[0]; render(); });
  hear("challenge", (d) => { dare = d; setup = null; render(); });
  hear("top", (d) => { top = d; render(); });
  hear("state", (d) => {
    const old = G, fresh = !old || old.gid !== d.gid; G = d; at = Date.now(); setup = dare = null;
    if (fresh) { help = ""; top = null; ask = false; promo = null; flip = false; clearTimeout(late); late = 0; }
    if (d.phase !== "play") { ask = false; promo = null; }
    if (d.phase === "over" && old && !fresh && old.phase === "play") { help = ""; clearTimeout(late); late = setTimeout(() => { late = 0; render(); }, 1600); }
    render();
  });
  hear("promo", (d) => { promo = d; ask = false; render(); });
  hear("nopromo", () => { promo = null; render(); });
  hear("marks", (d) => { flat = !!d.flat; hi = Array.isArray(d.list) ? d.list : []; render(); });
  let toastT = 0;
  hear("msg", (d) => { $("toast").textContent = d.msg; $("toast").className = d.ok ? "on" : "on no"; clearTimeout(toastT); toastT = setTimeout(() => { $("toast").className = ""; }, 3500); });
  setInterval(() => { if (!G) return; for (const el of document.querySelectorAll("[data-c]")) { const ms = clock(el.dataset.c); el.textContent = mmss(ms); el.classList.toggle("low", ms < 30000); } const a = document.querySelector("[data-away]"); if (a && G.away) a.textContent = mmss(G.away.left - (Date.now() - at)); }, 200);

  // ---------------- ปุ่ม ----------------
  const once = () => { const t = Date.now(); if (t - sent < 700) return false; sent = t; return true; };   // กันกดซ้ำ
  const DO = {
    close: () => send("close"), decline: () => send("decline", { id: dare.id }),
    mode: (v) => { pick.mode = v; }, lv: (v) => { pick.lv = v; }, mins: (v) => { pick.mins = Number(v); }, bet: (v) => { pick.n = Number(v); }, add: (v) => { pick.n = Math.min(setup.betMax, Math.max(1, pick.n + Number(v))); },
    open: () => { if (once()) send("open", { id: setup.id, bet: pick.mode === "bet" ? pick.n : 0, mins: pick.mins, bot: pick.mode === "bot" ? pick.lv : null }); }, accept: () => { if (once()) send("accept", { id: dare.id, bet: dare.bet, mins: dare.mins }); },
    top: () => send("top"), notop: () => { top = null; }, help: (v) => { help = v; }, nohelp: () => { help = ""; },
    draw: () => send("draw"), yes: () => send("answer", { ok: true }), no: () => send("answer", { ok: false }), ask: () => { ask = true; }, noask: () => { ask = false; }, resign: () => { ask = false; send("resign", { gid: G.gid }); },
    promo: (v) => { promo = null; send("promo", { p: v }); }, rematch: () => { if (once()) send("rematch"); }, leave: () => { if (once()) send("leave"); }, flip: () => { flip = !flip; send("flip"); }, pose: () => { if (once()) send("pose"); },
  };
  addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]"); if (b) { if (!b.disabled && Object.hasOwn(DO, b.dataset.a)) { DO[b.dataset.a](b.dataset.v); render(); } return; }
    if (!G || !myTurn() || promo || help || top || asking() || e.target.closest(".panel")) return;
    if (flat) { const q = e.target.closest("[data-sq]"); if (q) send("pick", { sq: Number(q.dataset.sq) }); return; }
    send("click", { x: e.clientX / innerWidth, y: e.clientY / innerHeight });
  });
  addEventListener("input", (e) => {
    if (e.target.id !== "n") return;
    const v = e.target.value.replace(/\D/g, ""); if (v !== e.target.value) e.target.value = v;
    pick.n = Number(v) || 0; const s = setup, bad = pick.n < 1 || pick.n > s.betMax ? `วางได้ 1 ถึง ${num(s.betMax)}` : pick.n > s.money ? `${s.coin}ไม่พอ` : "";
    $("bad").textContent = bad; $("go").disabled = !!bad;   // ไม่วาดใหม่ทั้งหน้า ช่องพิมพ์จะได้ไม่หลุด
  });
  addEventListener("contextmenu", (e) => { e.preventDefault(); if (G) { promo = null; send("clear"); render(); } });
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (help) help = ""; else if (top) top = null; else if (promo) { promo = null; send("clear"); } else if (G) { if (!G.side || G.phase === "over") { if (once()) send("leave"); } else if (!G.away) ask = !ask; } else send("close");
    render();
  });
  send("ready");
})();
