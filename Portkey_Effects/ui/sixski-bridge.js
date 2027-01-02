// =====================================================================
// Portkey_Effects v3.0.0: เอาหน้าจัดชุด + คลังเสียง + คลังเอฟเฟกต์ ไปไว้ในหน้า กระเป๋า ของเมนู ADMIN (sixski-admin)
// ข้อมูลของหน้ามาจาก "effects" (ไม่มีเมนูของตัวเอง) · วาดและรับปุ่มผ่าน window.PKBagAdmin ของ Portkey_Bag 2.32.0+
// =====================================================================
(() => {
  const SX = window.SX; if (!SX || window.PKFx) return;
  const ID = "effects", V = "3.2.0";
  const ev = [];   // ตัวรับเหตุการณ์จากเซิร์ฟ
  const fx = window.PKFx = {
    X: null,
    act: (type, data) => SX.act(ID, type, data || {}),
    onEvent(fn) { ev.push(fn); },
    get A() { return window.PKBagAdmin || null; },
  };
  const fire = (name, data) => { for (const fn of ev) { try { fn(name, data); } catch (e) { console.error(e); } } };
  SX.registerPage(ID, {
    render: () => "",
    data(d) {
      fx.X = (d && d.ext) || null;
      // เหตุการณ์ที่ค้างตอนเมนูปิดอยู่ (เช่น บันทึกจากแผงปรับในเกม)
      for (const [name, data] of d && Array.isArray(d.events) ? d.events : []) fire(name, data);
      if (fx.A && SX.S.page === "bag") fx.A.render();
      return false;
    },
    event: fire,
  });
  const sc = document.createElement("script"); sc.src = `/Portkey_Effects/ui/admin-ext.js?v=${V}`; sc.onerror = () => SX.toast("โหลดหน้าชุดเอฟเฟกต์ไม่ได้ (admin-ext.js)", false); document.head.appendChild(sc);
})();
