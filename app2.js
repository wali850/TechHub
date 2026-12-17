
function vOperations(){
  const today=new Date().toISOString().slice(0,10);
  const dayList=D.operations.filter(o=>o.date===today);
  const statusName={booked:"بک شوی",in_ot:"په OT کې",recovery:"ریکوري",ward:"وارډ ته",done:"بشپړ",cancelled:"لغوه",scheduled:"بک شوی"};
  return `<div class="card"><h2>عملیات خونه (OT) — نوی بکینګ</h2>
  <label>ناروغ</label>${patientSelect("ot_patient")}
  <div class="row"><div><label>عملیات / پروسیجر</label><input id="ot_type"></div>
  <div><label>سرجن ډاکټر</label><select id="ot_surgeon">${doctorOptions(0)}</select></div>
  <div><label>مرستیال</label><input id="ot_assistant"></div>
  <div><label>انستیزیا ډاکټر</label><input id="ot_anesthetist"></div></div>
  <div class="row"><div><label>نېټه</label><input id="ot_date" type="date" value="${today}"></div>
  <div><label>وخت</label><input id="ot_time" type="time"></div>
  <div><label>خونه</label><input id="ot_room" value="عملیات خونه ۱"></div>
  <div><label>ډول</label><select id="ot_kind"><option value="elective">پلان شوی (Elective)</option>
  <option value="emergency">ایمرجنسي</option></select></div>
  <div><label>د OT فیس (بل ته ځي)</label><input id="ot_charges" type="number" value="0"></div></div>
  <button onclick="bookOT()">OT بک کړه</button></div>
  <div class="card"><h2>د نن ورځې OT لېست (${dayList.length})</h2>
  ${dayList.map(o=>opCard(o,statusName)).join("")||"<p>نن عملیات نشته.</p>"}</div>
  <div class="card"><h3>ټول عملیات</h3>
  ${D.operations.filter(o=>o.date!==today).slice(0,30).map(o=>opCard(o,statusName)).join("")||"<p>نشسته.</p>"}</div>`;
}
function opCard(o,statusName){
  const pre=o.preop||{}, an=o.anesthesia||{}, nt=o.opNotes||{};
  const chk=(k,label)=>`<label style="display:flex;gap:6px;align-items:center">
    <input type="checkbox" id="pre_${o.id}_${k}" ${pre[k]?"checked":""} style="width:auto;margin:0">${label}</label>`;
  return `<div class="card" style="border:2px solid ${o.kind==="emergency"?"#b3261e":"#0b6e5a"}">
  <b>${esc(o.type)}</b> ${o.kind==="emergency"?'<span class="badge">ایمرجنسي</span>':""}
  <span class="pill">${statusName[o.status]||o.status}</span><br>
  ناروغ: ${esc(o.patientName)} (${esc(o.patientCode)}) | ${esc(o.date)} ${esc(o.time)} | ${esc(o.room)}<br>
  <span class="small">سرجن: ${esc(o.doctorName)} | مرستیال: ${esc(o.assistant||"—")} |
  انستیزیا: ${esc(o.anesthetist||"—")} | فیس: ${money(o.charges||0)} افغانۍ</span>
  <div class="row">
    <button class="btn2" onclick="opStatus(${o.id},'in_ot')">OT ته ننوځي</button>
    <button class="btn2" onclick="opStatus(${o.id},'recovery')">ریکوري</button>
    <button class="btn2" onclick="opStatus(${o.id},'ward')">وارډ ته</button>
    <button class="btn2" onclick="opStatus(${o.id},'done')">بشپړ</button></div>
  <h4>له عملیاتو مخکې چک لېست (Pre-op)</h4>
  <div class="grid">${chk("consent","رضایت لیک لاسلیک شوی")}${chk("fasting","روژه (NPO)")}
  ${chk("blood","وینه چمتو")}${chk("antibiotic","انټي بیوټیک ورکړل شو")}
  ${chk("site","د عملیاتو ځای نښه شوی")}${chk("allergy","الرجي کتل شوې")}</div>
  <button class="btn2" onclick="savePreop(${o.id})">چک لېست ثبت کړه</button>
  <h4>انستیزیا ریکارډ</h4>
  <div class="row"><input id="an_type_${o.id}" placeholder="ډول (General/Spinal/Local)" value="${esc(an.type||"")}">
  <input id="an_drugs_${o.id}" placeholder="درمل" value="${esc(an.drugs||"")}">
  <input id="an_vitals_${o.id}" placeholder="حیاتي نښې" value="${esc(an.vitals||"")}"></div>
  <button class="btn2" onclick="saveAnesthesia(${o.id})">انستیزیا ثبت کړه</button>
  <h4>د عملیاتو یادښت</h4>
  <label>موندنې (Findings)</label><textarea id="nt_find_${o.id}" rows="2">${esc(nt.findings||"")}</textarea>
  <label>پروسیجر تفصیل</label><textarea id="nt_proc_${o.id}" rows="2">${esc(nt.procedure||"")}</label>
  <div class="row"><div><label>نمونه لابراتوار ته (که وي)</label><input id="nt_spec_${o.id}" placeholder="مثال: Appendix biopsy"></div>
  <div><label>ریکوري یادښت</label><input id="nt_rec_${o.id}" value="${esc(o.recovery||"")}"></div>
  <div><label>د OT فیس</label><input id="nt_charge_${o.id}" type="number" value="${o.charges||0}"></div></div>
  <button onclick="saveOpNotes(${o.id})">یادښت ثبت کړه (فیس بل ته ځي)</button>
  </div>`;
}
async function bookOT(){
  await act(()=>api("saveOperation",{patientId:Number($("ot_patient").value),
    type:$("ot_type").value,surgeonId:Number($("ot_surgeon").value),
    doctorId:Number($("ot_surgeon").value),assistant:$("ot_assistant").value,
    anesthetist:$("ot_anesthetist").value,date:$("ot_date").value,time:$("ot_time").value,
    room:$("ot_room").value,kind:$("ot_kind").value,charges:Number($("ot_charges").value)}),
    "✅ OT بک شو.");
  view="operations"; renderNav(); render();
}
async function opStatus(id,status){ await act(()=>api("updateOperation",{operationId:id,status}));
  view="operations"; renderNav(); render(); }
async function savePreop(id){
  const preop={}; for(const k of ["consent","fasting","blood","antibiotic","site","allergy"])
    preop[k]=$("pre_"+id+"_"+k).checked;
  await act(()=>api("updateOperation",{operationId:id,preop}),"✅ چک لېست ثبت شو.");
  view="operations"; renderNav(); render();
}
async function saveAnesthesia(id){
  await act(()=>api("updateOperation",{operationId:id,anesthesia:{
    type:$("an_type_"+id).value,drugs:$("an_drugs_"+id).value,vitals:$("an_vitals_"+id).value}}),
    "✅ انستیزیا ثبت شوه."); view="operations"; renderNav(); render();
}
async function saveOpNotes(id){
  await act(()=>api("updateOperation",{operationId:id,
    opNotes:{findings:$("nt_find_"+id).value,procedure:$("nt_proc_"+id).value},
    specimenTest:$("nt_spec_"+id).value,recovery:$("nt_rec_"+id).value,
    charges:Number($("nt_charge_"+id).value)}),"✅ د عملیاتو یادښت ثبت شو.");
  view="operations"; renderNav(); render();
}
// ---- digital dossier in patient record ----
async function showRecord(id){
  try{ const r=await api("patientRecord",{patientId:id}); selPatient=r.patient;
    window._record=r;
    const el=$("precord")||$("main");
    el.innerHTML=`<div class="card"><h2>📁 دوسیه: ${esc(r.patient.name)} — <span dir="ltr">${esc(r.patient.code)}</span></h2>
    <p>موبایل: ${esc(r.patient.phone)} | پته: ${esc(r.patient.address)} | عمر: ${esc(r.patient.age)}
    | ډاکټر: ${esc(r.patient.doctorName||"—")}
    ${r.patient.allergies?`<br><span class="badge">🔴 الرجي: ${esc(r.patient.allergies)}</span>`:""}
    ${r.patient.company?`<br>شرکت/بیمه: ${esc(r.patient.company)}`:""}</p>
    <div class="row">
      <button class="btn2" onclick="printDischarge()">د رخصت خلاصه چاپ</button>
      <button class="btn2" onclick="referralForm()">بل روغتون ته راجع کول</button>
      <button class="btn2" onclick="certForm()">سندونه (زېږون/مړینه/رضایت)</button></div>
    <div id="docForms"></div>
    <h3>اسناد او فایلونه (سکین/عکس/PDF)</h3>
    <input id="doc_q" placeholder="سند ولټوئ..." oninput="filterDocs()">
    <div id="docList">${docListHTML(r.documents)}</div>
    <div class="row"><input id="doc_title" placeholder="د سند عنوان">
    <select id="doc_cat"><option>عمومي</option><option>نسخه</option><option>لابراتوار</option>
    <option>ایکسرې/الټراساونډ</option><option>عملیات</option><option>بستر</option><option>تذکره/پېژندنه</option></select>
    <input type="file" id="doc_file" accept="image/*,.pdf"></div>
    <button onclick="uploadDoc(${id})">سند دوسیې ته پورته کړه</button>
    <h3>بستر کېدل</h3>${r.admissions.map(a=>`<p>${esc(a.admittedAt)} — ${esc(a.bedName)}
      (${esc(a.diagnosis)}) ${a.status==="admitted"?"🔴 اوس بستر دی":"رخصت: "+esc(a.dischargedAt)}</p>`).join("")||"<p>نشسته.</p>"}
    <h3>نسخې</h3>${r.prescriptions.map(rx=>`<p><b>${esc(rx.created)}</b> ډاکټر ${esc(rx.doctorName)} — ${esc(rx.diagnosis)}<br>
      ${rx.items.map(i=>esc(i.medicine)+" "+esc(i.dose)+" "+esc(i.duration)).join("، ")}</p>`).join("")||"<p>نشسته.</p>"}
    <h3>معاینات</h3>${orderTable(r.orders)}
    <h3>حیاتي نښې (نرسنګ چارټ)</h3>${vitalsTable(r.vitals)}
    <h3>ایمرجنسي</h3>${r.emergency.map(e=>`<p>${{red:"🔴",yellow:"🟡",green:"🟢"}[e.triage||"yellow"]}
      <b>${esc(e.created)}</b> ${esc(e.treatment)} ${esc(e.medicines)}</p>`).join("")||"<p>نشسته.</p>"}
    <h3>راجع کول</h3>${r.referrals.map(x=>`<p>${esc(x.created)} — ${esc(x.toHospital)} ${esc(x.toDoctor)}: ${esc(x.reason)}</p>`).join("")||"<p>نشسته.</p>"}
    </div>`; el.scrollIntoView({behavior:"smooth"});
  }catch(e){ alert(e.message); }
}
function docListHTML(docs){
  return docs.length?docs.map(d=>`<p class="docrow" data-t="${esc((d.title+" "+d.category).toLowerCase())}">
    📄 <b>${esc(d.title)}</b> — ${esc(d.category)} (${esc(d.created)}, ${esc(d.byName||"")})
    <button class="btn2" onclick="openDoc(${d.id})">وګوره</button></p>`).join(""):"<p>سند نشته.</p>";
}
function filterDocs(){ const q=$("doc_q").value.trim().toLowerCase();
  document.querySelectorAll(".docrow").forEach(el=>
    el.style.display=!q||el.dataset.t.includes(q)?"":"none"); }
async function uploadDoc(patientId){
  try{ const dataUrl=await fileToDataUrl($("doc_file"),1600);
    if(!dataUrl) throw new Error("فایل وټاکئ.");
    await api("uploadDocument",{patientId,title:$("doc_title").value||"سند",
      category:$("doc_cat").value,name:$("doc_file").files[0].name,dataUrl});
    flash("✅ سند دوسیې ته پورته شو."); await refresh(); showRecord(patientId);
  }catch(e){ alert(e.message); }
}
async function openDoc(id){
  try{ const r=await api("getDocument",{documentId:id});
    const w=window.open("","_blank");
    if(r.document.startsWith("data:image")) w.document.write(`<img src="${r.document}" style="max-width:100%">`);
    else w.location=r.document;
  }catch(e){ alert(e.message); }
}
function printDischarge(){
  const r=window._record; if(!r)return; const p=r.patient;
  const adm=r.admissions[0]||{};
  printHTML(`<div class="report"><div class="rhead"><div><h2>🏥 ${esc(D.hospital)}</h2>
  <div>د رخصت خلاصه (Discharge Summary)</div></div><div>${new Date().toISOString().slice(0,10)}</div></div>
  <table><tr><th>ناروغ</th><td>${esc(p.name)}</td><th>ID</th><td dir="ltr">${esc(p.code)}</td></tr>
  <tr><th>عمر/جنس</th><td>${esc(p.age)} ${esc(p.gender)}</td><th>موبایل</th><td>${esc(p.phone)}</td></tr>
  <tr><th>بستر کېدل</th><td>${esc(adm.admittedAt||"—")}</td><th>رخصت</th><td>${esc(adm.dischargedAt||"—")}</td></tr>
  <tr><th>تشخیص</th><td colspan="3">${esc(adm.diagnosis||(r.prescriptions[0]||{}).diagnosis||"")}</td></tr></table>
  <h3>درملنه او نسخې</h3>${r.prescriptions.map(rx=>`<p>${esc(rx.created)} — ${esc(rx.diagnosis)}<br>
    ${rx.items.map(i=>esc(i.medicine)+" "+esc(i.dose)+" "+esc(i.duration)).join("، ")}</p>`).join("")}
  <h3>معاینات او نتایج</h3>${orderTable(r.orders.filter(o=>o.status==="completed"))}
  <h3>ایمرجنسي درملنه</h3>${r.emergency.map(e=>`<p>${esc(e.created)} ${esc(e.treatment)}</p>`).join("")||"<p>—</p>"}
  <p style="margin-top:40px">ډاکټر: ${esc(p.doctorName||"")} &nbsp;&nbsp; لاسلیک: __________________</p></div>`);
}
function referralForm(){
  $("docForms").innerHTML=`<div class="card"><h3>بل روغتون/ډاکټر ته راجع کول</h3>
  <div class="row"><input id="ref_hosp" placeholder="روغتون"><input id="ref_doc" placeholder="ډاکټر">
  <input id="ref_reason" placeholder="دلیل"><input id="ref_diag" placeholder="تشخیص"></div>
  <button onclick="saveReferral()">ثبت + چاپ کړه</button></div>`;
}
async function saveReferral(){
  try{ const r=window._record;
    const res=await api("saveReferral",{patientId:r.patient.id,toHospital:$("ref_hosp").value,
      toDoctor:$("ref_doc").value,reason:$("ref_reason").value,diagnosis:$("ref_diag").value});
    await refresh();
    printHTML(`<div class="report"><div class="rhead"><div><h2>🏥 ${esc(D.hospital)}</h2>
    <div>د راجع کولو لیک</div></div><div>${esc(res.referral.created)}</div></div>
    <p>محترم ${esc(res.referral.toHospital)} ${esc(res.referral.toDoctor)} ته،</p>
    <p>ناروغ <b>${esc(r.patient.name)}</b> (${esc(r.patient.code)})، عمر ${esc(r.patient.age)}،
    تشخیص: ${esc(res.referral.diagnosis)} — د ${esc(res.referral.reason)} لپاره راجع کېږي.</p>
    <h3>د ریکارډ خلاصه</h3>
    ${r.prescriptions.slice(0,3).map(rx=>`<p>${esc(rx.created)} ${esc(rx.diagnosis)}:
      ${rx.items.map(i=>esc(i.medicine)).join("، ")}</p>`).join("")}
    ${orderTable(r.orders.filter(o=>o.status==="completed").slice(0,10))}
    <p style="margin-top:40px">ډاکټر ${esc(res.referral.doctorName)} — لاسلیک: __________________</p></div>`);
  }catch(e){ alert(e.message); }
}
function certForm(){
  $("docForms").innerHTML=`<div class="card"><h3>سند جوړ کړئ</h3>
  <div class="row"><select id="cert_type"><option value="birth">د زېږون سند</option>
  <option value="death">د مړینې سند</option><option value="consent">د عملیاتو رضایت لیک</option></select>
  <input id="cert_details" placeholder="تفصیل (نېټه، ځای، والدین...)"></div>
  <button onclick="saveCert()">ثبت + چاپ کړه</button></div>`;
}
async function saveCert(){
  try{ const r=window._record;
    const res=await api("saveCertificate",{type:$("cert_type").value,patientId:r.patient.id,
      details:$("cert_details").value});
    const titles={birth:"د زېږون سند",death:"د مړینې سند",consent:"د عملیاتو رضایت لیک"};
    await refresh();
    printHTML(`<div class="report" style="border:3px double #0b6e5a;padding:30px">
    <div class="center"><h2>🏥 ${esc(D.hospital)}</h2><h1>${titles[res.certificate.type]}</h1></div>
    <p>نوم: <b>${esc(r.patient.name)}</b> &nbsp; ID: <span dir="ltr">${esc(r.patient.code)}</span></p>
    <p>عمر: ${esc(r.patient.age)} &nbsp; جنس: ${esc(r.patient.gender)} &nbsp; پته: ${esc(r.patient.address)}</p>
    <p>تفصیل: ${esc(res.certificate.details)}</p>
    <p>نېټه: ${esc(res.certificate.created)}</p>
    ${res.certificate.type==="consent"?`<p>زه په خپله خوښه د عملیاتو رضایت ورکوم او خطرونه راته تشریح شول.</p>
    <p>د ناروغ/ولی لاسلیک: __________________</p>`:""}
    <p style="margin-top:50px">د روغتون مهر او لاسلیک: __________________</p></div>`);
  }catch(e){ alert(e.message); }
}

;

function vReception(){
  const unpaid=batches("unpaid");
  const pending=D.discounts.filter(d=>d.status==="pending");
  return `<div class="card"><h2>رسیپشن — د تادیې په تمه معاینات</h2>
  ${unpaid.length?unpaid.map(b=>{const disc=D.discounts.find(d=>d.batchId===b.batchId&&d.status==="approved"&&!d.used);
    return `<div class="card" style="border:1px solid #e2ebef">
    <b>${esc(b.orders[0].patientName)}</b> <span dir="ltr">${esc(b.orders[0].patientCode)}</span>
    — ډاکټر ${esc(b.orders[0].doctorName)}
    <table><tr><th>معاینه</th><th>بخش</th><th>قیمت (افغانۍ)</th></tr>
    ${b.orders.map(o=>`<tr><td>${esc(o.testName)}</td><td>${esc(o.deptName)}</td><td>${money(o.price)}</td></tr>`).join("")}
    <tr><th>جمله</th><th></th><th>${money(b.total)} افغانۍ</th></tr>
    ${disc?`<tr><td>منظور شوی تخفیف</td><td></td><td>-${money(disc.percent?Math.round(b.total*disc.percent/100):disc.amount)}</td></tr>`:""}
    </table>
    <div class="row"><select id="paym_${b.batchId}"><option>نغدې</option><option>حساب پې</option><option>بانک</option></select>
    <button onclick="payBatch('${b.batchId}')">تادیه واخله او رسید چاپ کړه</button></div>
    <div class="row"><input id="disc_pct_${b.batchId}" type="number" placeholder="تخفیف %">
    <input id="disc_reason_${b.batchId}" placeholder="د تخفیف دلیل">
    <button class="btn2" onclick="requestDiscount('${b.batchId}')">له اډمین څخه تخفیف وغواړه</button></div>
    </div>`;}).join(""):"<p>د تادیې په تمه معاینه نشته.</p>"}</div>
  ${D.user.role==="admin"&&pending.length?`<div class="card warn"><h3>د تخفیف غوښتنې (منظوري)</h3>
  ${pending.map(d=>`<p>${esc(d.patientName)} — ${d.percent?d.percent+"%":money(d.amount)+" افغانۍ"}
    (${esc(d.reason)}) — غوښتونکی: ${esc(d.requestedByName)}
    <button onclick="decideDiscount(${d.id},true)">منظور کړه</button>
    <button class="danger" onclick="decideDiscount(${d.id},false)">رد کړه</button></p>`).join("")}</div>`:""}
  <div class="card"><h3>د شفټ بندول (Cashier Shift Closing)</h3>
  <p class="small">د نن ورځې نغدې چې تاسو اخیستې دي، سیستم یې حسابوي. خپلې سپارل شوې نغدې ولیکئ —
  توپیر اډمین ته ځي.</p>
  <div class="row"><input id="shift_cash" type="number" placeholder="سپارل شوې نغدې (افغانۍ)">
  <button onclick="closeShift()">شفټ بند کړه</button></div><div id="shiftOut"></div></div>
  <div class="card"><h3>وروستۍ تادیات</h3>
  <table><tr><th>نېټه</th><th>مبلغ</th><th>تخفیف</th><th>طریقه</th><th>اخیستونکی</th><th>شرکت</th></tr>
  ${D.payments.slice(0,30).map(p=>`<tr><td>${esc(p.created)}</td><td>${money(p.amount)}</td>
  <td>${money(p.discount||0)}</td><td>${esc(p.method)}</td><td>${esc(p.receivedByName||"")}</td>
  <td>${esc(p.company||"—")}</td></tr>`).join("")}</table></div>`;
}
async function requestDiscount(batchId){
  await act(()=>api("requestDiscount",{batchId,
    percent:Number($("disc_pct_"+batchId).value),reason:$("disc_reason_"+batchId).value}),
    "✅ غوښتنه اډمین ته واستول شوه."); view="reception"; renderNav(); render();
}
async function decideDiscount(id,approve){
  await act(()=>api("decideDiscount",{discountId:id,approve}),
    approve?"✅ تخفیف منظور شو.":"تخفیف رد شو."); view="reception"; renderNav(); render();
}
async function closeShift(){
  try{ const r=await api("closeShift",{enteredCash:Number($("shift_cash").value)});
    const s=r.shift;
    await refresh(); view="reception"; renderNav(); render();
    $("shiftOut").innerHTML=`<div class="${s.difference===0?"ok":"err"}">
    تمه: ${money(s.expected)} | سپارل شوي: ${money(s.entered)} |
    توپیر: <b>${money(s.difference)}</b> افغانۍ
    ${s.difference!==0?"— ⚠️ اډمین ته خبر ورکړل شو.":"— ✅ حساب سم دی."}</div>`;
  }catch(e){ flash(e.message,false); render(); }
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
  <button class="btn2" onclick="loadCompany()">د شرکتونو/بیمې حساب</button>
  <button class="btn2" onclick="loadQuality()">د کیفیت راپور</button>
  <div id="acOut"></div></div>`;
}
async function loadCompany(){
  try{ const r=await api("companyStatement",{from:$("ac_from").value,to:$("ac_to").value});
    $("acOut").innerHTML=`<h3>د شرکتونو بلونه</h3>
    <table><tr><th>شرکت</th><th>بلونه</th><th>ټولټال</th></tr>
    ${r.companies.map(c=>`<tr><td>${esc(c.company)}</td><td>${c.bills}</td>
    <td><b>${money(c.total)}</b> افغانۍ</td></tr>`).join("")||'<tr><td colspan="3">نشسته.</td></tr>'}</table>
    <h3>تفصیل</h3><table><tr><th>نېټه</th><th>ناروغ</th><th>شرکت</th><th>مبلغ</th></tr>
    ${r.payments.map(p=>`<tr><td>${esc(p.created)}</td><td>${esc(p.patientName)} (${esc(p.patientCode)})</td>
    <td>${esc(p.company)}</td><td>${money(p.amount)}</td></tr>`).join("")}</table>`;
  }catch(e){ $("acOut").innerHTML=`<div class="err">${esc(e.message)}</div>`; }
}
async function loadQuality(){
  try{ const r=await api("qualityReport",{});
    $("acOut").innerHTML=`<h3>د کیفیت راپور</h3>
    <p>د انتظار اوسط وخت: <b>${r.avgWaitingMinutes??"—"} دقیقې</b> (${r.waitingSamples} نمونې)</p>
    <h4>د نتیجې چټکتیا (تادیه → نتیجه)</h4>
    <table><tr><th>بخش</th><th>معاینات</th><th>اوسط (دقیقې)</th></tr>
    ${Object.entries(r.turnaround).map(([d,v])=>`<tr><td>${ROLES[d]}</td><td>${v.count}</td>
    <td>${v.avgMinutes??"—"}</td></tr>`).join("")}</table>
    <h4>د هر ډاکټر ناروغان</h4>
    <table><tr><th>ډاکټر</th><th>ناروغان</th><th>نسخې</th><th>معاینات</th></tr>
    ${r.perDoctor.map(x=>`<tr><td>${esc(x.doctorName)}</td><td>${x.patients}</td>
    <td>${x.prescriptions}</td><td>${x.orders}</td></tr>`).join("")}</table>
    <h4>د بخشونو حجم</h4>
    <table><tr><th>بخش</th><th>ټولې</th><th>بشپړې</th></tr>
    ${r.deptVolumes.map(x=>`<tr><td>${ROLES[x.dept]}</td><td>${x.total}</td><td>${x.completed}</td></tr>`).join("")}</table>`;
  }catch(e){ $("acOut").innerHTML=`<div class="err">${esc(e.message)}</div>`; }
}
function vSettings(){
  return `<div class="card"><h2>تنظیمات</h2>
  <label>د روغتون نوم</label><input id="set_hosp" value="${esc(D.hospital)}">
  <button onclick="saveHospital()">ثبت کړه</button>
  <br><br><label>د درملو د ختمېدو خبرداری (څو ورځې مخکې)</label>
  <input id="set_exp" type="number" value="${(D.settings&&D.settings.expiryAlertDays)||30}">
  <button onclick="saveExpiryDays()">ثبت کړه</button></div>
  <div class="card"><h3>د درملو د ټکر لېست (Drug Interactions)</h3>
  <table><tr><th>درمل ۱</th><th>درمل ۲</th><th>خطر</th><th></th></tr>
  ${(D.interactions||[]).map(p=>`<tr><td>${esc(p.a)}</td><td>${esc(p.b)}</td><td>${esc(p.note)}</td>
  <td><button class="btn2" onclick="delInteraction(${p.id})">حذف</button></td></tr>`).join("")}</table>
  <div class="row"><input id="int_a" placeholder="درمل ۱ (انګلیسي)"><input id="int_b" placeholder="درمل ۲">
  <input id="int_note" placeholder="خطر"><button onclick="addInteraction()">زیات کړه</button></div></div>
  <div class="card"><h3>د ناروغانو نظرونه / شکایتونه</h3>
  ${(D.feedback||[]).map(f=>`<p>${"★".repeat(f.rating)} <b>${esc(f.patientName)}</b> (${esc(f.patientCode)})
    — ${esc(f.created)}<br>${esc(f.message)}
    ${f.reviewed?'<span class="pill completed">کتل شوی</span>':
      `<button class="btn2" onclick="reviewFeedback(${f.id})">وکتل شو</button>`}</p>`).join("")||"<p>نشسته.</p>"}</div>
  <div class="card"><h3>بیک اپ</h3>
  <p class="small">هره ورځ په خپله یو بیک اپ اخیستل کېږي (د ورځې لومړی ننوتل)، وروستي ۱۴ ورځې ساتل کېږي.</p>
  <button onclick="downloadBackup()">اوسنی بیک اپ ډانلوډ کړه (JSON)</button>
  <button class="btn2" onclick="listBackups()">د ورځني بیک اپونو لېست</button>
  <div id="backupOut"></div></div>`;
}
async function addInteraction(){ await act(()=>api("saveInteraction",
  {a:$("int_a").value,b:$("int_b").value,note:$("int_note").value}),"✅ زیات شو.");
  view="settings"; renderNav(); render(); }
async function delInteraction(id){ await act(()=>api("deleteInteraction",{id}));
  view="settings"; renderNav(); render(); }
async function reviewFeedback(id){ await act(()=>api("reviewFeedback",{feedbackId:id}));
  view="settings"; renderNav(); render(); }
const _vDashboard=vDashboard;
vDashboard=function(){
  return _vDashboard()+`<div class="card"><h3>🔐 دوه‌مرحله‌یي تایید (2FA)</h3>
  ${D.totpEnabled?`<p class="ok">✅ 2FA فعال دی. د ننوتلو پر وخت به د Authenticator کوډ غوښتل کېږي.</p>
    <div class="row"><input id="totp_pass" type="password" placeholder="پاسورډ">
    <button class="danger" onclick="disableTotp()">2FA بند کړه</button></div>`
  :`<p class="small">د خپل حساب امنیت لپاره 2FA فعال کړئ (Google Authenticator یا ورته اپ).</p>
    <button onclick="setupTotp()">2FA جوړ کړه</button><div id="totpOut"></div>`}</div>`;
};
async function setupTotp(){
  try{ const r=await api("setupTotp");
    $("totpOut").innerHTML=`<p>دا QR په Authenticator اپ کې سکین کړئ:</p>
    ${qrSVG(r.otpauth,160)}<p class="small" dir="ltr">${esc(r.secret)}</p>
    <div class="row"><input id="totp_code" dir="ltr" placeholder="۶ عددي کوډ">
    <button onclick="confirmTotp()">تایید او فعال کړه</button></div>`;
  }catch(e){ alert(e.message); }
}
async function confirmTotp(){
  await act(()=>api("confirmTotp",{code:$("totp_code").value}),"✅ 2FA فعال شو.");
}
async function disableTotp(){
  await act(()=>api("disableTotp",{password:$("totp_pass").value}),"2FA بند شو.");
}

;

// ===== Google Drive backup/restore + reception beds =====
const _renderSetup=renderSetup;
renderSetup=function(){
  _renderSetup();
  $("main").insertAdjacentHTML("beforeend",`<div class="card" style="max-width:520px;margin:16px auto">
  <h3>له ګوګل څخه ډاټا بېرته راوړه</h3>
  <p class="small">✅ د آنلاین سیستم ډاټا په وینډوز کمپیوټر کې نه ده — په وړیا آنلاین سرور کې ده.
  که کمپیوټر خراب/وینډوز بیا نصب شي، ډاټا نه ورکېږي؛ یوازې په براوزر کې دا پته پرانیزئ او ننوځئ.
  که بیک اپ مو په ګوګل ډرایو کې وي، له دې ځایه یې بېرته راوړئ.</p>
  <label>Google Client ID</label><input id="g_client" dir="ltr" placeholder="xxxx.apps.googleusercontent.com">
  <button onclick="googleRestoreStart()">له ګوګل سره ننوځه او ډاټا راوړه</button>
  <br><br><label>یا د بیک اپ فایل څخه</label>
  <input type="file" id="restore_file" accept=".json">
  <button class="btn2" onclick="restoreFromFile()">له فایل څخه بېرته راوړه</button>
  <div id="restoreOut"></div></div>`);
};
function googleRestoreStart(){
  const cid=$("g_client").value.trim();
  if(!cid){alert("Client ID ولیکئ.");return;}
  sessionStorage.setItem("g_restore","1");
  const redirect=BASE;
  location.href="https://accounts.google.com/o/oauth2/v2/auth?client_id="+encodeURIComponent(cid)+
    "&redirect_uri="+encodeURIComponent(redirect)+
    "&response_type=token&scope="+encodeURIComponent("https://www.googleapis.com/auth/drive.appdata");
}
async function handleGoogleCallback(){
  const hash=new URLSearchParams(location.hash.slice(1));
  const accessToken=hash.get("access_token");
  const code=new URLSearchParams(location.search).get("code");
  if(accessToken&&sessionStorage.getItem("g_restore")){
    sessionStorage.removeItem("g_restore");
    history.replaceState(null,"",location.pathname);
    try{
      const list=await (await fetch("https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&orderBy=createdTime desc&fields=files(id,name,createdTime)",
        {headers:{Authorization:"Bearer "+accessToken}})).json();
      if(!list.files||!list.files.length) throw new Error("په ګوګل ډرایو کې بیک اپ ونه موندل شو.");
      const file=list.files[0];
      const backup=await (await fetch("https://www.googleapis.com/drive/v3/files/"+file.id+"?alt=media",
        {headers:{Authorization:"Bearer "+accessToken}})).json();
      const r=await api("restoreFromBackup",{backup});
      alert("✅ ډاټا بېرته راغله: "+r.users+" یوزران، "+r.patients+" ناروغان. اوس ننوځئ.");
      boot();
    }catch(e){ alert(e.message); boot(); }
    return true;
  }
  if(code&&token){
    history.replaceState(null,"",location.pathname);
    try{ await api("googleExchange",{code,redirectUri:BASE});
      flash("✅ ګوګل ونښلول شو. اوس هره ورځ بیک اپ ګوګل ډرایو ته هم ځي.");
    }catch(e){ flash(e.message,false); }
    view="settings"; await refresh();
    return true;
  }
  return false;
}
async function restoreFromFile(){
  const f=$("restore_file").files[0]; if(!f){alert("فایل وټاکئ.");return;}
  try{ const backup=JSON.parse(await f.text());
    const r=await api("restoreFromBackup",{backup});
    alert("✅ ډاټا بېرته راغله: "+r.users+" یوزران، "+r.patients+" ناروغان.");
    if(D) await refresh(); else boot();
  }catch(e){ alert(e.message); }
}
const _vSettings=vSettings;
vSettings=function(){
  const s=D.settings||{};
  return _vSettings()+`<div class="card"><h3>☁️ ګوګل ډرایو بیک اپ</h3>
  <p class="small">ډاټا په آنلاین سرور کې ده، په وینډوز کمپیوټر کې نه — کمپیوټر خراب شي هم ډاټا نه ورکېږي.
  ګوګل ونښلوئ تر څو هره ورځ بیک اپ ستاسو ګوګل ډرایو ته هم لاړ شي.</p>
  <p>حالت: ${s.googleConnected?'<span class="pill completed">✅ ګوګل نښلول شوی</span>':
    s.googleConfigured?'<span class="pill paid">Client ID ثبت دی — نښلول پاتې دي</span>':
    '<span class="pill unpaid">لا نه دی نښلول شوی</span>'}</p>
  <label>Google Client ID</label><input id="g_cid" dir="ltr" value="${esc(s.googleClientId||"")}">
  <label>Google Client Secret</label><input id="g_secret" dir="ltr" type="password" placeholder="••••••">
  <div class="row"><button class="btn2" onclick="saveGoogleCfg()">ثبت کړه</button>
  <button onclick="googleConnect()">له ګوګل سره ونښلوه</button>
  <button class="btn2" onclick="googleBackupNow()">اوس بیک اپ ګوګل ته واستوه</button></div>
  <p class="small">Redirect URI په ګوګل کنسول کې: <span dir="ltr">${BASE}</span></p>
  <h4>له فایل څخه بېرته راوړل</h4>
  <input type="file" id="restore_file" accept=".json">
  <button class="btn2" onclick="restoreFromFile()">بېرته راوړه</button></div>`;
};
async function saveGoogleCfg(){
  await act(()=>api("saveSettings",{googleClientId:$("g_cid").value,
    googleClientSecret:$("g_secret").value}),"✅ ثبت شو."); view="settings"; renderNav(); render();
}
function googleConnect(){
  const cid=($("g_cid").value||"").trim();
  if(!cid){alert("لومړی Client ID او Secret ثبت کړئ.");return;}
  location.href="https://accounts.google.com/o/oauth2/v2/auth?client_id="+encodeURIComponent(cid)+
    "&redirect_uri="+encodeURIComponent(BASE)+
    "&response_type=code&access_type=offline&prompt=consent&scope="+
    encodeURIComponent("https://www.googleapis.com/auth/drive.appdata");
}
async function googleBackupNow(){
  await act(()=>api("googleBackupNow"),"✅ بیک اپ ګوګل ډرایو ته واستول شو.");
  view="settings"; renderNav(); render();
}
// reception bed management: patch beds view add-form visibility + prices
const _vBeds=vBeds;
vBeds=function(){
  let html=_vBeds();
  if(["reception","admin","administration"].includes(D.user.role)){
    html+=`<div class="card"><h3>وارډ/بستر ثبت او قیمتونه (رسیپشن)</h3>
    <div class="row"><input id="bed_ward2" placeholder="وارډ">
    <input id="bed_name2" placeholder="د بستر نوم">
    <input id="bed_price2" type="number" placeholder="ورځنی قیمت">
    <button onclick="addBed2()">بستر ثبت کړه</button></div>
    <table><tr><th>بستر</th><th>ورځنی قیمت</th><th></th></tr>
    ${D.beds.map(b=>`<tr><td>${esc(b.name)}</td>
    <td><input type="number" id="bedprice_${b.id}" value="${b.pricePerDay||0}" style="width:110px;margin:0"></td>
    <td><button class="btn2" onclick="saveBedPrice(${b.id})">قیمت ثبت کړه</button></td></tr>`).join("")}
    </table></div>`;
  }
  return html;
};
async function addBed2(){ await act(()=>api("saveBed",{ward:$("bed_ward2").value,
  name:$("bed_name2").value,pricePerDay:Number($("bed_price2").value)}),"✅ بستر ثبت شو.");
  view="beds"; renderNav(); render(); }
async function saveBedPrice(id){ await act(()=>api("saveBed",
  {id,pricePerDay:Number($("bedprice_"+id).value)}),"✅ قیمت ثبت شو.");
  view="beds"; renderNav(); render(); }
handleGoogleCallback();

;

// ===== Departments =====
const _navItems2=navItems;
navItems=function(){ const n=_navItems2();
  const i=n.findIndex(x=>x[0]==="catalog");
  n.splice(i<0?n.length:i,0,["departments","څانګې"]); return n; };
const _render2=render;
render=function(){
  if(view==="departments"&&D){ $("main").innerHTML=msg+vDepartments(); msg=""; return; }
  _render2();
};
let selDept="";
function deptName(key){ const d=(D.departments||[]).find(x=>x.key===key);
  return d?d.namePs:(ROLES[key]||key); }
function vDepartments(){
  const depts=(D.departments||[]).filter(d=>d.active||D.user.role==="admin");
  if(!selDept) selDept=D.user.department||"dental";
  const d=depts.find(x=>x.key===selDept)||depts[0];
  const today=new Date().toISOString().slice(0,10);
  const queue=D.appointments.filter(a=>a.dept===d.key&&a.date===today);
  const services=D.catalog.filter(c=>c.dept===d.key&&c.active);
  const records=D.deptRecords.filter(r=>r.dept===d.key);
  const canEdit=D.user.role==="admin"||D.user.department===d.key||D.user.role===d.key;
  return `<div class="card"><h2>د روغتون څانګې (${depts.length})</h2>
  <div class="checks" style="max-height:none">${depts.map(x=>
    `<button class="${x.key===d.key?"":"btn2"}" style="margin:3px" onclick="selDept='${x.key}';render()">
     ${esc(x.namePs)} <span class="small">${esc(x.nameEn)}</span>${x.active?"":" (غیرفعال)"}</button>`).join("")}</div>
  ${D.user.role==="admin"?`<h3>نوې څانګه</h3><div class="row">
    <input id="nd_key" dir="ltr" placeholder="key (english)"><input id="nd_ps" placeholder="پښتو نوم">
    <input id="nd_en" placeholder="English name"><button onclick="addDept()">زیاته کړه</button></div>
    <button class="btn2" onclick="toggleDept(${d.id},${!d.active})">${d.active?"دا څانګه غیرفعال کړه":"دا څانګه فعال کړه"}</button>`:""}
  </div>
  <div class="grid">
  <div class="card"><div class="stat">${queue.filter(a=>a.status==="waiting").length}</div>نن په تمه ټوکنونه — ${esc(d.namePs)}</div>
  <div class="card"><div class="stat">${services.length}</div>خدمتونه/نرخونه</div>
  <div class="card"><div class="stat">${records.length}</div>ریکارډونه</div>
  <div class="card"><div class="stat">${D.users.filter(u=>u.department===d.key).length}</div>د څانګې کارکوونکي</div></div>
  <div class="card"><h3>${esc(d.namePs)} — د نن کتار</h3>
  <table><tr><th>ټوکن</th><th>ناروغ</th><th>حالت</th><th></th></tr>
  ${queue.map(a=>`<tr><td><b>${a.token}</b></td><td>${esc(a.patientName)} (${esc(a.patientCode)})</td>
  <td>${{waiting:"په تمه",called:"رابلل شوی",done:"بشپړ",cancelled:"لغوه"}[a.status]}</td>
  <td>${canEdit&&a.status==="waiting"?`<button class="btn2" onclick="apptStatus(${a.id},'called')">راوبله</button>`:""}
  ${canEdit&&a.status==="called"?`<button class="btn2" onclick="apptStatus(${a.id},'done')">بشپړ</button>`:""}</td></tr>`).join("")||'<tr><td colspan="4">نن ټوکن نشته. رسیپشن ټوکن ورکوي.</td></tr>'}
  </table></div>
  <div class="card"><h3>خدمتونه او نرخونه — ${esc(d.namePs)}</h3>
  <table><tr><th>خدمت</th><th>قیمت</th></tr>
  ${services.map(c=>`<tr><td>${esc(c.name)}</td><td>${money(c.price)} افغانۍ</td></tr>`).join("")||'<tr><td colspan="2">خدمت نشته.</td></tr>'}</table>
  ${canEdit||D.user.role==="reception"?`<div class="row"><input id="ds_name" placeholder="نوی خدمت">
  <input id="ds_price" type="number" placeholder="قیمت">
  <button onclick="addDeptService('${d.key}')">خدمت ثبت کړه</button></div>`:""}</div>
  ${canEdit?deptRecordForm(d):`<div class="card warn">⛔ تاسو د دې څانګې غړی نه یاست — ریکارډ یوازې د څانګې کارکوونکي ثبتوي.</div>`}
  <div class="card"><h3>د څانګې ریکارډونه</h3>
  ${records.slice(0,40).map(r=>`<p><b>${esc(r.patientName)}</b> (${esc(r.patientCode)}) — ${esc(r.title)}
    ${r.charge?`— ${money(r.charge)} افغانۍ`:""}<br>
    <span class="small">${esc(r.created)} — ${esc(r.byName)} |
    ${Object.entries(r.data||{}).map(([k,v])=>esc(k)+": "+esc(v)).join(" | ")}</span></p>`).join("")||"<p>نشسته.</p>"}</div>`;
}
function deptRecordForm(d){
  let specific="";
  if(d.key==="dental") specific=`
    <label>غاښونه (په چارټ کې وټاکئ)</label>
    <div id="toothChart" style="display:flex;flex-wrap:wrap;gap:4px">
    ${Array.from({length:32},(_,i)=>i+1).map(n=>
      `<button type="button" class="btn2 tooth" data-n="${n}" onclick="this.classList.toggle('on');this.style.background=this.classList.contains('on')?'#b3261e':'';this.style.color=this.classList.contains('on')?'#fff':''">${n}</button>`).join("")}</div>
    <label>پروسیجر</label><select id="dr_procedure">
    <option>ډکول (Filling)</option><option>ایستل (Extraction)</option>
    <option>روټ کانال (Root Canal)</option><option>پاکول (Cleaning)</option>
    <option>تاج (Crown)</option><option>معاینه</option></select>`;
  else if(d.key==="gynae") specific=`
    <div class="row"><div><label>LMP (وروستۍ میاشت)</label><input id="dr_lmp" type="date" onchange="calcEDD()"></div>
    <div><label>EDD (د زېږون اټکلي نېټه)</label><input id="dr_edd" type="date"></div>
    <div><label>د حمل اونۍ</label><input id="dr_weeks"></div></div>
    <label>ANC یادښت / الټراساونډ</label><input id="dr_anc">
    <label>زېږون (که شوی وي)</label><input id="dr_delivery" placeholder="ډول، وخت">
    <label>ماشوم</label><input id="dr_baby" placeholder="جنس، وزن، حالت">`;
  else if(d.key==="eye") specific=`
    <div class="row"><div><label>د لید تېزوالی ښي (VA R)</label><input id="dr_var" placeholder="6/6"></div>
    <div><label>د لید تېزوالی چپ (VA L)</label><input id="dr_val" placeholder="6/9"></div></div>
    <label>د عینکو نسخه (Glasses Rx)</label><input id="dr_glasses" placeholder="R: -1.00  L: -0.50">`;
  else if(d.key==="pediatrics") specific=`
    <div class="row"><div><label>وزن (kg)</label><input id="dr_weight" type="number" step="0.1"></div>
    <div><label>قد (cm)</label><input id="dr_height" type="number"></div>
    <div><label>واکسین</label><input id="dr_vaccine" placeholder="BCG/Penta/OPV..."></div></div>`;
  else if(d.key==="cardiology") specific=`
    <label>ECG نتیجه</label><input id="dr_ecg"><label>Echo نتیجه</label><input id="dr_echo">`;
  else if(d.key==="orthopedics") specific=`
    <label>ماتېدل (Fracture)</label><input id="dr_fracture">
    <label>پلستر / درملنه</label><input id="dr_plaster">`;
  return `<div class="card"><h3>نوی ریکارډ — ${esc(d.namePs)}</h3>
  <label>ناروغ</label>${patientSelect("dr_patient")}
  <label>سرلیک / لیدنه</label><input id="dr_title" placeholder="مثال: معاینه">
  ${specific}
  <label>یادښت</label><textarea id="dr_note" rows="2"></textarea>
  <label>فیس (رسیپشن ته د تادیې لپاره ځي)</label><input id="dr_charge" type="number" value="0">
  <button onclick="saveDeptRecord('${d.key}')">ریکارډ ثبت کړه</button></div>`;
}
function calcEDD(){ const lmp=$("dr_lmp").value; if(!lmp)return;
  const edd=new Date(lmp); edd.setDate(edd.getDate()+280);
  $("dr_edd").value=edd.toISOString().slice(0,10); }
async function saveDeptRecord(dept){
  const data={note:$("dr_note").value};
  const grab=(id,key)=>{const el=$(id);if(el&&el.value)data[key]=el.value;};
  if(dept==="dental"){ data.teeth=[...document.querySelectorAll(".tooth.on")].map(b=>b.dataset.n).join(",");
    grab("dr_procedure","procedure"); }
  grab("dr_lmp","LMP");grab("dr_edd","EDD");grab("dr_weeks","weeks");grab("dr_anc","ANC");
  grab("dr_delivery","delivery");grab("dr_baby","baby");
  grab("dr_var","VA_right");grab("dr_val","VA_left");grab("dr_glasses","glassesRx");
  grab("dr_weight","weightKg");grab("dr_height","heightCm");grab("dr_vaccine","vaccination");
  grab("dr_ecg","ECG");grab("dr_echo","Echo");
  grab("dr_fracture","fracture");grab("dr_plaster","plaster");
  await act(()=>api("saveDeptRecord",{dept,patientId:Number($("dr_patient").value),
    title:$("dr_title").value||"لیدنه",data,charge:Number($("dr_charge").value)}),
    "✅ ریکارډ ثبت شو."); view="departments"; renderNav(); render();
}
async function addDept(){ await act(()=>api("saveDepartment",
  {key:$("nd_key").value,namePs:$("nd_ps").value,nameEn:$("nd_en").value}),"✅ څانګه زیاته شوه.");
  view="departments"; renderNav(); render(); }
async function toggleDept(id,active){ await act(()=>api("saveDepartment",{id,active}));
  view="departments"; renderNav(); render(); }
async function addDeptService(dept){ await act(()=>api("saveCatalog",
  {name:$("ds_name").value,dept,price:Number($("ds_price").value)}),"✅ خدمت ثبت شو.");
  view="departments"; renderNav(); render(); }

;

// ===== Staff types / directory / roster =====
const _vUsers=vUsers;
vUsers=function(){
  const types=D.staffTypes||{};
  return `<div class="card"><h2>نوی کارکوونکی جوړ کړئ</h2>
  <div class="row"><div><label>نوم</label><input id="nu_name"></div>
  <div><label>یوزرنېم</label><input id="nu_user" dir="ltr"></div>
  <div><label>پاسورډ</label><input id="nu_pass"></div></div>
  <div class="row"><div><label>د کارکوونکي ډول</label><select id="nu_type">
    ${Object.entries(types).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select></div>
  <div><label>جنس</label><select id="nu_gender"><option value="male">نارینه</option>
    <option value="female">ښځینه (زنانه)</option></select></div>
  <div><label>څانګه</label><select id="nu_dept"><option value="">—</option>
    ${(D.departments||[]).map(d=>`<option value="${d.key}">${esc(d.namePs)}</option>`).join("")}</select></div>
  <div><label>سیستم رول (اجازې)</label><select id="nu_role">
    ${Object.keys(ROLES).map(r=>`<option value="${r}">${ROLES[r]}</option>`).join("")}</select></div></div>
  <button onclick="createUser()">کارکوونکی جوړ کړه</button>
  <p class="small">مثال: زنانه ډاکټر = ډول «ډاکټر» + جنس «ښځینه» + رول «ډاکټر»؛
  قابله = ډول «قابله» + څانګه «ګاني وارډ»؛ نر نرس = ډول «نر نرس».</p></div>
  <div class="card"><h3>د کارکوونکو لېست (Directory)</h3>
  <div class="row"><select id="dir_dept" onchange="filterDir()"><option value="">ټولې څانګې</option>
    ${(D.departments||[]).map(d=>`<option value="${d.key}">${esc(d.namePs)}</option>`).join("")}</select>
  <select id="dir_type" onchange="filterDir()"><option value="">ټول ډولونه</option>
    ${Object.entries(types).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select>
  <select id="dir_gender" onchange="filterDir()"><option value="">ټول</option>
    <option value="female">ښځینه</option><option value="male">نارینه</option></select></div>
  <div id="dirList">${dirTable(D.users)}</div></div>`;
};
function dirTable(users){
  return `<div style="overflow:auto"><table><tr><th>نوم</th><th>ډول</th><th>جنس</th><th>څانګه</th><th>رول</th><th>حالت</th><th>عمل</th></tr>
  ${users.map(u=>`<tr><td>${esc(u.name)}<br><span class="small" dir="ltr">${esc(u.username)}</span></td>
  <td>${esc(u.staffTypeName||"—")}</td><td>${u.gender==="female"?"ښځینه":u.gender==="male"?"نارینه":"—"}</td>
  <td>${u.department?esc(deptName(u.department)):"—"}</td><td>${esc(u.roleName)}</td>
  <td>${u.active?'<span class="pill completed">فعال</span>':'<span class="pill unpaid">غیرفعال</span>'}</td>
  <td><button class="btn2" onclick="toggleUser(${u.id},${!u.active})">${u.active?"غیرفعال":"فعال"}</button>
  <button class="btn2" onclick="resetPass(${u.id})">نوی پاسورډ</button>
  ${u.role==="doctor"?`<br>کمیشن % <input type="number" id="comm_${u.id}" value="${u.commissionPct||0}" style="width:64px;margin:0">
  <button class="btn2" onclick="saveCommission(${u.id})">ثبت</button>`:""}</td></tr>`).join("")}
  </table></div>`;
}
function filterDir(){
  const dept=$("dir_dept").value,type=$("dir_type").value,gender=$("dir_gender").value;
  $("dirList").innerHTML=dirTable(D.users.filter(u=>
    (!dept||u.department===dept)&&(!type||u.staffType===type)&&(!gender||u.gender===gender)));
}
const _createUser=createUser;
createUser=async function(){
  await act(()=>api("createUser",{name:$("nu_name").value,username:$("nu_user").value,
    password:$("nu_pass").value,role:$("nu_role").value,department:$("nu_dept").value,
    staffType:$("nu_type").value,gender:$("nu_gender").value}),"✅ کارکوونکی جوړ شو.");
  view="users"; renderNav(); render();
};
const _vStaff=vStaff;
vStaff=function(){
  return _vStaff()+`<div class="card"><h2>ډیوټي روسټر (Duty Roster)</h2>
  <div class="row"><div><label>کارکوونکی</label><select id="ro_user">
    ${D.users.map(u=>`<option value="${u.id}">${esc(u.name)} — ${esc(u.staffTypeName||u.roleName)}</option>`).join("")}</select></div>
  <div><label>نېټه</label><input id="ro_date" type="date" value="${new Date().toISOString().slice(0,10)}"></div>
  <div><label>شفټ</label><select id="ro_shift"><option>ورځ</option><option>شپه</option><option>ایمرجنسي کال</option></select></div></div>
  <button onclick="saveRoster()">ډیوټي وټاکه</button>
  <table><tr><th>نېټه</th><th>کارکوونکی</th><th>شفټ</th><th>څانګه</th></tr>
  ${(D.roster||[]).slice(0,60).map(r=>`<tr><td>${esc(r.date)}</td><td>${esc(r.userName)}</td>
  <td>${esc(r.shift)}</td><td>${r.department?esc(deptName(r.department)):"—"}</td></tr>`).join("")}</table></div>`;
};
async function saveRoster(){ await act(()=>api("saveRoster",{userId:Number($("ro_user").value),
  date:$("ro_date").value,shift:$("ro_shift").value}),"✅ ډیوټي وټاکل شوه.");
  view="staff"; renderNav(); render(); }

;

// ===== Delivery ward (ولادت خانه) =====
const _navItems3=navItems;
navItems=function(){ const n=_navItems3();
  const i=n.findIndex(x=>x[0]==="departments");
  n.splice(i<0?n.length:i+1,0,["delivery","ولادت خانه"]); return n; };
const _render3=render;
render=function(){
  if(view==="delivery"&&D){ $("main").innerHTML=msg+vDelivery(); msg=""; return; }
  _render3();
};
function vDelivery(){
  const active=D.deliveries.filter(d=>d.status==="labour");
  const done=D.deliveries.filter(d=>d.status!=="labour");
  const midwives=D.users.filter(u=>u.staffType==="midwife"||(u.role==="doctor"&&u.gender==="female"));
  return `<div class="card"><h2>🤱 ولادت خانه — مور بستر کړئ</h2>
  <label>مور (ناروغه)</label>${patientSelect("del_mother")}
  <div class="row"><div><label>قابله / زنانه ډاکټر</label><select id="del_midwife">
    <option value="0">—</option>${midwives.map(u=>`<option value="${u.id}">${esc(u.name)} (${esc(u.staffTypeName||"ډاکټر")})</option>`).join("")}</select></div>
  <div><label>EDD</label><input id="del_edd" type="date"></div>
  <div><label>Gravida</label><input id="del_gravida" type="number"></div>
  <div><label>Para</label><input id="del_para" type="number"></div></div>
  <button onclick="admitLabour()">ولادت ته بستر کړه</button></div>
  ${active.map(d=>`<div class="card" style="border:2px solid #c2185b">
  <h3>${esc(d.motherName)} (${esc(d.motherCode)}) — په ولادت کې</h3>
  <p class="small">بستر: ${esc(d.admittedAt)} | EDD: ${esc(d.edd)} | Gravida ${esc(d.gravida)} Para ${esc(d.para)}</p>
  <h4>پارټوګراف</h4>
  <table><tr><th>وخت</th><th>ډایلیشن (cm)</th><th>انقباضات</th><th>د ماشوم زړه</th><th>BP</th><th>نبض</th></tr>
  ${d.partograph.map(p=>`<tr><td>${esc(p.time)}</td><td>${esc(p.dilation)}</td><td>${esc(p.contractions)}</td>
  <td>${esc(p.fetalHR)}</td><td>${esc(p.bp)}</td><td>${esc(p.pulse)}</td></tr>`).join("")}</table>
  <div class="row"><input id="pg_dil_${d.id}" placeholder="ډایلیشن cm">
  <input id="pg_con_${d.id}" placeholder="انقباضات">
  <input id="pg_fhr_${d.id}" placeholder="Fetal HR">
  <input id="pg_bp_${d.id}" placeholder="BP"><input id="pg_pulse_${d.id}" placeholder="نبض">
  <button class="btn2" onclick="addPartograph(${d.id})">ثبت</button></div>
  <h4>ولادت ثبت کړئ</h4>
  <div class="row"><div><label>ډول</label><select id="dv_type_${d.id}">
    <option value="normal">عادي</option><option value="caesarean">سیزارین</option></select></div>
  <div><label>د ماشوم جنس</label><select id="dv_gender_${d.id}">
    <option value="female">نجلۍ</option><option value="male">هلک</option></select></div>
  <div><label>وزن</label><input id="dv_weight_${d.id}" placeholder="3.2 kg"></div>
  <div><label>Apgar</label><input id="dv_apgar_${d.id}" placeholder="9/10"></div>
  <div><label>پایله</label><select id="dv_outcome_${d.id}">
    <option value="alive">ژوندی</option><option value="stillbirth">مړ زېږېدلی</option></select></div>
  <div><label>فیس</label><input id="dv_charge_${d.id}" type="number" value="0"></div></div>
  <button onclick="recordDelivery(${d.id})">ولادت ثبت کړه + د ماشوم ID جوړ کړه</button>
  <div id="dv_out_${d.id}"></div></div>`).join("")}
  <div class="card"><h3>د ولادت راجستر</h3>
  <div class="row"><input id="reg_month" type="month"><button class="btn2" onclick="loadRegister()">وګوره</button></div>
  <div id="regOut">${deliveryTable(done)}</div></div>`;
}
function deliveryTable(list){
  return `<table><tr><th>نېټه</th><th>مور</th><th>ډول</th><th>ماشوم</th><th>وزن</th><th>Apgar</th><th>پایله</th><th>د ماشوم ID</th><th></th></tr>
  ${list.map(d=>`<tr><td>${esc(d.delivery?d.delivery.datetime:d.admittedAt)}</td>
  <td>${esc(d.motherName)} (${esc(d.motherCode)})</td>
  <td>${d.delivery?(d.delivery.type==="caesarean"?"سیزارین":"عادي"):"—"}</td>
  <td>${d.delivery?(d.delivery.babyGender==="male"?"هلک":"نجلۍ"):"—"}</td>
  <td>${esc(d.delivery?d.delivery.babyWeight:"")}</td><td>${esc(d.delivery?d.delivery.apgar:"")}</td>
  <td>${d.delivery?(d.delivery.outcome==="alive"?"ژوندی":"مړ زېږېدلی"):"—"}</td>
  <td dir="ltr">${esc(d.babyCode||"")}</td>
  <td><button class="btn2" onclick="postnatal(${d.id})">له ولادت وروسته کتنه</button>
  <button class="btn2" onclick="printBirthCert(${d.id})">د زېږون سند چاپ</button></td></tr>`).join("")}</table>`;
}
async function admitLabour(){
  await act(()=>api("admitLabour",{motherId:Number($("del_mother").value),
    midwifeId:Number($("del_midwife").value),edd:$("del_edd").value,
    gravida:$("del_gravida").value,para:$("del_para").value}),"✅ مور ولادت ته بستر شوه.");
  view="delivery"; renderNav(); render();
}
async function addPartograph(id){
  await act(()=>api("addPartograph",{deliveryId:id,dilation:$("pg_dil_"+id).value,
    contractions:$("pg_con_"+id).value,fetalHR:$("pg_fhr_"+id).value,
    bp:$("pg_bp_"+id).value,pulse:$("pg_pulse_"+id).value}),"✅ پارټوګراف ثبت شو.");
  view="delivery"; renderNav(); render();
}
async function recordDelivery(id){
  try{ const r=await api("recordDelivery",{deliveryId:id,type:$("dv_type_"+id).value,
      babyGender:$("dv_gender_"+id).value,babyWeight:$("dv_weight_"+id).value,
      apgar:$("dv_apgar_"+id).value,outcome:$("dv_outcome_"+id).value,
      charge:Number($("dv_charge_"+id).value)});
    await refresh(); view="delivery"; renderNav(); render();
    alert("✅ ولادت ثبت شو. د ماشوم ID: "+r.baby.code+" کوډ: "+r.babyAccessCode);
  }catch(e){ flash(e.message,false); render(); }
}
async function postnatal(id){
  const who=confirm("د مور کتنه؟ (Cancel = د ماشوم کتنه)")?"mother":"baby";
  const text=prompt("یادښت ولیکئ:"); if(!text)return;
  await act(()=>api("addPostnatal",{deliveryId:id,who,text}),"✅ ثبت شو.");
  view="delivery"; renderNav(); render();
}
function printBirthCert(id){
  const d=D.deliveries.find(x=>x.id===id); if(!d||!d.delivery)return;
  printHTML(`<div class="report" style="border:3px double #c2185b;padding:30px">
  <div class="center"><h2>🏥 ${esc(D.hospital)}</h2><h1>د زېږون سند</h1></div>
  <p>ماشوم ID: <b dir="ltr">${esc(d.babyCode)}</b> | جنس: ${d.delivery.babyGender==="male"?"هلک":"نجلۍ"}
  | وزن: ${esc(d.delivery.babyWeight)} | Apgar: ${esc(d.delivery.apgar)}</p>
  <p>مور: <b>${esc(d.motherName)}</b> (${esc(d.motherCode)})</p>
  <p>د زېږون نېټه/وخت: ${esc(d.delivery.datetime)} | ډول: ${d.delivery.type==="caesarean"?"سیزارین":"عادي"}</p>
  <p style="margin-top:50px">د روغتون مهر او لاسلیک: __________________</p></div>`);
}
async function loadRegister(){
  try{ const r=await api("deliveryRegister",{month:$("reg_month").value});
    const s=r.stats;
    $("regOut").innerHTML=`<p>ټول: <b>${s.total}</b> | عادي: ${s.normal} | سیزارین: ${s.caesarean}
    | ژوندي: ${s.alive} | مړه زېږېدلي: ${s.stillbirth} | هلکان: ${s.boys} | نجونې: ${s.girls}</p>`+
    deliveryTable(r.register.map(d=>({...d,
      motherName:(D.patients.find(p=>p.id===d.motherId)||{}).name||"",
      motherCode:(D.patients.find(p=>p.id===d.motherId)||{}).code||"",
      babyCode:d.babyPatientId?((D.patients.find(p=>p.id===d.babyPatientId)||{}).code||""):""})));
  }catch(e){ $("regOut").innerHTML=`<div class="err">${esc(e.message)}</div>`; }
}

;

// ===== One app for all: role/department landing =====
function landingView(u){
  if(!u) return "dashboard";
  if(u.staffType==="midwife"||u.department==="gynae") return "delivery";
  if(u.role==="admin") return "dashboard";
  if(u.role==="reception") return "reception";
  if(u.role==="doctor") return u.department&&u.department!=="opd"?"departments":"doctor";
  if(["lab","ultrasound","xray","ecg","other"].includes(u.role)) return "department";
  if(u.role==="emergency") return "emergency";
  if(u.role==="pharmacy_seller"||u.role==="pharmacy_purchase") return "pharmacy";
  if(u.department) return "departments";
  return "dashboard";
}
const _doLogin=doLogin;
doLogin=async function(){
  await _doLogin();
  if(D&&D.user){ view=landingView(D.user);
    if(view==="departments"&&D.user.department) selDept=D.user.department;
    renderNav(); render(); }
};
const _boot=boot;
boot=async function(){
  await _boot();
  if(D&&D.user&&view==="dashboard"){ view=landingView(D.user);
    if(view==="departments"&&D.user.department) selDept=D.user.department;
    renderNav(); render(); }
};

;
