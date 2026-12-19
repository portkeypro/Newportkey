// เสียงของชุดเสียง + ผลบนจอของชุดสถานะ (จอมัว / จอสั่น / ข้อความ)
function on(name, fn) { window.addEventListener(name, (e) => { let d = e.detail; if (typeof d === "string") { try { d = JSON.parse(d); } catch { /* ข้อความ */ } } fn(d || {}); }); }
const $ = (id) => document.getElementById(id);
let timers = [], audios = [];
const later = (sec, fn) => { const t = setTimeout(fn, Math.max(0, sec) * 1000); timers.push(t); };

on("fx:snd", (d) => {
  for (const it of d.items || []) {
    later(it.d || 0, () => {
      try {
        const a = new Audio(`sounds/${it.file}`);
        a.volume = Math.max(0, Math.min(1, (Number(it.vol) || 0) / 100));
        if (it.from > 0) a.currentTime = it.from;
        if (it.to > (it.from || 0)) { const stopAt = it.to; a.addEventListener("timeupdate", () => { if (a.currentTime >= stopAt) a.pause(); }); }
        audios.push(a);
        a.addEventListener("ended", () => { audios = audios.filter((x) => x !== a); });
        const p = a.play(); if (p && p.catch) p.catch(() => {});
      } catch { /* ไฟล์ไม่มี */ }
    });
  }
});

let hazeT = null, shakeT = null, msgT = null, edgeT = null;
on("fx:screen", (d) => {
  for (const it of d.items || []) {
    later(it.d || 0, () => {
      if (it.k === "blur") { $("haze").classList.add("on"); clearTimeout(hazeT); hazeT = setTimeout(() => $("haze").classList.remove("on"), (Number(it.v) || 2) * 1000); }
      if (it.k === "shake") { document.body.classList.add("shake"); $("edge").classList.add("on"); clearTimeout(shakeT); shakeT = setTimeout(() => { document.body.classList.remove("shake"); $("edge").classList.remove("on"); }, (Number(it.v) || 1) * 1000); }
      if (it.k === "hp") { $("edge").classList.add("on"); clearTimeout(edgeT); edgeT = setTimeout(() => $("edge").classList.remove("on"), 600); }
      if (it.k === "msg" && it.v) { $("msg").textContent = String(it.v); $("msg").classList.add("on"); clearTimeout(msgT); msgT = setTimeout(() => $("msg").classList.remove("on"), 3000); }
    });
  }
});
on("fx:stop", () => { timers.forEach(clearTimeout); timers = []; audios.forEach((a) => { try { a.pause(); } catch { /* ไม่เป็นไร */ } }); audios = []; });
if (typeof callEvent === "function") callEvent("fx:ready", null);
