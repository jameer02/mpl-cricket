const $=s=>document.querySelector(s);
let currentUser=null,state=null,socket=null,timer=null,toastTimer=null;
const money=n=>"₹"+Number(n||0).toLocaleString("en-IN");
function showToast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),3200)}
async function api(url,options={}){const r=await fetch(url,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});const d=await r.json();if(!r.ok)throw new Error(d.error||"Something went wrong.");return d}
function view(name){["loginView","registerView","appView"].forEach(id=>$("#"+id).classList.toggle("hidden",id!==name));$("#logoutBtn").classList.toggle("hidden",name!=="appView")}
function connect(){if(socket)socket.disconnect();socket=io();socket.on("state",s=>{state=s;render()});}
function render(){
 if(!state)return;
 $("#statRegistered").textContent=state.stats.registered;$("#statApproved").textContent=state.stats.approved;$("#statSold").textContent=state.stats.sold;$("#statRemaining").textContent=state.stats.remaining;
 const isAdmin=currentUser.role==="admin",myTeam=state.teams.find(t=>t.id===currentUser.teamId);
 $("#welcomeTitle").textContent=isAdmin?"Auctioneer dashboard":`Welcome, ${myTeam?.name||"Team owner"}`;
 $("#welcomeSub").textContent=isAdmin?"Manage registrations, players and the live auction.":"Watch the auction and build your winning squad.";
 $("#adminPanel").classList.toggle("hidden",!isAdmin);$("#teamPanel").classList.toggle("hidden",isAdmin);
 const active=state.auction.active,p=state.players.find(x=>x.id===state.auction.currentPlayerId);
 $("#emptyAuction").classList.toggle("hidden",active);$("#activeAuction").classList.toggle("hidden",!active);$("#auctionStatus").textContent=active?"● BIDDING LIVE":"● WAITING";
 $("#teamBidControls").classList.toggle("hidden",!active||isAdmin);$("#adminAuctionControls").classList.toggle("hidden",!active||!isAdmin);
 if(active&&p){
  $("#auctionPhoto").innerHTML=p.photo?`<img src="${p.photo}" alt="">`:"🏏";
  $("#auctionCategory").textContent=p.category.toUpperCase();$("#auctionName").textContent=p.name;$("#auctionMeta").textContent=`${p.batting} · ${p.bowling}`;
  $("#auctionBase").textContent=money(p.basePrice);$("#currentBid").textContent=money(state.auction.currentBid);
  const team=state.teams.find(t=>t.id===state.auction.highestTeamId);$("#highestTeam").textContent=team?`Leading: ${team.name}`:"No bids yet — open to all teams";
  const increment=state.auction.currentBid<1000?100:500;$("#bidAmount").min=state.auction.currentBid+increment;$("#bidAmount").value=state.auction.currentBid+increment;
  $("#bidHistory").innerHTML=state.auction.bidHistory.length?state.auction.bidHistory.slice(0,5).map(b=>`<div class="history-item"><span>${esc(b.teamName)}</span><b>${money(b.amount)}</b></div>`).join(""):'<span class="muted">No bids placed yet.</span>';
 } else {$("#bidHistory").innerHTML='<span class="muted">No bids placed yet.</span>'}
 const available=state.players.filter(p=>p.status==="approved"&&!p.sold);
 $("#playerSelect").innerHTML=available.length?available.map(p=>`<option value="${p.id}">${esc(p.name)} · ${p.category} · ${money(p.basePrice)}</option>`).join(""):'<option value="">No available players</option>';
 $("#startAuction").disabled=isAdmin&&(active||!available.length);
 const pending=state.players.filter(p=>p.status==="pending");$("#pendingCount").textContent=`${pending.length} PENDING`;
 $("#pendingList").innerHTML=pending.length?pending.map(p=>`<div class="pending-item"><b>${esc(p.name)}</b><small>${esc(p.category)} · ${esc(p.batting)} · ${esc(p.bowling)}</small><div class="pending-actions"><button class="btn btn-primary" onclick="reviewPlayer('${p.id}','approve')">APPROVE</button><button class="btn btn-ghost" onclick="reviewPlayer('${p.id}','reject')">REJECT</button></div></div>`).join(""):'<p class="muted">No pending registrations.</p>';
 $("#teamGrid").innerHTML=state.teams.map(t=>{const remain=t.purse-t.spent;return `<div class="team-card"><div class="team-top"><div class="team-logo" style="background:${t.color}">${t.short}</div><b>${esc(t.name)}</b></div><div class="money">${money(remain)}</div><small>${t.players.length} PLAYERS · ${money(t.spent)} SPENT</small><div class="mini-track"><i style="width:${Math.max(0,remain/t.purse*100)}%"></i></div></div>`}).join("");
 if(myTeam){const remain=myTeam.purse-myTeam.spent;$("#myTeamName").textContent=myTeam.name;$("#myPurse").textContent=money(remain);$("#purseBar").style.width=(remain/myTeam.purse*100)+"%";$("#mySquad").innerHTML=myTeam.players.length?myTeam.players.map(x=>{const p=state.players.find(y=>y.id===x.playerId);return `<div class="squad-item"><b>${esc(p?.name||"Player")}</b><small>${esc(p?.category||"")} · ${money(x.price)}</small></div>`}).join(""):'<p class="muted">No players purchased yet.</p>'}
 $("#playerPool").innerHTML=state.players.map(p=>`<div class="pool-card"><div class="pool-avatar">${p.photo?`<img src="${p.photo}" alt="">`:"🏏"}</div><div style="min-width:0"><b>${esc(p.name)}</b><small>${esc(p.category)} · ${money(p.basePrice)}</small><span class="pool-status">${p.sold?"SOLD":p.status.toUpperCase()}</span></div></div>`).join("");
 startCountdown();
}
function startCountdown(){clearInterval(timer);if(!state?.auction.active)return;const tick=()=>{const left=Math.max(0,Math.ceil((state.auction.endsAt-Date.now())/1000));$("#countdown").textContent=String(left).padStart(2,"0");};tick();timer=setInterval(tick,500)}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.target);try{const d=await api("/api/login",{method:"POST",body:JSON.stringify(Object.fromEntries(f))});currentUser=d.user;view("appView");connect()}catch(err){showToast(err.message)}});
$("#logoutBtn").onclick=async()=>{await api("/api/logout",{method:"POST"});currentUser=null;if(socket)socket.disconnect();view("loginView")};
$("#openRegister").onclick=e=>{e.preventDefault();view("registerView")};$("#backLogin").onclick=()=>view("loginView");
let selectedPhoto="";
$("#registerForm input[type=file]").onchange=async e=>{const file=e.target.files[0];if(!file)return;if(file.size>3*1024*1024){showToast("Choose an image under 3 MB.");e.target.value="";return}selectedPhoto=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});$("#photoName").textContent=file.name};
$("#registerForm").onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));data.photo=selectedPhoto;try{const d=await api("/api/register",{method:"POST",body:JSON.stringify(data)});showToast(d.message);e.target.reset();selectedPhoto="";$("#photoName").textContent="Choose a clear profile photo · max 3 MB";view("loginView")}catch(err){showToast(err.message)}};
window.reviewPlayer=async(id,action)=>{try{await api(`/api/players/${id}/${action}`,{method:"POST"});showToast("Registration updated.")}catch(e){showToast(e.message)}};
$("#startAuction").onclick=async()=>{try{await api("/api/auction/start",{method:"POST",body:JSON.stringify({playerId:$("#playerSelect").value})});showToast("Player is now live in the auction!")}catch(e){showToast(e.message)}};
$("#placeBid").onclick=async()=>{try{await api("/api/auction/bid",{method:"POST",body:JSON.stringify({amount:Number($("#bidAmount").value)})});showToast("Your bid has been placed!")}catch(e){showToast(e.message)}};
$("#finishAuction").onclick=async()=>{try{const d=await api("/api/auction/finish",{method:"POST"});showToast(d.result.sold?`${d.result.player} SOLD to ${d.result.team} for ${money(d.result.price)}!`:`${d.result.player} is UNSOLD.`)}catch(e){showToast(e.message)}};
(async()=>{try{const d=await api("/api/me");if(d.user){currentUser=d.user;view("appView");connect()}else view("loginView")}catch{view("loginView")}})();
