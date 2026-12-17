
const $=id=>document.getElementById(id);
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=x=>Number(x||0).toLocaleString("en-US");
const BASE="https://olywdsnmhqdvfckjesyt.supabase.co/functions/v1/hospital/";
let token=localStorage.getItem("hs_token")||"", D=null, view="dashboard", selPatient=null, portal=null, msg="";
const ROLES={admin:"اډمین",doctor:"ډاکټر",reception:"رسیپشن",lab:"لابراتوار",ultrasound:"الټراساونډ",xray:"ایکسرې",ecg:"ECG",other:"نور معاینات",emergency:"ایمرجنسي",pharmacy_seller:"دواخانه — سیلر",pharmacy_purchase:"دواخانه — پرچیز",administration:"اداره"};
const DEPTS=["lab","ultrasound","xray","ecg","other"];
async function api(action,payload={}){
  const r=await fetch(BASE+"api",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,token,...payload})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(d.error||("HTTP "+r.status));
  return d;
}
function bridge(){ try{ if(window.AndroidBridge&&window.AndroidBridge.saveToken&&token)
  window.AndroidBridge.saveToken(token,BASE); }catch(e){} }
async function refresh(){ D=await api("bootstrap"); $("hName").textContent=D.hospital;
  $("hUser").textContent=D.user.name+" — "+ROLES[D.user.role]; renderNav(); render(); }
function flash(m,ok=true){ msg=`<div class="${ok?"ok":"err"}">${esc(m)}</div>`; }
async function act(fn,okMsg){ try{ const r=await fn(); if(okMsg)flash(okMsg); await refresh(); return r; }
  catch(e){ flash(e.message,false); render(); } }
function printHTML(html){ $("printArea").innerHTML=html; setTimeout(()=>window.print(),50); }
function navItems(){ const r=D.user.role; const n=[["dashboard"],["patients"],["queue"],["notifications"]];
  if(["admin","reception","administration"].includes(r)) n.push(["reception"]);
  if(DEPTS.includes(r)||r==="admin") n.push(["department"]);
  if(["doctor","admin"].includes(r)) n.push(["doctor"],["results"],["pad"]);
  if(["emergency","doctor","admin"].includes(r)) n.push(["emergency"]);
  n.push(["beds"],["blood"]);
  if(["pharmacy_seller","pharmacy_purchase","admin"].includes(r)) n.push(["pharmacy"]);
  n.push(["catalog"]);
  if(["admin","reception","administration","pharmacy_purchase",...DEPTS].includes(r)) n.push(["import"]);
  if(["admin","administration","reception"].includes(r)) n.push(["accounts"],["staff"]);
  if(r==="admin") n.push(["users"],["audit"],["settings"]);
  return n.map(([v])=>[v,t(v)]); }
function renderNav(){ const unread=D.notifications.filter(n=>!n.read).length;
  $("nav").style.display="flex";
  $("nav").innerHTML=navItems().map(([v,t])=>
    `<button class="${view===v?"on":""}" onclick="go('${v}')">${t}${v==="notifications"&&unread?` <span class="badge">${unread}</span>`:""}</button>`).join("")
    +`<button onclick="enablePush()">${t("enableNotif")}</button>${langSwitcher()}<button onclick="logout()">${t("logout")}</button>`; }
function go(v){ view=v; msg=""; renderNav(); render(); }
async function logout(){ try{await api("logout");}catch(e){} token=""; localStorage.removeItem("hs_token"); D=null; boot(); }
async function enablePush(){
  try{
    if(!("serviceWorker" in navigator)||!("PushManager" in window)) throw new Error("دا براوزر نوټیفیکیشن نه ملاتړ کوي. اپ په موبایل کې نصب کړئ (Add to Home Screen).");
    const perm=await Notification.requestPermission();
    if(perm!=="granted") throw new Error("نوټیفیکیشن اجازه رد شوه. د براوزر په تنظیماتو کې اجازه ورکړئ.");
    const reg=await navigator.serviceWorker.register("sw.js");
    await navigator.serviceWorker.ready;
    const key=D.vapidPublicKey; if(!key) throw new Error("د نوټیفیکیشن کیلي نشته.");
    const raw=atob(key.replace(/-/g,"+").replace(/_/g,"/"));
    const appKey=new Uint8Array([...raw].map(c=>c.charCodeAt(0)));
    let sub=await reg.pushManager.getSubscription();
    if(!sub) sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:appKey});
    await api("subscribePush",{subscription:sub.toJSON()});
    flash("✅ نوټیفیکیشن فعال شو. اوس به نتایج ستاسو موبایل ته راځي، که اپ بند هم وي."); render();
  }catch(e){ flash(e.message,false); render(); }
}
setInterval(async()=>{ if(!D||!token) return;
  try{ const r=await api("myNotifications");
    const unread=r.notifications.filter(n=>!n.read).length;
    const before=D.notifications.filter(n=>!n.read).length;
    if(unread!==before) await refresh();
  }catch(e){}
},20000);

;

async function boot(){
  $("nav").style.display="none";
  try{
    const st=await api("state"); $("hName").textContent=st.hospital;
    if(st.setupNeeded) return renderSetup();
    if(token){ try{ bridge(); await refresh(); return; }catch(e){ token=""; localStorage.removeItem("hs_token"); } }
    renderLogin();
  }catch(e){ $("main").innerHTML=`<div class="card err">سرور ته لاسرسی نشته: ${esc(e.message)}</div>`; }
}
function renderSetup(){ $("main").innerHTML=`<div class="card" style="max-width:520px;margin:auto">
  <h2>لومړی ځل — سیستم جوړ کړئ</h2>${msg}
  <label>د روغتون نوم</label><input id="s_hosp" placeholder="مثال: شفا روغتون">
  <label>ستاسو نوم (اډمین)</label><input id="s_name">
  <label>یوزرنېم</label><input id="s_user" dir="ltr" placeholder="admin">
  <label>پاسورډ</label><input id="s_pass" type="password">
  <button onclick="doSetup()">جوړ کړه او ننوځه</button></div>`; }
async function doSetup(){ try{
  const r=await api("setup",{hospital:$("s_hosp").value,name:$("s_name").value,
    username:$("s_user").value,password:$("s_pass").value});
  token=r.token; localStorage.setItem("hs_token",token); bridge();
  flash("✅ سیستم جوړ شو. اوس هرې برخې ته یوزر جوړ کړئ او د معایناتو نرخونه وټاکئ.");
  view="users"; await refresh();
}catch(e){ flash(e.message,false); renderSetup(); } }
function renderLogin(){ $("main").innerHTML=`
  <div class="grid">
  <div class="card"><h2>د کارکوونکو ننوتل</h2>${msg}
    <label>یوزرنېم</label><input id="l_user" dir="ltr">
    <label>پاسورډ</label><input id="l_pass" type="password" onkeydown="if(event.key==='Enter')doLogin()">
    <button onclick="doLogin()">ننوځه</button></div>
  <div class="card"><h2>ناروغ — خپل ریکارډ وګورئ</h2>
    <p class="small">خپل ID (مثال H-000001) یا موبایل نمبر او د کارت کوډ ولیکئ.</p>
    <label>ID یا موبایل نمبر</label><input id="p_ident" dir="ltr">
    <label>کوډ</label><input id="p_code" dir="ltr" inputmode="numeric">
    <button onclick="doPortal()">زما ریکارډ وګوره</button></div>
  </div><div id="portalOut"></div>`; }
async function doLogin(){ try{
  let r;
  try{ r=await api("login",{username:$("l_user").value,password:$("l_pass").value}); }
  catch(e){ if(String(e.message).includes("TOTP_REQUIRED")){
      const code=prompt("د Authenticator اپ ۶ عددي کوډ ولیکئ:");
      if(!code) throw e;
      r=await api("login",{username:$("l_user").value,password:$("l_pass").value,totp:code});
    } else throw e; }
  token=r.token; localStorage.setItem("hs_token",token); bridge(); msg="";
  view="dashboard"; await refresh();
}catch(e){ flash(e.message,false); renderLogin(); } }
async function doPortal(){ try{
  portal=await api("portalLogin",{identifier:$("p_ident").value,code:$("p_code").value});
  const p=portal.patient;
  $("portalOut").innerHTML=`<div class="card"><h2>${esc(portal.hospital)} — د ${esc(p.name)} ریکارډ</h2>
  <p>ID: <b dir="ltr">${esc(p.code)}</b> | موبایل: ${esc(p.phone)} | عمر: ${esc(p.age)} | ډاکټر: ${esc(p.doctorName||"—")}</p>
  <h3>نسخې</h3>${portal.prescriptions.length?portal.prescriptions.map(rx=>`<div class="card">
    <b>${esc(rx.created)}</b> — ډاکټر ${esc(rx.doctorName)}<br>تشخیص: ${esc(rx.diagnosis)}
    <table><tr><th>درمل</th><th>مقدار</th><th>موده</th><th>لارښوونه</th></tr>
    ${rx.items.map(i=>`<tr><td>${esc(i.medicine)}</td><td>${esc(i.dose)}</td><td>${esc(i.duration)}</td><td>${esc(i.instructions)}</td></tr>`).join("")}</table>
    ${rx.notes?`<p>یادښت: ${esc(rx.notes)}</p>`:""}</div>`).join(""):"<p>نسخه نشته.</p>"}
  <h3>معاینات او نتایج</h3>${orderTable(portal.orders,true)}
  <h3>ایمرجنسي درملنه</h3>${portal.emergency.length?portal.emergency.map(e=>`<p><b>${esc(e.created)}</b> — ${esc(e.treatment)} ${esc(e.medicines)}</p>`).join(""):"<p>نشسته.</p>"}
  <h3>زما اسناد (دوسیه)</h3>
  ${(portal.documents||[]).map(d=>`<p>${esc(d.title)} — ${esc(d.category)} (${esc(d.created)})
    <button class="btn2" onclick="openPortalDoc(${d.id})">وګوره</button></p>`).join("")||"<p>سند نشته.</p>"}
  <h3>ستاسو نظر / شکایت</h3>
  <label>درجه (۱–۵ ستوري)</label><select id="fb_rating"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select>
  <label>پیغام</label><textarea id="fb_msg" rows="3"></textarea>
  <button onclick="sendFeedback()">واستوه</button><div id="fbOut"></div>
  </div>`;
}catch(e){ $("portalOut").innerHTML=`<div class="err">${esc(e.message)}</div>`; } }
async function openPortalDoc(id){
  try{ const r=await api("portalDocument",{identifier:$("p_ident").value,code:$("p_code").value,documentId:id});
    const w=window.open("","_blank");
    if(r.document.startsWith("data:image")) w.document.write(`<img src="${r.document}" style="max-width:100%">`);
    else w.location=r.document;
  }catch(e){ alert(e.message); }
}
async function sendFeedback(){
  try{ await api("portalFeedback",{identifier:$("p_ident").value,code:$("p_code").value,
      rating:Number($("fb_rating").value),message:$("fb_msg").value});
    $("fbOut").innerHTML='<div class="ok">✅ مننه! ستاسو نظر اډمین ته ورسېد.</div>';
  }catch(e){ $("fbOut").innerHTML=`<div class="err">${esc(e.message)}</div>`; }
}
function statusPill(s){ return `<span class="pill ${s}">${{unpaid:"تادیه پاتې",paid:"تادیه شوې — نتیجه پاتې",completed:"نتیجه چمتو"}[s]||s}</span>`; }
function orderTable(orders,portalMode=false){
  if(!orders.length) return "<p>معاینه نشته.</p>";
  return `<div style="overflow:auto"><table><tr><th>ناروغ</th><th>معاینه</th><th>بخش</th><th>قیمت</th><th>حالت</th><th>نتیجه</th><th></th></tr>
  ${orders.map(o=>`<tr><td>${esc(o.patientName)}<br><span class="small" dir="ltr">${esc(o.patientCode)}</span></td>
    <td>${esc(o.testName)}${o.normalRange?`<br><span class="small">نارمل: ${esc(o.normalRange)}</span>`:""}<br><span class="small">${esc(o.created)} — ډاکټر ${esc(o.doctorName)}</span></td>
    <td>${esc(o.deptName)}</td><td>${money(o.price)}</td><td>${statusPill(o.status)}</td>
    <td style="white-space:pre-wrap;max-width:340px">${esc(o.resultText||"—")}</td>
    <td>${o.hasAttachment?`<button class="btn2" onclick="openAttach(${o.id},${portalMode})">ضمیمه</button>`:""}
    ${o.status==="completed"?`<button class="btn2" onclick="printReport(${o.id},${portalMode})">راپور چاپ</button>`:""}</td></tr>`).join("")}
  </table></div>`;
}
async function openAttach(orderId,portalMode){
  try{ const r=portalMode
      ? await api("portalAttachment",{identifier:$("p_ident").value,code:$("p_code").value,orderId})
      : await api("getAttachment",{orderId});
    const w=window.open("","_blank");
    if(r.attachment.startsWith("data:image")) w.document.write(`<img src="${r.attachment}" style="max-width:100%">`);
    else w.location=r.attachment;
  }catch(e){ alert(e.message); }
}
function findOrder(id,portalMode){ return (portalMode?portal.orders:D.orders).find(o=>o.id===id); }
function printReport(orderId,portalMode){
  const o=findOrder(orderId,portalMode); if(!o) return;
  const hosp=portalMode?portal.hospital:D.hospital;
  printHTML(`<div class="report"><div class="rhead"><div><h2>🏥 ${esc(hosp)}</h2>
    <div>د ${esc(o.deptName)} راپور</div></div><div>${esc(o.completedAt||o.created)}</div></div>
    <table><tr><th>ناروغ</th><td>${esc(o.patientName)}</td><th>ID</th><td dir="ltr">${esc(o.patientCode)}</td></tr>
    <tr><th>موبایل</th><td>${esc(o.patientPhone)}</td><th>ډاکټر</th><td>${esc(o.doctorName)}</td></tr></table>
    <br><table><tr><th>معاینه</th><th>نتیجه</th><th>نارمل حد</th></tr>
    <tr><td>${esc(o.testName)}</td><td style="white-space:pre-wrap">${esc(o.resultText)}</td>
    <td>${esc(o.normalRange||"—")}</td></tr></table>
    <p style="margin-top:40px">لاسلیک: __________________</p></div>`);
}
function render(){
  if(!D) return;
  const v={dashboard:vDashboard,patients:vPatients,reception:vReception,department:vDepartment,
    doctor:vDoctor,results:vResults,pad:vPad,emergency:vEmergency,pharmacy:vPharmacy,
    catalog:vCatalog,import:vImport,accounts:vAccounts,users:vUsers,audit:vAudit,
    settings:vSettings,notifications:vNotifications,queue:vQueue,beds:vBeds,
    blood:vBlood,staff:vStaff}[view]||vDashboard;
  $("main").innerHTML=msg+v(); msg="";
  if(view==="pad") initPadDrag();
}
function vDashboard(){
  const unpaid=D.orders.filter(o=>o.status==="unpaid");
  const paid=D.orders.filter(o=>o.status==="paid");
  const today=new Date().toISOString().slice(0,10);
  const income=D.payments.filter(p=>p.created.startsWith(today)).reduce((s,p)=>s+p.amount,0);
  const low=D.medicines.filter(m=>m.stock<=m.lowThreshold);
  return `<div class="grid">
    <div class="card"><div class="stat">${D.patients.length}</div>ناروغان</div>
    <div class="card"><div class="stat">${unpaid.length}</div>تادیه پاتې معاینات (${money(unpaid.reduce((s,o)=>s+o.price,0))} افغانۍ)</div>
    <div class="card"><div class="stat">${paid.length}</div>نتیجه پاتې معاینات</div>
    <div class="card"><div class="stat">${money(income)}</div>د نن ورځې د معایناتو عاید (افغانۍ)</div>
    <div class="card"><div class="stat">${low.length}</div>کم سټاک درمل</div>
    <div class="card"><div class="stat">${D.catalog.filter(c=>c.active).length}</div>ثبت شوي معاینات</div></div>
  <div class="card"><h3>وروستي نوټیفیکیشنونه</h3>
  ${D.notifications.slice(0,8).map(n=>`<p><b>${esc(n.title)}</b><br>${esc(n.body)}<br><span class="small">${esc(n.created)}</span></p>`).join("")||"<p>نشسته.</p>"}</div>`;
}
function doctorOptions(sel){ return `<option value="0">— ډاکټر وټاکئ —</option>`+
  D.users.filter(u=>u.role==="doctor"&&u.active).map(u=>
  `<option value="${u.id}" ${u.id===sel?"selected":""}>${esc(u.name)}</option>`).join(""); }
function vPatients(){
  return `<div class="card"><h2>نوی ناروغ ثبت کړئ</h2>
  <div class="row"><div><label>نوم *</label><input id="np_name"></div>
  <div><label>د پلار نوم</label><input id="np_father"></div>
  <div><label>عمر (څو کاله)</label><input id="np_age"></div>
  <div><label>جنس</label><select id="np_gender"><option>نارینه</option><option>ښځینه</option></select></div></div>
  <div class="row"><div><label>موبایل نمبر</label><input id="np_phone" dir="ltr"></div>
  <div><label>پته</label><input id="np_address"></div>
  <div><label>کوم ډاکټر ته ځي</label><select id="np_doctor">${doctorOptions(0)}</select></div></div>
  <div class="row"><div><label>🔴 الرجي (که وي)</label><input id="np_allergies" placeholder="مثال: penicillin, aspirin"></div>
  <div><label>شرکت/بیمه (که وي)</label><input id="np_company" placeholder="د شرکت نوم"></div></div>
  <button onclick="registerPatient()">ثبت کړه او کارت چاپ کړه</button>
  <div id="newCard"></div></div>
  <div class="card"><h2>ناروغ پیدا کړئ (ID یا موبایل نمبر)</h2>
  <div class="row"><input id="q" placeholder="H-000001 یا 07xxxxxxxx یا نوم" oninput="searchP()">
  </div><div id="plist">${patientTable(D.patients.slice(0,50))}</div></div>
  <div id="precord"></div>`;
}
function patientTable(list){
  if(!list.length) return "<p>ناروغ ونه موندل شو.</p>";
  return `<div style="overflow:auto"><table><tr><th>ID</th><th>نوم</th><th>عمر</th><th>موبایل</th><th>پته</th><th>ډاکټر</th><th></th></tr>
  ${list.map(p=>`<tr><td dir="ltr"><b>${esc(p.code)}</b></td><td>${esc(p.name)}<br><span class="small">${esc(p.father)}</span></td>
  <td>${esc(p.age)} ${esc(p.gender)}${p.allergies?`<br><span class="badge">🔴 الرجي: ${esc(p.allergies)}</span>`:""}${p.company?`<br><span class="pill">${esc(p.company)}</span>`:""}</td><td dir="ltr">${esc(p.phone)}</td><td>${esc(p.address)}</td>
  <td>${esc(p.doctorName||"—")}</td>
  <td><button class="btn2" onclick="showRecord(${p.id})">ریکارډ</button></td></tr>`).join("")}</table></div>`;
}
let searchTimer;
function searchP(){ clearTimeout(searchTimer); searchTimer=setTimeout(async()=>{
  const q=$("q").value.trim();
  if(!q){ $("plist").innerHTML=patientTable(D.patients.slice(0,50)); return; }
  try{ const r=await api("searchPatients",{q}); $("plist").innerHTML=patientTable(r.patients); }
  catch(e){ $("plist").innerHTML=`<div class="err">${esc(e.message)}</div>`; }
},300); }
async function registerPatient(){
  try{ const r=await api("registerPatient",{name:$("np_name").value,father:$("np_father").value,
    age:$("np_age").value,gender:$("np_gender").value,phone:$("np_phone").value,
    address:$("np_address").value,allergies:$("np_allergies").value,company:$("np_company").value,doctorId:Number($("np_doctor").value)});
    const p=r.patient;
    await refresh(); view="patients"; renderNav(); render();
    $("newCard").innerHTML=`<div class="ok">✅ ناروغ ثبت شو.</div>${idCardHTML(p,r.accessCode)}
      <div class="center"><button onclick="printCard('${p.code}')">کارت چاپ کړه</button></div>`;
    window._lastCard={p,code:r.accessCode};
  }catch(e){ flash(e.message,false); render(); }
}
function idCardHTML(p,code){ return `<div class="idcard"><div>🏥 ${esc(D.hospital)}</div>
  <div class="code" dir="ltr">${esc(p.code)}</div>
  <div>نوم: <b>${esc(p.name)}</b> | عمر: ${esc(p.age)}</div>
  <div>موبایل: <span dir="ltr">${esc(p.phone)}</span> | ډاکټر: ${esc(p.doctorName||"—")}</div>
  <div>د ننوتلو کوډ: <b dir="ltr" style="font-size:22px">${esc(code)}</b></div>
  <div style="background:#fff;display:inline-block;border-radius:10px;margin-top:8px">${qrSVG(BASE+"?patient="+p.code,120)}</div>
  <div class="small" style="color:#d8efe8">QR سکین کړئ یا په دې ID/موبایل + کوډ سره خپل ریکارډ آنلاین ګورئ. کوډ له چا سره مه شریکوئ.</div></div>`; }
function printCard(){ const c=window._lastCard; if(c) printHTML(idCardHTML(c.p,c.code)); }
async function showRecord(id){
  try{ const r=await api("patientRecord",{patientId:id}); selPatient=r.patient;
    const el=$("precord")||$("main");
    el.innerHTML=`<div class="card"><h2>${esc(r.patient.name)} — <span dir="ltr">${esc(r.patient.code)}</span></h2>
    <p>موبایل: ${esc(r.patient.phone)} | پته: ${esc(r.patient.address)} | عمر: ${esc(r.patient.age)} | ډاکټر: ${esc(r.patient.doctorName||"—")}</p>
    <h3>نسخې</h3>${r.prescriptions.map(rx=>`<p><b>${esc(rx.created)}</b> ډاکټر ${esc(rx.doctorName)} — ${esc(rx.diagnosis)}<br>
      ${rx.items.map(i=>esc(i.medicine)+" "+esc(i.dose)+" "+esc(i.duration)).join("، ")}</p>`).join("")||"<p>نشسته.</p>"}
    <h3>معاینات</h3>${orderTable(r.orders)}
    <h3>ایمرجنسي</h3>${r.emergency.map(e=>`<p><b>${esc(e.created)}</b> ${esc(e.treatment)} ${esc(e.medicines)}</p>`).join("")||"<p>نشسته.</p>"}
    </div>`; el.scrollIntoView({behavior:"smooth"});
  }catch(e){ alert(e.message); }
}

;

// ---------- QR generator (byte mode, EC level M, versions 1-6, mask 0) ----------
const QR_M={1:{total:26,ec:10,blocks:1,data:16},2:{total:44,ec:16,blocks:1,data:28},
3:{total:70,ec:26,blocks:1,data:44},4:{total:100,ec:18,blocks:2,data:64},
5:{total:134,ec:24,blocks:2,data:86},6:{total:172,ec:16,blocks:4,data:108}};
const QR_ALIGN={1:[],2:[6,18],3:[6,22],4:[6,26],5:[6,30],6:[6,34]};
const QR_REM={1:0,2:7,3:7,4:7,5:7,6:7};
const GF_EXP=new Array(512),GF_LOG=new Array(256);
(()=>{let x=1;for(let i=0;i<255;i++){GF_EXP[i]=x;GF_LOG[x]=i;x<<=1;if(x&0x100)x^=0x11d;}
for(let i=255;i<512;i++)GF_EXP[i]=GF_EXP[i-255];})();
const gfMul=(a,b)=>a&&b?GF_EXP[GF_LOG[a]+GF_LOG[b]]:0;
function rsGen(n){let p=[1];for(let i=0;i<n;i++){const q=new Array(p.length+1).fill(0);
  for(let j=0;j<p.length;j++){q[j]^=gfMul(p[j],GF_EXP[i]);q[j+1]^=p[j];}p=q;}return p;}
function rsEncode(data,n){const g=rsGen(n),res=new Array(n).fill(0);
  for(const b of data){const f=b^res.shift();res.push(0);
    for(let i=0;i<n;i++)res[i]^=gfMul(g[n-1-i],f);}return res;}
function qrMatrix(text){
  const bytes=[...new TextEncoder().encode(text)];
  let ver=0;for(let v=1;v<=6;v++)if(bytes.length+2<=QR_M[v].data){ver=v;break;}
  if(!ver)return null;
  const spec=QR_M[ver],bits=[];
  const push=(val,len)=>{for(let i=len-1;i>=0;i--)bits.push((val>>i)&1);};
  push(0b0100,4);push(bytes.length,8);bytes.forEach(b=>push(b,8));
  const cap=spec.data*8;
  for(let i=0;i<4&&bits.length<cap;i++)bits.push(0);
  while(bits.length%8)bits.push(0);
  const data=[];for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];data.push(b);}
  for(let p=0;data.length<spec.data;p++)data.push(p%2?0x11:0xec);
  const per=spec.data/spec.blocks,blocks=[],ecs=[];
  for(let i=0;i<spec.blocks;i++){const blk=data.slice(i*per,(i+1)*per);
    blocks.push(blk);ecs.push(rsEncode(blk,spec.ec));}
  const final=[];
  for(let i=0;i<per;i++)for(const b of blocks)final.push(b[i]);
  for(let i=0;i<spec.ec;i++)for(const e of ecs)final.push(e[i]);
  const size=ver*4+17,m=Array.from({length:size},()=>new Array(size).fill(-1));
  const set=(r,c,v)=>{if(r>=0&&r<size&&c>=0&&c<size)m[r][c]=v;};
  const finder=(r,c)=>{for(let dr=-1;dr<=7;dr++)for(let dc=-1;dc<=7;dc++){
    const v=(dr>=0&&dr<=6&&(dc===0||dc===6))||(dc>=0&&dc<=6&&(dr===0||dr===6))||
      (dr>=2&&dr<=4&&dc>=2&&dc<=4)?1:0;set(r+dr,c+dc,v);}};
  finder(0,0);finder(0,size-7);finder(size-7,0);
  for(let i=8;i<size-8;i++){set(6,i,i%2?0:1);set(i,6,i%2?0:1);}
  for(const r of QR_ALIGN[ver])for(const c of QR_ALIGN[ver]){
    if(m[r][c]!==-1)continue;
    for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++)
      set(r+dr,c+dc,Math.max(Math.abs(dr),Math.abs(dc))!==1?1:0);}
  set(size-8,8,1); // dark module
  // reserve format areas
  for(let i=0;i<9;i++){if(m[8][i]===-1)m[8][i]=2;if(m[i][8]===-1)m[i][8]=2;}
  for(let i=0;i<8;i++){if(m[8][size-1-i]===-1)m[8][size-1-i]=2;
    if(m[size-1-i][8]===-1)m[size-1-i][8]=2;}
  // data placement
  const dbits=[];final.forEach(b=>push2(dbits,b));
  function push2(a,b){for(let i=7;i>=0;i--)a.push((b>>i)&1);}
  for(let i=0;i<QR_REM[ver];i++)dbits.push(0);
  let idx=0,up=true;
  for(let col=size-1;col>0;col-=2){
    if(col===6)col=5;
    for(let n=0;n<size;n++){
      const row=up?size-1-n:n;
      for(const c of [col,col-1]){
        if(m[row][c]===-1){
          let bit=idx<dbits.length?dbits[idx++]:0;
          if((row+c)%2===0)bit^=1; // mask 0
          m[row][c]=bit;
        }
      }
    }
    up=!up;
  }
  // format info: EC M = 00, mask 000 -> BCH
  let fmt=0b00000<<10,d=0b00000;
  let rem=d<<10;const gen=0b10100110111;
  for(let i=14;i>=10;i--)if(rem>>i&1)rem^=gen<<(i-10);
  fmt=((d<<10)|rem)^0b101010000010010;
  const fbits=[];for(let i=14;i>=0;i--)fbits.push((fmt>>i)&1);
  const pos1=[[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
  pos1.forEach(([r,c],i)=>m[r][c]=fbits[i]);
  for(let i=0;i<8;i++)m[8][size-1-i]=fbits[i];
  for(let i=8;i<15;i++)m[size-15+i][8]=fbits[i];
  m[size-8][8]=1;
  return m;
}
function qrSVG(text,px=140){
  const m=qrMatrix(text);if(!m)return "";
  const n=m.length,cell=px/n;let rects="";
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(m[r][c]===1)
    rects+=`<rect x="${(c*cell).toFixed(2)}" y="${(r*cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}"/>`;
  return `<svg width="${px}" height="${px}" style="background:#fff;padding:6px" viewBox="0 0 ${px} ${px}"><g fill="#000">${rects}</g></svg>`;
}
// ---------- i18n ps/fa/en ----------
let LANG=localStorage.getItem("hs_lang")||"ps";
const I18N={
 dashboard:{ps:"ډشبورډ",fa:"داشبورد",en:"Dashboard"},
 patients:{ps:"ناروغان",fa:"بیماران",en:"Patients"},
 notifications:{ps:"نوټیفیکیشنونه",fa:"اطلاعیه‌ها",en:"Notifications"},
 reception:{ps:"رسیپشن — تادیات",fa:"پذیرش — پرداخت‌ها",en:"Reception — Payments"},
 department:{ps:"زما بخش — معاینات او نتایج",fa:"بخش من — آزمایش‌ها و نتایج",en:"My Department — Tests & Results"},
 doctor:{ps:"ډاکټر — نسخه او معاینات",fa:"داکتر — نسخه و آزمایش‌ها",en:"Doctor — Prescription & Tests"},
 results:{ps:"نتایج",fa:"نتایج",en:"Results"},
 pad:{ps:"زما د نسخې پیډ",fa:"سربرگ نسخه من",en:"My Prescription Pad"},
 emergency:{ps:"ایمرجنسي",fa:"عاجل",en:"Emergency"},
 pharmacy:{ps:"دواخانه",fa:"دواخانه",en:"Pharmacy"},
 catalog:{ps:"معاینات او نرخونه",fa:"آزمایش‌ها و قیمت‌ها",en:"Tests & Prices"},
 import:{ps:"له ایکسل څخه پورته کول",fa:"بارگذاری از اکسل",en:"Excel Import"},
 accounts:{ps:"حسابونه",fa:"حساب‌ها",en:"Accounts"},
 users:{ps:"یوزران",fa:"کاربران",en:"Users"},
 audit:{ps:"آډیټ لاګ",fa:"گزارش بازرسی",en:"Audit Log"},
 settings:{ps:"تنظیمات او بیک اپ",fa:"تنظیمات و پشتیبان",en:"Settings & Backup"},
 queue:{ps:"نوبت / ټوکن",fa:"نوبت / توکن",en:"Appointments / Tokens"},
 beds:{ps:"بسترونه او عملیات",fa:"بسترها و عملیات",en:"Beds & Operations"},
 blood:{ps:"د وینې بانک",fa:"بانک خون",en:"Blood Bank"},
 staff:{ps:"کارکوونکي — حاضري او معاش",fa:"کارمندان — حاضری و معاش",en:"Staff — Attendance & Salary"},
 logout:{ps:"وتل",fa:"خروج",en:"Logout"},
 login:{ps:"ننوځه",fa:"ورود",en:"Login"},
 username:{ps:"یوزرنېم",fa:"نام کاربری",en:"Username"},
 password:{ps:"پاسورډ",fa:"رمز",en:"Password"},
 newPatient:{ps:"نوی ناروغ ثبت کړئ",fa:"ثبت بیمار جدید",en:"Register New Patient"},
 name:{ps:"نوم",fa:"نام",en:"Name"},
 phone:{ps:"موبایل نمبر",fa:"شماره موبایل",en:"Mobile Number"},
 address:{ps:"پته",fa:"آدرس",en:"Address"},
 age:{ps:"عمر",fa:"سن",en:"Age"},
 save:{ps:"ثبت کړه",fa:"ثبت کن",en:"Save"},
 search:{ps:"لټون",fa:"جستجو",en:"Search"},
 print:{ps:"چاپ",fa:"چاپ",en:"Print"},
 enableNotif:{ps:"🔔 نوټیفیکیشن فعال کړه",fa:"🔔 فعال‌سازی اطلاعیه",en:"🔔 Enable Notifications"},
};
const t=k=>(I18N[k]&&I18N[k][LANG])||(I18N[k]&&I18N[k].ps)||k;
function setLang(l){LANG=l;localStorage.setItem("hs_lang",l);
  document.documentElement.lang=l==="fa"?"fa":l;
  document.documentElement.dir=l==="en"?"ltr":"rtl";
  if(D){renderNav();render();}else boot();}
function langSwitcher(){return `<select onchange="setLang(this.value)" style="width:auto;padding:6px;margin:0">
  <option value="ps" ${LANG==="ps"?"selected":""}>پښتو</option>
  <option value="fa" ${LANG==="fa"?"selected":""}>دری</option>
  <option value="en" ${LANG==="en"?"selected":""}>English</option></select>`;}

;

function batches(status){ const map={};
  for(const o of D.orders.filter(o=>o.status===status)){
    map[o.batchId]=map[o.batchId]||{batchId:o.batchId,orders:[],total:0};
    map[o.batchId].orders.push(o); map[o.batchId].total+=o.price; }
  return Object.values(map); }
function vReception(){
  const unpaid=batches("unpaid");
  return `<div class="card"><h2>رسیپشن — د تادیې په تمه معاینات</h2>
  ${unpaid.length?unpaid.map(b=>`<div class="card" style="border:1px solid #e2ebef">
    <b>${esc(b.orders[0].patientName)}</b> <span dir="ltr">${esc(b.orders[0].patientCode)}</span>
    — ډاکټر ${esc(b.orders[0].doctorName)}
    <table><tr><th>معاینه</th><th>بخش</th><th>قیمت (افغانۍ)</th></tr>
    ${b.orders.map(o=>`<tr><td>${esc(o.testName)}</td><td>${esc(o.deptName)}</td><td>${money(o.price)}</td></tr>`).join("")}
    <tr><th>جمله</th><th></th><th>${money(b.total)} افغانۍ</th></tr></table>
    <div class="row"><select id="paym_${b.batchId}"><option>نغدې</option><option>حساب پې</option><option>بانک</option></select>
    <button onclick="payBatch('${b.batchId}')">تادیه واخله او رسید چاپ کړه</button></div></div>`).join("")
  :"<p>د تادیې په تمه معاینه نشته.</p>"}</div>
  <div class="card"><h3>وروستۍ تادیات</h3>
  <table><tr><th>نېټه</th><th>مبلغ</th><th>طریقه</th><th>اخیستونکی</th><th>معاینات</th></tr>
  ${D.payments.slice(0,30).map(p=>`<tr><td>${esc(p.created)}</td><td>${money(p.amount)}</td>
  <td>${esc(p.method)}</td><td>${esc(p.receivedByName||"")}</td>
  <td>${(p.items||[]).map(i=>esc(i.testName)).join("، ")}</td></tr>`).join("")}</table></div>`;
}
async function payBatch(batchId){
  try{ const r=await api("payBatch",{batchId,method:$("paym_"+batchId).value});
    const p=r.payment, pat=D.patients.find(x=>x.id===p.patientId)||{};
    await refresh();
    printHTML(`<div class="report"><div class="rhead"><div><h2>🏥 ${esc(D.hospital)}</h2>
      <div>د تادیې رسید</div></div><div>${esc(p.created)}</div></div>
      <p>ناروغ: <b>${esc(pat.name||"")}</b> <span dir="ltr">${esc(pat.code||"")}</span></p>
      <table><tr><th>معاینه</th><th>بخش</th><th>قیمت</th></tr>
      ${p.items.map(i=>`<tr><td>${esc(i.testName)}</td><td>${esc(ROLES[i.dept]||i.dept)}</td><td>${money(i.price)}</td></tr>`).join("")}
      <tr><th>جمله</th><th></th><th>${money(p.amount)} افغانۍ</th></tr></table>
      <p>طریقه: ${esc(p.method)} | اخیستونکی: ${esc(p.receivedByName)}</p></div>`);
  }catch(e){ flash(e.message,false); render(); }
}
function myDeptOrders(){
  const r=D.user.role;
  return D.orders.filter(o=>r==="admin"||o.dept===r);
}
function vDepartment(){
  const orders=myDeptOrders();
  const waiting=orders.filter(o=>o.status==="paid");
  const done=orders.filter(o=>o.status==="completed").slice(0,30);
  return `<div class="card"><h2>${esc(ROLES[D.user.role])} — د نتیجې په تمه</h2>
  <label>د نمونې کوډ (له لیبل څخه) ولیکئ</label>
  <input id="sampleQ" dir="ltr" placeholder="S-12-H-000001" oninput="filterSample()">
  <div id="deptList">${waiting.length?waiting.map(o=>resultForm(o)).join(""):"<p>د نتیجې په تمه معاینه نشته.</p>"}</div></div>
  <div class="card"><h3>بشپړې شوې نتیجې</h3>${orderTable(done)}</div>`;
}
function resultForm(o){
  const sample="S-"+o.id+"-"+o.patientCode;
  return `<div class="card dept-order" data-sample="${sample}" style="border:1px solid #e2ebef">
  <b>${esc(o.patientName)}</b> <span dir="ltr">${esc(o.patientCode)}</span> — ${esc(o.testName)}
  <span class="pill paid">${esc(o.deptName)}</span>
  <br><span class="small">ډاکټر ${esc(o.doctorName)} | ${esc(o.created)} | د نمونې کوډ: <b dir="ltr">${sample}</b></span>
  ${o.normalRange?`<br><span class="small">نارمل حد: ${esc(o.normalRange)}</span>`:""}
  <label>نتیجه (بشپړ متن)</label><textarea id="res_${o.id}" rows="4" placeholder="مثال: Hb 13.5 g/dL, WBC 7000..."></textarea>
  <label>عکس/PDF ضمیمه (اختیاري، تر ~۱ MB)</label><input type="file" id="att_${o.id}" accept="image/*,.pdf">
  <label style="display:flex;gap:8px;align-items:center;color:#b3261e">
    <input type="checkbox" id="crit_${o.id}" style="width:auto;margin:0"> 🚨 عاجل / CRITICAL نتیجه (ډاکټر ته سمدستي ځانګړی الارم)</label>
  <div class="row"><button onclick="submitResult(${o.id})">اوکی — نتیجه ډاکټر ته واستوه</button>
  <button class="btn2" onclick="printSampleLabel(${o.id})">د نمونې لیبل چاپ (QR)</button></div></div>`;
}
function filterSample(){ const q=$("sampleQ").value.trim().toUpperCase();
  document.querySelectorAll(".dept-order").forEach(el=>{
    el.style.display=!q||el.dataset.sample.toUpperCase().includes(q)?"":"none"; }); }
function printSampleLabel(orderId){ const o=D.orders.find(x=>x.id===orderId); if(!o)return;
  const sample="S-"+o.id+"-"+o.patientCode;
  printHTML(`<div style="text-align:center;font-family:Tahoma;padding:16px;border:2px solid #000;max-width:320px;margin:auto">
  <b>${esc(D.hospital)}</b><br>${qrSVG(sample,130)}<br>
  <b dir="ltr" style="font-size:20px">${sample}</b><br>
  ${esc(o.patientName)} — ${esc(o.testName)}<br>${esc(o.created)}</div>`); }
function fileToDataUrl(input,maxDim=1400){ return new Promise((resolve,reject)=>{
  const f=input.files&&input.files[0]; if(!f) return resolve("");
  if(f.type.startsWith("image/")){
    const img=new Image(); img.onload=()=>{
      const scale=Math.min(1,maxDim/Math.max(img.width,img.height));
      const cv=document.createElement("canvas");
      cv.width=Math.round(img.width*scale); cv.height=Math.round(img.height*scale);
      cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
      resolve(cv.toDataURL("image/jpeg",0.82)); };
    img.onerror=reject; img.src=URL.createObjectURL(f);
  } else { const r=new FileReader(); r.onload=()=>resolve(r.result); r.onerror=reject; r.readAsDataURL(f); }
});}
async function submitResult(orderId){
  try{ const att=await fileToDataUrl($("att_"+orderId));
    const f=$("att_"+orderId).files[0];
    await api("submitResult",{orderId,resultText:$("res_"+orderId).value,
      attachment:att,attachmentName:f?f.name:"",critical:$("crit_"+orderId).checked});
    flash("✅ نتیجه ډاکټر ته واستول شوه."); await refresh();
  }catch(e){ flash(e.message,false); render(); }
}
function patientSelect(id){ return `<select id="${id}"><option value="">— ناروغ وټاکئ —</option>
  ${D.patients.map(p=>`<option value="${p.id}">${esc(p.name)} (${esc(p.code)}) — ${esc(p.phone)}</option>`).join("")}</select>`; }
function vDoctor(){
  const mine=D.patients.filter(p=>p.doctorId===D.user.id);
  const byDept=DEPTS.map(d=>`<h4>${ROLES[d]}</h4><div class="checks">
    ${D.catalog.filter(c=>c.active&&c.dept===d).map(c=>`<label>
      <input type="checkbox" class="testchk" value="${c.id}" data-price="${c.price}" onchange="updTotal()">
      ${esc(c.name)} — <b>${money(c.price)} افغانۍ</b></label>`).join("")||"<p>نشسته.</p>"}</div>`).join("");
  return `<div class="card"><h2>زما ناروغان (${mine.length})</h2>${patientTable(mine.slice(0,50))}</div>
  <div class="card"><h2>نسخه او معاینات ولیکئ</h2>
  <label>ناروغ</label>${patientSelect("rx_patient")}
  <label>تشخیص (ICD-10 کوډ هم لټولای شئ)</label>
  <input id="rx_diag" list="icdList" placeholder="مثال: I10 Hypertension">
  <datalist id="icdList">${(D.icd||[]).map(([c,n])=>`<option value="${c} ${esc(n)}">`).join("")}</datalist>
  <div id="medRows">${medRow()}${medRow()}${medRow()}</div>
  <button class="btn2" onclick="addMedRow()">+ بل درمل</button>
  <label>مشوره / یادښت</label><textarea id="rx_notes" rows="2"></textarea>
  <h3>معاینات وټاکئ</h3>${byDept}
  <p><b>د ټاکلو معایناتو جمله: <span id="testTotal">0</span> افغانۍ</b> (رسیپشن ته ځي)</p>
  <div class="row"><button onclick="saveRx(false)">نسخه ثبت کړه</button>
  <button onclick="saveRx(true)">نسخه ثبت + چاپ کړه</button></div></div>`;
}
function medRow(){ return `<div class="row medrow">
  <input class="m_name" placeholder="درمل"><input class="m_dose" placeholder="مقدار (1x3)">
  <input class="m_dur" placeholder="موده"><input class="m_inst" placeholder="لارښوونه"></div>`; }
function addMedRow(){ $("medRows").insertAdjacentHTML("beforeend",medRow()); }
function updTotal(){ let s=0; document.querySelectorAll(".testchk:checked")
  .forEach(c=>s+=Number(c.dataset.price)); $("testTotal").textContent=money(s); }
async function saveRx(print){
  try{ const patientId=Number($("rx_patient").value);
    if(!patientId) throw new Error("ناروغ وټاکئ.");
    const items=[...document.querySelectorAll(".medrow")].map(r=>({
      medicine:r.querySelector(".m_name").value,dose:r.querySelector(".m_dose").value,
      duration:r.querySelector(".m_dur").value,instructions:r.querySelector(".m_inst").value}))
      .filter(i=>i.medicine.trim());
    // client-side interaction pre-check
    const names=items.map(i=>i.medicine.toLowerCase());
    const hits=(D.interactions||[]).filter(p=>names.some(m=>m.includes(p.a))&&names.some(m=>m.includes(p.b)));
    if(hits.length&&!confirm("⚠️ د درملو ټکر خبرداری:\n"+
      hits.map(h=>h.a+" + "+h.b+" — "+h.note).join("\n")+"\n\nبیا هم نسخه ثبت کړم؟")) return;
    const rxRes=await api("savePrescription",{patientId,diagnosis:$("rx_diag").value,
      notes:$("rx_notes").value,items});
    const rx=rxRes.prescription;
    if(rxRes.warnings&&rxRes.warnings.length)
      alert(rxRes.warnings.map(w=>w.message).join("\n"));
    const testIds=[...document.querySelectorAll(".testchk:checked")].map(c=>Number(c.value));
    let orders=[];
    if(testIds.length) orders=(await api("createOrders",{patientId,catalogIds:testIds})).orders;
    const pat=D.patients.find(p=>p.id===patientId);
    await refresh();
    if(print) printRx(rx,pat,orders,false);
    else { flash("✅ نسخه ثبت شوه"+(orders.length?" او معاینات رسیپشن ته واستول شول.":".")); render(); }
  }catch(e){ flash(e.message,false); render(); }
}
function rxFieldValues(rx,pat,orders){
  return {hospital:D.hospital,date:rx.created.slice(0,10),patient_name:pat?pat.name:"",
    patient_id:pat?pat.code:"",mobile:pat?pat.phone:"",age_sex:pat?(pat.age+" "+pat.gender):"",
    father:pat?pat.father:"",diagnosis:rx.diagnosis||"",
    medicines:rx.items.map((i,n)=>`${n+1}. ${i.medicine} — ${i.dose} — ${i.duration} ${i.instructions}`).join("\n"),
    tests:orders.map(o=>o.testName).join("، "),advice:rx.notes||"",doctor_name:D.user.name};
}
function printRx(rx,pat,orders,withBg){
  const pad=D.pad, vals=rxFieldValues(rx,pat,orders);
  if(pad.mode==="image"&&pad.image){
    const fields=Object.keys(pad.fields).filter(k=>pad.fields[k].enabled).map(k=>{
      const f=pad.fields[k];
      return `<div style="position:absolute;left:${f.x}%;top:${f.y}%;transform:translate(-50%,-50%);
        font-size:${f.size}pt;white-space:pre-wrap;text-align:center;max-width:90%">${esc(vals[k]||"")}</div>`;}).join("");
    printHTML(`<div style="position:relative;width:210mm;height:296mm;margin:auto;font-family:Tahoma">
      ${withBg?`<img src="${pad.image}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill">`:""}
      ${fields}</div>`);
  } else {
    const colors={teal:"#0b6e5a",blue:"#0a4d8c",minimal:"#333"};
    const col=colors[pad.template]||colors.teal;
    printHTML(`<div class="report"><div class="rhead" style="border-color:${col}">
      <div><h2 style="color:${col}">🏥 ${esc(D.hospital)}</h2><div>ډاکټر ${esc(D.user.name)}</div></div>
      <div>${esc(vals.date)}</div></div>
      <p>ناروغ: <b>${esc(vals.patient_name)}</b> (<span dir="ltr">${esc(vals.patient_id)}</span>)
      | عمر: ${esc(vals.age_sex)} | موبایل: ${esc(vals.mobile)}</p>
      <p>تشخیص: ${esc(vals.diagnosis)}</p><h3>Rx — درمل</h3>
      <p style="white-space:pre-wrap;font-size:17px">${esc(vals.medicines)}</p>
      ${vals.tests?`<h3>معاینات</h3><p>${esc(vals.tests)}</p>`:""}
      ${vals.advice?`<p>مشوره: ${esc(vals.advice)}</p>`:""}
      <p style="margin-top:50px">د ډاکټر لاسلیک: __________________</p></div>`);
  }
}
function vResults(){
  const mine=D.orders.filter(o=>D.user.role==="admin"||o.doctorId===D.user.id);
  return `<div class="card"><h2>زما د ناروغانو نتایج</h2>
  ${orderTable(mine.filter(o=>o.status==="completed").slice(0,60))}</div>
  <div class="card"><h3>پاتې معاینات</h3>${orderTable(mine.filter(o=>o.status!=="completed").slice(0,60))}</div>`;
}
const PAD_LABELS={hospital:"د روغتون نوم",date:"تاریخ",patient_name:"د ناروغ نوم",patient_id:"د ناروغ ID",
mobile:"موبایل نمبر",age_sex:"عمر / جنس",father:"د پلار نوم",diagnosis:"تشخیص",
medicines:"درمل (نسخه)",tests:"معاینات",advice:"مشوره / یادښت",doctor_name:"د ډاکټر نوم"};
function vPad(){
  const pad=D.pad;
  return `<div class="card"><h2>زما د نسخې پیډ</h2>
  <p class="small">خپل چاپي پیډ عکس اپلوډ کړئ، ځایونه په کشولو وټاکئ، بیا نسخه یوازې معلومات
  په هماغو ځایونو کې چاپوي — ستاسو په چاپي پیډ منظم راځي.</p>
  <div class="row"><div><label>ډول</label><select id="pad_mode">
    <option value="system" ${pad.mode==="system"?"selected":""}>د سیستم ډیزاین</option>
    <option value="image" ${pad.mode==="image"?"selected":""}>زما خپل چاپي پیډ (عکس)</option></select></div>
  <div><label>د سیستم ډیزاین</label><select id="pad_tpl">
    <option value="teal" ${pad.template==="teal"?"selected":""}>شنه/فیروزه‌یي کلاسیک</option>
    <option value="blue" ${pad.template==="blue"?"selected":""}>نیلي مسلکي</option>
    <option value="minimal" ${pad.template==="minimal"?"selected":""}>ساده سپین</option></select></div>
  <div><label>د پیډ عکس</label><input type="file" id="pad_img" accept="image/*" onchange="padImgChanged()"></div></div>
  <div class="padwrap" id="padWrap">
    ${pad.image?`<img class="bg" id="padBg" src="${pad.image}">`:`<img class="bg" id="padBg" style="display:none">`}
    ${Object.keys(PAD_LABELS).map(k=>{const f=pad.fields[k];
      return `<div class="padfield" data-k="${k}" style="left:${f.x}%;top:${f.y}%;font-size:${f.size}px;
      ${f.enabled?"":"opacity:.35"}">${PAD_LABELS[k]}</div>`;}).join("")}
  </div>
  <div class="grid">${Object.keys(PAD_LABELS).map(k=>{const f=pad.fields[k];
    return `<label style="display:flex;gap:6px;align-items:center">
    <input type="checkbox" id="pf_en_${k}" ${f.enabled?"checked":""} style="width:auto;margin:0">
    ${PAD_LABELS[k]} — اندازه <input type="number" id="pf_sz_${k}" value="${f.size}" style="width:64px;margin:0"></label>`;}).join("")}</div>
  <div class="row"><button onclick="savePad()">پیډ ثبت کړه</button>
  <button class="btn2" onclick="padPreview(true)">مخکتنه له عکس سره چاپ</button>
  <button class="btn2" onclick="padPreview(false)">یوازې معلومات چاپ (په چاپي پیډ)</button></div></div>`;
}
let padImageData="";
async function padImgChanged(){ padImageData=await fileToDataUrl($("pad_img"),1200);
  const bg=$("padBg"); bg.src=padImageData; bg.style.display=""; $("pad_mode").value="image"; }
function initPadDrag(){
  document.querySelectorAll(".padfield").forEach(el=>{
    el.addEventListener("pointerdown",e=>{
      el.setPointerCapture(e.pointerId);
      const wrap=$("padWrap").getBoundingClientRect();
      const move=ev=>{
        const x=Math.min(100,Math.max(0,(ev.clientX-wrap.left)/wrap.width*100));
        const y=Math.min(100,Math.max(0,(ev.clientY-wrap.top)/wrap.height*100));
        el.style.left=x+"%"; el.style.top=y+"%"; };
      const up=()=>{ el.removeEventListener("pointermove",move);
        el.removeEventListener("pointerup",up); };
      el.addEventListener("pointermove",move); el.addEventListener("pointerup",up);
    });
  });
}
function collectPadFields(){ const fields={};
  document.querySelectorAll(".padfield").forEach(el=>{ const k=el.dataset.k;
    fields[k]={x:parseFloat(el.style.left),y:parseFloat(el.style.top),
      size:Number($("pf_sz_"+k).value)||11,enabled:$("pf_en_"+k).checked}; });
  return fields; }
async function savePad(){
  try{ const r=await api("savePad",{mode:$("pad_mode").value,template:$("pad_tpl").value,
      image:padImageData,fields:collectPadFields()});
    D.pad=r.pad; padImageData=""; flash("✅ پیډ ثبت شو."); await refresh(); view="pad"; renderNav(); render();
  }catch(e){ flash(e.message,false); render(); }
}
function padPreview(withBg){
  const rx={created:new Date().toISOString(),diagnosis:"مثال تشخیص",notes:"مثال مشوره",
    items:[{medicine:"Paracetamol 500mg",dose:"1x3",duration:"5 ورځې",instructions:"له خوراک وروسته"}]};
  const pat={name:"مثال ناروغ",code:"H-000001",phone:"0700000000",age:"30",gender:"نارینه",father:"پلار"};
  D.pad={...D.pad,mode:$("pad_mode").value,template:$("pad_tpl").value,
    image:padImageData||D.pad.image,fields:collectPadFields()};
  printRx(rx,pat,[{testName:"CBC"}],withBg);
}

;

function vEmergency(){
  return `<div class="card"><h2>ایمرجنسي — حیاتي نښې او درملنه</h2>
  <label>ناروغ</label>${patientSelect("em_patient")}
  <div class="row"><div><label>BP</label><input id="em_bp" placeholder="120/80"></div>
  <div><label>نبض</label><input id="em_pulse"></div>
  <div><label>تودوخه</label><input id="em_temp"></div>
  <div><label>SpO2</label><input id="em_spo2"></div></div>
  <label>ټریاژ (لومړیتوب)</label><select id="em_triage">
  <option value="red">🔴 سور — عاجل</option><option value="yellow" selected>🟡 ژېړ — منځنی</option>
  <option value="green">🟢 شین — عادي</option></select>
  <label>درملنه</label><textarea id="em_treat" rows="3"></textarea>
  <label>درمل</label><input id="em_meds">
  <label>یادښت</label><input id="em_notes">
  <button onclick="saveEmergency()">ثبت کړه</button></div>
  <div class="card"><h3>ایمرجنسي کتار (د ټریاژ له مخې: سور → ژېړ → شین)</h3>
  ${[...D.emergency].sort((a,b)=>({red:0,yellow:1,green:2}[a.triage||"yellow"]-{red:0,yellow:1,green:2}[b.triage||"yellow"]))
    .slice(0,40).map(e=>`<p>${{red:"🔴",yellow:"🟡",green:"🟢"}[e.triage||"yellow"]}
    <b>${esc(e.patientName)}</b> (${esc(e.patientCode)}) — ${esc(e.created)}<br>
  BP ${esc(e.bp)} | نبض ${esc(e.pulse)} | تودوخه ${esc(e.temp)} | SpO2 ${esc(e.spo2)}<br>
  ${esc(e.treatment)} ${esc(e.medicines)}</p>`).join("")||"<p>نشسته.</p>"}</div>`;
}
async function saveEmergency(){ await act(()=>api("addEmergency",{
  patientId:Number($("em_patient").value),triage:$("em_triage").value,bp:$("em_bp").value,pulse:$("em_pulse").value,
  temp:$("em_temp").value,spo2:$("em_spo2").value,treatment:$("em_treat").value,
  medicines:$("em_meds").value,notes:$("em_notes").value}),"✅ ایمرجنسي ثبت شوه."); }
function vPharmacy(){
  const r=D.user.role, canBuy=r==="admin"||r==="pharmacy_purchase", canSell=r==="admin"||r==="pharmacy_seller";
  const today=new Date().toISOString().slice(0,10);
  const days=(D.settings&&D.settings.expiryAlertDays)||30;
  const expiring=D.medicines.filter(m=>m.expiry&&m.stock>0&&(new Date(m.expiry)-new Date(today))/864e5<=days);
  return `${expiring.length?`<div class="warn">⚠️ <b>د ختمېدو خبرداری (${days} ورځې):</b>
    ${expiring.map(m=>`${esc(m.name)} ${esc(m.strength||"")} — ${esc(m.expiry)}${m.expiry<today?" (ختم شوی!)":""}`).join("؛ ")}</div>`:""}
  <div class="card"><h2>دواخانه — سټاک</h2>
  <div style="overflow:auto"><table><tr><th>درمل</th><th>جنریک</th><th>بڼه/قوت</th><th>سټاک</th><th>د پلور قیمت</th><th>ختمېږي</th></tr>
  ${D.medicines.map(m=>`<tr><td>${esc(m.name)} ${m.stock<=m.lowThreshold?'<span class="badge">کم سټاک</span>':""}</td>
  <td>${esc(m.generic||"")}</td><td>${esc(m.form||"")} ${esc(m.strength||"")}</td>
  <td><b>${m.stock}</b></td><td>${money(m.price)}</td><td>${esc(m.expiry||"—")}</td></tr>`).join("")||'<tr><td colspan="6">درمل نشته — له ایکسل څخه یې پورته کړئ.</td></tr>'}
  </table></div></div>
  <div class="grid">
  <div class="card"><h3>نوی درمل ثبت کړئ</h3>
    <label>نوم</label><input id="md_name"><label>جنریک</label><input id="md_generic">
    <div class="row"><div><label>بڼه</label><input id="md_form" placeholder="Tablet/Syrup"></div>
    <div><label>قوت</label><input id="md_strength" placeholder="500mg"></div></div>
    <div class="row"><div><label>د پلور قیمت</label><input id="md_price" type="number"></div>
    <div><label>د پرچیز قیمت</label><input id="md_pprice" type="number"></div>
    <div><label>ختمېږي</label><input id="md_expiry" type="date"></div></div>
    <button onclick="saveMedicine()">ثبت کړه</button></div>
  ${canBuy?`<div class="card"><h3>پرچیز (یوازې پرچیز یوزر)</h3>
    <label>درمل</label><select id="buy_med">${D.medicines.map(m=>`<option value="${m.id}">${esc(m.name)} ${esc(m.strength||"")}</option>`).join("")}</select>
    <div class="row"><div><label>مقدار</label><input id="buy_qty" type="number"></div>
    <div><label>د یو قیمت (پرچیز)</label><input id="buy_cost" type="number"></div>
    <div><label>عرضه کوونکی</label><input id="buy_sup"></div></div>
    <button onclick="doPurchase()">پرچیز ثبت کړه</button>
    <h4>وروستي پرچیزونه</h4>${D.purchases.slice(0,10).map(p=>`<p>${esc(p.medicineName)} x${p.qty} — ${money(p.total)} (${esc(p.created)})</p>`).join("")}</div>`
  :`<div class="card warn">⛔ سیلر پرچیز نه شي کولای — پرچیز یوازې د پرچیز یوزر کار دی.</div>`}
  ${canSell?`<div class="card"><h3>پلور (یوازې سیلر)</h3>
    <label>پېرودونکی / د ناروغ ID</label><input id="sell_cust">
    <div id="sellRows">${sellRow()}</div>
    <button class="btn2" onclick="$('sellRows').insertAdjacentHTML('beforeend',sellRow())">+ بل درمل</button>
    <br><br><button onclick="doSell()">وپلوره او رسید چاپ کړه</button>
    <h4>وروستي پلورونه</h4>${D.sales.slice(0,10).map(s=>`<p>${money(s.total)} افغانۍ — ${esc(s.customer)} (${esc(s.created)})</p>`).join("")}</div>`
  :`<div class="card warn">⛔ پرچیز پلور نه شي کولای — پلور یوازې د سیلر کار دی.</div>`}
  </div>`;
}
function sellRow(){ return `<div class="row sellrow">
  <select class="s_med">${D.medicines.map(m=>`<option value="${m.id}">${esc(m.name)} ${esc(m.strength||"")} — ${money(m.price)} (سټاک ${m.stock})</option>`).join("")}</select>
  <input class="s_qty" type="number" value="1" style="max-width:110px"></div>`; }
async function saveMedicine(){ await act(()=>api("saveMedicine",{name:$("md_name").value,
  generic:$("md_generic").value,form:$("md_form").value,strength:$("md_strength").value,
  price:Number($("md_price").value),purchasePrice:Number($("md_pprice").value),
  expiry:$("md_expiry").value}),"✅ درمل ثبت شو."); }
async function doPurchase(){ await act(()=>api("purchase",{medicineId:Number($("buy_med").value),
  qty:Number($("buy_qty").value),cost:Number($("buy_cost").value),supplier:$("buy_sup").value}),
  "✅ پرچیز ثبت شو، سټاک زیات شو."); }
async function doSell(){
  try{ const items=[...document.querySelectorAll(".sellrow")].map(r=>({
      medicineId:Number(r.querySelector(".s_med").value),qty:Number(r.querySelector(".s_qty").value)}));
    const r=await api("sell",{customer:$("sell_cust").value,patientCode:$("sell_cust").value,items});
    if(r.warnings&&r.warnings.length) alert(r.warnings.map(w=>w.message).join("\n"));
    await refresh();
    printHTML(`<div class="report"><div class="rhead"><div><h2>🏥 ${esc(D.hospital)}</h2>
      <div>د دواخانې رسید</div></div><div>${esc(r.sale.created)}</div></div>
      <table><tr><th>درمل</th><th>مقدار</th><th>قیمت</th><th>جمله</th></tr>
      ${r.sale.items.map(i=>`<tr><td>${esc(i.medicineName)}</td><td>${i.qty}</td>
      <td>${money(i.price)}</td><td>${money(i.qty*i.price)}</td></tr>`).join("")}
      <tr><th>ټولټال</th><th></th><th></th><th>${money(r.sale.total)} افغانۍ</th></tr></table></div>`);
  }catch(e){ flash(e.message,false); render(); }
}
function catalogSection(dept){
  const r=D.user.role;
  const canEdit=r==="admin"||r==="reception"||r==="administration"||r===dept;
  const items=D.catalog.filter(c=>c.dept===dept&&(c.active||r==="admin"));
  return `<div class="card"><h3>${ROLES[dept]} — معاینات او نرخونه (${items.length})</h3>
  <div style="overflow:auto"><table><tr><th>معاینه</th><th>نارمل حد</th><th>قیمت (افغانۍ)</th>${canEdit?"<th></th>":""}</tr>
  ${items.map(c=>`<tr><td>${esc(c.name)}${c.active?"":' <span class="pill unpaid">غیرفعال</span>'}</td>
    <td class="small">${esc(c.normalRange||"—")}</td>
    <td>${canEdit?`<input type="number" id="price_${c.id}" value="${c.price}" style="width:110px;margin:0">`:money(c.price)}</td>
    ${canEdit?`<td><button class="btn2" onclick="savePrice(${c.id},'${dept}')">ثبت</button></td>`:""}</tr>`).join("")}
  </table></div>
  ${canEdit?`<h4>نوې معاینه ثبت کړئ (${ROLES[dept]})</h4>
  <div class="row"><input id="nc_name_${dept}" placeholder="د معاینې نوم">
  <input id="nc_price_${dept}" type="number" placeholder="قیمت">
  <input id="nc_range_${dept}" placeholder="نارمل حد (اختیاري)">
  <button onclick="addCatalog('${dept}')">ثبت کړه</button></div>`:""}
  </div>`;
}
function vCatalog(){
  return `<div class="warn">💡 نرخونه چې <b>0</b> دي، اډمین/رسیپشن/د بخش یوزر یې خپل اصلي قیمت ته بدل کړي.
  هر بدلون په آډیټ لاګ کې ثبتېږي.</div>`+DEPTS.map(catalogSection).join("");
}
async function savePrice(id,dept){ const c=D.catalog.find(x=>x.id===id);
  await act(()=>api("saveCatalog",{id,name:c.name,dept,price:Number($("price_"+id).value),
    normalRange:c.normalRange||""}),"✅ قیمت ثبت شو."); }
async function addCatalog(dept){ await act(()=>api("saveCatalog",{
  name:$("nc_name_"+dept).value,dept,price:Number($("nc_price_"+dept).value),
  normalRange:$("nc_range_"+dept).value}),"✅ نوې معاینه ثبت شوه."); }
function vNotifications(){
  return `<div class="card"><h2>نوټیفیکیشنونه</h2>
  <button class="btn2" onclick="markRead()">ټول لوستل شوي وګڼه</button><br><br>
  ${D.notifications.map(n=>`<div class="card" style="border:1px solid #e2ebef;${n.read?"opacity:.65":""}">
  <b>${esc(n.title)}</b><br><span style="white-space:pre-wrap">${esc(n.body)}</span>
  <br><span class="small">${esc(n.created)}</span></div>`).join("")||"<p>نشسته.</p>"}</div>`;
}
async function markRead(){ await act(()=>api("markNotificationsRead")); }
function vUsers(){
  return `<div class="card"><h2>نوی یوزر جوړ کړئ (هرې برخې ته جلا)</h2>
  <div class="row"><div><label>نوم</label><input id="nu_name"></div>
  <div><label>یوزرنېم</label><input id="nu_user" dir="ltr"></div>
  <div><label>پاسورډ</label><input id="nu_pass"></div>
  <div><label>بخش</label><select id="nu_role">${Object.keys(ROLES).map(r=>
    `<option value="${r}">${ROLES[r]}</option>`).join("")}</select></div>
  <div><label>څانګه (Department)</label><select id="nu_dept"><option value="">—</option>
    ${(D.departments||[]).map(d=>`<option value="${d.key}">${esc(d.namePs)}</option>`).join("")}</select></div></div>
  <button onclick="createUser()">یوزر جوړ کړه</button></div>
  <div class="card"><h3>ټول یوزران</h3><div style="overflow:auto">
  <table><tr><th>نوم</th><th>یوزرنېم</th><th>بخش</th><th>کمیشن %</th><th>حالت</th><th>عمل</th></tr>
  ${D.users.map(u=>`<tr><td>${esc(u.name)}</td><td dir="ltr">${esc(u.username)}</td>
  <td>${esc(u.roleName)}${u.department?`<br><span class="pill">${esc(deptName(u.department))}</span>`:""}</td>
  <td>${u.role==="doctor"?`<input type="number" id="comm_${u.id}" value="${u.commissionPct||0}" style="width:70px;margin:0">
    <button class="btn2" onclick="saveCommission(${u.id})">ثبت</button>`:"—"}</td>
  <td>${u.active?'<span class="pill completed">فعال</span>':'<span class="pill unpaid">غیرفعال</span>'}</td>
  <td><button class="btn2" onclick="toggleUser(${u.id},${!u.active})">${u.active?"غیرفعال کړه":"فعال کړه"}</button>
  <button class="btn2" onclick="resetPass(${u.id})">نوی پاسورډ</button></td></tr>`).join("")}
  </table></div></div>`;
}
async function createUser(){ await act(()=>api("createUser",{name:$("nu_name").value,
  username:$("nu_user").value,password:$("nu_pass").value,role:$("nu_role").value,
  department:$("nu_dept").value}),
  "✅ یوزر جوړ شو."); }
async function toggleUser(id,active){ await act(()=>api("updateUser",{userId:id,active})); }
async function resetPass(id){ const p=prompt("نوی پاسورډ ولیکئ (لږ تر لږه ۴ توري):");
  if(p) await act(()=>api("updateUser",{userId:id,password:p}),"✅ پاسورډ بدل شو."); }
async function saveCommission(id){ await act(()=>api("updateUser",
  {userId:id,commissionPct:Number($("comm_"+id).value)}),"✅ کمیشن ثبت شو."); }
function vAudit(){
  return `<div class="card"><h2>آډیټ لاګ</h2><div style="overflow:auto">
  <table><tr><th>نېټه</th><th>یوزر</th><th>عمل</th><th>تفصیل</th></tr>
  ${D.audit.map(a=>`<tr><td>${esc(a.created)}</td><td>${esc(a.userName)}</td>
  <td>${esc(a.action)}</td><td>${esc(a.detail)}</td></tr>`).join("")}</table></div></div>`;
}
function vAccounts(){
  return `<div class="card"><h2>حسابونه</h2>
  <div class="row"><div><label>له نېټې</label><input id="ac_from" type="date"></div>
  <div><label>تر نېټې</label><input id="ac_to" type="date"></div>
  <div><label>بخش</label><select id="ac_dept"><option value="">ټول</option>
    ${DEPTS.map(d=>`<option value="${d}">${ROLES[d]}</option>`).join("")}</select></div>
  <div><label>ډاکټر</label><select id="ac_doc">${doctorOptions(0)}</select></div></div>
  <button onclick="loadAccounts()">وګوره</button>
  <button class="btn2" onclick="downloadCSV()">CSV ډانلوډ</button>
  <div id="acOut"></div></div>`;
}
let lastAccounts=null;
async function loadAccounts(){
  try{ const r=await api("accountsData",{from:$("ac_from").value,to:$("ac_to").value,
      dept:$("ac_dept").value,doctorId:Number($("ac_doc").value)});
    lastAccounts=r;
    $("acOut").innerHTML=`<div class="grid" style="margin-top:14px">
    <div class="card"><div class="stat">${money(r.totals.testsIncome)}</div>د معایناتو عاید</div>
    <div class="card"><div class="stat">${money(r.totals.pharmacySales)}</div>د دواخانې پلور</div>
    <div class="card"><div class="stat">${money(r.totals.pharmacyPurchases)}</div>د دواخانې پرچیز</div>
    <div class="card"><div class="stat">${money(r.totals.unpaid)}</div>تادیه پاتې</div></div>
    <h3>د بخش له مخې</h3>${Object.entries(r.byDept).map(([d,v])=>
      `<p>${ROLES[d]||d}: <b>${money(v)}</b> افغانۍ</p>`).join("")||"<p>نشسته.</p>"}
    <h3>د ډاکټر له مخې</h3>${Object.entries(r.byDoctor).map(([d,v])=>
      `<p>${esc(d)}: <b>${money(v)}</b> افغانۍ</p>`).join("")||"<p>نشسته.</p>"}
    <h3>تادیات</h3><table><tr><th>نېټه</th><th>مبلغ</th><th>طریقه</th><th>اخیستونکی</th></tr>
    ${r.payments.slice(0,100).map(p=>`<tr><td>${esc(p.created)}</td><td>${money(p.amount)}</td>
    <td>${esc(p.method)}</td><td>${esc(p.receivedByName||"")}</td></tr>`).join("")}</table>`;
  }catch(e){ $("acOut").innerHTML=`<div class="err">${esc(e.message)}</div>`; }
}
function downloadCSV(){
  if(!lastAccounts){ alert("لومړی حسابونه وګورئ."); return; }
  const rows=[["date","amount","method","received_by","items"]];
  for(const p of lastAccounts.payments) rows.push([p.created,p.amount,p.method,
    p.receivedByName||"",(p.items||[]).map(i=>i.testName).join("; ")]);
  const csv=rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(",")).join("\n");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv"}));
  a.download="hospital-accounts.csv"; a.click();
}
function vSettings(){
  return `<div class="card"><h2>تنظیمات</h2>
  <label>د روغتون نوم</label><input id="set_hosp" value="${esc(D.hospital)}">
  <button onclick="saveHospital()">ثبت کړه</button>
  <br><br><label>د درملو د ختمېدو خبرداری (څو ورځې مخکې)</label>
  <input id="set_exp" type="number" value="${(D.settings&&D.settings.expiryAlertDays)||30}">
  <button onclick="saveExpiryDays()">ثبت کړه</button></div>
  <div class="card"><h3>بیک اپ</h3>
  <p class="small">هره ورځ په خپله یو بیک اپ اخیستل کېږي (د ورځې لومړی ننوتل)، وروستي ۱۴ ورځې ساتل کېږي.</p>
  <button onclick="downloadBackup()">اوسنی بیک اپ ډانلوډ کړه (JSON)</button>
  <button class="btn2" onclick="listBackups()">د ورځني بیک اپونو لېست</button>
  <div id="backupOut"></div></div>`;
}
async function saveHospital(){ await act(()=>api("updateHospital",{hospital:$("set_hosp").value}),
  "✅ ثبت شو."); }
async function saveExpiryDays(){ await act(()=>api("saveSettings",
  {expiryAlertDays:Number($("set_exp").value)}),"✅ ثبت شو."); }
async function downloadBackup(){
  try{ const r=await api("exportBackup");
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(r.backup,null,2)],{type:"application/json"}));
    a.download="hospital-backup.json"; a.click();
  }catch(e){ alert(e.message); }
}
async function listBackups(){
  try{ const r=await api("listBackups");
    $("backupOut").innerHTML=r.backups.length?`<table><tr><th>ورځ</th><th>اخیستل شوی</th><th></th></tr>
    ${r.backups.map(b=>`<tr><td>${esc(b.day)}</td><td>${esc(b.created)}</td>
    <td><button class="btn2" onclick="dlBackup('${b.day}')">ډانلوډ</button>
    <button class="danger" onclick="restoreBackup('${b.day}')">بېرته راوړه (Restore)</button></td></tr>`).join("")}</table>`
    :"<p>لا بیک اپ نشته — سبا به په خپله واخیستل شي.</p>";
  }catch(e){ $("backupOut").innerHTML=`<div class="err">${esc(e.message)}</div>`; }
}
async function dlBackup(day){
  try{ const r=await api("downloadBackup",{day});
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(r.backup,null,2)],{type:"application/json"}));
    a.download="hospital-backup-"+day+".json"; a.click();
  }catch(e){ alert(e.message); }
}
async function restoreBackup(day){
  if(!confirm("ډاډه یاست؟ اوسنۍ ډاټا به د "+day+" په بیک اپ بدله شي.")) return;
  await act(()=>api("restoreBackup",{day}),"✅ بیک اپ بېرته راوړل شو.");
}

;

function vQueue(){
  const today=new Date().toISOString().slice(0,10);
  const todays=D.appointments.filter(a=>a.date===today);
  return `<div class="card"><h2>نوبت / ټوکن ورکړئ</h2>
  <label>ناروغ</label>${patientSelect("ap_patient")}
  <div class="row"><div><label>ډاکټر</label><select id="ap_doctor">${doctorOptions(0)}</select></div>
  <div><label>یا بخش</label><select id="ap_dept"><option value="">—</option>
  ${DEPTS.concat(["emergency"]).map(d=>`<option value="${d}">${ROLES[d]}</option>`).join("")}</select></div>
  <div><label>نېټه</label><input id="ap_date" type="date" value="${today}"></div></div>
  <button onclick="createAppt()">ټوکن ورکړه او چاپ کړه</button>
  <p class="small">د انتظار سکرین: <a href="display" target="_blank" dir="ltr">${BASE}display</a>
  (په تلویزیون/سکرین کې یې پرانیزئ — یوازې ټوکن او ډاکټر ښيي، د ناروغ نوم نه)</p></div>
  <div class="card"><h3>د نن ورځې نوبتونه</h3>
  <table><tr><th>ټوکن</th><th>ناروغ</th><th>ډاکټر/بخش</th><th>حالت</th><th></th></tr>
  ${todays.map(a=>`<tr><td><b style="font-size:20px">${a.token}</b></td>
  <td>${esc(a.patientName)} (${esc(a.patientCode)})</td><td>${esc(a.doctorName)}</td>
  <td>${{waiting:"په تمه",called:"رابلل شوی",done:"بشپړ",cancelled:"لغوه"}[a.status]}</td>
  <td>${a.status==="waiting"?`<button class="btn2" onclick="apptStatus(${a.id},'called')">راوبله</button>`:""}
  ${a.status==="called"?`<button class="btn2" onclick="apptStatus(${a.id},'done')">بشپړ شو</button>`:""}
  ${a.status==="waiting"?`<button class="btn2" onclick="apptStatus(${a.id},'cancelled')">لغوه</button>`:""}</td></tr>`).join("")}
  </table></div>`;
}
async function createAppt(){
  try{ const r=await api("createAppointment",{patientId:Number($("ap_patient").value),
      doctorId:Number($("ap_doctor").value),dept:$("ap_dept").value,date:$("ap_date").value});
    const pat=D.patients.find(p=>p.id===r.appointment.patientId)||{};
    const doc=D.users.find(u=>u.id===r.appointment.doctorId);
    await refresh();
    printHTML(`<div style="text-align:center;font-family:Tahoma;padding:20px;border:2px solid #000;max-width:300px;margin:auto">
    <b>${esc(D.hospital)}</b><div style="font-size:64px;font-weight:800">${r.appointment.token}</div>
    <div>${esc(pat.name||"")} (${esc(pat.code||"")})</div>
    <div>${doc?"ډاکټر "+esc(doc.name):esc(ROLES[r.appointment.dept]||"")} — ${esc(r.appointment.date)}</div></div>`);
  }catch(e){ flash(e.message,false); render(); }
}
async function apptStatus(id,status){ await act(()=>api("setAppointmentStatus",
  {appointmentId:id,status})); }
function vBeds(){
  const wards=[...new Set(D.beds.map(b=>b.ward))];
  return `<div class="card"><h2>بسترونه او وارډونه</h2>
  <p>ټول: ${D.beds.length} | نیول شوي: ${D.beds.filter(b=>b.patientId).length} |
  خالي: ${D.beds.filter(b=>!b.patientId).length}</p>
  ${wards.map(w=>`<h3>${esc(w)}</h3><div class="grid">
    ${D.beds.filter(b=>b.ward===w).map(b=>`<div class="card" style="border:2px solid ${b.patientId?"#b3261e":"#0b6e5a"}">
    <b>${esc(b.name)}</b><br>${b.patientId
      ?`🔴 ${esc(b.patientName)} (${esc(b.patientCode)})<br><span class="small">${esc(b.admittedAt)}</span>
        <br><button class="btn2" onclick="discharge(${b.id})">رخصت کړه</button>`
      :`🟢 خالي<br><select id="admit_${b.id}"><option value="">ناروغ وټاکئ</option>
        ${D.patients.map(p=>`<option value="${p.id}">${esc(p.name)} (${esc(p.code)})</option>`).join("")}</select>
        <button class="btn2" onclick="admit(${b.id})">بستر کړه</button>`}
    </div>`).join("")}</div>`).join("")}
  ${["admin","administration"].includes(D.user.role)?`<h3>نوی بستر</h3>
  <div class="row"><input id="bed_ward" placeholder="وارډ"><input id="bed_name" placeholder="د بستر نوم">
  <button onclick="addBed()">زیات کړه</button></div>`:""}</div>
  <div class="card"><h2>عملیات خونه — مهالوېش</h2>
  <label>ناروغ</label>${patientSelect("op_patient")}
  <div class="row"><div><label>د عملیاتو ډول</label><input id="op_type"></div>
  <div><label>ډاکټر</label><select id="op_doctor">${doctorOptions(0)}</select></div>
  <div><label>نېټه</label><input id="op_date" type="date"></div>
  <div><label>وخت</label><input id="op_time" type="time"></div>
  <div><label>خونه</label><input id="op_room" value="عملیات خونه ۱"></div></div>
  <button onclick="saveOp()">عملیات ثبت کړه</button>
  <table><tr><th>نېټه/وخت</th><th>ناروغ</th><th>عملیات</th><th>ډاکټر</th><th>خونه</th><th>حالت</th></tr>
  ${D.operations.map(o=>`<tr><td>${esc(o.date)} ${esc(o.time)}</td>
  <td>${esc(o.patientName)} (${esc(o.patientCode)})</td><td>${esc(o.type)}</td>
  <td>${esc(o.doctorName)}</td><td>${esc(o.room)}</td><td>${esc(o.status)}</td></tr>`).join("")}</table></div>`;
}
async function admit(bedId){ await act(()=>api("admitPatient",
  {bedId,patientId:Number($("admit_"+bedId).value)}),"✅ ناروغ بستر شو."); }
async function discharge(bedId){ await act(()=>api("dischargeBed",{bedId}),"✅ ناروغ رخصت شو."); }
async function addBed(){ await act(()=>api("saveBed",{ward:$("bed_ward").value,
  name:$("bed_name").value}),"✅ بستر زیات شو."); }
async function saveOp(){ await act(()=>api("saveOperation",{patientId:Number($("op_patient").value),
  type:$("op_type").value,doctorId:Number($("op_doctor").value),date:$("op_date").value,
  time:$("op_time").value,room:$("op_room").value}),"✅ عملیات ثبت شو."); }
function vBlood(){
  return `<div class="card"><h2>د وینې بانک</h2><div class="grid">
  ${D.bloodStock.map(b=>`<div class="card" style="border:2px solid ${b.units<=2?"#b3261e":"#0b6e5a"}">
    <div class="stat" dir="ltr">${esc(b.group)}</div>${b.units} واحدونه
    ${b.units<=2?'<br><span class="badge">کم سټاک ⚠️</span>':""}</div>`).join("")}</div>
  <h3>وینه زیاته کړه</h3><div class="row">
  <select id="bl_group">${D.bloodStock.map(b=>`<option>${b.group}</option>`).join("")}</select>
  <input id="bl_units" type="number" placeholder="واحدونه">
  <input id="bl_expiry" type="date">
  <button onclick="addBlood()">زیاته کړه</button></div>
  <h3>وینه وکاروه</h3><div class="row">
  <select id="bu_group">${D.bloodStock.map(b=>`<option>${b.group}</option>`).join("")}</select>
  <input id="bu_units" type="number" placeholder="واحدونه">
  <input id="bu_patient" placeholder="د ناروغ ID">
  <button onclick="useBlood()">وکاروه</button></div>
  <h3>موجودې کڅوړې</h3><table><tr><th>ګروپ</th><th>واحدونه</th><th>ختمېږي</th></tr>
  ${D.bloodBatches.map(b=>`<tr><td dir="ltr">${esc(b.group)}</td><td>${b.units}</td>
  <td>${esc(b.expiry||"—")}</td></tr>`).join("")}</table></div>`;
}
async function addBlood(){ await act(()=>api("addBlood",{group:$("bl_group").value,
  units:Number($("bl_units").value),expiry:$("bl_expiry").value}),"✅ وینه زیاته شوه."); }
async function useBlood(){ await act(()=>api("useBlood",{group:$("bu_group").value,
  units:Number($("bu_units").value),patientCode:$("bu_patient").value}),"✅ وینه وکارول شوه."); }
function vStaff(){
  const today=new Date().toISOString().slice(0,10);
  const month=today.slice(0,7);
  return `<div class="card"><h2>حاضري</h2>
  <div class="row"><div><label>کارکوونکی</label><select id="att_user">
    ${D.users.map(u=>`<option value="${u.id}">${esc(u.name)} — ${esc(u.roleName)}</option>`).join("")}</select></div>
  <div><label>نېټه</label><input id="att_date" type="date" value="${today}"></div>
  <div><label>حالت</label><select id="att_status"><option value="present">حاضر</option>
  <option value="absent">غیرحاضر</option><option value="leave">رخصتي</option></select></div></div>
  <button onclick="markAtt()">حاضري ثبت کړه</button>
  <table><tr><th>نېټه</th><th>کارکوونکی</th><th>حالت</th></tr>
  ${D.attendance.slice(0,60).map(a=>{const u=D.users.find(x=>x.id===a.userId);
    return `<tr><td>${esc(a.date)}</td><td>${esc(u?u.name:a.userId)}</td>
    <td>${{present:"حاضر",absent:"غیرحاضر",leave:"رخصتي"}[a.status]}</td></tr>`;}).join("")}</table></div>
  ${D.user.role==="admin"?`<div class="card"><h2>معاشونه</h2>
  <div class="row"><div><label>کارکوونکی</label><select id="sal_user">
    ${D.users.map(u=>`<option value="${u.id}">${esc(u.name)}</option>`).join("")}</select></div>
  <div><label>میاشت</label><input id="sal_month" type="month" value="${month}"></div>
  <div><label>مبلغ</label><input id="sal_amount" type="number"></div>
  <div><label>ورکړل شوی؟</label><select id="sal_paid"><option value="1">هو</option><option value="0">نه</option></select></div></div>
  <button onclick="saveSalary()">معاش ثبت کړه</button>
  <table><tr><th>میاشت</th><th>کارکوونکی</th><th>مبلغ</th><th>حالت</th></tr>
  ${D.salaries.map(s=>{const u=D.users.find(x=>x.id===s.userId);
    return `<tr><td>${esc(s.month)}</td><td>${esc(u?u.name:"")}</td><td>${money(s.amount)}</td>
    <td>${s.paid?"ورکړل شوی":"پاتې"}</td></tr>`;}).join("")}</table></div>
  <div class="card"><h2>د ډاکټرانو کمیشن راپور</h2>
  <button onclick="loadCommission()">راپور وګوره</button><div id="commOut"></div></div>`:""}`;
}
async function markAtt(){ await act(()=>api("markAttendance",{userId:Number($("att_user").value),
  date:$("att_date").value,status:$("att_status").value}),"✅ حاضري ثبت شوه."); }
async function saveSalary(){ await act(()=>api("saveSalary",{userId:Number($("sal_user").value),
  month:$("sal_month").value,amount:Number($("sal_amount").value),
  paid:$("sal_paid").value==="1"}),"✅ معاش ثبت شو."); }
async function loadCommission(){
  try{ const r=await api("commissionReport",{});
    $("commOut").innerHTML=`<table><tr><th>ډاکټر</th><th>کمیشن %</th><th>معاینات</th>
    <th>نسخې/لیدنې</th><th>ټول عاید</th><th>کمیشن</th></tr>
    ${r.rows.map(x=>`<tr><td>${esc(x.doctorName)}</td><td>${x.commissionPct}%</td>
    <td>${x.orders}</td><td>${x.visits}</td><td>${money(x.gross)}</td>
    <td><b>${money(x.commission)}</b></td></tr>`).join("")}</table>`;
  }catch(e){ $("commOut").innerHTML=`<div class="err">${esc(e.message)}</div>`; }
}

;

// ---------- Excel/CSV bulk import (in-browser, no CDN) ----------
function vImport(){
  return `<div class="card"><h2>له ایکسل څخه ټولې دواوې او معاینات په یو ځل پورته کړئ</h2>
  <p class="small">یو فایل (.xlsx یا .csv) وټاکئ چې پکې معاینات او دواوې دواړه وي.
  په ایکسل کې دوه شیټونه جوړ کړئ: <b>Tests</b> او <b>Medicines</b> — یا لاندې ټېمپلېټ ډانلوډ کړئ او ډک یې کړئ.
  که معاینه/درمل مخکې وي، تازه کېږي (ډبل نه جوړېږي).</p>
  <div class="row">
  <button class="btn2" onclick="downloadTemplate('tests')">د معایناتو ټېمپلېټ (CSV)</button>
  <button class="btn2" onclick="downloadTemplate('meds')">د دواوو ټېمپلېټ (CSV)</button>
  <button class="btn2" onclick="downloadTemplate('both')">ګډ ټېمپلېټ — دواړه په یو فایل کې</button></div>
  <br><label>ایکسل/CSV فایل وټاکئ</label>
  <input type="file" id="imp_file" accept=".xlsx,.csv">
  <button onclick="doImport()">پورته کړه</button>
  <div id="impOut"></div></div>`;
}
function downloadTemplate(kind){
  let csv="";
  if(kind==="tests") csv="name,department,price,normal_range\nCBC — د وینې بشپړ معاینه,lab,300,4,000-11,000\nChest X-Ray,xray,500,\n";
  else if(kind==="meds") csv="name,generic,strength_form,sale_price,purchase_price,stock,expiry\nParacetamol,Paracetamol,500mg Tablet,50,30,100,2027-12-31\nAmoxicillin,Amoxicillin,250mg Capsule,120,80,50,2027-06-30\n";
  else csv="type,name,department,price,normal_range,generic,strength_form,sale_price,purchase_price,stock,expiry\ntest,CBC,lab,300,,,,,,,\nmedicine,Paracetamol,,,,Paracetamol,500mg Tablet,50,30,100,2027-12-31\n";
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv"}));
  a.download="hospital-template-"+kind+".csv"; a.click();
}
function parseCSV(text){
  const rows=[];let row=[],cell="",q=false;
  text=text.replace(/^\ufeff/,"");
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){ if(c==='"'){ if(text[i+1]==='"'){cell+='"';i++;} else q=false; } else cell+=c; }
    else if(c==='"')q=true;
    else if(c===","){row.push(cell);cell="";}
    else if(c==="\n"||c==="\r"){ if(c==="\r"&&text[i+1]==="\n")i++;
      row.push(cell);cell=""; if(row.some(x=>x.trim()!==""))rows.push(row); row=[]; }
    else cell+=c; }
  row.push(cell); if(row.some(x=>x.trim()!==""))rows.push(row);
  return rows;
}
async function unzipEntries(buf){
  const dv=new DataView(buf),u8=new Uint8Array(buf),entries={};
  let eocd=-1;
  for(let i=buf.byteLength-22;i>=0;i--) if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}
  if(eocd<0) throw new Error("ایکسل فایل سم نه دی.");
  const count=dv.getUint16(eocd+10,true);let off=dv.getUint32(eocd+16,true);
  for(let n=0;n<count;n++){
    if(dv.getUint32(off,true)!==0x02014b50) break;
    const method=dv.getUint16(off+10,true),compSize=dv.getUint32(off+20,true);
    const nameLen=dv.getUint16(off+28,true),extraLen=dv.getUint16(off+30,true),
      commentLen=dv.getUint16(off+32,true),localOff=dv.getUint32(off+42,true);
    const name=new TextDecoder().decode(u8.subarray(off+46,off+46+nameLen));
    const lNameLen=dv.getUint16(localOff+26,true),lExtraLen=dv.getUint16(localOff+28,true);
    const dataStart=localOff+30+lNameLen+lExtraLen;
    const comp=u8.subarray(dataStart,dataStart+compSize);
    if(method===0) entries[name]=comp;
    else if(method===8){
      const stream=new Blob([comp]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      entries[name]=new Uint8Array(await new Response(stream).arrayBuffer());
    }
    off+=46+nameLen+extraLen+commentLen;
  }
  return entries;
}
function xmlText(bytes){ return new DOMParser().parseFromString(
  new TextDecoder().decode(bytes),"application/xml"); }
async function parseXLSX(buf){
  const entries=await unzipEntries(buf);
  let shared=[];
  if(entries["xl/sharedStrings.xml"]){
    const doc=xmlText(entries["xl/sharedStrings.xml"]);
    shared=[...doc.getElementsByTagName("si")].map(si=>
      [...si.getElementsByTagName("t")].map(t=>t.textContent).join(""));
  }
  const sheets=[];
  const sheetNames=Object.keys(entries).filter(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort();
  for(const sn of sheetNames){
    const doc=xmlText(entries[sn]);const rows=[];
    for(const rowEl of doc.getElementsByTagName("row")){
      const cells=[];
      for(const c of rowEl.getElementsByTagName("c")){
        const ref=c.getAttribute("r")||"";
        const colLetters=(ref.match(/^[A-Z]+/)||["A"])[0];
        let col=0;for(const ch of colLetters)col=col*26+(ch.charCodeAt(0)-64);
        col--;
        const t=c.getAttribute("t");
        const v=c.getElementsByTagName("v")[0];
        const is=c.getElementsByTagName("is")[0];
        let val="";
        if(t==="s"&&v)val=shared[Number(v.textContent)]||"";
        else if(is)val=[...is.getElementsByTagName("t")].map(x=>x.textContent).join("");
        else if(v)val=v.textContent;
        cells[col]=val;
      }
      if(cells.some(x=>String(x||"").trim()!==""))rows.push(cells.map(x=>x||""));
    }
    if(rows.length)sheets.push(rows);
  }
  return sheets;
}
function rowsToImport(rowsList){
  const tests=[],medicines=[];
  const norm=s=>String(s||"").trim().toLowerCase().replace(/[\s_-]+/g,"");
  for(const rows of rowsList){
    if(!rows.length)continue;
    const header=rows[0].map(norm);
    const idx=name=>header.indexOf(norm(name));
    const hasType=idx("type")>=0, isMed=idx("stock")>=0||idx("saleprice")>=0||idx("generic")>=0;
    for(const r of rows.slice(1)){
      const get=(...names)=>{for(const n of names){const i=idx(n);if(i>=0&&r[i]!==undefined)return String(r[i]).trim();}return "";};
      const type=hasType?get("type").toLowerCase():"";
      if(type==="test"||(!hasType&&!isMed)){
        tests.push({name:get("name","test","testname"),dept:get("department","dept"),
          price:get("price"),normalRange:get("normalrange","normal_range","range")});
      }else if(type==="medicine"||type==="med"||(!hasType&&isMed)){
        medicines.push({name:get("name","medicine"),generic:get("generic"),
          strength:get("strengthform","strength","form"),form:get("form"),
          salePrice:get("saleprice","price"),purchasePrice:get("purchaseprice"),
          stock:get("stock","quantity","qty"),expiry:get("expiry","expirydate")});
      }
    }
  }
  return {tests:tests.filter(t=>t.name),medicines:medicines.filter(m=>m.name)};
}
async function doImport(){
  const f=$("imp_file").files[0];
  if(!f){alert("فایل وټاکئ.");return;}
  try{
    let data;
    if(f.name.toLowerCase().endsWith(".xlsx"))
      data=rowsToImport(await parseXLSX(await f.arrayBuffer()));
    else data=rowsToImport([parseCSV(await f.text())]);
    if(!data.tests.length&&!data.medicines.length)
      throw new Error("په فایل کې معاینه یا درمل ونه موندل شول. ټېمپلېټ وکاروئ.");
    const r=await api("importBulk",data);
    const rep=r.report;
    await refresh(); view="import"; renderNav(); render();
    $("impOut").innerHTML=`<div class="ok">✅ پورته کول بشپړ شول:<br>
    معاینات نوي: <b>${rep.testsImported}</b> | تازه شوي: <b>${rep.testsUpdated}</b><br>
    دواوې نوې: <b>${rep.medsImported}</b> | تازه شوې: <b>${rep.medsUpdated}</b>
    ${rep.failed.length?`<br>⚠️ ناکامې کرښې (${rep.failed.length}):<br>`+
      rep.failed.map(x=>`کرښه ${x.row} (${x.kind}): ${esc(x.reason)}`).join("<br>"):""}</div>`;
  }catch(e){ $("impOut").innerHTML=`<div class="err">${esc(e.message)}</div>`; }
}
// ---------- waiting-room display + boot ----------
async function renderDisplay(){
  $("nav").style.display="none";
  const draw=async()=>{
    try{ const r=await api("displayQueue");
      $("hName").textContent=r.hospital;
      $("main").innerHTML=`<div class="card center"><h1>د انتظار نوبت</h1>
      ${r.queue.length?r.queue.map(q=>`<div class="card" style="border:2px solid #0b6e5a">
        <h2>${esc(q.doctor)}</h2>
        <div style="font-size:72px;font-weight:800;color:#0b6e5a">${q.nowServing??"—"}</div>
        <div>اوس رابلل کېږي</div>
        <div class="small">په تمه ټوکنونه: ${q.waiting.join("، ")||"—"}</div></div>`).join("")
      :"<p>اوس نوبت نشته.</p>"}</div>`;
    }catch(e){}
  };
  draw(); setInterval(draw,5000);
}
if(location.pathname.includes("display")) renderDisplay();
else{
  const qp=new URLSearchParams(location.search).get("patient");
  boot().then(()=>{ if(qp&&$("p_ident")) $("p_ident").value=qp; });
  if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
}

;

// ===== OT / inpatient / dossier / professional additions (override views) =====
function navItems(){ const r=D.user.role; const n=[["dashboard"],["patients"],["queue"],["notifications"]];
  if(["admin","reception","administration"].includes(r)) n.push(["reception"]);
  if(DEPTS.includes(r)||r==="admin") n.push(["department"]);
  if(["doctor","admin"].includes(r)) n.push(["doctor"],["results"],["pad"]);
  if(["emergency","doctor","admin"].includes(r)) n.push(["emergency"]);
  n.push(["beds"],["operations"],["blood"]);
  if(["pharmacy_seller","pharmacy_purchase","admin"].includes(r)) n.push(["pharmacy"]);
  n.push(["catalog"]);
  if(["admin","reception","administration","pharmacy_purchase",...DEPTS].includes(r)) n.push(["import"]);
  if(["admin","administration","reception"].includes(r)) n.push(["accounts"],["staff"]);
  if(r==="admin") n.push(["users"],["audit"],["settings"]);
  return n.map(([v])=>[v,v==="operations"?"عملیات خونه (OT)":t(v)]); }
function render(){
  if(!D) return;
  const v={dashboard:vDashboard,patients:vPatients,reception:vReception,department:vDepartment,
    doctor:vDoctor,results:vResults,pad:vPad,emergency:vEmergency,pharmacy:vPharmacy,
    catalog:vCatalog,import:vImport,accounts:vAccounts,users:vUsers,audit:vAudit,
    settings:vSettings,notifications:vNotifications,queue:vQueue,beds:vBeds,
    blood:vBlood,staff:vStaff,operations:vOperations}[view]||vDashboard;
  $("main").innerHTML=msg+v(); msg="";
  if(view==="pad") initPadDrag();
}
function billHTML(bill,adm,pat){
  return `<div class="report"><div class="rhead"><div><h2>🏥 ${esc(D.hospital)}</h2>
  <div>د بستر ناروغ بل</div></div><div>${new Date().toISOString().slice(0,10)}</div></div>
  <p>ناروغ: <b>${esc(pat?pat.name:adm.patientName||"")}</b> (${esc(pat?pat.code:adm.patientCode||"")})
  | بستر: ${esc(adm.bedName)} | تشخیص: ${esc(adm.diagnosis||"")}<br>
  بستر کېدل: ${esc(adm.admittedAt)} ${adm.dischargedAt?"| رخصت: "+esc(adm.dischargedAt):""}</p>
  <table><tr><th>توکی</th><th>تفصیل</th><th>مبلغ</th></tr>
  <tr><td>بستر</td><td>${bill.bedDays} ورځې × ${money(bill.bedRatePerDay)}</td><td>${money(bill.bedCharge)}</td></tr>
  <tr><td>عملیات خونه (OT)</td><td>${bill.otList.map(o=>esc(o.type)).join("، ")}</td><td>${money(bill.otCharge)}</td></tr>
  <tr><td>معاینات</td><td>${bill.testsList.map(o=>esc(o.testName)).join("، ")}</td><td>${money(bill.testsCharge)}</td></tr>
  <tr><td>دواوې</td><td></td><td>${money(bill.medsCharge)}</td></tr>
  <tr><td>پروسیجرونه</td><td>${bill.procedures.map(p=>esc(p.name)).join("، ")}</td><td>${money(bill.procCharge)}</td></tr>
  <tr><th>ټولټال</th><th></th><th>${money(bill.total)} افغانۍ</th></tr>
  <tr><td>ډیپازټ (مخکې ورکړل شوی)</td><td></td><td>${money(bill.deposit)}</td></tr>
  <tr><th>پاتې د ورکړې</th><th></th><th>${money(bill.balance)} افغانۍ</th></tr></table></div>`;
}
function vBeds(){
  const wards=[...new Set(D.beds.map(b=>b.ward))];
  const admitted=D.admissions.filter(a=>a.status==="admitted");
  return `<div class="card"><h2>بسترونه او وارډونه — د اشغال بورډ</h2>
  <p>ټول: ${D.beds.length} | نیول شوي: ${D.beds.filter(b=>b.patientId).length} |
  خالي: ${D.beds.filter(b=>!b.patientId).length}</p>
  ${wards.map(w=>`<h3>${esc(w)} (${D.beds.filter(b=>b.ward===w&&b.patientId).length}/${D.beds.filter(b=>b.ward===w).length})</h3>
  <div class="grid">${D.beds.filter(b=>b.ward===w).map(b=>`<div class="card" style="border:2px solid ${b.patientId?"#b3261e":"#0b6e5a"}">
    <b>${esc(b.name)}</b><br>${b.patientId
      ?`🔴 ${esc(b.patientName)} (${esc(b.patientCode)})<br><span class="small">${esc(b.admittedAt)}</span>
        <br><button class="btn2" onclick="printBedCard(${b.id})">د بستر کارت چاپ</button>
        <button class="btn2" onclick="discharge(${b.id})">رخصت + وروستی بل</button>`
      :`🟢 خالي`}</div>`).join("")}</div>`).join("")}</div>
  <div class="card"><h2>ناروغ بستر کړئ (Admission)</h2>
  <label>ناروغ</label>${patientSelect("adm_patient")}
  <div class="row"><div><label>خالي بستر</label><select id="adm_bed">
    ${D.beds.filter(b=>!b.patientId).map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join("")}</select></div>
  <div><label>ډاکټر</label><select id="adm_doctor">${doctorOptions(0)}</select></div>
  <div><label>تشخیص</label><input id="adm_diag"></div></div>
  <div class="row"><div><label>ډیپازټ (افغانۍ)</label><input id="adm_deposit" type="number" value="0"></div>
  <div><label>د بستر ورځنی نرخ</label><input id="adm_rate" type="number" value="0"></div></div>
  <button onclick="admitFull()">بستر کړه او د بستر کېدو کارت چاپ کړه</button></div>
  ${admitted.map(a=>admPanel(a)).join("")}
  ${["admin","administration"].includes(D.user.role)?`<div class="card"><h3>نوی بستر</h3>
  <div class="row"><input id="bed_ward" placeholder="وارډ"><input id="bed_name" placeholder="د بستر نوم">
  <button onclick="addBed()">زیات کړه</button></div></div>`:""}`;
}
function admPanel(a){
  return `<div class="card" style="border:2px solid #0a4d68">
  <h3>${esc(a.patientName)} (${esc(a.patientCode)}) — ${esc(a.bedName)}</h3>
  <p class="small">ډاکټر ${esc(a.doctorName)} | تشخیص: ${esc(a.diagnosis)} |
  بستر کېدل: ${esc(a.admittedAt)} | ډیپازټ: ${money(a.deposit)} | ورځنی نرخ: ${money(a.bedRatePerDay)}</p>
  <div class="row">
    <div><label>د ډاکټر ورځنی راونډ یادښت</label><input id="round_${a.id}">
    <button class="btn2" onclick="admNote(${a.id},'round')">ثبت</button></div>
    <div><label>د نرسنګ یادښت</label><input id="nurse_${a.id}">
    <button class="btn2" onclick="admNote(${a.id},'nursing')">ثبت</button></div></div>
  <div class="row">
    <div><label>ورکړل شوی درمل (چارټ)</label><input id="medc_${a.id}" placeholder="درمل + مقدار">
    <button class="btn2" onclick="admNote(${a.id},'medchart')">ثبت</button></div>
    <div><label>پروسیجر + فیس</label><div class="row"><input id="proc_${a.id}" placeholder="پروسیجر">
    <input id="procc_${a.id}" type="number" placeholder="فیس" style="max-width:110px"></div>
    <button class="btn2" onclick="admNote(${a.id},'procedure')">ثبت</button></div></div>
  <div class="row">
    <div><label>بل بستر ته لېږد</label><select id="trans_${a.id}">
      ${D.beds.filter(b=>!b.patientId).map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join("")}</select>
    <button class="btn2" onclick="transfer(${a.id})">ولېږده</button></div>
    <div><label>حیاتي نښې (نرسنګ چارټ)</label>
    <div class="row"><input id="v_bp_${a.id}" placeholder="BP"><input id="v_pulse_${a.id}" placeholder="نبض">
    <input id="v_temp_${a.id}" placeholder="تودوخه"><input id="v_spo2_${a.id}" placeholder="SpO2">
    <input id="v_resp_${a.id}" placeholder="تنفس"></div>
    <button class="btn2" onclick="addVitals(${a.patientId},${a.id})">ثبت</button></div></div>
  <button onclick="runningBill(${a.id})">روان بل وګوره/چاپ کړه</button>
  <button class="btn2" onclick="showRecord(${a.patientId})">بشپړه دوسیه</button>
  <div id="bill_${a.id}"></div>
  <h4>راونډ یادښتونه</h4>${a.roundNotes.map(n=>`<p>${esc(n.created)} — ${esc(n.byName)}: ${esc(n.text)}</p>`).join("")||"<p>نشسته.</p>"}
  <h4>نرسنګ یادښتونه</h4>${a.nursingNotes.map(n=>`<p>${esc(n.created)} — ${esc(n.byName)}: ${esc(n.text)}</p>`).join("")||"<p>نشسته.</p>"}
  <h4>د درملو چارټ</h4>${a.medChart.map(n=>`<p>${esc(n.created)} ${esc(n.time)} — ${esc(n.medicine)} (${esc(n.byName)})</p>`).join("")||"<p>نشسته.</p>"}
  <h4>حیاتي نښې</h4>${vitalsTable(D.vitals.filter(v=>v.patientId===a.patientId))}
  </div><div id="precord"></div>`;
}
function vitalsTable(list){
  if(!list.length)return "<p>نشسته.</p>";
  return `<div style="overflow:auto"><table><tr><th>وخت</th><th>BP</th><th>نبض</th><th>تودوخه</th><th>SpO2</th><th>تنفس</th><th>ثبتوونکی</th></tr>
  ${list.slice(0,30).map(v=>`<tr><td>${esc(v.created)}</td><td>${esc(v.bp)}</td><td>${esc(v.pulse)}</td>
  <td>${esc(v.temp)}</td><td>${esc(v.spo2)}</td><td>${esc(v.resp||"")}</td><td>${esc(v.byName)}</td></tr>`).join("")}
  </table></div>`;
}
async function admitFull(){
  try{ const r=await api("admitPatient",{bedId:Number($("adm_bed").value),
      patientId:Number($("adm_patient").value),doctorId:Number($("adm_doctor").value),
      diagnosis:$("adm_diag").value,deposit:Number($("adm_deposit").value),
      bedRatePerDay:Number($("adm_rate").value)});
    const pat=D.patients.find(p=>p.id===r.admission.patientId)||{};
    await refresh(); view="beds"; renderNav(); render();
    printHTML(`<div class="idcard" style="color:#fff"><div>🏥 ${esc(D.hospital)} — د بستر کېدو کارت</div>
    <div class="code" dir="ltr">${esc(pat.code||"")}</div>
    <div>ناروغ: <b>${esc(pat.name||"")}</b> | بستر: ${esc(r.admission.bedName)}</div>
    <div>تشخیص: ${esc(r.admission.diagnosis)} | ډیپازټ: ${money(r.admission.deposit)} افغانۍ</div>
    <div>${esc(r.admission.admittedAt)}</div>
    <div style="background:#fff;display:inline-block;border-radius:10px;margin-top:8px">${qrSVG(BASE+"?patient="+(pat.code||""),110)}</div></div>`);
  }catch(e){ flash(e.message,false); render(); }
}
async function discharge(bedId){
  try{ const r=await api("dischargeBed",{bedId});
    await refresh(); view="beds"; renderNav(); render();
    if(r.bill&&r.admission) printHTML(billHTML(r.bill,r.admission,null));
    else { flash("✅ ناروغ رخصت شو."); render(); }
  }catch(e){ flash(e.message,false); render(); }
}
function printBedCard(bedId){ const b=D.beds.find(x=>x.id===bedId); if(!b)return;
  printHTML(`<div style="text-align:center;font-family:Tahoma;border:3px solid #0b6e5a;padding:20px;max-width:420px;margin:auto">
  <h2>🏥 ${esc(D.hospital)}</h2><div style="font-size:28px"><b>${esc(b.name)}</b></div>
  <div style="font-size:24px">${esc(b.patientName)}</div><div dir="ltr">${esc(b.patientCode)}</div>
  ${qrSVG(BASE+"?patient="+b.patientCode,120)}<div>${esc(b.admittedAt)}</div></div>`); }
async function admNote(id,kind){
  const payload={admissionId:id,kind};
  if(kind==="round")payload.text=$("round_"+id).value;
  if(kind==="nursing")payload.text=$("nurse_"+id).value;
  if(kind==="medchart")payload.text=$("medc_"+id).value;
  if(kind==="procedure"){payload.text=$("proc_"+id).value;payload.charge=Number($("procc_"+id).value);}
  await act(()=>api("admissionNote",payload),"✅ ثبت شو."); view="beds"; renderNav(); render();
}
async function transfer(id){ await act(()=>api("transferBed",
  {admissionId:id,newBedId:Number($("trans_"+id).value)}),"✅ ولېږدول شو.");
  view="beds"; renderNav(); render(); }
async function addVitals(patientId,admId){
  await act(()=>api("addVitals",{patientId,bp:$("v_bp_"+admId).value,
    pulse:$("v_pulse_"+admId).value,temp:$("v_temp_"+admId).value,
    spo2:$("v_spo2_"+admId).value,resp:$("v_resp_"+admId).value}),"✅ حیاتي نښې ثبت شوې.");
  view="beds"; renderNav(); render();
}
async function runningBill(id){
  try{ const r=await api("admissionBill",{admissionId:id});
    const adm=D.admissions.find(a=>a.id===id);
    $("bill_"+id).innerHTML=billHTML(r.bill,adm,null)+
      `<button onclick="printHTML(document.getElementById('bill_${id}').querySelector('.report').outerHTML)">بل چاپ کړه</button>`;
  }catch(e){ alert(e.message); }
}

;
