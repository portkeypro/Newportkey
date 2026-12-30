// ค้นหาท่าและของ (หน้า /finder.html ของเว็บควบคุมเซิร์ฟ) · รายชื่อมาจาก /api/finder ต้องเข้าเว็บก่อน
"use strict";
// 4 บรรทัดนี้ต้องตรงกับ Portkey_Emote/server/main.js (_tests/web-control.test.js เช็กให้)
const POSE_LAYER = /_ADD|additive|FACE|Facial|Lipsync|Layered|_Aim_|_BL_|_Tr_/i;
const POSE_LATER = /Walk|Jog|Run|Sprint|Turn|Pace|Stairs|Strafe|Start_|Stop_|Jump|Fall|Land|Climb|Swim|Broom|Mount|Dodge|Cmbt|Combat|Hit|React|Knock|Death|Stagger/i;
const GUESS_B = [["sit", /\b(sit|sitting|seated|sat|chair|bench|sofa|couch)\b/], ["lie", /\b(lay|laying|lie|lying|sleep|sleeping|asleep|bed)\b/], ["crouch", /\b(crouch|crouching|kneel|kneeling|squat|sneak)\b/]];
const GUESS_OWN = /\b(prop|oprop|drink|drinking|sip|eat|eating|food|read|reading|book|write|writing|quill|sweep|sweeping|broom|mop|mug|cup|tea|goblet|bottle|potion|carry|carrying|holding|stir|cook|cooking|paint|painting|basket|bucket|tray|plate|newspaper|letter|parchment|map|knit|knitting|hammer|shovel|rake|water|watering|telescope|violin|flute|drum|guitar|lute|umbrella|lantern|cards|chess|knife|fork|spoon|bag|box)\b/;
const TH={"ดื่ม":"drink sip mug cup tea goblet","กิน":"eat food","อ่าน":"read book newspaper","เขียน":"write quill","กวาด":"sweep broom","นั่ง":"sit seated","นอน":"sleep lay lie bed","ยืน":"stand standing","คุย":"talk chat convers gossip","พูด":"talk speak speech","เต้น":"dance dancing","หัวเราะ":"laugh giggle","ร้องไห้":"cry sob weep","โกรธ":"angry anger mad","เศร้า":"sad","ดีใจ":"happy cheer celebrat","ปรบมือ":"clap applau","โบกมือ":"wave waving","ชี้":"point","สั่ง":"order command","เถียง":"argu","ทะเลาะ":"argu","คิด":"think ponder","พิง":"lean","ซื้อ":"shop buy browse","ขาย":"vendor sell","ทำอาหาร":"cook stir","ปรุงยา":"potion brew stir","ต้นไม้":"plant herb garden","ดนตรี":"music violin flute drum guitar lute","ร้องเพลง":"sing","มองหา":"look search","กอด":"hug","โค้ง":"bow curtsy","คุกเข่า":"kneel","ย่อ":"crouch squat","กลัว":"scare fear afraid","ตกใจ":"shock surpris startl","หาว":"yawn","หนาว":"cold shiver","ทำความสะอาด":"clean wipe scrub","ซ่อม":"repair fix hammer","ถือ":"hold carry","รอ":"wait idle","เล่น":"play","วาด":"paint draw","ไม้กายสิทธิ์":"wand","ส่องไฟ":"lumos"};
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const ls=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch{return null}};
const keys=Object.keys(TH).sort((a,b)=>b.length-a.length);
const GR=[[["0","ท่าที่เล่นได้ปกติ"],["1","ท่าเดิน วิ่ง ต่อสู้"],["2","ท่าซ้อนและท่าที่ใช้ไม่ได้"],["","ทุกท่า"]],[["1","น่าจะถือได้"],["0","ของใหญ่และฉาก"],["","ทุกชิ้น"]]];
const BN={sit:'นั่ง',lie:'นอน',crouch:'ย่อ'};
const D=[null,null],st=[{cat:'',grp:'0',body:'',own:''},{cat:'',grp:'1',body:'',own:''}];
let tab=0,hits=[],shown=100,pick=ls('pf-pick')||[],tm;
const full=r=>'/Game/'+r[0]+'/'+r[1]+'.'+r[1];
const words=n=>n.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g,'$1 $2').replace(/([A-Za-z])(\d)/g,'$1 $2').replace(/[_\W]+/g,' ').toLowerCase();
const thai=/[\u0e00-\u0e7f]/;
// คำไทย: ตรงกับชื่อ/หมวดไทย หรือคำอังกฤษที่แปลไว้ (ต้องขึ้นต้นคำ)
function terms(q){
  const out=[];
  for(const w of q.toLowerCase().trim().split(/\s+/).filter(Boolean)){
    if(!thai.test(w)||tab){out.push([w,[]]);continue}
    let rest=w,got=[];
    for(const k of keys)if(rest.includes(k)){got.push(k);rest=rest.replace(k,' ')}
    if(got.length)got.forEach(k=>out.push([k,TH[k].split(' '),w]));else out.push([w,[]]);
  }
  return out;
}
const hit=(r,t)=>t.every(([w,en,whole])=>r.h.includes(w)||(whole&&r.h.includes(whole))||en.some(e=>r.w.includes(' '+e)));
function run(){
  const d=D[tab];if(!d)return;
  const s=st[tab],raw=$('q').value.trim(),m=raw.match(/^\/Game\/(.+)\/([^/.]+)/i);
  if(m)hits=d.filter(r=>(r[0]+'/'+r[1]).toLowerCase()===(m[1]+'/'+m[2]).toLowerCase());
  else{const t=terms(raw);const ok=r=>(!s.cat||r[2]===s.cat)&&(s.grp===''||String(tab?r[5]:r[6])===s.grp)&&(tab||((!s.body||(s.body==='-'?!r[4]:r[4]===s.body))&&(s.own===''||String(r[5])===s.own)));hits=d.filter(r=>ok(r)&&hit(r,t));if(!hits.length&&raw&&thai.test(raw))hits=d.filter(r=>ok(r)&&r[2].includes(raw))}
  shown=100;draw();
}
function row(r){
  const p=full(r),on=pick.includes(p),tags=tab?[r[2],r.sure?(r[5]?'ถือได้':'ถือไม่ได้'):''].filter(Boolean):[r[2],BN[r[4]],r.sure?(r[5]?'มีของ':'มือเปล่า'):r[5]?'น่าจะมีของ':''].filter((x,i,a)=>x&&a.indexOf(x)===i);
  return `<li><div><b>${r[3]?esc(r[3])+' <span>'+esc(r[1])+'</span>':esc(r[1])}</b><small>${esc(tags.join(', '))}</small><small>${esc(r[0])}</small></div><div class="b"><button data-c="${esc(p)}">ก๊อปพาธ</button><button data-k="${esc(p)}" aria-pressed="${on}">${on?'หยิบแล้ว':'หยิบ'}</button></div></li>`;
}
function draw(){
  $('list').innerHTML=hits.slice(0,shown).map(row).join('');
  $('n').textContent=hits.length?`พบ ${hits.length.toLocaleString()} ${tab?'ชิ้น':'ท่า'}`:'ไม่พบ ลองคำอื่น หรือเปลี่ยนตัวกรองเป็น "'+GR[tab].at(-1)[1]+'"';
  $('more').hidden=hits.length<=shown;
}
function filters(){
  const s=st[tab],d=D[tab]||[],c=[...new Set(d.map(r=>r[2]))];
  $('cat').innerHTML='<option value="">ทุกหมวด</option>'+c.map(x=>`<option>${esc(x)}</option>`).join('');
  $('grp').innerHTML=GR[tab].map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
  for(const k in s)$(k).value=s[k];
  $('body').hidden=$('own').hidden=!!tab;
  [0,1].forEach(i=>$('t'+i).setAttribute('aria-selected',i===tab));
}
async function get(k){
  const res=await fetch('/api/finder?'+k,{headers:{'X-Pk':'1'}});
  if(res.status===401||res.status===403)throw 'login';
  if(!res.ok)throw 0;
  return res.text();
}
const cut=p=>{const i=p.lastIndexOf('/'),n=p.slice(i+1),[a,b]=n.split('.');return[p.slice(6,i),a===b?a:n]};
const json=t=>{try{return JSON.parse(t)||{}}catch{return{}}};   // ไฟล์กำลังถูกเขียนอยู่ = ใช้แค่รายชื่อเดิม
// แถว: [โฟลเดอร์, ชื่อ, หมวด, ชื่อไทย, ท่าตัว (ของ: คำไทย), มีของ 1/0 (ของ: ถือได้ 1/0), กลุ่ม] · r.sure = คนยืนยันแล้ว
async function load(i){
  if(D[i])return;
  const [tsv,lib,notes,...more]=await Promise.all((i?['props','library','propnotes']:['anims','library','posenotes','posebook','emotes']).map(get));
  const N=json(notes),names={},d=[];
  if(!i)for(const x of json(more[1]).list||[])names[x.path]=x.name;
  for(const x of json(lib)[i?'props':'anims']||[])names[x.path]=x.name;
  const book=i?{}:json(more[0]).poses||{};
  for(const l of tsv.split('\n')){
    if(!l||l[0]==='#')continue;
    const [c,p0,hold,thai]=l.split('\t');if(!p0)continue;const p=p0.trim(),[dir,n]=cut(p),note=N[p]||{};let r;
    if(i){r=[dir,n,c.replace(/^\S+ /,''),note.name||names[p]||'',thai||'',note.v?+(note.v==='ok'):+hold];r.sure=!!note.v}
    else{
      const w=words(n),g=GUESS_B.find(([,x])=>x.test(w)),b=note.b||(book[p]||{}).b||(g?g[0]:c==='นั่ง'?'sit':c==='นอน'?'lie':'');
      const own=note.own===undefined?GUESS_OWN.test(w)||c==='ดื่ม'||c==='กิน':note.own,bad=note.v?note.v==='bad':!!(book[p]||{}).bad;
      r=[dir,n,c,note.name||names[p]||'',BN[b]?b:'',+own,POSE_LAYER.test(n)||bad?2:POSE_LATER.test(n)?1:0];r.sure=note.own!==undefined;
    }
    r.w=' '+words(n);r.h=(n+' '+r.w+' '+(i?r[4]:r[2])+' '+r[3]).toLowerCase();d.push(r);
  }
  d.sort((a,b)=>(i?b[5]-a[5]:a[6]-b[6])||(!a[3]-!b[3]));
  D[i]=d;
}
async function go(i){
  tab=i;filters();
  if(!D[i]){$('list').innerHTML='';$('more').hidden=true;$('n').textContent='กำลังโหลดรายชื่อ'}
  try{await load(i);if(tab===i){filters();run()}}catch(e){if(tab!==i)return;$('n').textContent=e==='login'?'ต้องเข้าเว็บควบคุมเซิร์ฟก่อน ':'โหลดรายชื่อไม่สำเร็จ ลองเปิดหน้านี้ใหม่';if(e==='login')$('n').insertAdjacentHTML('beforeend','<a href="/">ไปหน้าเข้าเว็บ</a>')}
}
function tray(){
  ls('pf-pick',pick);$('tray').hidden=!pick.length;$('tn').textContent=`หยิบไว้ ${pick.length} รายการ`;
  $('tl').innerHTML=pick.map(p=>`<li>${esc(p.split('/').pop().split('.')[0])}<button data-x="${esc(p)}">เอาออก</button></li>`).join('');
  $('box').value=pick.join('\n');
}
async function copy(t,b){
  const old=b.dataset.t||(b.dataset.t=b.textContent);
  try{await navigator.clipboard.writeText(t);b.textContent='ก๊อปแล้ว'}
  catch{b.textContent='ก๊อปไม่ได้';if(b.id!=='ca'&&!pick.includes(t)){pick.push(t);tray();draw()}$('box').hidden=false;$('box').focus();$('box').select()}
  setTimeout(()=>b.textContent=old,1400);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.c)copy(d.c,b);
  else if(d.k){const i=pick.indexOf(d.k),on=i<0;on?pick.push(d.k):pick.splice(i,1);b.setAttribute('aria-pressed',on);b.textContent=on?'หยิบแล้ว':'หยิบ';tray()}
  else if(d.x){pick=pick.filter(p=>p!==d.x);tray();draw()}
  else if(b.id==='ca')copy(pick.join('\n'),b);
  else if(b.id==='ce'){pick=[];tray();draw()}
  else if(b.id==='sh'){const h=$('tl').hidden=!$('tl').hidden;$('box').hidden=true;b.setAttribute('aria-expanded',!h);b.textContent=h?'ดูรายการ':'ซ่อนรายการ'}
  else if(b.id==='more'){shown+=100;draw()}
  else if(b.id==='clr'){st[tab]={cat:'',grp:tab?'1':'0',body:'',own:''};$('q').value='';filters();run()}
  else if(b.id==='t0'||b.id==='t1'){location.hash=b.id==='t1'?'props':'poses'}
});
for(const k of['cat','grp','body','own'])$(k).addEventListener('change',e=>{st[tab][k]=e.target.value;run()});
$('q').addEventListener('input',()=>{clearTimeout(tm);tm=setTimeout(run,150)});
const route=()=>go(location.hash==='#props'?1:0);
addEventListener('hashchange',route);
const h=window.claude?.hot,start=d=>{if(d?.q)$('q').value=d.q;if(d?.st)d.st.forEach((x,i)=>Object.assign(st[i],x));tray();route()};
h?.snapshot?.(()=>({q:$('q').value,st}));
h?.ready?h.ready(start):start(h?.data);
