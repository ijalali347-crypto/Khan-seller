/* KHAN Chat v35: customer <-> shop, Contact KHAN Support, seller inbox, admin sees all.
   Privacy: KHAN Admin can see all chats (shown in UI). Voice messages via MediaRecorder -> Supabase Storage. */
(function(){
"use strict";
const SB="https://khzqerdrhzdrkhdxfaxn.supabase.co",KEY="sb_publishable_0LIpUqxt0wjVxlmjOswCkQ_EHk3ZmDq",OWNER="ijalali347@gmail.com";
const $=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>\"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const J=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||"null")??d}catch(e){return d}};
let msgs=[],tableOk=null,open=false,cur=null,rec=null,chunks=[],recording=false;
function me(){
 if(location.pathname.includes("admin")){const a=J("khanAdminAuth",null);if(a&&a.email)return{role:"admin",email:a.email.toLowerCase(),name:"KHAN Admin"};return{role:"admin-out",email:"",name:"Admin"}}
 if(window.__KHAN_SELLER){const s=J("khanOwnerSession",null);if(s&&s.email)return{role:"seller",email:s.email.toLowerCase(),name:s.name||s.shop||"Seller",shop:s.shop||"",phone:s.phone||""};return{role:"seller-out",email:"",name:"Seller"}}
 const b=J("khanBuyerSession",null);if(b&&b.email)return{role:"buyer",email:b.email.toLowerCase(),name:b.name||"Customer",phone:b.phone||""};
 return{role:"buyer-out",email:"",name:"Customer"}}
const H=()=>({apikey:KEY,Authorization:"Bearer "+KEY,"Content-Type":"application/json"});
function localMsgs(){return J("khanChatLocal",[])}
function saveLocal(m){const a=localMsgs();a.push(m);localStorage.setItem("khanChatLocal",JSON.stringify(a.slice(-300)))}
async function fetchMsgs(){
 try{const r=await fetch(SB+"/rest/v1/khan_messages?select=*&order=created_at.asc&limit=1000",{headers:H()});
  if(!r.ok)throw 0;msgs=await r.json();tableOk=true;
 }catch(e){tableOk=false;msgs=[]}
 const seen=new Set(msgs.map(m=>m.id));localMsgs().forEach(m=>{if(!seen.has(m.id))msgs.push(m)});
 msgs.sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));badge();if(open)render()}
function visible(m){const u=me();if(u.role==="admin")return true;
 if(u.role==="buyer")return m.buyer_email===u.email;
 if(u.role==="seller")return (m.thread_type==="shop"&&(m.shop_name===u.shop||m.seller_email===u.email))||(m.thread_type==="seller_support"&&m.seller_email===u.email);
 return false}
function threads(){const map={};msgs.filter(visible).forEach(m=>{(map[m.thread_key]=map[m.thread_key]||[]).push(m)});
 return Object.entries(map).map(([k,a])=>({key:k,msgs:a,last:a[a.length-1]})).sort((x,y)=>String(y.last.created_at).localeCompare(String(x.last.created_at)))}
function seenMap(){return J("khanChatSeen",{})}
function unread(){const u=me(),s=seenMap();return msgs.filter(m=>visible(m)&&m.sender_email!==u.email&&String(m.created_at)>(s[m.thread_key]||"")).length}
function badge(){const b=$("kchatBadge");if(!b)return;const n=unread();b.textContent=n;b.style.display=n?"flex":"none"}
function title(t){const m=t.last,u=me();
 if(m.thread_type==="support")return u.role==="admin"?("🆘 Support — "+(m.buyer_name||m.buyer_email)):"🆘 KHAN Support / کسٹمر سروس";
 if(m.thread_type==="seller_support")return u.role==="admin"?("🏪 Seller Support — "+(m.shop_name||m.seller_email)):"🆘 KHAN Support";
 return "🏪 "+(m.shop_name||"Shop")+(m.product_name?" • "+m.product_name:"")+(u.role!=="buyer"?" • "+(m.buyer_name||m.buyer_email):"")}
function sub(t){const m=t.last;return (m.audio_url?"🎤 Voice message":String(m.body||"").slice(0,60))+" • "+new Date(m.created_at).toLocaleString()}
function markSeen(k){const s=seenMap();s[k]=new Date().toISOString();localStorage.setItem("khanChatSeen",JSON.stringify(s));badge()}
async function send(body,audio){
 const u=me();if(!cur||!u.email)return;
 const m={id:"local-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),thread_key:cur.key,thread_type:cur.type,
  buyer_email:cur.buyer_email||(u.role==="buyer"?u.email:""),buyer_name:cur.buyer_name||(u.role==="buyer"?u.name:""),
  shop_name:cur.shop_name||u.shop||"",seller_email:cur.seller_email||(u.role==="seller"?u.email:""),
  product_ref:cur.product_ref||"",product_name:cur.product_name||"",order_code:cur.order_code||"",
  sender_role:u.role,sender_name:u.name,sender_email:u.email,body:body||"",audio_url:audio||"",created_at:new Date().toISOString()};
 saveLocal(m);msgs.push(m);markSeen(cur.key);render();
 try{const r=await fetch(SB+"/rest/v1/khan_messages",{method:"POST",headers:{...H(),Prefer:"return=minimal"},body:JSON.stringify({...m,id:undefined})});
  if(!r.ok)throw 0;tableOk=true;fetchMsgs()}catch(e){tableOk=false;render()}}
async function uploadAudio(blob){
 const path="chat-voice/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+".webm";
 for(const tok of [localStorage.getItem("khanBuyerToken"),localStorage.getItem("khanOwnerToken"),KEY].filter(Boolean)){
  try{const r=await fetch(SB+"/storage/v1/object/khan-products/"+path,{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+tok,"Content-Type":blob.type||"audio/webm","x-upsert":"true"},body:blob});
   if(r.ok)return SB+"/storage/v1/object/public/khan-products/"+path}catch(e){}}
 return await new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.readAsDataURL(blob)})}
async function toggleRec(){
 if(recording){rec.stop();return}
 try{const st=await navigator.mediaDevices.getUserMedia({audio:true});chunks=[];rec=new MediaRecorder(st);
  rec.ondataavailable=e=>chunks.push(e.data);
  rec.onstop=async()=>{recording=false;st.getTracks().forEach(t=>t.stop());const b=$("kchatMic");if(b)b.textContent="🎤";
   const url=await uploadAudio(new Blob(chunks,{type:rec.mimeType||"audio/webm"}));send("",url)};
  rec.start();recording=true;const b=$("kchatMic");if(b)b.textContent="⏹️ Stop";
 }catch(e){alert("Microphone permission needed / مائیک کی اجازت دیں")}}
function startThread(t){cur=t;open=true;$("kchatPanel").style.display="flex";markSeen(t.key);render();fetchMsgs()}
window.KhanChat={
 openShop(shop,product,ref,order){const u=me();if(u.role!=="buyer"){alert("Please login first / پہلے لاگ اِن کریں");return}
  startThread({key:u.email+"|shop|"+shop+"|"+(ref||product||""),type:"shop",shop_name:shop,product_name:product||"",product_ref:String(ref||""),order_code:order||"",buyer_email:u.email,buyer_name:u.name})},
 openSupport(){const u=me();if(!u.email){alert("Please login first / پہلے لاگ اِن کریں");return}
  if(u.role==="seller")startThread({key:u.email+"|seller_support",type:"seller_support",seller_email:u.email,shop_name:u.shop});
  else startThread({key:u.email+"|support",type:"support",buyer_email:u.email,buyer_name:u.name})},
 open(){open=true;$("kchatPanel").style.display="flex";render();fetchMsgs()}};
function render(){
 const box=$("kchatBody");if(!box)return;const u=me();
 let h=`<p style="font-size:12px;color:#567;margin:4px 0">🔒 KHAN Admin can see all chats for safety / حفاظت کے لیے Admin تمام چیٹ دیکھ سکتا ہے۔</p>`;
 if(tableOk===false)h+=`<p style="background:#fff3cd;padding:8px;border-radius:10px;font-size:13px">⚠️ Chat server table not ready — messages saved on this phone only. Admin: run khan_messages SQL once. / سرور تیار نہیں، پیغام اسی فون پر محفوظ ہے۔</p>`;
 if(!u.email){box.innerHTML=h+`<p><b>Please login first / پہلے لاگ اِن کریں</b></p>`;return}
 if(!cur){
  if(u.role==="buyer")h+=`<button class="kchatBtn" onclick="KhanChat.openSupport()">🆘 Contact KHAN Support — کسٹمر سروس</button>`;
  if(u.role==="seller")h+=`<button class="kchatBtn" onclick="KhanChat.openSupport()">🆘 Contact KHAN Support</button><h4>📥 Customer chats / گاہک چیٹ</h4>`;
  if(u.role==="admin")h+=`<h4>👑 All chats / تمام چیٹ</h4>`;
  const ts=threads(),s=seenMap();
  h+=ts.length?ts.map(t=>{const n=t.msgs.filter(m=>m.sender_email!==u.email&&String(m.created_at)>(s[t.key]||"")).length;
   return `<button class="kchatThread" data-k="${esc(t.key)}"><b>${esc(title(t))}</b>${n?` <span class="kchatN">${n}</span>`:""}<br><small>${esc(sub(t))}</small></button>`}).join("")
   :`<p style="color:#567">No chats yet / ابھی کوئی چیٹ نہیں۔${u.role==="buyer"?" Product page par 💬 Chat with shop dabayen.":""}</p>`;
  box.innerHTML=h;
  box.querySelectorAll(".kchatThread").forEach(b=>b.onclick=()=>{const t=threads().find(x=>x.key===b.dataset.k);if(!t)return;const m=t.last;
   startThread({key:t.key,type:m.thread_type,shop_name:m.shop_name,seller_email:m.seller_email,buyer_email:m.buyer_email,buyer_name:m.buyer_name,product_name:m.product_name,product_ref:m.product_ref,order_code:m.order_code})});
  return}
 const list=msgs.filter(m=>m.thread_key===cur.key);
 h+=`<button class="kchatBtn" id="kchatBack">← All chats</button><h4 style="margin:8px 0">${esc(title({last:list[list.length-1]||{...cur,thread_type:cur.type}}))}</h4>`;
 h+=`<div id="kchatMsgs">`+(list.length?list.map(m=>{const mine=m.sender_email===u.email;
   return `<div style="display:flex;justify-content:${mine?"flex-end":"flex-start"};margin:6px 0"><div style="max-width:82%;background:${mine?"#0b7a3e":"#eef3ef"};color:${mine?"#fff":"#123"};padding:9px 12px;border-radius:16px">
   <small style="opacity:.8">${esc(m.sender_name||m.sender_role)} • ${new Date(m.created_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</small><br>
   ${m.audio_url?`<audio controls src="${esc(m.audio_url)}" style="max-width:220px"></audio>`:""}${m.body?esc(m.body):""}</div></div>`}).join("")
   :`<p style="color:#567">Say Assalam-o-Alaikum 👋</p>`)+`</div>`;
 h+=`<div style="display:flex;gap:6px;margin-top:10px"><input id="kchatIn" placeholder="Message likhen…" style="flex:1;padding:12px;border:1px solid #cbd5cb;border-radius:12px">
  <button id="kchatMic" style="padding:0 14px;border-radius:12px;border:0;background:#f0a202;font-size:18px">🎤</button>
  <button id="kchatSend" style="padding:0 16px;border-radius:12px;border:0;background:#0b7a3e;color:#fff;font-weight:800">Send</button></div>`;
 box.innerHTML=h;
 $("kchatBack").onclick=()=>{cur=null;render()};
 const doSend=()=>{const v=$("kchatIn").value.trim();if(v){$("kchatIn").value="";send(v,"")}};
 $("kchatSend").onclick=doSend;$("kchatIn").onkeydown=e=>{if(e.key==="Enter")doSend()};
 $("kchatMic").onclick=toggleRec;
 const mm=$("kchatMsgs");if(mm)mm.scrollTop=mm.scrollHeight;markSeen(cur.key)}
function init(){
 const st=document.createElement("style");st.textContent=`.kchatBtn{display:block;width:100%;padding:13px;margin:8px 0;border:0;border-radius:14px;background:#0b7a3e;color:#fff;font-weight:800;font-size:15px}
 .kchatThread{display:block;width:100%;text-align:left;padding:12px;margin:8px 0;border:1px solid #d7e3d7;border-radius:14px;background:#fff;font-size:15px}
 .kchatN{background:#d92d20;color:#fff;border-radius:99px;padding:1px 8px;font-size:12px}`;
 document.head.appendChild(st);
 const d=document.createElement("div");d.innerHTML=`
 <button id="kchatFab" aria-label="Chat" style="position:fixed;right:16px;bottom:86px;z-index:9998;width:58px;height:58px;border-radius:50%;border:0;background:#0b7a3e;color:#fff;font-size:26px;box-shadow:0 6px 20px rgba(0,0,0,.3)">💬
 <span id="kchatBadge" style="position:absolute;top:-4px;right:-4px;background:#d92d20;color:#fff;border-radius:99px;min-width:22px;height:22px;display:none;align-items:center;justify-content:center;font-size:12px;font-weight:900"></span></button>
 <div id="kchatPanel" style="display:none;position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);align-items:flex-end;justify-content:center">
  <div style="background:#f7fbf7;width:100%;max-width:560px;max-height:92dvh;overflow:auto;border-radius:22px 22px 0 0;padding:16px">
   <div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">💬 KHAN Chat</h3>
   <button id="kchatClose" style="border:0;background:#e5eee5;border-radius:99px;padding:8px 14px;font-weight:900">✕</button></div>
   <div id="kchatBody"></div></div></div>`;
 document.body.appendChild(d);
 $("kchatFab").onclick=()=>window.KhanChat.open();
 $("kchatClose").onclick=()=>{open=false;$("kchatPanel").style.display="none"};
 fetchMsgs();setInterval(()=>{if(!document.hidden)fetchMsgs()},5000)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
