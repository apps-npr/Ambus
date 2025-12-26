// AMBU Scheduler v5 (header highlight)
const STAFF = ["พี่เก๋","พี่โอ๋","พี่อุ๊","ซัน","แยม"];

// default colors (editable)
let COLORS = {
  "พี่เก๋":"#a06cd5",
  "พี่โอ๋":"#8ed1ff",
  "พี่อุ๊":"#98e2a1",
  "ซัน":"#ffd166",
  "แยม":"#ff9aae"
};

// previous counts template (editable by user)
let prevCounts = {
  "พี่เก๋":{dispense:0,floor2:0,assist:0,parkinson:0},
  "พี่โอ๋":{dispense:0,floor2:0,assist:0,parkinson:0},
  "พี่อุ๊":{dispense:0,floor2:0,assist:0,parkinson:0},
  "ซัน":{dispense:0,floor2:0,assist:0,parkinson:0},
  "แยม":{dispense:0,floor2:0,assist:0,parkinson:0}
};

// storage keys
const LS_KEY = "ambu_scheduler_state_v5";

let state = {
  year: new Date().getFullYear(),
  month: new Date().getMonth()+1,
  parkinsonDays: {}, // 'YYYY-MM-DD': true
  capdDays: {}, // 'YYYY-MM-DD': true
  schedule: {} // 'YYYY-MM-DD': { role: staff }
};

// --- Helpers ---
const EL = {
  grid: document.getElementById("grid"),
  legend: document.getElementById("legend"),
  summary: document.getElementById("summary"),
  monthPicker: document.getElementById("monthPicker"),
  btnAuto: document.getElementById("btnAuto"),
  btnClearMonth: document.getElementById("btnClearMonth"),
  btnExportXLS: document.getElementById("btnExportXLS"),
  countsEditor: document.getElementById("countsEditor"),
  colorEditor: document.getElementById("colorEditor"),
  // flags UI
  btnPickP: document.getElementById("btnPickP"),
  btnPickCAPD: document.getElementById("btnPickCAPD"),
  btnPickHoliday: document.getElementById("btnPickHoliday"),
  flagPicker: document.getElementById("flagPicker"),
  flagDate: document.getElementById("flagDate"),
  btnAddFlag: document.getElementById("btnAddFlag"),
  btnCancelFlag: document.getElementById("btnCancelFlag")
};

function showToast(msg){
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(()=>{ t.remove(); }, 2200);
}

function saveLocal(){
  const data = {state, COLORS, prevCounts};
  localStorage.setItem(LS_KEY, JSON.stringify(data));
}
function loadLocal(){
  const raw = localStorage.getItem(LS_KEY);
  if(!raw) return;
  try{
    const data = JSON.parse(raw);
    if(data.state) state = data.state;
    if(data.COLORS) COLORS = data.COLORS;
    if(data.prevCounts) prevCounts = data.prevCounts;
  }catch(e){}
}

function ymdLocal(d){ // Local-safe date key
  const y=d.getFullYear();
  const m=String(d.getMonth()+1).padStart(2,'0');
  const day=String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function parseYMD(dateStr){
  const [y,m,d] = dateStr.split("-").map(Number);
  return new Date(y, m-1, d);
}
function lastDay(year, month){ return new Date(year, month, 0).getDate(); }

function getWeeks(year, month){
  // Monday-based weeks, only show dates inside the month
  const first = new Date(year, month-1, 1);
  const firstMon = new Date(first);
  while(firstMon.getDay() !== 1){ firstMon.setDate(firstMon.getDate()-1); }
  const weeks = [];
  const maxDate = new Date(year, month-1, lastDay(year, month));
  for(let w=0; w<6; w++){
    const row = [];
    for(let i=0;i<5;i++){
      const d = new Date(firstMon);
      d.setDate(firstMon.getDate()+w*7+i);
      if(d >= new Date(year, month-1, 1) && d <= maxDate) row.push(d); else row.push(null);
    }
    if(row.some(x=>x)) weeks.push(row);
  }
  return weeks;
}

function roleLabel(role){
  return {
    dispense:"จ่ายยาใหญ่",
    floor2:"ห้องยาชั้น 2",
    assistClinic:"ช่วยคลินิก",
    assistPharmacy:"ช่วยห้องยา",
    capd:"CAPD"
  }[role] || role;
}

function eligibleStaff(role, dateStr){
  const d = parseYMD(dateStr);
  const dow = d.getDay(); // 0 Sun ... 6 Sat
  if(role === "assistClinic"){
    if(dow === 3) return ["พี่โอ๋","แยม"]; // Wed
    if(dow === 4) return ["พี่อุ๊","ซัน"]; // Thu
    return [];
  }
  if(role === "assistPharmacy"){
    if([1,2,5].includes(dow)) return [...STAFF];
    return [];
  }
  if(role === "dispense"){
    if([1,2,5].includes(dow)) return [...STAFF];
    return [];
  }
  if(role === "floor2"){
    if([1,2,5].includes(dow)){
      if(state.capdDays[dateStr]) return ["พี่โอ๋","พี่อุ๊","ซัน","แยม"]; // พี่เก๋ติด CAPD
      return [...STAFF];
    }
    return [];
  }
  if(role === "capd"){
    if(state.capdDays[dateStr]) return ["พี่เก๋"];
    return [];
  }
  return [...STAFF];
}

function dayRoles(dateStr){
  const d = parseYMD(dateStr);
  const dow = d.getDay();
  const roles = [];
  if([1,2,5].includes(dow)){ roles.push("dispense","floor2","assistPharmacy"); }
  if([3,4].includes(dow)){ roles.push("assistClinic"); }
  if(state.capdDays[dateStr]) roles.push("capd");
  return roles;
}

function getCounts(){
  const curr = {};
  for(const s of STAFF) curr[s] = {dispense:0,floor2:0,assist:0,parkinson:0};
  for(const [dateStr, byRole] of Object.entries(state.schedule)){
    for(const [role, person] of Object.entries(byRole)){
      if(!person) continue;
      if(role==="assistClinic" || role==="assistPharmacy"){
        curr[person].assist++;
      }else if(role==="dispense"){
        if(state.parkinsonDays[dateStr]) curr[person].parkinson++;
        else curr[person].dispense++;
      }else if(role==="floor2"){
        curr[person].floor2++;
      }
    }
  }
  return curr;
}

function lighten(hex, amt){
  const c = hex.replace("#",""); 
  const num = parseInt(c,16);
  let r=(num>>16)&255, g=(num>>8)&255, b=num&255;
  r = Math.round(r + (255-r)*amt);
  g = Math.round(g + (255-g)*amt);
  b = Math.round(b + (255-b)*amt);
  return `rgb(${r},${g},${b})`;
}

function renderLegend(){
  EL.legend.innerHTML = "";
  STAFF.forEach(n=>{
    const item = document.createElement("div");
    item.className = "legend-item";
    const sw = document.createElement("div");
    sw.className = "legend-swatch";
    sw.style.background = COLORS[n];
    item.appendChild(sw);
    const tx = document.createElement("div");
    tx.textContent = n;
    item.appendChild(tx);
    EL.legend.appendChild(item);
  });
}

function renderCountsEditor(){
  const cols = ["dispense","floor2","assist","parkinson"];
  const wrap = document.createElement("div");
  const table = document.createElement("table");
  table.className = "table";
  const thead = document.createElement("thead");
  const trh = document.createElement("tr");
  trh.innerHTML = "<th>ชื่อ</th>"+cols.map(c=>`<th>${roleLabel(c)}</th>`).join("");
  thead.appendChild(trh);
  table.appendChild(thead);
  const tb = document.createElement("tbody");
  for(const s of STAFF){
    const tr = document.createElement("tr");
    tr.innerHTML = `<td class="row-title">${s}</td>`+cols.map(c=>{
      const v = prevCounts[s][c]||0;
      return `<td><input type="number" min="0" step="1" value="${v}" data-person="${s}" data-key="${c}" class="prevInput"></td>`;
    }).join("");
    tb.appendChild(tr);
  }
  table.appendChild(tb);
  wrap.appendChild(table);
  EL.countsEditor.innerHTML = "";
  EL.countsEditor.appendChild(wrap);
  EL.countsEditor.querySelectorAll(".prevInput").forEach(inp=>{
    inp.addEventListener("change", ()=>{
      const person = inp.dataset.person;
      const key = inp.dataset.key;
      prevCounts[person][key] = Math.max(0, Math.round(Number(inp.value)||0));
      inp.value = prevCounts[person][key];
      saveLocal();
      renderSummary();
    });
  });
}

function renderColorEditor(){
  EL.colorEditor.innerHTML = "";
  STAFF.forEach(name=>{
    const box = document.createElement("div");
    box.className = "box";
    const color = document.createElement("input");
    color.type = "color";
    color.value = COLORS[name]||"#cccccc";
    color.addEventListener("input", ()=>{
      COLORS[name] = color.value;
      saveLocal();
      renderLegend();
      document.querySelectorAll(`[data-person='${name}']`).forEach(el=>{
        el.style.background = lighten(COLORS[name], 0.75);
        el.style.borderColor = lighten(COLORS[name],0.55);
      });
    });
    const label = document.createElement("div");
    label.textContent = name;
    box.appendChild(color); box.appendChild(label);
    EL.colorEditor.appendChild(box);
  });
}

// ---- Grid ----
function renderGrid(){
  setFlagDateBounds();
  const year = state.year, month = state.month;
  const weeks = getWeeks(year, month);
  const table = document.createElement("table");
  table.className = "table";
  const thead = document.createElement("thead");
  const thr = document.createElement("tr");
  thr.innerHTML = "<th class='row-title'>หน้าที่</th>" + ["MON","TUE","WED","THU","FRI"].map(d=>`<th>${d}</th>`).join("");
  thead.appendChild(thr);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  weeks.forEach((row, wi)=>{
    // Week header (dates + flags)
    const head = document.createElement("tr");
    const label = document.createElement("td");
    label.className = "row-title";
    label.textContent = `สัปดาห์ ${wi+1}`;
    head.appendChild(label);
    row.forEach((d,di)=>{
      const th = document.createElement("td");
      th.className = "head-cell";
      if(d){
        const ds = ymdLocal(d);
    if(state.holidayDays && state.holidayDays[ds]) continue;
        // highlight color per header
        const hasP = !!state.parkinsonDays[ds];
        const hasC = !!state.capdDays[ds];
        if(hasP && hasC) th.classList.add("hl-both");
        const isHol = state.holidayDays && state.holidayDays[ds];
        if(isHol){ th.classList.add("hl-holiday"); }
        else if(hasP) th.classList.add("hl-p");
        else if(hasC) th.classList.add("hl-capd");

        const wrap = document.createElement("div");
        wrap.className = "head-date";
        const left = document.createElement("div");
        left.textContent = d.getDate()+" "+["","ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."][d.getMonth()+1];
        wrap.appendChild(left);
        const flags = document.createElement("div");
        flags.className = "head-flags";
        const p = document.createElement("div");
        p.className = "head-flag p"+(state.parkinsonDays[ds]?" active p":"");
        p.textContent="P";
        p.title="พาร์กินสัน";
        p.addEventListener("click", ()=>{
          state.parkinsonDays[ds] = !state.parkinsonDays[ds];
          saveLocal(); renderGrid(); renderSummary();
        });
        const c = document.createElement("div");
        c.className = "head-flag c"+(state.capdDays[ds]?" active c":"");
        c.textContent="CAPD";
        c.title="มีเคส CAPD";
        c.addEventListener("click", ()=>{
          state.capdDays[ds] = !state.capdDays[ds];
          if(!state.capdDays[ds] && state.schedule[ds] && state.schedule[ds].capd){
            delete state.schedule[ds].capd;
          }
          saveLocal(); renderGrid(); renderSummary();
        });
        flags.appendChild(p); flags.appendChild(c);
        wrap.appendChild(flags);
        th.appendChild(wrap);
      }else{
        th.textContent = "-";
        th.className="cell disabled";
      }
      head.appendChild(th);
    });
    tbody.appendChild(head);

    const roles = ["dispense","floor2","assistPharmacy","assistClinic","capd"];
    roles.forEach(role=>{
      const tr = document.createElement("tr");
      const title = document.createElement("td");
      title.className = "row-title";
      title.textContent = roleLabel(role);
      tr.appendChild(title);

      row.forEach((d,di)=>{
        const td = document.createElement("td");
        td.className = "cell";
        if(!d){ td.classList.add("disabled"); td.textContent="—"; tr.appendChild(td); return; }
        const ds = ymdLocal(d);
    if(state.holidayDays && state.holidayDays[ds]) continue;

        const rolesToday = dayRoles(ds);
        if(!rolesToday.includes(role)){
          td.classList.add("disabled"); td.textContent="—";
          tr.appendChild(td); return;
        }

        const assigned = (state.schedule[ds] && state.schedule[ds][role]) || "";
        if(assigned){
          td.appendChild(makePill(assigned, ds, role));
        }else{
          td.appendChild(makeEmptySlot(ds, role));
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });

    const sep = document.createElement("tr"); sep.className="week-sep";
    const tdsep = document.createElement("td"); tdsep.colSpan = 6; tdsep.style.background="#fdf8f3"; tdsep.textContent="";
    sep.appendChild(tdsep);
    tbody.appendChild(sep);
  });

  table.appendChild(tbody);
  EL.grid.innerHTML = "";
  EL.grid.appendChild(table);

  renderLegend();
}

function makeEmptySlot(dateStr, role){
  const wrap = document.createElement("div");
  wrap.className = "empty";
  const select = document.createElement("select");
  const opts = eligibleStaff(role, dateStr);
  const placeholder = document.createElement("option");
  placeholder.value=""; placeholder.textContent="เลือก…";
  select.appendChild(placeholder);
  opts.forEach(n=>{
    const op = document.createElement("option");
    op.value = n; op.textContent = n;
    select.appendChild(op);
  });
  select.addEventListener("change", ()=>{
    const person = select.value;
    if(!tryAssign(dateStr, role, person)){
      select.value="";
    }else{
      saveLocal(); renderGrid(); renderSummary();
    }
  });
  wrap.appendChild(select);
  return wrap;
}

function makePill(name, dateStr, role){
  const pill = document.createElement("div");
  pill.className = "pill";
  pill.dataset.person = name;
  pill.dataset.date = dateStr;
  pill.dataset.role = role;
  pill.style.background = lighten(COLORS[name]||"#ddd", 0.75);
  pill.style.borderColor = lighten(COLORS[name]||"#ddd", 0.55);

  const sw = document.createElement("span");
  sw.className = "sw";
  sw.style.width = "12px"; sw.style.height="12px"; sw.style.borderRadius="50%";
  sw.style.background = COLORS[name]||"#ccc";
  pill.appendChild(sw);
  const nm = document.createElement("span");
  nm.className = "name"; nm.textContent = name;
  pill.appendChild(nm);

  const edit = document.createElement("span");
  edit.className = "edit"; edit.title = "แก้ไขชื่อ";
  edit.textContent = "✎";
  edit.addEventListener("click", ()=>{
    // turn into select for edit
    const select = document.createElement("select");
    eligibleStaff(role, dateStr).forEach(n=>{
      const op = document.createElement("option");
      op.value = n; op.textContent = n;
      if(n===name) op.selected = true;
      select.appendChild(op);
    });
    const opBlank = document.createElement("option");
    opBlank.value = ""; opBlank.textContent = "ลบออก";
    select.appendChild(opBlank);
    select.addEventListener("change", ()=>{
      const v = select.value;
      if(v===""){
        delete state.schedule[dateStr][role];
      }else if(tryAssign(dateStr, role, v)){
        state.schedule[dateStr][role] = v;
      }
      saveLocal(); renderGrid(); renderSummary();
    });
    pill.replaceWith(select);
    select.focus();
  });
  pill.appendChild(edit);

  // Drag (optional)
  pill.draggable = true;
  pill.addEventListener("dragstart", (ev)=>{
    ev.dataTransfer.setData("text/plain", JSON.stringify({name, dateStr, role}));
  });

  const container = document.createElement("div");
  container.addEventListener("dragover", (ev)=>ev.preventDefault());
  container.addEventListener("drop", (ev)=>{
    ev.preventDefault();
    const data = ev.dataTransfer.getData("text/plain");
    if(!data) return;
    const from = JSON.parse(data);
    handleSwapOrMove(from, {dateStr, role});
  });
  container.appendChild(pill);
  return container;
}

function handleSwapOrMove(from, to){
  const fromPerson = from.name;
  const toAssigned = (state.schedule[to.dateStr] && state.schedule[to.dateStr][to.role]) || null;
  if(from.dateStr===to.dateStr && from.role===to.role) return;

  if(!eligibleStaff(to.role, to.dateStr).includes(fromPerson)){
    showToast("คนนี้อยู่เวรนั้นไม่ได้ในวันดังกล่าว");
    return;
  }
  if(isAlreadyBusy(fromPerson, to.dateStr, from.dateStr, from.role)){
    showToast("วันเดียวกันให้ 1 เวรต่อคนเท่านั้น");
    return;
  }
  if(toAssigned){
    if(!eligibleStaff(from.role, from.dateStr).includes(toAssigned)){
      showToast("สลับไม่ได้: อีกฝ่ายไม่ผ่านเงื่อนไขที่ต้นทาง");
      return;
    }
    if(isAlreadyBusy(toAssigned, from.dateStr, to.dateStr, to.role)){
      showToast("สลับไม่ได้: อีกฝ่ายติดเวรวันเดียวกัน");
      return;
    }
  }

  ensureDate(from.dateStr); ensureDate(to.dateStr);
  state.schedule[to.dateStr][to.role] = fromPerson;
  if(toAssigned) state.schedule[from.dateStr][from.role] = toAssigned;
  else delete state.schedule[from.dateStr][from.role];
  saveLocal(); renderGrid(); renderSummary();
}

function isAlreadyBusy(person, dateStr, ignoreDate, ignoreRole){
  const r = state.schedule[dateStr]||{};
  for(const [role, p] of Object.entries(r)){
    if(dateStr===ignoreDate && role===ignoreRole) continue;
    if(p===person) return true;
  }
  return false;
}

function tryAssign(dateStr, role, person){
  const opts = eligibleStaff(role, dateStr);
  if(!opts.includes(person)){
    showToast("คนนี้อยู่เวรนั้นไม่ได้ในวันดังกล่าว");
    return false;
  }
  if(isAlreadyBusy(person, dateStr)){
    showToast("วันเดียวกันให้ 1 เวรต่อคนเท่านั้น");
    return false;
  }
  ensureDate(dateStr);
  state.schedule[dateStr][role] = person;
  return true;
}

function ensureDate(dateStr){
  if(!state.schedule[dateStr]) state.schedule[dateStr] = {};
}

function allDaysInMonth(year, month){
  const days = [];
  for(let d=1; d<=lastDay(year, month); d++) days.push(new Date(year, month-1, d));
  return days;
}

// --- Auto assign with fair split for Wed/Thu clinic ---
function autoAssign(){
  // Clear current month
  for(const ds of Object.keys(state.schedule)){
    const d = parseYMD(ds);
    if(d.getFullYear()===state.year && (d.getMonth()+1)===state.month){
      delete state.schedule[ds];
    }
  }
  const days = allDaysInMonth(state.year, state.month).filter(d=>[1,2,3,4,5].includes(d.getDay()));

  // counters inside month for Wed pair and Thu pair
  const pairWed = {"พี่โอ๋":0,"แยม":0};
  const pairThu = {"พี่อุ๊":0,"ซัน":0};

  function pick(eligible, categoryKey, dateStr){
    let best = null, score = 1e9;
    const curr = getCounts();
    for(const name of eligible){
      if(isAlreadyBusy(name, dateStr)) continue;
      let base = (prevCounts[name][categoryKey]||0) + (curr[name][categoryKey]||0);
      if(base < score){ score = base; best = name; }
    }
    return best;
  }

  function pickClinicWed(dateStr){
    // choose by lower count within pair; tie-breaker by global assist base
    const curr = getCounts();
    const candidates = ["พี่โอ๋","แยม"].filter(n=>!isAlreadyBusy(n, dateStr));
    candidates.sort((a,b)=> (pairWed[a]-pairWed[b]) || ((prevCounts[a].assist + curr[a].assist) - (prevCounts[b].assist + curr[b].assist)));
    return candidates[0] || null;
  }
  function pickClinicThu(dateStr){
    const curr = getCounts();
    const candidates = ["พี่อุ๊","ซัน"].filter(n=>!isAlreadyBusy(n, dateStr));
    candidates.sort((a,b)=> (pairThu[a]-pairThu[b]) || ((prevCounts[a].assist + curr[a].assist) - (prevCounts[b].assist + curr[b].assist)));
    return candidates[0] || null;
  }

  for(const d of days){
    const ds = ymdLocal(d);
    if(state.holidayDays && state.holidayDays[ds]) continue;

    // CAPD
    if(state.capdDays[ds]) { ensureDate(ds); state.schedule[ds].capd = "พี่เก๋"; }

    // Mon/Tue/Fri
    if([1,2,5].includes(d.getDay())){
      const isP = !!state.parkinsonDays[ds];
      const key = isP ? "parkinson" : "dispense";
      const elD = eligibleStaff("dispense", ds);
      const pickD = pick(elD, key, ds);
      if(pickD) { ensureDate(ds); state.schedule[ds].dispense = pickD; }

      const elF = eligibleStaff("floor2", ds);
      const pickF = pick(elF, "floor2", ds);
      if(pickF) { ensureDate(ds); state.schedule[ds].floor2 = pickF; }

      const elA = eligibleStaff("assistPharmacy", ds);
      const pickA = pick(elA, "assist", ds);
      if(pickA) { ensureDate(ds); state.schedule[ds].assistPharmacy = pickA; }
    }

    // Wed/Thu
    if(d.getDay()===3){
      const person = pickClinicWed(ds);
      if(person){ ensureDate(ds); state.schedule[ds].assistClinic = person; pairWed[person]++; }
    }
    if(d.getDay()===4){
      const person = pickClinicThu(ds);
      if(person){ ensureDate(ds); state.schedule[ds].assistClinic = person; pairThu[person]++; }
    }
  }

  saveLocal(); renderGrid(); renderSummary();
}

// ---- Summary (no negatives; show "ควรเพิ่ม") ----
function renderSummary(){
  const curr = getCounts();
  const monthDays = allDaysInMonth(state.year, state.month);
  const demand = {dispense:0,floor2:0,assist:0,parkinson:0};
  for(const d of monthDays){
    const ds = ymdLocal(d);
    if(state.holidayDays && state.holidayDays[ds]) continue;
    const dow = d.getDay();
    if([1,2,5].includes(dow)){ demand.dispense++; demand.floor2++; demand.assist++; }
    if([3,4].includes(dow)){ demand.assist++; }
    if(state.parkinsonDays[ds]) demand.parkinson++;
  }

  const rows = [];
  rows.push(`<tr><th>ชื่อ</th><th>จ่ายใหญ่</th><th>ห้องชั้น 2</th><th>ช่วย (รวม)</th><th>พาร์กินสัน</th></tr>`);

  const totalsPrev = {
    dispense: sumKey(prevCounts,"dispense"),
    floor2: sumKey(prevCounts,"floor2"),
    assist: sumKey(prevCounts,"assist"),
    parkinson: sumKey(prevCounts,"parkinson")
  };
  const targetAvg = {
    dispense: Math.round((totalsPrev.dispense + demand.dispense)/STAFF.length),
    floor2: Math.round((totalsPrev.floor2 + demand.floor2)/STAFF.length),
    assist: Math.round((totalsPrev.assist + demand.assist)/STAFF.length),
    parkinson: Math.round((totalsPrev.parkinson + demand.parkinson)/STAFF.length)
  };

  const notes = [];
  STAFF.forEach(name=>{
    const pc = prevCounts[name];
    const cc = curr[name];
    const lack = {
      dispense: Math.max(0, targetAvg.dispense - (pc.dispense + cc.dispense)),
      floor2: Math.max(0, targetAvg.floor2 - (pc.floor2 + cc.floor2)),
      assist: Math.max(0, targetAvg.assist - (pc.assist + cc.assist)),
      parkinson: Math.max(0, targetAvg.parkinson - (pc.parkinson + cc.parkinson))
    };
    rows.push(`<tr>
      <td class="row-title">${name}</td>
      <td>${cc.dispense} ${lack.dispense? `<span class="need">+${lack.dispense}</span>`:''}</td>
      <td>${cc.floor2} ${lack.floor2? `<span class="need">+${lack.floor2}</span>`:''}</td>
      <td>${cc.assist} ${lack.assist? `<span class="need">+${lack.assist}</span>`:''}</td>
      <td>${cc.parkinson} ${lack.parkinson? `<span class="need">+${lack.parkinson}</span>`:''}</td>
    </tr>`);

    const seg = [];
    if(lack.dispense) seg.push(`จ่ายใหญ่ ${lack.dispense}`);
    if(lack.floor2) seg.push(`ชั้น 2 ${lack.floor2}`);
    if(lack.assist) seg.push(`ช่วยรวม ${lack.assist}`);
    if(lack.parkinson) seg.push(`พาร์กินสัน ${lack.parkinson}`);
    if(seg.length) notes.push(`${name}: ${seg.join(", ")}`);
  });

  const table = `<table>${rows.join("")}</table>`;
  EL.summary.innerHTML = table + (notes.length? `<p><b>สรุป (ควรเพิ่ม):</b> ${notes.join(" • ")}</p>` : `<p><i>กระจายเท่ากันแล้ว</i></p>`);
}

function sumKey(obj, key){ return Object.values(obj).reduce((a,b)=>a + (b[key]||0), 0); }

// Excel export (.xls via HTML table)
function exportXLS(){
  const year=state.year, month=state.month;
  const weeks = getWeeks(year, month);
  let html = `<html><head><meta charset="utf-8"></head><body>`;
  html += `<table border="1"><tr><th>หน้าที่</th><th>MON</th><th>TUE</th><th>WED</th><th>THU</th><th>FRI</th></tr>`;
  weeks.forEach((row, wi)=>{
    html += `<tr><td>สัปดาห์ ${wi+1}</td>`;
    row.forEach(d=>{
      if(d) html += `<td>${d.getDate()}/${month}</td>`; else html += `<td> </td>`;
    });
    html += `</tr>`;
    ["dispense","floor2","assistPharmacy","assistClinic","capd"].forEach(role=>{
      html += `<tr><td>${roleLabel(role)}</td>`;
      row.forEach(d=>{
        if(!d){ html += `<td></td>`; return; }
        const ds = ymdLocal(d);
    if(state.holidayDays && state.holidayDays[ds]) continue;
        const rolesToday = dayRoles(ds);
        if(!rolesToday.includes(role)){ html += `<td></td>`; return; }
        const p = (state.schedule[ds]||{})[role] || "";
        html += `<td>${p}</td>`;
      });
      html += `</tr>`;
    });
    html += `<tr><td colspan="6"></td></tr>`;
  });
  html += `</table><br/>`;

  // summary
  const tmp = document.createElement("div");
  renderSummary();
  tmp.innerHTML = EL.summary.innerHTML;
  let summaryTable = tmp.querySelector("table")?.outerHTML || "";
  summaryTable = summaryTable.replace(/<span[^>]*>|<\/span>/g,""); // remove spans
  html += summaryTable;

  html += `</body></html>`;
  const blob = new Blob([html], {type: "application/vnd.ms-excel"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `AMBU_${year}-${String(month).padStart(2,'0')}.xls`;
  a.click();
}

// ---- Flag picker (buttons) ----
let pendingFlag = null; // "P" or "CAPD"
function setFlagDateBounds(){
  const y = state.year; const m = state.month;
  EL.flagDate.value = "";
  EL.flagDate.min = `${y}-${String(m).padStart(2,'0')}-01`;
  EL.flagDate.max = `${y}-${String(m).padStart(2,'0')}-${String(lastDay(y,m)).padStart(2,'0')}`;
}

EL.btnPickP.addEventListener("click", ()=>{
  pendingFlag = "P";
  EL.flagPicker.classList.remove("hidden");
  setFlagDateBounds();
  EL.flagDate.focus();
});
EL.btnPickCAPD.addEventListener("click", ()=>{
  pendingFlag = "CAPD";
});

EL.btnPickHoliday.addEventListener("click", ()=>{
  pendingFlag = "CAPD";
  EL.flagPicker.classList.remove("hidden");
  setFlagDateBounds();
  EL.flagDate.focus();
});
EL.btnAddFlag.addEventListener("click", ()=>{
  const v = EL.flagDate.value;
  if(!v){ showToast("เลือกวันที่ก่อน"); return; }
  const d = parseYMD(v);
  if(d.getFullYear()!==state.year || (d.getMonth()+1)!==state.month){
    showToast("ต้องเป็นวันที่ในเดือนที่เลือก");
    return;
  }
  if(pendingFlag==="P"){ state.parkinsonDays[v]=true; }
  if(pendingFlag==="CAPD"){ state.capdDays[v]=true; }
  pendingFlag = null;
  EL.flagPicker.classList.add("hidden");
  saveLocal(); renderGrid(); renderSummary();
});
EL.btnCancelFlag.addEventListener("click", ()=>{
  EL.flagPicker.classList.add("hidden");
  pendingFlag = null;
});

function boot(){
  renderLegend();
  renderCountsEditor();
  renderColorEditor();
  renderGrid();
  renderSummary();
  const ym = `${state.year}-${String(state.month).padStart(2,'0')}`;
  EL.monthPicker.value = ym;
}

EL.btnAuto.addEventListener("click", autoAssign);
EL.btnClearMonth.addEventListener("click", ()=>{
  for(const ds of Object.keys(state.schedule)){
    const d = parseYMD(ds);
    if(d.getFullYear()===state.year && (d.getMonth()+1)===state.month) delete state.schedule[ds];
  }
  saveLocal(); renderGrid(); renderSummary();
});
EL.btnExportXLS.addEventListener("click", exportXLS);

EL.monthPicker.addEventListener("change", ()=>{
  const [y,m] = EL.monthPicker.value.split("-").map(Number);
  state.year = y; state.month = m;
  saveLocal(); renderGrid(); renderSummary();
});

loadLocal();
if(!state.year || !state.month){
  const now = new Date();
  state.year = now.getFullYear();
  state.month = now.getMonth()+1;
}
boot();

// DnD to empty cells
EL.grid.addEventListener("dragover", (ev)=>{
  const cell = ev.target.closest(".cell");
  if(cell && !cell.classList.contains("disabled")) ev.preventDefault();
});
EL.grid.addEventListener("drop", (ev)=>{
  const cell = ev.target.closest(".cell");
  if(!cell || cell.classList.contains("disabled")) return;
  ev.preventDefault();
  const data = ev.dataTransfer.getData("text/plain");
  if(!data) return;
  const from = JSON.parse(data);

  const tr = cell.parentElement;
  const cells = [...tr.children];
  const colIdx = cells.indexOf(cell); // 0=title
  const roleText = tr.querySelector(".row-title").textContent;
  const roleKey = Object.entries({dispense:"จ่ายยาใหญ่", floor2:"ห้องชั้น 2", assistPharmacy:"ช่วยห้องยา", assistClinic:"ช่วยคลินิก", capd:"CAPD"})
    .find(([k,v])=>v===roleText)?.[0];
  if(colIdx<=0 || !roleKey) return;

  let ptr = tr.previousElementSibling;
  while(ptr && !ptr.querySelector(".row-title")?.textContent?.startsWith("สัปดาห์")){
    ptr = ptr.previousElementSibling;
  }
  if(!ptr) return;
  const headCell = ptr.children[colIdx];
  const label = headCell.querySelector(".head-date div")?.textContent || "";
  let targetDateStr = null;
  const days = allDaysInMonth(state.year, state.month).filter(d=>[1,2,3,4,5].includes(d.getDay()));
  for(const d of days){
    const txt = d.getDate()+" "+["","ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."][d.getMonth()+1];
    if(txt===label){ targetDateStr = ymdLocal(d); break; }
  }
  if(!targetDateStr) return;
  handleSwapOrMove({name: from.name, dateStr: from.dateStr, role: from.role}, {dateStr: targetDateStr, role: roleKey});
});
