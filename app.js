const STATE_KEY="baby-journey-v3-state";
const BUDGET_KEY="baby-journey-v3-budget";
let data,state={},budgets={};

const navItems=[
  ["overview","總覽"],
  ["timeline","時間軸"],
  ["checklist","待辦"],
  ["shopping","採買"],
  ["daycare","托嬰"]
];

function d(s){return new Date(`${s}T12:00:00`)}
function fmt(s,full=true){return new Intl.DateTimeFormat("zh-TW",full?{year:"numeric",month:"long",day:"numeric",weekday:"short"}:{month:"numeric",day:"numeric"}).format(d(s))}
function today(){const n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate(),12)}
function diff(a,b){return Math.ceil((b-a)/86400000)}
function statusText(v){return({booked:"已安排",todo:"待處理",pending:"待確認",done:"已完成",research:"研究中",later:"稍後採買"})[v]||v}
function money(v){return new Intl.NumberFormat("zh-TW",{style:"currency",currency:"TWD",maximumFractionDigits:0}).format(v||0)}

function pregnancy(){
  const due=d(data.meta.dueDate), t=today(), start=new Date(due); start.setDate(start.getDate()-280);
  const elapsed=Math.max(0,Math.min(280,diff(start,t)));
  return {week:Math.floor(elapsed/7),day:elapsed%7,pct:Math.round(elapsed/280*100),left:Math.max(0,diff(t,due))}
}

function load(){
  try{state=JSON.parse(localStorage.getItem(STATE_KEY))||{};budgets=JSON.parse(localStorage.getItem(BUDGET_KEY))||{}}catch(e){state={};budgets={}}
}
function save(){localStorage.setItem(STATE_KEY,JSON.stringify(state))}
function saveBudgets(){localStorage.setItem(BUDGET_KEY,JSON.stringify(budgets))}

function setupNav(){
  const html=navItems.map(([id,label])=>`<button class="nav-btn ${id==="overview"?"active":""}" data-page="${id}">${label}</button>`).join("");
  document.getElementById("desktop-nav").innerHTML=html;
  document.getElementById("mobile-nav").innerHTML=html;
  document.querySelectorAll(".nav-btn").forEach(btn=>btn.addEventListener("click",()=>{
    document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===btn.dataset.page));
    document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.page===btn.dataset.page));
    window.scrollTo({top:0,behavior:"smooth"});
  }))
}

function growthInfo(week){
  const sorted=[...data.weeklyGrowth].sort((a,b)=>a.week-b.week);
  return sorted.reduce((best,item)=>item.week<=week?item:best,sorted[0]);
}

function allItems(){return data.categories.flatMap(c=>c.items)}
function doneCount(){return allItems().filter(i=>state[i.id]).length}

function renderOverview(){
  const p=pregnancy(), growth=growthInfo(p.week), total=allItems().length, done=doneCount(), rate=total?Math.round(done/total*100):0;
  document.getElementById("pregnancy-week").textContent=`${p.week} 週 ${p.day} 天`;
  document.getElementById("pregnancy-stage").textContent=p.week<14?"第一孕期":p.week<28?"第二孕期":"第三孕期";
  document.getElementById("pregnancy-progress").style.width=`${p.pct}%`;
  document.getElementById("progress-text").textContent=`孕期進度 ${p.pct}%`;
  document.getElementById("days-left").textContent=`距離預產期 ${p.left} 天`;
  document.getElementById("baby-emoji").textContent=growth.emoji;
  document.getElementById("baby-size").textContent=`約 ${growth.size} 大小`;
  document.getElementById("baby-length").textContent=growth.length;
  document.getElementById("today-date").textContent=new Intl.DateTimeFormat("zh-TW",{year:"numeric",month:"long",day:"numeric"}).format(today());

  const future=data.milestones.filter(x=>d(x.date)>=today()).sort((a,b)=>d(a.date)-d(b.date));
  const next=future[0];
  if(next){
    document.getElementById("next-countdown").textContent=diff(today(),d(next.date))===0?"今天":`${diff(today(),d(next.date))} Days`;
    document.getElementById("next-title").textContent=next.title;
    document.getElementById("next-date").textContent=next.dateLabel||fmt(next.date);
  }
  document.getElementById("completion-rate").textContent=`${rate}%`;
  document.getElementById("completion-count").textContent=`${done} / ${total} 項`;
  document.getElementById("completion-ring").style.setProperty("--value",rate);
  document.getElementById("side-due").textContent=fmt(data.meta.dueDate,false);

  const focus=future.slice(0,3);
  document.getElementById("focus-cards").innerHTML=focus.map(x=>`<article class="focus-card"><div class="date">${x.dateLabel||fmt(x.date)}</div><h3>${x.title}</h3><p>${x.notes||""}</p></article>`).join("");

  document.getElementById("progress-board").innerHTML=data.categories.map(c=>{
    const cd=c.items.filter(i=>state[i.id]).length,pct=Math.round(cd/c.items.length*100);
    return `<div class="progress-row"><strong>${c.title}</strong><div class="mini-track"><span style="width:${pct}%"></span></div><em>${cd}/${c.items.length}</em></div>`;
  }).join("");

  document.getElementById("dad-tips").innerHTML=data.dadTips.map((t,i)=>`<article class="tip-card"><b>${i+1}</b><span>${t}</span></article>`).join("");
}

function renderTimeline(){
  document.getElementById("timeline-track").innerHTML=[...data.milestones].sort((a,b)=>d(a.date)-d(b.date)).map(x=>`
    <article class="journey-item">
      <div class="journey-dot"></div>
      <div class="journey-date">${x.dateLabel||fmt(x.date,false)}</div>
      <div class="journey-card glass">
        <div class="tag-row"><span class="tag">${x.category}</span><span class="tag">${statusText(x.status)}</span></div>
        <h3>${x.title}</h3>
        <p>${x.notes||""}</p>
      </div>
    </article>`).join("");
}

function renderCategories(){
  const grid=document.getElementById("category-grid");
  grid.innerHTML=data.categories.map((c,idx)=>{
    const done=c.items.filter(i=>state[i.id]).length;
    return `<article class="category-card glass ${idx===0?"open":""}" data-category="${c.id}">
      <div class="category-head">
        <div class="category-title"><h3>${c.title}</h3><p>${c.description}</p></div>
        <div class="category-score">${done}/${c.items.length}</div>
      </div>
      <div class="category-body">
        ${c.items.map(i=>`<label class="check-item ${state[i.id]?"done":""}"><input type="checkbox" data-item="${i.id}" ${state[i.id]?"checked":""}><span>${i.text}</span></label>`).join("")}
      </div>
    </article>`;
  }).join("");

  document.querySelectorAll(".category-head").forEach(h=>h.addEventListener("click",()=>h.parentElement.classList.toggle("open")));
  document.querySelectorAll("[data-item]").forEach(inp=>inp.addEventListener("change",()=>{
    state[inp.dataset.item]=inp.checked;save();renderCategories();renderOverview();
  }))
}

function renderShopping(){
  const total=data.meta.totalBudget||100000;
  const used=Object.values(budgets).reduce((s,v)=>s+(Number(v)||0),0);
  document.getElementById("budget-total").textContent=money(total);
  document.getElementById("budget-used").textContent=money(used);
  document.getElementById("budget-progress").style.width=`${Math.min(100,Math.round(used/total*100))}%`;
  document.getElementById("shopping-grid").innerHTML=data.shopping.map(x=>`
    <article class="shopping-card glass">
      <div class="tag-row"><span class="tag">${x.priority}</span><span class="tag">${statusText(x.status)}</span></div>
      <h3>${x.name}</h3>
      <p>${x.plannedTime}</p>
      <div class="candidate-list">${(x.candidates||[]).map(c=>`<span class="candidate">${c}</span>`).join("")}</div>
      <ul>${x.checkpoints.map(c=>`<li>${c}</li>`).join("")}</ul>
      <input class="budget-input" type="number" inputmode="numeric" data-budget="${x.id}" placeholder="輸入預算或價格" value="${budgets[x.id]||""}">
    </article>`).join("");
  document.querySelectorAll("[data-budget]").forEach(inp=>inp.addEventListener("input",()=>{
    budgets[inp.dataset.budget]=inp.value;saveBudgets();renderShopping();
  }))
}

function renderDaycare(){
  document.getElementById("daycare-questions").innerHTML=data.daycare.questions.map((q,i)=>`<div class="question"><b>${String(i+1).padStart(2,"0")}</b><span>${q}</span></div>`).join("");
}

function setupReset(){
  document.getElementById("reset-btn").addEventListener("click",()=>{
    if(!confirm("確定清除 V3 的勾選與預算資料？"))return;
    state={};budgets={};save();saveBudgets();renderCategories();renderShopping();renderOverview();
  })
}

async function init(){
  const res=await fetch("data.json");data=await res.json();load();setupNav();setupReset();renderOverview();renderTimeline();renderCategories();renderShopping();renderDaycare();
}
init().catch(err=>document.body.innerHTML=`<div style="padding:40px;font-family:sans-serif"><h1>載入失敗</h1><p>${err.message}</p><p>請部署到 GitHub Pages 或用本機伺服器開啟。</p></div>`);