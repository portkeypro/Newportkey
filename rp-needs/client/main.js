// rp-needs v1.1.0 — ฝั่ง client: HUD หลอดอาหาร/น้ำ/พลังงาน ค้างบนจอ, รับค่าจากเซิร์ฟ, ปุ่ม H ซ่อน/แสดง
//
// ชื่อ API ฝั่ง client ของ ArcaneMP ยังยืนยันไม่ได้ ไฟล์นี้จึง "ลองหลายแบบ" แล้วใช้แบบแรกที่ใช้ได้
// และส่งรายงาน (probe) กลับไปที่เซิร์ฟ → ดูใน console เซิร์ฟ บรรทัด "[rp-needs] CLIENT PROBE"
// เมื่อรู้ชื่อที่ถูกแล้ว ค่อยตัดแบบอื่นทิ้ง

(function () {
  'use strict';
  const g = globalThis;
  const RESOURCE = 'rp-needs';
  const HUD_KEY = 'H';
  const report = { view: null, recv: [], send: null, errors: [] };

  function fnKeys(o) {
    try { return o ? Object.keys(o).concat(Object.getOwnPropertyNames(Object.getPrototypeOf(o) || {})).filter((k) => typeof o[k] === 'function') : []; }
    catch (_) { return []; }
  }
  function err(where, e) { report.errors.push(where + ': ' + (e && e.message ? e.message : String(e))); }

  // ---------- 1) สร้าง HUD ----------
  const URLS = [
    'resource://' + RESOURCE + '/ui/hud.html',
    'http://resource/' + RESOURCE + '/ui/hud.html',
    RESOURCE + '/ui/hud.html',
    'ui/hud.html'
  ];
  let view = null;

  function tryCreate() {
    const makers = [];
    for (const url of URLS) {
      if (typeof g.WebView === 'function') {
        makers.push(['new WebView(name,url,opts) ' + url, () => new g.WebView(RESOURCE + '-hud', url, { transparent: true, input: false })]);
        makers.push(['new WebView(url) ' + url, () => new g.WebView(url)]);
        makers.push(['new WebView({url}) ' + url, () => new g.WebView({ url, transparent: true, focus: false })]);
      }
      if (g.WebView && typeof g.WebView.create === 'function') makers.push(['WebView.create ' + url, () => g.WebView.create(url)]);
      if (g.WebViews && typeof g.WebViews.create === 'function') makers.push(['WebViews.create ' + url, () => g.WebViews.create(url)]);
      if (g.UI && typeof g.UI.createWebView === 'function') makers.push(['UI.createWebView ' + url, () => g.UI.createWebView(url)]);
      if (g.Ui && typeof g.Ui.createWebView === 'function') makers.push(['Ui.createWebView ' + url, () => g.Ui.createWebView(url)]);
      if (typeof g.createWebView === 'function') makers.push(['createWebView ' + url, () => g.createWebView(url)]);
    }
    for (const [label, make] of makers) {
      try {
        const v = make();
        if (v) { view = v; report.view = label; break; }
      } catch (e) { err(label, e); }
    }
    if (!view) report.view = 'NONE';
  }

  function callHud(fn, payload) {
    if (!view) return;
    const js = 'window.rpNeeds && window.rpNeeds.' + fn + '(' + JSON.stringify(payload) + ')';
    try {
      if (typeof view.execute === 'function') return view.execute(js);
      if (typeof view.executeJavaScript === 'function') return view.executeJavaScript(js);
      if (typeof view.eval === 'function') return view.eval(js);
      if (typeof view.call === 'function') return view.call('rpNeeds.' + fn, payload);
      if (typeof view.emit === 'function') return view.emit('rp-needs:' + fn, payload);
      if (typeof view.postMessage === 'function') return view.postMessage({ type: 'rp-needs:' + fn, data: payload });
    } catch (e) { err('callHud ' + fn, e); }
  }

  // ---------- 2) รับค่าจากเซิร์ฟ ----------
  function onServer(event, fn) {
    const E = g.Events;
    const tries = [
      ['Events.onServer', () => E.onServer(event, fn)],
      ['Events.onRemote', () => E.onRemote(event, fn)],
      ['Events.on', () => E.on(event, fn)]
    ];
    for (const [label, sub] of tries) {
      const name = label.split('.')[1];
      if (E && typeof E[name] === 'function') {
        try { sub(); report.recv.push(label); } catch (e) { err(label, e); }
      }
    }
  }

  // ---------- 3) ส่งรายงานกลับเซิร์ฟ ----------
  function toServer(event, data) {
    const E = g.Events;
    const tries = ['emitServer', 'emitRemote', 'callServer', 'emit'];
    for (const name of tries) {
      if (E && typeof E[name] === 'function') {
        try { E[name](event, data); report.send = 'Events.' + name; return; } catch (e) { err('Events.' + name, e); }
      }
    }
  }

  // ---------- เริ่มทำงาน ----------
  let visible = true;
  tryCreate();

  // v1.4.0: เซิร์ฟสั่งซ่อน HUD นี้ (มี HUD ตัวอื่นแสดงแทน เช่น sixski-hud)
  let hiddenByServer = false;
  onServer('rp-needs:hide', () => { hiddenByServer = true; callHud('setVisible', false); });

  // v1.5.0: ข้อความจากเซิร์ฟ → แจ้งเตือนบนจอ (แทนแชตที่อ่านภาษาไทยไม่ได้)
  onServer('rp-needs:notice', (...args) => {
    let d = args.find((a) => typeof a === 'string' || (a && typeof a === 'object' && 'msg' in a));
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = { msg: d }; } }
    const msg = d && d.msg ? String(d.msg) : '';
    if (!msg) return;
    try { if (g.Game && typeof g.Game.notify === 'function') g.Game.notify(msg); } catch (e) { err('notify', e); }
  });

  onServer('rp-needs:update', (...args) => {
    // ArcaneMP อาจส่ง (data) หรือ (player, data) — เลือก argument ที่เป็นค่าความต้องการ
    const payload = args.find((a) => typeof a === 'string' || (a && typeof a === 'object' && 'food' in a));
    if (payload === undefined) return;
    callHud('update', typeof payload === 'string' ? payload : JSON.stringify(payload));
  });

  if (g.Events && typeof g.Events.on === 'function') {
    try {
      g.Events.on('keyDown', (key) => {
        const k = typeof key === 'string' ? key.toUpperCase() : key && (key.key || key.code);
        if (k !== HUD_KEY && k !== 'KEYH' && k !== 72) return;
        if (hiddenByServer) return;
        visible = !visible;
        callHud('setVisible', visible);
      });
    } catch (e) { err('keyDown', e); }
  }

  // รายงานสิ่งที่เจอ
  report.globals = Object.keys(g).filter((k) => /web|view|ui|hud|cef|browser|event|net|remote/i.test(k)).slice(0, 40);
  report.eventsFns = fnKeys(g.Events).slice(0, 40);
  report.webViewFns = fnKeys(g.WebView).slice(0, 30);
  report.viewFns = fnKeys(view).slice(0, 30);
  const text = JSON.stringify(report);
  console.log('[rp-needs] CLIENT PROBE ' + text);
  toServer('rp-needs:probe', text);
})();
