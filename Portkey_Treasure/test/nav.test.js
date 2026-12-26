// จำลองผู้เล่นเดินตามรอยเท้าไปหาหีบ ผ่านกำแพง ตึก ซอกตัน · รัน: node Portkey_Treasure/test/nav.test.js
// กำแพง = [จุด, จุด, สูง (ซม.)] · thruPrint = จำนวนครั้งที่รอยเท้าข้ามกำแพงสูง (ต้องเป็น 0)
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8").replace("  const navNow = () => nav;","  const navNow = () => nav; globalThis.__T = () => trail;");
const cross=(a,b,c,d)=>{const r={x:b.x-a.x,y:b.y-a.y},s={x:d.x-c.x,y:d.y-c.y},k=r.x*s.y-r.y*s.x;if(!k)return null;const t=((c.x-a.x)*s.y-(c.y-a.y)*s.x)/k,u=((c.x-a.x)*r.y-(c.y-a.y)*r.x)/k;return t>=0&&t<=1&&u>=0&&u<=1?t:null};
function run(o){const W=o.walls||[],G=o.ground||(()=>0),v=o.v||550,on={},iv=[],to=[],err=[],ck={t:1e6};let toast="";const pos={x:0,y:0,z:G(0,0)+95};
const ctx={JSON,Math,Number,String,Object,Array,Date:{now:()=>ck.t},console:{log(){},warn:(...a)=>err.push(a.join(" "))},setInterval:f=>iv.push(f),setTimeout:f=>to.push(f),clearTimeout(){},Events:{on:(n,f)=>(on[n]=on[n]||[]).push(f),emit(){},emitServer(){}},Web:{createView:()=>1,on:(i,n,f)=>f(),emit:(i,n,d)=>{if(n==="tr:toast")toast=d.msg},getScreenSize:()=>({width:1920,height:1080})},Key:{bind(){}},Game:{setKeySwallowed(){}},Camera:{capture:()=>({position:{x:pos.x-300,y:pos.y,z:pos.z+100},rotation:{yaw:0,pitch:0},lens:{fov:90}})},
World:{lineTrace:(a,b)=>{if(a.x===b.x&&a.y===b.y){const z=G(a.x,a.y);return z<=a.z&&z>=b.z?{location:{x:a.x,y:a.y,z}}:null}let m=null;for(const w of W){const t=cross(a,b,w[0],w[1]);if(t!==null&&a.z+(b.z-a.z)*t<(w[2]||1000)&&(m===null||t<m))m=t}
 if(m===null)for(let i=1;i<12;i++){const t=i/12,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;if(G(x,y)>a.z+(b.z-a.z)*t){m=t;break}}
 return m===null?null:{distance:Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)*m,location:{x:a.x+(b.x-a.x)*m,y:a.y+(b.y-a.y)*m,z:0}}}},
LocalPlayer:{getPosition:()=>pos,...(o.nav?{_navPath:(x,y,z)=>o.nav({...pos},{x,y,z})}:{})}};
vm.createContext(ctx);vm.runInContext(SRC,ctx);to[0]();const s=(n,d)=>on[n].forEach(f=>f(JSON.stringify(d)));
s("pktr:state",{hunt:{phase:"hunt",type:o.type||"normal"}});const g=o.goal;let press=0,through=0,walked=0,thruPrint=0;const seen=new Set();
for(let k=0;k<(o.max||120)*30;k++){ck.t+=33;const d=Math.hypot(g.x-pos.x,g.y-pos.y);if(d<300)return{ok:true,sec:k/30|0,press,ratio:+(walked/Math.hypot(g.x,g.y)).toFixed(2),thruPrint,toast,err:err.length};
if(!ctx.__T()){press++;s("pktr:compass",{ms:6000,goal:{...g,z:g.z||95}});}
s("pktr:nav",{mode:"point",b:0});iv.forEach(f=>f());const T=ctx.__T();if(!T||!T.walk)continue;
const L=T.prints.filter(p=>p.run===T.walk.run).sort((a,b)=>a.i-b.i);for(let i=1;i<L.length;i++){const id=L[i].run+"|"+press+"|"+L[i].i;if(seen.has(id))continue;seen.add(id);if(L[i].i-L[i-1].i===1&&W.some(w=>(w[2]||1000)>200&&cross(L[i-1],L[i],w[0],w[1])!==null))thruPrint++}
const n=L.find(p=>p.i>T.walk.passed&&Math.hypot(p.x-pos.x,p.y-pos.y)>90)||null;if(!n)continue;
const dd=Math.hypot(n.x-pos.x,n.y-pos.y),m=Math.min(dd,v*.033),q={x:pos.x+(n.x-pos.x)/dd*m,y:pos.y+(n.y-pos.y)/dd*m};const bad=(q)=>W.some(w=>cross(pos,q,w[0],w[1])!==null);if(bad(q)){through++;const ax={x:q.x,y:pos.y},ay={x:pos.x,y:q.y};const c=[ax,ay].find(z=>!bad(z)&&Math.hypot(z.x-pos.x,z.y-pos.y)>.5);if(!c)continue;q.x=c.x;q.y=c.y}
if(o.log&&k%20===0)console.log(k/30|0,Math.round(pos.x),Math.round(pos.y),'next',Math.round(n.x),Math.round(n.y),'i',n.i,'run',n.run);
walked+=m;pos.x=q.x;pos.y=q.y;pos.z=G(q.x,q.y)+95}
return{ok:false,left:Math.round(Math.hypot(g.x-pos.x,g.y-pos.y)/100)+"m",press,blocked:through,thruPrint,toast,err:err.length}}
const P=(x,y)=>({x,y}),seg=(a,b,c,d,h)=>[P(a,b),P(c,d),h],box=(x,y,w,h)=>[seg(x,y,x+w,y),seg(x+w,y,x+w,y+h),seg(x+w,y+h,x,y+h),seg(x,y+h,x,y)];

let bad = 0, count = 0;
const test = (name, r, good = r.ok && !r.thruPrint && !r.err) => { count++; if (!good) bad++; console.log(`  ${good ? "✓" : "✗"} ${name}${good ? "" : ` ${JSON.stringify(r)}`}`); };
console.log("Portkey_Treasure nav");
for (const type of ["normal", "rare"]) { let n = 0; for (const D of [2000, 30000]) for (let a = 0; a < 360; a += 45) { const r = run({ type, goal: P(D * Math.cos(a * Math.PI / 180), D * Math.sin(a * Math.PI / 180)) }); if (r.ok && r.ratio < 1.05) n++; } test(`ที่โล่ง ${type}: ถึงทุกทิศ ทางตรง`, { n }, n === 16); }
const W3 = (y0, y1, h) => [seg(3000, y0, 3000, y1, h)], room = (x, d) => [seg(x, -500, x, 500), seg(x, 500, x + 1200, 500), seg(x, -500, x + 1200, -500), ...(d ? [seg(x + 1200, -500, x + 1200, -d), seg(x + 1200, d, x + 1200, 500)] : [seg(x + 1200, -500, x + 1200, 500)])];
for (const v of [300, 550]) {
  const T = (n, goal, walls, o = {}) => test(`${n} (${v / 100} ม./วิ)`, run({ v, max: 90, goal, walls, ...o }));
  T("เนินเขา", P(8000, 0), [], { ground: (x, y) => 300 * Math.sin(x / 900) * Math.cos(y / 900) });
  T("กำแพง 10 ม.", P(6000, 0), W3(-500, 500)); T("กำแพง 40 ม.", P(6000, 0), W3(-2000, 2000)); T("กำแพง 40 ม. เยื้อง", P(6000, 0), W3(-500, 3500)); T("รั้วเตี้ย", P(6000, 0), W3(-1000, 1000, 150));
  T("ตึก", P(8000, 0), box(3000, -750, 2000, 1500)); T("ซอกตัน", P(8000, 0), [seg(4000, -600, 4000, 600), seg(2800, -600, 4000, -600), seg(2800, 600, 4000, 600)]);
  T("อยู่ในห้อง ประตูด้านหลัง", P(5000, 0), [seg(1000, -600, 1000, 600), seg(-1000, -600, 1000, -600), seg(-1000, 600, 1000, 600), seg(-1000, -600, -1000, -100), seg(-1000, 100, -1000, 600)]);
  T("หีบในห้อง ประตูอีกฝั่ง", P(6000, 0), room(5400, 100)); T("หีบในห้อง ประตูกว้าง 1.2 ม.", P(6000, 50), room(5400, 60));
}
// เมืองสุ่ม: ตึก 25 หลัง
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let town = 0, thru = 0;
for (let k = 0; k < 20; k++) { const walls = []; for (let i = 0; i < 25; i++) { const w = 400 + rnd() * 1200, d = 400 + rnd() * 1200, x = 500 + rnd() * 11000, y = -4000 + rnd() * 8000; if (x + w > 11600 && y < 400 && y + d > -400) continue; walls.push(...box(x, y, w, d)); } const r = run({ goal: P(12000, 0), walls, max: 90 }); if (r.ok) town++; else console.log(k, JSON.stringify(r)); thru += r.thruPrint; }
test("เมืองสุ่ม 20 แบบ", { town, thru }, town === 20 && thru === 0);
test("หีบชิดกำแพงด้านใน: ไม่พาทะลุจากหลังกำแพง", run({ goal: P(5460, 0), walls: room(5400, 100), max: 60 }));
test("หีบในมุมห้อง", run({ goal: P(5425, 475), walls: room(5400, 100), max: 60 }));
const shut = run({ goal: P(4000, 0), walls: room(3400, 0), max: 25 }); test("ห้องปิดสนิท: หยุดหน้ากำแพง ไม่ทะลุ และบอก", shut, !shut.ok && !shut.thruPrint && /สิ่งกีดขวาง/.test(shut.toast));
const up = run({ goal: { x: 3000, y: 0, z: 600 }, max: 20 }); test("หีบคนละชั้น หาบันไดไม่เจอ: บอก", up, /สิ่งกีดขวาง/.test(up.toast));
test("ทางของเกมไปไม่ถึงหีบ = หาทางเอง", run({ goal: P(8000, 0), max: 60, nav: (a) => ({ points: [{ ...a }, { x: a.x, y: a.y + 3000, z: 0 }] }) }));
console.log(`\n${count - bad}/${count} passed`); process.exit(bad ? 1 : 0);
