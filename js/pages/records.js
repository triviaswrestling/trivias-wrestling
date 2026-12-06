import { wrestlers } from "../luchadores.js";
import { teams } from "../equipos.js";
import { players } from "../../data/jugadores.js";

const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];
const norm = v => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const FALLBACK = "images/renders/Vacante.webp";
const PAGE_SIZE = 24;
const EVENT_FILES = [
  "data/weekly/raw.json","data/weekly/smackdown.json","data/weekly/nxt.json",
  "data/weekly/speed.json","data/weekly/AAA.json","data/events/PLE.json",
  "data/events/lives.json","data/events/speciales.json","data/events/takeovers.json"
];
const CHAMPIONSHIP_FILES = [
  "data/campeonatos/NXT-championship.json","data/campeonatos/USA-championship.json",
  "data/campeonatos/World-tag-championship.json","data/campeonatos/intercontinental.json",
  "data/campeonatos/undisputed-wwe.json","data/campeonatos/world-heavyweight.json"
];
const root = $("[data-records-root]");
const detail = $("[data-record-detail]");
if (!root || !detail) throw new Error("[Records] No se encontró la estructura principal.");

const state = {category:"wrestlers",search:"",status:"all",brand:"all",type:"all",sort:"name",page:1,filtered:[],current:null,phase:"profile",imageIndex:0};
let events = [], championships = [], historyMap = new Map(), reignMap = new Map();
let records = {wrestlers:[],players:[],teams:[],championships:[]};
let lastFocus = null;

function parseDate(value) {
  if (!value) return null;
  const s = String(value).trim();
  let d;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [day,month,year] = s.split("/").map(Number);
    d = new Date(Date.UTC(year,month-1,day));
    if (d.getUTCDate() !== day || d.getUTCMonth() !== month-1 || d.getUTCFullYear() !== year) return null;
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [year,month,day] = s.split("-").map(Number);
    d = new Date(Date.UTC(year,month-1,day));
    if (d.getUTCDate() !== day || d.getUTCMonth() !== month-1 || d.getUTCFullYear() !== year) return null;
  } else {
    d = new Date(s);
  }
  return Number.isNaN(d.getTime()) ? null : d;
}
const stamp = value => parseDate(value)?.getTime() ?? 0;
const dateLabel = value => {
  const d = parseDate(value);
  return d ? new Intl.DateTimeFormat("es-AR",{day:"2-digit",month:"long",year:"numeric",timeZone:"UTC"}).format(d) : (value || "Fecha no indicada");
};
const safeImage = value => typeof value === "string" && value.trim() ? value.trim() : FALLBACK;

async function loadJSON(path) {
  try {
    const response = await fetch(path, {headers:{Accept:"application/json"}});
    if (!response.ok) throw new Error(`${response.status} ${path}`);
    return await response.json();
  } catch (error) {
    console.warn("[Records] No se pudo cargar", path, error);
    return null;
  }
}
function eventList(data,path) {
  if (!data || typeof data !== "object") return [];
  if (Array.isArray(data)) return data.map((item,i)=>({...item,id:item.id || `${path}-${i+1}`}));
  if (Array.isArray(data.events)) return data.events.map((item,i)=>({...item,id:item.id || `${path}-${i+1}`}));
  if (data.shows && typeof data.shows === "object") return Object.entries(data.shows).map(([id,item])=>({...item,id:item.id || id}));
  return Object.entries(data).filter(([key,item])=>!["metadata","config","year","season"].includes(key) && item && typeof item === "object" && Array.isArray(item.matches)).map(([id,item])=>({...item,id:item.id || id}));
}
async function loadDatabase() {
  const [eventResults,titleResults] = await Promise.all([
    Promise.all(EVENT_FILES.map(async path=>({path,data:await loadJSON(path)}))),
    Promise.all(CHAMPIONSHIP_FILES.map(async path=>({path,data:await loadJSON(path)})))
  ]);
  const seen = new Set();
  events = eventResults.flatMap(({path,data})=>eventList(data,path).map(item=>({
    ...item,sourcePath:path,id:String(item.id || ""),name:item.name || item.title || item.id || "Evento",
    date:item.date || item.startDate || "",matches:Array.isArray(item.matches)?item.matches:[]
  }))).filter(event=>{
    const key=`${event.sourcePath}:${event.id}`;
    if(seen.has(key)) return false;
    seen.add(key); return true;
  }).sort((a,b)=>stamp(b.date)-stamp(a.date));
  championships = titleResults.filter(x=>x.data && typeof x.data==="object").map(({path,data})=>({
    ...data,sourcePath:path,id:data.id || path.split("/").pop().replace(".json",""),
    reigns:Array.isArray(data.reigns)?data.reigns.filter(r=>r && (r.champion || r.champions || r.wrestlers) && (r.startDate || r.endDate || r.event || r.image || r.description || r.notes)):[],
    timeline:Array.isArray(data.timeline)?data.timeline:[]
  }));
}
const wrestlerMap = new Map();
const aliasMap = new Map();
wrestlers.forEach(w=>{
  if(w?.id) wrestlerMap.set(norm(w.id),w);
  [w?.id,w?.name,...(w?.alteregos||[]).map(a=>a?.name)].filter(Boolean).forEach(alias=>aliasMap.set(norm(alias),w.id));
});
function getWrestler(value) {
  const key=norm(value);
  return wrestlerMap.get(key) || wrestlerMap.get(norm(aliasMap.get(key))) || null;
}
function canonical(value) { return getWrestler(value)?.id || null; }
function wrestlerName(value) { return getWrestler(value)?.name || String(value || "Participante"); }

function allImages(w) {
  if(!w) return [];
  const source=[...(Array.isArray(w.timeline)?w.timeline:[]).map(x=>({...x,kind:"timeline"})),...(Array.isArray(w.alteregos)?w.alteregos:[]).map(x=>({...x,kind:"alterego"}))];
  const seen=new Set();
  return source.filter(x=>x.image).sort((a,b)=>stamp(a.from)-stamp(b.from)).filter(x=>{
    const key=[x.name,x.from,x.to,x.image].join("|");
    if(seen.has(key)) return false;
    seen.add(key); return true;
  });
}
function currentImageIndex(list) {
  const active=list.findIndex(x=>x.to==null || x.to==="");
  return active>=0?active:Math.max(0,list.length-1);
}
function currentRender(w) {
  const list=allImages(w);
  return safeImage(list[currentImageIndex(list)]?.image);
}

function sidesOf(match) {
  const keys=Object.keys(match||{}).filter(key=>/^side[A-Z]$/i.test(key) && Array.isArray(match[key])).sort((a,b)=>a.localeCompare(b));
  if(keys.length) return keys.map(key=>match[key].map(item=>typeof item==="string"?item:item?.id||item?.name||"").filter(Boolean));
  if(Array.isArray(match?.participants)) return match.participants.map(item=>[typeof item==="string"?item:item?.id||item?.name||""]).filter(side=>side[0]);
  if(Array.isArray(match?.wrestlers)) return match.wrestlers.map(item=>[typeof item==="string"?item:item?.id||item?.name||""]).filter(side=>side[0]);
  return [];
}
function matchResults(match,sides) {
  const results=new Map();
  const scores=Array.isArray(match?.scores)?match.scores.map(Number):[];
  const participantScores=Array.isArray(match?.participants) && match.participants.every(p=>p && typeof p==="object" && p.score!==undefined)
    ? match.participants.map(p=>Number(p.score)) : [];
  const values=participantScores.length===sides.length?participantScores:scores;
  if(values.length===sides.length && values.every(Number.isFinite)) {
    const high=Math.max(...values), tied=values.filter(v=>v===high).length>1;
    sides.forEach((side,i)=>side.forEach(name=>{
      const id=canonical(name); if(id) results.set(id,values[i]===high?(tied?"draw":"win"):"loss");
    }));
  } else if(match?.winner) {
    const winners=new Set((Array.isArray(match.winner)?match.winner:[match.winner]).map(canonical).filter(Boolean));
    sides.flat().forEach(name=>{const id=canonical(name);if(id)results.set(id,winners.has(id)?"win":"loss");});
  }
  return results;
}
function buildHistory() {
  historyMap=new Map();
  events.forEach(event=>event.matches.forEach((match,index)=>{
    const sides=sidesOf(match),ids=[...new Set(sides.flat().map(canonical).filter(Boolean))];
    if(!ids.length) return;
    const item={eventId:event.id,eventName:event.name,eventDate:event.date,eventSource:event.sourcePath,index,brand:event.brand||event.road||"",type:match.type||"MATCH",stipulation:match.match||match.stipulation||"",championship:match.championship||"",sides,ids,results:matchResults(match,sides),scores:match.scores||[],position:match.position||""};
    ids.forEach(id=>{if(!historyMap.has(id))historyMap.set(id,[]);historyMap.get(id).push(item);});
  }));
  historyMap.forEach(list=>list.sort((a,b)=>stamp(b.eventDate)-stamp(a.eventDate)));
}
function championNames(reign) {
  const value=reign.champion??reign.champions??reign.wrestlers??"";
  if(Array.isArray(value)) return value.map(x=>typeof x==="string"?x:x?.name||x?.id||"").filter(Boolean);
  return String(value).split(/\s*&\s*|\s*,\s*/).map(x=>x.trim()).filter(Boolean);
}
function buildReigns() {
  reignMap=new Map();
  championships.forEach(title=>title.reigns.forEach(reign=>{
    championNames(reign).forEach(name=>{
      const id=canonical(name); if(!id)return;
      if(!reignMap.has(id))reignMap.set(id,[]);
      reignMap.get(id).push({...reign,titleId:title.id,titleName:title.name||title.id,titleImage:reign.image||""});
    });
  }));
  reignMap.forEach(list=>list.sort((a,b)=>stamp(b.startDate)-stamp(a.startDate)));
}
function statsFor(id) {
  const list=historyMap.get(id)||[];
  const stats={matches:list.length,wins:0,losses:0,draws:0,titleMatches:0};
  list.forEach(match=>{const result=match.results.get(id);if(result==="win")stats.wins++;if(result==="loss")stats.losses++;if(result==="draw")stats.draws++;if(match.championship)stats.titleMatches++;});
  const decided=stats.wins+stats.losses+stats.draws;
  stats.rate=decided?Math.round(stats.wins/decided*100):0;
  return stats;
}
function uniqueHistory(lists) {
  const map=new Map();
  lists.flat().forEach(item=>map.set(`${item.eventSource}:${item.eventId}:${item.index}`,item));
  return [...map.values()].sort((a,b)=>stamp(b.eventDate)-stamp(a.eventDate));
}
function buildRecords() {
  records.wrestlers=wrestlers.map(w=>({kind:"wrestler",id:w.id,name:w.name||w.id,image:currentRender(w),status:norm(w.brand)==="alumni"?"ALUMNI":"ROSTER",brand:w.brand||"",type:"SUPERSTAR",stats:statsFor(w.id),source:w}));
  records.players=players.map(p=>{
    const linked=(p.wrestlers||[]).map(item=>({...item,wrestler:getWrestler(item.id)}));
    const history=uniqueHistory(linked.map(item=>historyMap.get(item.wrestler?.id)||[]));
    return {kind:"player",id:p.id,name:p.name||p.id,image:currentRender(linked.find(x=>x.wrestler)?.wrestler),status:p.status||"",brand:"",type:"PLAYER",linked,history,source:p};
  });
  records.teams=teams.map(team=>{
    const ids=Array.isArray(team.id)?team.id:[];
    const members=ids.map(getWrestler).filter(Boolean);
    const history=uniqueHistory(members.map(w=>historyMap.get(w.id)||[]).map(list=>list.filter(match=>{
      const stage=(team.timeline||[]).find(x=>stamp(match.eventDate)>=stamp(x.from)&&(x.to==null||stamp(match.eventDate)<=stamp(x.to)));
      const activeIds=stage?.members?.map(x=>canonical(x.id||x.name)).filter(Boolean)||ids.map(canonical).filter(Boolean);
      return activeIds.length>0&&activeIds.every(id=>match.ids.includes(id));
    })));
    return {kind:"team",id:team.name,name:team.name,image:safeImage(team.image||currentRender(members[0])),status:team.status||"",brand:"",type:team.type||"stable",members,history,source:team};
  });
  records.championships=championships.map(title=>{
    const current=title.reigns.find(reign=>!reign.endDate&&championNames(reign).length)||null;
    const design=title.timeline.find(x=>x.to==null)||title.timeline.at(-1);
    return {kind:"championship",id:title.id,name:title.name||title.id,image:safeImage(current?.image||design?.image),status:title.status||"",brand:"",type:"CHAMPIONSHIP",reigns:title.reigns.length,current,source:title};
  });
}
function categoryList(){return records[state.category]||[];}
function filterRecords() {
  const query=norm(state.search);
  return categoryList().filter(record=>{
    const linked=record.linked||[];
    const hay=norm([record.name,record.id,record.status,record.brand,record.type,record.source?.nickname,...linked.map(x=>x.id)].join(" "));
    return (!query||hay.includes(query))&&(state.status==="all"||record.status===state.status)&&(state.brand==="all"||record.brand===state.brand)&&(state.type==="all"||norm(record.type)===norm(state.type));
  }).sort((a,b)=>{
    if(state.sort==="name")return a.name.localeCompare(b.name,"es");
    const av=state.sort==="reigns"?a.reigns:Number(a.stats?.[state.sort]||0);
    const bv=state.sort==="reigns"?b.reigns:Number(b.stats?.[state.sort]||0);
    return bv-av||a.name.localeCompare(b.name,"es");
  });
}
function card(record,index) {
  const subtitle=record.kind==="wrestler"?`${record.brand||"SIN MARCA"} · ${record.status}`:
    record.kind==="player"?`${record.source.country||"PLAYER"} · ${(record.source.wrestlers||[]).length} PERSONAJES`:
    record.kind==="team"?`${String(record.type).toUpperCase()} · ${record.members.length} INTEGRANTES`:
    `${record.status||"CHAMPIONSHIP"} · ${record.reigns} REINADOS`;
  return `<button class="rec-card" type="button" data-card="${index}">
    <span class="rec-card__image"><img src="${esc(record.image)}" alt="${esc(record.name)}" loading="lazy"><i>↗</i><small>${esc(record.kind==="wrestler"?"SUPERSTAR":record.kind.toUpperCase())}</small></span>
    <span class="rec-card__foot"><b>${esc(record.name)}</b><small>${esc(subtitle)}</small></span></button>`;
}
function bindImageFallback(parent) {
  $$("img",parent).forEach(img=>img.addEventListener("error",()=>{img.onerror=null;img.src=FALLBACK;img.classList.add("is-fallback");},{once:true}));
}
function renderCatalog() {
  const list=filterRecords();state.filtered=list;
  const pages=Math.max(1,Math.ceil(list.length/PAGE_SIZE));state.page=Math.min(state.page,pages);
  const start=(state.page-1)*PAGE_SIZE,grid=$("[data-record-grid]");
  grid.innerHTML=list.slice(start,start+PAGE_SIZE).map((record,index)=>card(record,start+index)).join("");
  $("[data-record-count]").textContent=`${list.length} REGISTROS`;
  $("[data-category-heading]").textContent=({wrestlers:"SUPERSTARS",players:"PLAYERS",teams:"TEAMS & STABLES",championships:"CHAMPIONSHIPS"})[state.category];
  $("[data-record-empty]").hidden=!!list.length;
  $("[data-record-page]").textContent=`${state.page} / ${pages}`;
  $("[data-prev]").disabled=state.page===1;$("[data-next]").disabled=state.page===pages;
  $("[data-record-pagination]").hidden=list.length<=PAGE_SIZE;
  grid.setAttribute("aria-busy","false");bindImageFallback(grid);
}
function renderFilters() {
  const list=categoryList();
  const values={status:[...new Set(list.map(x=>x.status).filter(Boolean))].sort(),brand:[...new Set(list.map(x=>x.brand).filter(Boolean))].sort(),type:[...new Set(list.map(x=>x.type).filter(Boolean))].sort()};
  Object.entries(values).forEach(([key,items])=>{
    const box=$(`[data-filter="${key}"]`);
    box.innerHTML=["all",...items].map(value=>`<button type="button" data-filter-key="${key}" data-filter-value="${esc(value)}" class="${state[key]===value?"is-active":""}">${value==="all"?"TODOS":esc(value)}</button>`).join("");
    box.hidden=!items.length;
  });
  const allowedSort=state.category==="championships"?["name","reigns"]:["name","matches","wins","losses","draws","rate"];
  $$("[data-sort] option").forEach(option=>option.hidden=!allowedSort.includes(option.value));
  if(!allowedSort.includes(state.sort))state.sort="name";
  $("[data-sort]").value=state.sort;
}
function renderImageStage(w,index,animate=true) {
  const list=allImages(w);
  if(!list.length)list.push({name:w.name||w.id,image:FALLBACK,from:"",to:null,kind:"current"});
  state.imageIndex=Math.max(0,Math.min(index,list.length-1));
  const item=list[state.imageIndex],frame=$("[data-image-frame]"),img=$("[data-profile-image]");
  frame.classList.toggle("is-changing",animate);
  const update=()=>{
    img.src=safeImage(item.image);img.alt=item.name||w.name||w.id;
    $("[data-image-name]").textContent=item.name||w.name||w.id;
    $("[data-image-period]").textContent=`${item.from||"FECHA NO INDICADA"} — ${item.to==null||item.to===""?"ACTUALIDAD":item.to}`;
    $("[data-image-count]").textContent=`${state.imageIndex+1} / ${list.length}`;
    $("[data-profile-badge]").hidden=!(item.to==null||item.to==="");
    frame.classList.remove("is-changing");bindImageFallback(frame);
  };
  if(animate)window.setTimeout(update,150);else update();
  $("[data-image-prev]").disabled=state.imageIndex===0;
  $("[data-image-next]").disabled=state.imageIndex===list.length-1;
  $("[data-image-dots]").innerHTML=list.map((_,i)=>`<button type="button" data-image-dot="${i}" class="${i===state.imageIndex?"is-active":""}" aria-label="Ver imagen ${i+1}"></button>`).join("");
}
function renderProfile(record) {
  const w=record.source,list=allImages(w);
  $("[data-profile-name]").textContent=record.name;
  $("[data-profile-kicker]").textContent="SUPERSTAR PROFILE";
  $("[data-profile-subtitle]").textContent=[w.nickname,w.brand].filter(Boolean).join(" · ");
  $("[data-profile-status]").textContent=record.status;
  $("[data-profile-brand]").textContent=w.brand||"SIN MARCA";
  renderImageStage(w,currentImageIndex(list),false);
  const stats=record.stats;
  $("[data-profile-stats]").innerHTML=[["COMBATES",stats.matches],["VICTORIAS",stats.wins],["DERROTAS",stats.losses],["EMPATES",stats.draws],["WIN RATE",`${stats.rate}%`],["TÍTULOS",stats.titleMatches]].map(([label,value])=>`<article><small>${label}</small><strong>${value}</strong></article>`).join("");
  $("[data-profile-finisher]").textContent=w.finisher||"No registrado";
  const attrs=w.attributes||{};
  $("[data-profile-attributes]").innerHTML=["power","charisma","micro"].map(key=>{const value=Math.max(0,Math.min(100,Number(attrs[key]||0)));return `<div><span>${key==="power"?"POWER":key==="charisma"?"CHARISMA":"MICRO"}</span><b>${value}</b><i><em style="width:${value}%"></em></i></div>`;}).join("");
}
function eventLink(match) {
  const params=new URLSearchParams({event:match.eventId,source:match.eventSource,match:String(match.index)});
  return `events.html?${params.toString()}`;
}
function resultLabel(match,id) {
  const result=match.results.get(id);
  return result==="win"?"VICTORIA":result==="loss"?"DERROTA":result==="draw"?"EMPATE":"SIN RESULTADO";
}
function matchMarkup(match,recordId) {
  const sides=match.sides.map(side=>side.map(wrestlerName).join(" & ")).join(" VS ");
  return `<a class="rec-match" href="${esc(eventLink(match))}">
    <span class="rec-match__date">${esc(dateLabel(match.eventDate))}</span><b>${esc(match.eventName)}</b><span>${esc(sides)}</span>
    <small>${esc(match.position||match.type)} ${match.championship?`· ${esc(match.championship)}`:""} · ${esc(resultLabel(match,recordId))}</small><i>↗</i></a>`;
}
function renderHistory(record) {
  const list=record.kind==="wrestler"?(historyMap.get(record.id)||[]):(record.history||[]);
  $("[data-phase-history]").innerHTML=list.length?list.map(match=>matchMarkup(match,record.id)).join(""):`<p class="rec-empty">Todavía no hay combates registrados para esta ficha.</p>`;
}
function renderAlteregos(w) {
  const list=allImages(w);
  $("[data-phase-alteregos]").innerHTML=list.length?list.map((item,index)=>`<button class="rec-era" type="button" data-era="${index}">
    <img src="${esc(safeImage(item.image))}" alt="" loading="lazy"><span><b>${esc(item.name||w.name)}</b><small>${esc(item.from||"SIN FECHA")} — ${esc(item.to==null?"ACTUALIDAD":item.to)}</small></span>${index===currentImageIndex(list)?'<em>ACTUAL</em>':""}</button>`).join(""):`<p class="rec-empty">No hay renders históricos o alteregos registrados.</p>`;
  bindImageFallback($("[data-phase-alteregos]"));
}
function reignMatches(reign) {
  const start=stamp(reign.startDate),end=reign.endDate?stamp(reign.endDate):Infinity;
  const title=norm(reign.titleName),names=championNames(reign).map(canonical).filter(Boolean);
  return events.flatMap(event=>event.matches.map((match,index)=>({event,match,index}))).filter(({event,match})=>{
    const date=stamp(event.date);
    return date&&date>=start&&date<=end&&norm(match.championship)===title&&(!names.length||sidesOf(match).flat().some(name=>names.includes(canonical(name))));
  }).sort((a,b)=>stamp(b.event.date)-stamp(a.event.date));
}
function renderReigns(w) {
  const list=reignMap.get(w.id)||[];
  $("[data-phase-titles]").innerHTML=list.length?`<div class="rec-reign-list">${list.map((reign,index)=>`<button type="button" class="rec-reign" data-reign="${index}">
    <img src="${esc(safeImage(reign.image))}" alt="" loading="lazy"><span><b>${esc(reign.titleName)}</b><small>REINADO #${esc(reign.reignNumber)} · ${esc(reign.startDate||"SIN FECHA")}</small><small>${esc(championNames(reign).join(" & "))}</small></span><i>›</i></button>`).join("")}</div><div class="rec-reign-detail" data-reign-detail><p>Seleccioná un reinado para consultar sus defensas.</p></div>`:`<p class="rec-empty">No hay reinados asociados a este luchador.</p>`;
  bindImageFallback($("[data-phase-titles]"));
}
function showReign(reign) {
  if(!reign)return;
  const bouts=reignMatches(reign),target=$("[data-reign-detail]");
  target.innerHTML=`<div class="rec-reign-hero"><img src="${esc(safeImage(reign.image))}" alt=""><div><small>CHAMPIONSHIP REIGN · #${esc(reign.reignNumber)}</small><h3>${esc(reign.titleName)}</h3><b>${esc(championNames(reign).join(" & "))}</b><p>${esc(dateLabel(reign.startDate))} — ${esc(reign.endDate?dateLabel(reign.endDate):"ACTUALIDAD")}</p>${reign.description?`<p>${esc(reign.description)}</p>`:""}${reign.notes?`<p>${esc(reign.notes)}</p>`:""}</div></div><div class="rec-reign-metrics"><span><b>${bouts.length}</b><small>COMBATES TITULARES EN EL PERÍODO</small></span><span><b>${reign.endDate?esc(dateLabel(reign.endDate)):"VIGENTE"}</b><small>FINAL DEL REINADO</small></span></div><h4>DEFENSAS Y COMBATES DEL REINADO</h4>${bouts.length?bouts.map(({event,match,index})=>`<a class="rec-match" href="${esc(eventLink({eventId:event.id,eventSource:event.sourcePath,index}))}"><span class="rec-match__date">${esc(dateLabel(event.date))}</span><b>${esc(event.name)}</b><span>${esc(sidesOf(match).map(side=>side.map(wrestlerName).join(" & ")).join(" VS "))}</span><small>${esc(match.type||"COMBATE")} · ${esc(match.match||"DEFENSA / COMBATE TITULAR")}</small><i>↗</i></a>`).join(""):`<p class="rec-empty">No se encontraron combates del reinado con el nombre exacto del campeonato y las fechas registradas.</p>`}`;
  bindImageFallback(target);
}
function renderAchievements(record) {
  const reigns=reignMap.get(record.id)||[],wins=(historyMap.get(record.id)||[]).filter(match=>match.results.get(record.id)==="win");
  $("[data-phase-achievements]").innerHTML=`<div class="rec-achievement-grid"><article><b>${reigns.length}</b><small>REINADOS REGISTRADOS</small></article><article><b>${wins.length}</b><small>VICTORIAS REGISTRADAS</small></article><article><b>${reigns.filter(x=>!x.endDate).length}</b><small>REINADOS VIGENTES</small></article></div><p class="rec-empty">Los logros se calculan únicamente con la información disponible en los archivos de eventos y campeonatos.</p>`;
}
function renderGeneric(record) {
  $("[data-generic-kicker]").textContent=record.kind==="player"?"PLAYER PROFILE":record.kind==="team"?"TEAM / STABLE PROFILE":"CHAMPIONSHIP PROFILE";
  $("[data-generic-name]").textContent=record.name;
  $("[data-generic-subtitle]").textContent=record.status||record.type||"ARCHIVE RECORD";
  let description="",stats=[];
  if(record.kind==="player"){
    description=(record.linked||[]).map(item=>`<div class="rec-linked-item"><b>${esc(item.wrestler?.name||item.id)}</b><small>${esc(item.from||"SIN FECHA")} — ${esc(item.to||"ACTUALIDAD")}</small></div>`).join("")||"No hay personajes vinculados.";
    stats=[["PERSONAJES",(record.linked||[]).length],["COMBATES",(record.history||[]).length]];
  } else if(record.kind==="team"){
    description=(record.members||[]).map(member=>`<div class="rec-linked-item"><b>${esc(member.name)}</b><small>${esc(member.brand||"SIN MARCA")}</small></div>`).join("")||"No hay integrantes vinculados.";
    stats=[["INTEGRANTES",(record.members||[]).length],["COMBATES",(record.history||[]).length]];
  } else {
    const current=record.current;
    description=current?`<div class="rec-linked-item"><b>CAMPEÓN ACTUAL: ${esc(championNames(current).join(" & "))}</b><small>DESDE ${esc(current.startDate||"FECHA NO INDICADA")}</small></div>`:"<div class=\"rec-linked-item\"><b>CAMPEONATO VACANTE / SIN REINADO ACTUAL</b></div>";
    stats=[["REINADOS",record.reigns],["ESTADO",record.status||"—"]];
  }
  $("[data-generic-description]").innerHTML=description;
  $("[data-generic-stats]").innerHTML=stats.map(([label,value])=>`<article><small>${esc(label)}</small><b>${esc(value)}</b></article>`).join("");
  $("[data-profile-image]").src=safeImage(record.image);
  $("[data-profile-image]").alt=record.name;
  $("[data-profile-badge]").hidden=true;
  $("[data-image-name]").textContent=record.name;
  $("[data-image-period]").textContent=record.kind.toUpperCase();
  $("[data-image-count]").textContent="—";
  $("[data-image-prev]").hidden=true;$("[data-image-next]").hidden=true;$("[data-image-dots]").innerHTML="";
}
function renderPhase(phase) {
  state.phase=phase;
  $$(".rec-tab").forEach(button=>button.classList.toggle("is-active",button.dataset.phase===phase));
  $$("[data-phase-panel]").forEach(panel=>panel.hidden=panel.dataset.phasePanel!==phase);
  const record=state.current;if(!record)return;
  if(phase==="history")renderHistory(record);
  if(phase==="alteregos"){
    if(record.kind==="wrestler")renderAlteregos(record.source);
    else $("[data-phase-alteregos]").innerHTML=`<p class="rec-empty">La cronología visual está disponible en las fichas de Superstars.</p>`;
  }
  if(phase==="titles"){
    if(record.kind==="wrestler")renderReigns(record.source);
    else if(record.kind==="championship")$("[data-phase-titles]").innerHTML=`<div class="rec-empty">Este campeonato contiene ${record.reigns} reinados registrados. El detalle de cada reinado se consulta desde las fichas de sus campeones.</div>`;
    else $("[data-phase-titles]").innerHTML=`<p class="rec-empty">No hay un linaje individual asociado a esta categoría.</p>`;
  }
  if(phase==="achievements"){
    if(record.kind==="wrestler")renderAchievements(record);
    else $("[data-phase-achievements]").innerHTML=`<div class="rec-achievement-grid"><article><b>${record.history?.length||record.reigns||0}</b><small>REGISTROS VINCULADOS</small></article></div>`;
  }
}
function openRecord(index) {
  const record=state.filtered[index];if(!record)return;
  state.current=record;lastFocus=document.activeElement;
  detail.classList.add("is-open");detail.setAttribute("aria-hidden","false");document.body.classList.add("rec-detail-open");
  $("[data-detail-scroll]").scrollTop=0;
  const isWrestler=record.kind==="wrestler";
  $$("[data-profile-panel]").forEach(panel=>panel.hidden=!isWrestler);
  $("[data-generic-panel]").hidden=isWrestler;
  $("[data-image-prev]").hidden=!isWrestler;$("[data-image-next]").hidden=!isWrestler;
  if(isWrestler)renderProfile(record);else renderGeneric(record);
  renderPhase("profile");
  window.setTimeout(()=>$("[data-detail-panel]").focus({preventScroll:true}),300);
}
function closeRecord() {
  if(!detail.classList.contains("is-open"))return;
  detail.classList.remove("is-open");detail.setAttribute("aria-hidden","true");document.body.classList.remove("rec-detail-open");
  state.current=null;if(lastFocus?.focus)lastFocus.focus();
}
function setTheme(theme) {
  const value=theme==="light"?"light":"dark";
  document.documentElement.dataset.recordsTheme=value;
  $$("[data-theme-toggle]").forEach(button=>button.setAttribute("aria-label",value==="light"?"Cambiar a modo oscuro":"Cambiar a modo claro"));
  $$("[data-theme-icon]").forEach(icon=>icon.textContent=value==="light"?"☾":"☼");
  $$("[data-theme-label]").forEach(label=>label.textContent=value==="light"?"OSCURO":"CLARO");
  const meta=$("meta[name='theme-color']");if(meta)meta.content=value==="light"?"#f2f2f0":"#090909";
  try{localStorage.setItem("tw-records-theme",value);}catch(_){}
}

root.addEventListener("click",event=>{
  const category=event.target.closest("[data-category]");
  if(category){
    state.category=category.dataset.category;state.page=1;state.status=state.brand=state.type="all";state.sort="name";state.search="";
    $$("[data-category]").forEach(button=>button.classList.toggle("is-active",button===category));
    $("[data-search]").value="";renderFilters();renderCatalog();return;
  }
  const filter=event.target.closest("[data-filter-key]");
  if(filter){state[filter.dataset.filterKey]=filter.dataset.filterValue;state.page=1;renderFilters();renderCatalog();return;}
  const cardButton=event.target.closest("[data-card]");
  if(cardButton){openRecord(Number(cardButton.dataset.card));return;}
  const tab=event.target.closest("[data-phase]");
  if(tab){renderPhase(tab.dataset.phase);return;}
  const era=event.target.closest("[data-era]");
  if(era&&state.current?.kind==="wrestler"){renderImageStage(state.current.source,Number(era.dataset.era));return;}
  const reign=event.target.closest("[data-reign]");
  if(reign&&state.current?.kind==="wrestler")showReign((reignMap.get(state.current.id)||[])[Number(reign.dataset.reign)]);
});
detail.addEventListener("click",event=>{
  if(event.target.closest("[data-detail-close]"))closeRecord();
  if(event.target.closest("[data-image-prev]")&&state.current?.kind==="wrestler")renderImageStage(state.current.source,state.imageIndex-1);
  if(event.target.closest("[data-image-next]")&&state.current?.kind==="wrestler")renderImageStage(state.current.source,state.imageIndex+1);
  const dot=event.target.closest("[data-image-dot]");
  if(dot&&state.current?.kind==="wrestler")renderImageStage(state.current.source,Number(dot.dataset.imageDot));
});
$("[data-search]").addEventListener("input",event=>{state.search=event.target.value;state.page=1;renderCatalog();});
$("[data-sort]").addEventListener("change",event=>{state.sort=event.target.value;state.page=1;renderCatalog();});
$("[data-prev]").addEventListener("click",()=>{state.page=Math.max(1,state.page-1);renderCatalog();});
$("[data-next]").addEventListener("click",()=>{state.page++;renderCatalog();});
$$("[data-theme-toggle]").forEach(button=>button.addEventListener("click",()=>setTheme(document.documentElement.dataset.recordsTheme==="dark"?"light":"dark")));
document.addEventListener("keydown",event=>{if(event.key==="Escape")closeRecord();});
document.addEventListener("gesturestart",event=>event.preventDefault(),{passive:false});
document.addEventListener("gesturechange",event=>event.preventDefault(),{passive:false});

async function init() {
  let theme="dark";try{theme=localStorage.getItem("tw-records-theme")||"dark";}catch(_){}
  setTheme(theme);
  const loading=$("[data-loading]");
  try {
    await loadDatabase();buildHistory();buildReigns();buildRecords();
    $("[data-total-records]").textContent=Object.values(records).reduce((sum,list)=>sum+list.length,0).toLocaleString("es-AR");
    $("[data-total-events]").textContent=events.length.toLocaleString("es-AR");
    $("[data-total-matches]").textContent=events.reduce((sum,event)=>sum+event.matches.length,0).toLocaleString("es-AR");
    renderFilters();renderCatalog();
  } catch(error) {
    console.error("[Records] Error de inicialización",error);
    $("[data-record-grid]").innerHTML='<p class="rec-empty">No se pudo inicializar Records. Revisá la consola y la disponibilidad de los archivos de datos.</p>';
  } finally {if(loading)loading.hidden=true;$("[data-record-grid]").setAttribute("aria-busy","false");}
}
init();
