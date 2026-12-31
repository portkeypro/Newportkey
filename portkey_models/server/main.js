// portkey_models v1.0.10 — ที่เก็บไฟล์โมเดล (paks) ไม่มีระบบอื่น
const VERSION = "1.0.10";
/** ให้ระบบอื่นเช็กว่าไฟล์โมเดลเป็นรุ่นไหน (เช่น /rosecheck ของ Portkey_Bag) */
Exports.register("api", { version: VERSION });
console.log(`[portkey_models] v${VERSION} ready`);
