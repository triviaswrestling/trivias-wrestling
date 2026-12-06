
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
  "data/campeonatos/NXT-championship.json",
  "data/campeonatos/USA-championship.json",
  "data/campeonatos/World-tag-championship.json",
  "data/campeonatos/intercontinental.json",
  "data/campeonatos/undisputed-wwe.json",
  "data/campeonatos/world-heavyweight.json"
];

const root = $("[data-records-root]");
const detail = $("[data-record-detail]");
if (!root || !detail) throw new Error("[Records] Falta la estructura HTML.");

const state = {
  category:"wrestlers", search:"", status:"all", brand:"all",
  type:"all", letter:"all", sort:"name", page:1, filtered:[],
  current:null, phase:"profile", imageIndex:0, reign:null
};

let events = [];
let championships = [];
let historyMap = new Map();
let reignMap = new Map();
let records = {wrestlers:[],players:[],teams:[],championships:[]};
let lastFocus = null;

function parseDate(v) {
  if (!v) return null;
  const s = String(v).trim();
  let d;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [day,month,year] = s.split("/").map(Number);
    d = new Date(Date.UTC(year,month-1,day));
  } else d = new Date(s);
  return Number.isNaN(d?.getTime()) ? null : d;
}
const stamp = v => parseDate(v)?.getTime() ?? 0;
const dateLabel = v => parseDate(v)
  ? new Intl.DateTimeFormat("es-AR",{day:"2-digit",month:"long",year:"numeric",timeZone:"UTC"}).format(parseDate(v))
  : (v || "Fecha no indicada");

async function loadJSON(path) {
  try {
    const r = await fetch(path);
    if (!r.ok) throw new Error(`${r.status} ${path}`);
    return await r.json();
  } catch (e) {
    console.warn("[Records]",e);
    return null;
  }
}

function eventList(data,path) {
  if (!data || typeof data !== "object") return [];
  if (Array.isArray(data)) return data.map((e,i)=>({...e,id:e.id || `${path}-${i}`}));
  if (Array.isArray(data.events)) return data.events.map((e,i)=>({...e,id:e.id || `${path}-${i}`}));
  if (data.shows && typeof data.shows === "object") return Object.entries(data.shows).map(([id,e])=>({...e,id:e.id || id}));
  return Object.entries(data)
    .filter(([k,v])=>!["metadata","config","year","season"].includes(k) && v && Array.isArray(v.matches))
    .map(([id,e])=>({...e,id:e.id || id}));
}

async function loadDatabase() {
  const [eventFiles, titleFiles] = await Promise.all([
    Promise.all(EVENT_FILES.map(async path => ({path,data:await loadJSON(path)}))),
    Promise.all(CHAMPIONSHIP_FILES.map(async path => ({path,data:await loadJSON(path)})))
  ]);

  events = eventFiles.flatMap(({path,data}) =>
    eventList(data,path).map(e=>({
      ...e, sourcePath:path, id:String(e.id || ""),
      name:e.name || e.title || e.id || "Evento",
      date:e.date || e.startDate || "",
      matches:Array.isArray(e.matches) ? e.matches : []
    }))
  ).sort((a,b)=>stamp(b.date)-stamp(a.date));

  championships = titleFiles.filter(x=>x.data).map(({path,data})=>({
    ...data, sourcePath:path,
    id:data.id || path.split("/").pop().replace(".json",""),
    reigns:Array.isArray(data.reigns) ? data.reigns.filter(r=>r && (r.champion || r.champions) && (r.startDate || r.endDate || r.event || r.image || r.description || r.notes)) : [],
    timeline:Array.isArray(data.timeline) ? data.timeline : []
  }));
}

const wrestlerMap = new Map(wrestlers.map(w=>[norm(w.id),w]));
const aliasMap = new Map();
wrestlers.forEach(w=>{
  [w.id,w.name,...(w.alteregos || []).map(a=>a.name)].filter(Boolean)
    .forEach(n=>aliasMap.set(norm(n),w.id));
});
function getWrestler(value) {
  const key = norm(value);
  return wrestlerMap.get(key) || wrestlerMap.get(norm(aliasMap.get(key))) || null;
}
function canonical(value) { return getWrestler(value)?.id || null; }
function wrestlerName(value) { return getWrestler(value)?.name || String(value || "Participante"); }

function allImages(w) {
  if (!w) return [];
  const list = [
    ...(w.timeline || []).map(x=>({...x,kind:"timeline"})),
    ...(w.alteregos || []).map(x=>({...x,kind:"alterego"}))
  ].filter(x=>x.image);
  const seen = new Set();
  return list
    .sort((a,b)=>stamp(a.from)-stamp(b.from))
    .filter(x=>{
      const key = `${x.name || ""}|${x.from || ""}|${x.to || ""}|${x.image}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
function currentImageIndex(list) {
  const active = list.findIndex(x=>x.to == null || x.to === "");
  return active >= 0 ? active : Math.max(0,list.length-1);
}
function currentRender(w) {
  const list = allImages(w);
  return list[currentImageIndex(list)]?.image || FALLBACK;
}

function sidesOf(m) {
  const sides = Object.entries(m || {})
    .filter(([k,v])=>/^side[A-Z]$/i.test(k) && Array.isArray(v))
    .sort(([a],[b])=>a.localeCompare(b))
    .map(([,v])=>v.map(x=>typeof x==="string"?x:x?.id || x?.name || "").filter(Boolean));
  if (sides.length) return sides;
  if (Array.isArray(m?.participants)) return [m.participants.map(x=>typeof x==="string"?x:x?.id || x?.name || "").filter(Boolean)];
  return [];
}
function matchResults(m,sides) {
  const result = new Map();
  const scores = Array.isArray(m.scores) ? m.scores.map(Number) : [];
  if (scores.length === sides.length && scores.every(Number.isFinite)) {
    const high = Math.max(...scores);
    const winners = scores.filter(x=>x===high).length;
    sides.forEach((side,i)=>side.forEach(name=>{
      const id=canonical(name);
      if(id) result.set(id,winners>1 && scores[i]===high ? "draw" : scores[i]===high ? "win" : "loss");
    }));
  } else if (m.winner) {
    const winners = new Set((Array.isArray(m.winner)?m.winner:[m.winner]).map(canonical).filter(Boolean));
    sides.flat().forEach(name=>{
      const id=canonical(name);
      if(id) result.set(id,winners.has(id)?"win":"loss");
    });
  }
  return result;
}

function buildHistory() {
  historyMap = new Map();
  events.forEach(event=>event.matches.forEach((match,index)=>{
    const sides=sidesOf(match);
    const ids=[...new Set(sides.flat().map(canonical).filter(Boolean))];
    if (!ids.length) return;
    const results=matchResults(match,sides);
    const item={
      eventId:event.id,eventName:event.name,eventDate:event.date,eventSource:event.sourcePath,
      index,brand:event.brand || event.road || "",type:match.type || "MATCH",
      stipulation:match.match || match.stipulation || "",
      championship:match.championship || "",sides,ids,results,
      scores:match.scores || [],position:match.position || ""
    };
    ids.forEach(id=>{
      if(!historyMap.has(id)) historyMap.set(id,[]);
      historyMap.get(id).push(item);
    });
  }));
  historyMap.forEach(list=>list.sort((a,b)=>stamp(b.eventDate)-stamp(a.eventDate)));
}

function championNames(reign) {
  const value=reign.champion ?? reign.champions ?? reign.wrestlers ?? "";
  if(Array.isArray(value)) return value.map(x=>typeof x==="string"?x:x?.name || x?.id || "").filter(Boolean);
  return String(value).split(/\s*&\s*|\s*,\s*/).filter(Boolean);
}
function buildReigns() {
  reignMap=new Map();
  championships.forEach(title=>title.reigns.forEach(reign=>{
    championNames(reign).forEach(name=>{
      const id=canonical(name);
      if(!id) return;
      if(!reignMap.has(id)) reignMap.set(id,[]);
      reignMap.get(id).push({...reign,titleId:title.id,titleName:title.name,titleImage:reign.image || ""});
    });
  }));
  reignMap.forEach(list=>list.sort((a,b)=>stamp(b.startDate)-stamp(a.startDate)));
}

function statsFor(id) {
  const list=historyMap.get(id) || [];
  const stats={matches:list.length,wins:0,losses:0,draws:0,titleMatches:0};
  list.forEach(m=>{
    const r=m.results.get(id);
    if(r==="win") stats.wins++;
    if(r==="loss") stats.losses++;
    if(r==="draw") stats.draws++;
    if(m.championship) stats.titleMatches++;
  });
  const decided=stats.wins+stats.losses+stats.draws;
  stats.rate=decided ? Math.round(stats.wins/decided*100) : 0;
  return stats;
}

function buildRecords() {
  records.wrestlers=wrestlers.map(w=>{
    const stats=statsFor(w.id);
    return {kind:"wrestler",id:w.id,name:w.name || w.id,image:currentRender(w),status:norm(w.brand)==="alumni"?"ALUMNI":"ROSTER",brand:w.brand || "",type:"SUPERSTAR",stats,source:w};
  });
  records.players=players.map(p=>{
    const linked=(p.wrestlers || []).map(x=>({id:x.id,wrestler:getWrestler(x.id),from:x.from,to:x.to}));
    const ids=[...new Set(linked.map(x=>x.wrestler?.id).filter(Boolean))];
    const history=[...new Map(ids.flatMap(id=>historyMap.get(id)||[]).map(m=>[`${m.eventSource}:${m.eventId}:${m.index}`,m])).values()].sort((a,b)=>stamp(b.eventDate)-stamp(a.eventDate));
    return {kind:"player",id:p.id,name:p.name || p.id,image:currentRender(linked.find(x=>x.wrestler)?.wrestler),status:p.status || "",brand:"",type:"PLAYER",linked,history,source:p};
  });
  records.teams=teams.map(t=>{
    const ids=Array.isArray(t.id)?t.id:[];
    const members=ids.map(getWrestler).filter(Boolean);
    const history=[...new Map(members.flatMap(w=>historyMap.get(w.id)||[]).filter(m=>{
      const membersAt=(t.timeline || []).find(stage=>stamp(m.eventDate)>=stamp(stage.from) && (stage.to==null || stamp(m.eventDate)<=stamp(stage.to)))?.members?.map(x=>canonical(x.id || x.name)).filter(Boolean) || ids.map(canonical).filter(Boolean);
      return membersAt.length>0 && membersAt.every(id=>m.ids.includes(id));
    }).map(m=>[`${m.eventSource}:${m.eventId}:${m.index}`,m])).values()].sort((a,b)=>stamp(b.eventDate)-stamp(a.eventDate));
    return {kind:"team",id:t.name,name:t.name,image:t.image || currentRender(members[0]),status:t.status || "",brand:"",type:t.type || "stable",members,history,source:t};
  });
  records.championships=championships.map(t=>{
    const current=t.reigns.find(r=>!r.endDate && championNames(r).length) || null;
    return {kind:"championship",id:t.id,name:t.name || t.id,image:current?.image || t.timeline.find(x=>x.to==null)?.image || t.timeline.at(-1)?.image || FALLBACK,status:t.status || "",brand:"",type:"CHAMPIONSHIP",reigns:t.reigns.length,current,source:t};
  });
}

function categoryList() { return records[state.category] || []; }
function filterRecords() {
  const q=norm(state.search);
  return categoryList().filter(r=>{
    const hay=norm([r.name,r.id,r.status,r.brand,r.type,r.source?.nickname,...(r.linked||[]).map(x=>x.id)].join(" "));
    return (!q || hay.includes(q)) &&
      (state.status==="all" || r.status===state.status) &&
      (state.brand==="all" || r.brand===state.brand) &&
      (state.type==="all" || norm(r.type)===norm(state.type)) &&
      (state.letter==="all" || norm(r.name).startsWith(norm(state.letter)));
  }).sort((a,b)=>state.sort==="name"?a.name.localeCompare(b.name,"es"):Number(b.stats?.[state.sort]||b.reigns||0)-Number(a.stats?.[state.sort]||a.reigns||0));
}

function card(r,i) {
  const sub=r.kind==="wrestler"?`${r.brand || "SIN MARCA"} · ${r.status}`:
    r.kind==="player"?`${r.source.country || ""} · ${(r.source.wrestlers||[]).length} PERSONAJES`:
    r.kind==="team"?`${String(r.type).toUpperCase()} · ${r.members.length} INTEGRANTES`:
    `${r.status} · ${r.reigns} REINADOS`;
  return `<button class="rec-card" type="button" data-card="${i}">
    <span class="rec-card__image"><img src="${esc(r.image)}" alt="${esc(r.name)}" loading="lazy"><i>↗</i></span>
    <span class="rec-card__foot"><b>${esc(r.name)}</b><small>${esc(sub)}</small></span>
  </button>`;
}

function renderCatalog() {
  const list=filterRecords();
  state.filtered=list;
  const pages=Math.max(1,Math.ceil(list.length/PAGE_SIZE));
  state.page=Math.min(state.page,pages);
  const start=(state.page-1)*PAGE_SIZE;
  const grid=$("[data-record-grid]");
  grid.innerHTML=list.slice(start,start+PAGE_SIZE).map((r,i)=>card(r,start+i)).join("");
  $("[data-record-count]").textContent=`${list.length} REGISTROS`;
  $("[data-record-empty]").hidden=!!list.length;
  $("[data-record-page]").textContent=`${state.page} / ${pages}`;
  $("[data-record-prev]").disabled=state.page===1;
  $("[data-record-next]").disabled=state.page===pages;
  $("[data-record-pagination]").hidden=list.length<=PAGE_SIZE;
  $("[data-record-grid]").setAttribute("aria-busy","false");
  bindImageFallback(grid);
}
function bindImageFallback(parent) {
  $$("img",parent).forEach(img=>img.addEventListener("error",()=>{
    img.onerror=null; img.src=FALLBACK; img.classList.add("is-fallback");
  },{once:true}));
}

function renderFilters() {
  const list=categoryList();
  const brands=[...new Set(list.map(x=>x.brand).filter(Boolean))].sort();
  const statuses=[...new Set(list.map(x=>x.status).filter(Boolean))].sort();
  const types=[...new Set(list.map(x=>x.type).filter(Boolean))].sort();
  const fill=(key,values)=> {
    const box=$(`[data-filter="${key}"]`);
    box.innerHTML=["all",...values].map(v=>`<button type="button" data-filter-key="${key}" data-filter-value="${esc(v)}" class="${state[key]===v?"is-active":""}">${v==="all"?"TODOS":esc(v)}</button>`).join("");
    box.hidden=!values.length;
  };
  fill("status",statuses); fill("brand",brands); fill("type",types);
  $("[data-filter-type]").hidden=!types.length;
  $("[data-filter-brand]").hidden=!brands.length;
}

function renderImageStage(w,index,animate=true) {
  const list=allImages(w);
  if(!list.length) list.push({name:w.name || w.id,image:FALLBACK,from:"",to:null,kind:"current"});
  state.imageIndex=Math.max(0,Math.min(index,list.length-1));
  const item=list[state.imageIndex];
  const img=$("[data-profile-image]");
  const frame=$("[data-image-frame]");
  if(animate) frame.classList.add("is-changing");
  window.setTimeout(()=>{
    img.src=item.image || FALLBACK;
    img.alt=item.name || w.name;
    $("[data-image-name]").textContent=item.name || w.name;
    $("[data-image-period]").textContent=`${item.from || "FECHA NO INDICADA"} — ${item.to == null ? "ACTUALIDAD" : item.to}`;
    $("[data-image-count]").textContent=`${state.imageIndex+1} / ${list.length}`;
    $("[data-image-current]").hidden=!(item.to==null || item.to==="");
    frame.classList.remove("is-changing");
  },animate?130:0);
  $("[data-image-prev]").disabled=state.imageIndex===0;
  $("[data-image-next]").disabled=state.imageIndex===list.length-1;
  $("[data-image-dots]").innerHTML=list.map((x,i)=>`<button type="button" data-image-dot="${i}" class="${i===state.imageIndex?"is-active":""}" aria-label="Ver etapa ${i+1}"></button>`).join("");
  bindImageFallback(frame);
}

function renderProfile(r) {
  const w=r.source;
  const list=allImages(w);
  const index=currentImageIndex(list);
  $("[data-profile-name]").textContent=r.name;
  $("[data-profile-kicker]").textContent="SUPERSTAR PROFILE";
  $("[data-profile-subtitle]").textContent=[w.nickname,w.brand,w.finisher].filter(Boolean).join(" · ");
  $("[data-profile-status]").textContent=r.status;
  $("[data-profile-brand]").textContent=w.brand || "SIN MARCA";
  $("[data-profile-badge]").hidden=!(reignMap.get(w.id)||[]).some(x=>!x.endDate);
  $("[data-image-dots]").innerHTML="";
  renderImageStage(w,index,false);
  const stats=r.stats;
  $("[data-profile-stats]").innerHTML=[
    ["COMBATES",stats.matches],["VICTORIAS",stats.wins],["DERROTAS",stats.losses],
    ["EMPATES",stats.draws],["WIN RATE",`${stats.rate}%`],["TÍTULOS",stats.titleMatches]
  ].map(([a,b])=>`<article><small>${a}</small><strong>${b}</strong></article>`).join("");
  $("[data-profile-finisher]").textContent=w.finisher || "No registrado";
  const attrs=w.attributes || {};
  $("[data-profile-attributes]").innerHTML=["power","charisma","micro"].map(k=>`<div><span>${k.toUpperCase()}</span><b>${Number(attrs[k]||0)}</b><i><em style="width:${Math.max(0,Math.min(100,Number(attrs[k]||0)))}%"></em></i></div>`).join("");
}

function eventLink(m) {
  return `events.html?event=${encodeURIComponent(m.eventId)}&source=${encodeURIComponent(m.eventSource)}&match=${m.index}`;
}
function matchResult(m,id) {
  const r=m.results.get(id);
  return r==="win"?"VICTORIA":r==="loss"?"DERROTA":r==="draw"?"EMPATE":"SIN RESULTADO";
}
function renderHistory(r) {
  const list=r.kind==="wrestler" ? historyMap.get(r.id)||[] : r.history || [];
  $("[data-phase-history]").innerHTML=list.length?list.map(m=>{
    const sides=m.sides.map(side=>side.map(wrestlerName).join(" & ")).join(" VS ");
    return `<a class="rec-match" href="${esc(eventLink(m))}">
      <span class="rec-match__date">${esc(dateLabel(m.eventDate))}</span>
      <b>${esc(m.eventName)}</b><span>${esc(sides)}</span>
      <small>${esc(m.type)} ${m.championship?`· ${esc(m.championship)}`:""} · ${esc(matchResult(m,r.id))}</small>
    </a>`;
  }).join(""):`<p class="rec-empty">Todavía no hay combates registrados para esta ficha.</p>`;
}

function renderAlteregos(w) {
  const list=allImages(w);
  $("[data-phase-alteregos]").innerHTML=list.length?list.map((x,i)=>`
    <button class="rec-era" type="button" data-era="${i}">
      <img src="${esc(x.image)}" alt="" loading="lazy">
      <span><b>${esc(x.name || w.name)}</b><small>${esc(x.from || "SIN FECHA")} — ${esc(x.to==null?"ACTUALIDAD":x.to)}</small></span>
      ${i===currentImageIndex(list)?'<em>ACTUAL</em>':""}
    </button>`).join(""):`<p class="rec-empty">No hay alteregos o renders históricos registrados.</p>`;
  bindImageFallback($("[data-phase-alteregos]"));
}

function reignMatches(reign) {
  const start=stamp(reign.startDate), end=reign.endDate?stamp(reign.endDate):Infinity;
  const title=norm(reign.titleName);
  const names=championNames(reign).map(canonical).filter(Boolean);
  return events.flatMap(event=>event.matches.map((m,index)=>({event,m,index}))).filter(({event,m})=>{
    const d=stamp(event.date);
    return d && d>=start && d<=end && norm(m.championship)===title &&
      (!names.length || sidesOf(m).flat().some(n=>names.includes(canonical(n))));
  }).sort((a,b)=>stamp(b.event.date)-stamp(a.event.date));
}

function renderReigns(w) {
  const list=reignMap.get(w.id)||[];
  $("[data-phase-titles]").innerHTML=list.length?`
    <div class="rec-reign-list">${list.map((r,i)=>`
      <button type="button" class="rec-reign" data-reign="${i}">
        <img src="${esc(r.image || FALLBACK)}" alt="" loading="lazy">
        <span><b>${esc(r.titleName)}</b><small>REINADO #${esc(r.reignNumber)} · ${esc(r.startDate || "SIN FECHA")}</small><small>${esc(championNames(r).join(" & "))}</small></span>
        <i>›</i>
      </button>`).join("")}</div>
    <div class="rec-reign-detail" data-reign-detail><p>Seleccioná un reinado para ver su historia completa.</p></div>`:
    `<p class="rec-empty">No hay reinados asociados a este luchador en los JSON de campeonatos.</p>`;
  bindImageFallback($("[data-phase-titles]"));
}

function showReign(r) {
  state.reign=r;
  const bouts=reignMatches(r);
  const title=championships.find(t=>t.id===r.titleId);
  const root=$("[data-reign-detail]");
  root.innerHTML=`
    <div class="rec-reign-hero">
      <img src="${esc(r.image || FALLBACK)}" alt="Render del reinado">
      <div><small>CHAMPIONSHIP REIGN · #${esc(r.reignNumber)}</small><h3>${esc(r.titleName)}</h3>
      <b>${esc(championNames(r).join(" & "))}</b>
      <p>${esc(dateLabel(r.startDate))} — ${esc(r.endDate?dateLabel(r.endDate):"ACTUALIDAD")}</p>
      ${r.description?`<p>${esc(r.description)}</p>`:""}
      ${r.notes?`<p>${esc(r.notes)}</p>`:""}</div>
    </div>
    <div class="rec-reign-metrics"><span><b>${bouts.length}</b><small>COMBATES TITULARES EN EL PERÍODO</small></span><span><b>${r.endDate?dateLabel(r.endDate):"VIGENTE"}</b><small>FINAL DEL REINADO</small></span></div>
    <h4>DEFENSAS Y COMBATES DEL REINADO</h4>
    ${bouts.length?bouts.map(({event,m,index})=>`<a class="rec-match" href="events.html?event=${encodeURIComponent(event.id)}&source=${encodeURIComponent(event.sourcePath)}&match=${index}">
      <span class="rec-match__date">${esc(dateLabel(event.date))}</span><b>${esc(event.name)}</b>
      <span>${esc(sidesOf(m).map(s=>s.map(wrestlerName).join(" & ")).join(" VS "))}</span>
      <small>${esc(m.type || "COMBATE")} · ${esc(m.match || "DEFENSA / COMBATE TITULAR")}</small>
    </a>`).join(""):`<p class="rec-empty">No se encontraron combates vinculados al campeonato dentro de las fechas de este reinado. Revisá que el nombre de championship en el evento coincida con el nombre del título.</p>`}
    ${r.event?`<a class="rec-event-link" href="events.html?event=${encodeURIComponent(r.event)}">EVENTO DE INICIO: ${esc(r.event)} ↗</a>`:""}
    ${title?.status?`<small class="rec-title-status">ESTADO DEL CAMPEONATO: ${esc(title.status)}</small>`:""}`;
  bindImageFallback(root);
}

function renderAchievements(w) {
  const reigns=reignMap.get(w.id)||[];
  const wins=(historyMap.get(w.id)||[]).filter(m=>m.results.get(w.id)==="win");
  $("[data-phase-achievements]").innerHTML=`
    <div class="rec-achievement-grid">
      <article><b>${reigns.length}</b><small>REINADOS REGISTRADOS</small></article>
      <article><b>${wins.length}</b><small>VICTORIAS REGISTRADAS</small></article>
      <article><b>${reigns.filter(r=>!r.endDate).length}</b><small>REINADOS VIGENTES</small></article>
    </div>
    <p class="rec-empty">Los logros adicionales aparecerán aquí cuando estén registrados en la base de datos.</p>`;
}

function renderPhase(phase) {
  state.phase=phase;
  $$(".rec-tab").forEach(b=>b.classList.toggle("is-active",b.dataset.phase===phase));
  $$("[data-phase-panel]").forEach(p=>p.hidden=p.dataset.phasePanel!==phase);
  if(state.current?.kind==="wrestler"){
    if(phase==="history") renderHistory(state.current);
    if(phase==="alteregos") renderAlteregos(state.current.source);
    if(phase==="titles") renderReigns(state.current.source);
    if(phase==="achievements") renderAchievements(state.current.source);
  } else if(phase==="history" && state.current) renderHistory(state.current);
}

function openRecord(index) {
  const r=state.filtered[index];
  if(!r) return;
  state.current=r; lastFocus=document.activeElement;
  detail.classList.add("is-open"); detail.setAttribute("aria-hidden","false");
  document.body.classList.add("rec-detail-open");
  $("[data-detail-scroll]").scrollTop=0;
  $("[data-profile-panel]").hidden=r.kind!=="wrestler";
  $("[data-generic-panel]").hidden=r.kind==="wrestler";
  if(r.kind==="wrestler") renderProfile(r);
  else {
    $("[data-profile-name]").textContent=r.name;
    $("[data-profile-kicker]").textContent=r.kind.toUpperCase();
    $("[data-profile-subtitle]").textContent=r.status || "";
    $("[data-profile-image]").src=r.image || FALLBACK;
    $("[data-profile-badge]").hidden=true;
    $("[data-generic-description]").textContent=r.kind==="team"
      ? `${r.members.map(x=>x.name).join(" · ")}`
      : r.kind==="player" ? `${(r.source.wrestlers||[]).map(x=>x.id).join(" · ")}` : `${r.reigns} reinados registrados`;
  }
  renderPhase("profile");
  window.setTimeout(()=>$("[data-detail-panel]").focus({preventScroll:true}),350);
}
function closeRecord() {
  detail.classList.remove("is-open"); detail.setAttribute("aria-hidden","true");
  document.body.classList.remove("rec-detail-open");
  state.current=null;
  if(lastFocus?.focus) lastFocus.focus();
}
function setTheme(theme) {
  document.documentElement.dataset.recordsTheme=theme;
  const light=theme==="light";
  $$("[data-theme-toggle]").forEach(b=>b.setAttribute("aria-label",light?"Cambiar a modo oscuro":"Cambiar a modo claro"));
  $$("[data-theme-icon]").forEach(x=>x.textContent=light?"☾":"☼");
  const meta=$("meta[name='theme-color']");
  if(meta) meta.content=light?"#f4f4f4":"#090909";
  try{localStorage.setItem("tw-records-theme",theme);}catch(_){}
}

root.addEventListener("click",e=>{
  const cat=e.target.closest("[data-category]");
  if(cat){
    state.category=cat.dataset.category; state.page=1;
    state.status=state.brand=state.type="all";
    $$("[data-category]").forEach(b=>b.classList.toggle("is-active",b===cat));
    $("[data-search]").value="";
    state.search="";
    renderFilters(); renderCatalog();
  }
  const filter=e.target.closest("[data-filter-key]");
  if(filter){
    state[filter.dataset.filterKey]=filter.dataset.filterValue;
    renderFilters(); renderCatalog();
  }
  const cardButton=e.target.closest("[data-card]");
  if(cardButton) openRecord(Number(cardButton.dataset.card));
  const tab=e.target.closest("[data-phase]");
  if(tab) renderPhase(tab.dataset.phase);
  const era=e.target.closest("[data-era]");
  if(era && state.current?.kind==="wrestler") renderImageStage(state.current.source,Number(era.dataset.era));
  const reign=e.target.closest("[data-reign]");
  if(reign && state.current?.kind==="wrestler") showReign((reignMap.get(state.current.id)||[])[Number(reign.dataset.reign)]);
});

detail.addEventListener("click",e=>{
  if(e.target.closest("[data-detail-close]")) closeRecord();
  if(e.target.closest("[data-image-prev]") && state.current?.kind==="wrestler") renderImageStage(state.current.source,state.imageIndex-1);
  if(e.target.closest("[data-image-next]") && state.current?.kind==="wrestler") renderImageStage(state.current.source,state.imageIndex+1);
  const dot=e.target.closest("[data-image-dot]");
  if(dot && state.current?.kind==="wrestler") renderImageStage(state.current.source,Number(dot.dataset.imageDot));
});

$("[data-search]").addEventListener("input",e=>{state.search=e.target.value;state.page=1;renderCatalog();});
$("[data-sort]").addEventListener("change",e=>{state.sort=e.target.value;renderCatalog();});
$("[data-prev]").addEventListener("click",()=>{state.page=Math.max(1,state.page-1);renderCatalog();});
$("[data-next]").addEventListener("click",()=>{state.page++;renderCatalog();});
$$("[data-theme-toggle]").forEach(b=>b.addEventListener("click",()=>setTheme(document.documentElement.dataset.recordsTheme==="dark"?"light":"dark")));
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeRecord();});
document.addEventListener("gesturestart",e=>e.preventDefault(),{passive:false});
document.addEventListener("gesturechange",e=>e.preventDefault(),{passive:false});

async function init() {
  let theme="dark";
  try{theme=localStorage.getItem("tw-records-theme")||"dark";}catch(_){}
  setTheme(theme);
  await loadDatabase();
  buildHistory(); buildReigns(); buildRecords();
  renderFilters(); renderCatalog();
  $("[data-loading]").hidden=true;
}
init();
