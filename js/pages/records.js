
import { wrestlers } from "../luchadores.js";
import { teams } from "../equipos.js";
import { players } from "../../data/jugadores.js";

const $ = (s,p=document) => p.querySelector(s);
const $$ = (s,p=document) => [...p.querySelectorAll(s)];

const root = $("[data-records-root]");
const detail = $("[data-record-detail]");
if (!root || !detail) throw new Error("[Records] Falta estructura HTML.");

const FALLBACK = "images/renders/Vacante.webp";
const PAGE_SIZE = 15;
const MAX_PAGES = 1000;

const EVENT_SOURCES = [
  ["data/events/PLE.json","WWE","PLE"],
  ["data/events/lives.json","WWE","LIVE EVENT"],
  ["data/events/speciales.json","WWE","ESPECIAL"],
  ["data/events/takeovers.json","NXT","TAKEOVER"],
  ["data/weekly/raw.json","RAW","WEEKLY SHOW"],
  ["data/weekly/smackdown.json","SMACKDOWN","WEEKLY SHOW"],
  ["data/weekly/nxt.json","NXT","WEEKLY SHOW"],
  ["data/weekly/AAA.json","AAA","WEEKLY SHOW"],
  ["data/weekly/speed.json","SPEED","WEEKLY SHOW"],
  ["data/outsiders/AEW.json","AEW","EVENT"],
  ["data/outsiders/TNA.json","TNA","EVENT"]
];

const TITLE_FILES = [
  "data/campeonatos/NXT-championship.json",
  "data/campeonatos/USA-championship.json",
  "data/campeonatos/World-tag-championship.json",
  "data/campeonatos/intercontinental.json",
  "data/campeonatos/undisputed-wwe.json",
  "data/campeonatos/world-heavyweight.json"
];

const norm = v => String(v ?? "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g,"").toLowerCase()
  .replace(/[^a-z0-9]/g,"");

const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));

function dateValue(value) {
  if (!value) return 0;
  const raw = String(value).trim();
  let d,m,y;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw))
    [d,m,y] = raw.split("/").map(Number);
  else if (/^\d{4}-\d{2}-\d{2}$/.test(raw))
    [y,m,d] = raw.split("-").map(Number);
  else {
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? 0 : date.getTime();
  }

  const date = new Date(Date.UTC(y,m-1,d));
  return date.getUTCFullYear()===y &&
    date.getUTCMonth()===m-1 &&
    date.getUTCDate()===d ? date.getTime() : 0;
}

function dateLabel(value) {
  const time = dateValue(value);
  return time
    ? new Intl.DateTimeFormat("es-AR",{
        day:"2-digit",month:"2-digit",year:"numeric",timeZone:"UTC"
      }).format(time)
    : "FECHA PENDIENTE";
}

const state = {
  category:"wrestlers",search:"",status:"all",brand:"all",type:"all",
  sort:"name",page:1,filtered:[],current:null,imageIndex:0,phase:"profile"
};

const records = {wrestlers:[],players:[],teams:[],championships:[]};
let events = [];
let titles = [];
let historyMap = new Map();
let reignMap = new Map();
let lastFocus = null;

async function json(path) {
  try {
    const response = await fetch(path,{headers:{Accept:"application/json"}});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.warn("[Records]",path,error);
    return null;
  }
}

function eventList(data,source) {
  if (!data || typeof data !== "object") return [];

  if (data.shows && typeof data.shows === "object")
    return Object.entries(data.shows).map(([id,x])=>({...x,id:x.id||id}));

  if (Array.isArray(data.events))
    return data.events.map((x,i)=>({...x,id:x.id||`${source.path}-${i}`}));

  if (Array.isArray(data))
    return data.map((x,i)=>({...x,id:x.id||`${source.path}-${i}`}));

  return Object.entries(data)
    .filter(([key,x])=>!["year","season","metadata","config"].includes(key) &&
      x && typeof x === "object" && !Array.isArray(x))
    .map(([id,x])=>({...x,id:x.id||id}));
}

async function loadDatabase() {
  const [loaded,titleData] = await Promise.all([
    Promise.all(EVENT_SOURCES.map(async ([path,brand,type])=>{
      const data = await json(path);
      return eventList(data,{path}).map(item=>({
        ...item,
        id:String(item.id||""),
        name:item.name||item.title||item.id||"EVENTO",
        date:item.date||item.startDate||"",
        brand:item.brand||item.promotion||brand,
        type:item.type||type,
        source:path,
        matches:Array.isArray(item.matches)?item.matches:[]
      }));
    })),
    Promise.all(TITLE_FILES.map(json))
  ]);

  const unique = new Map();
  loaded.flat().forEach(e=>{
    if(e.id) unique.set(`${e.source}:${e.id}`,e);
  });

  events = [...unique.values()].sort((a,b)=>dateValue(b.date)-dateValue(a.date));

  titles = titleData.filter(x=>x && typeof x==="object").map(x=>({
    ...x,
    reigns:Array.isArray(x.reigns)?x.reigns:[],
    timeline:Array.isArray(x.timeline)?x.timeline:[]
  }));

  console.info("[Records]",events.length,"eventos,",events.reduce((n,e)=>n+e.matches.length,0),"combates.");
}

/* Resolución de nombres y alias */

const wrestlerMap = new Map();
const aliasMap = new Map();

wrestlers.forEach(w=>{
  if(!w?.id) return;
  wrestlerMap.set(norm(w.id),w);

  [
    w.id,w.name,w.nickname,
    ...(w.timeline||[]).map(x=>x.name),
    ...(w.alteregos||[]).map(x=>x.name)
  ].filter(Boolean).forEach(alias=>{
    const key=norm(alias);
    if(key && !aliasMap.has(key)) aliasMap.set(key,w.id);
  });
});

function getWrestler(value) {
  if(value && typeof value==="object")
    value=value.id??value.name??value.wrestler??value.wrestlerId??value.player;

  const key=norm(value);
  return wrestlerMap.get(key) || wrestlerMap.get(norm(aliasMap.get(key))) || null;
}

const canonical = value => getWrestler(value)?.id || null;
const wrestlerName = value => getWrestler(value)?.name || String(value||"—");

function imagesOf(w) {
  if(!w) return [];
  const all=[
    ...(w.timeline||[]).map(x=>({...x})),
    ...(w.alteregos||[]).map(x=>({...x}))
  ];
  const seen=new Set();

  return all.filter(x=>x.image).sort((a,b)=>dateValue(a.from)-dateValue(b.from))
    .filter(x=>{
      const key=[x.name,x.from,x.to,x.image].join("|");
      if(seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function currentImageIndex(list) {
  if(!list.length) return 0;
  const now=Date.now();
  let index=list.findIndex(x=>
    (!x.from || dateValue(x.from)<=now) &&
    (x.to===null || !x.to || dateValue(x.to)>=now)
  );
  return index>=0?index:list.length-1;
}

function renderOf(w) {
  const list=imagesOf(w);
  return list[currentImageIndex(list)]?.image || FALLBACK;
}

/* Participantes y lados */

function participant(value) {
  if(value==null) return null;
  if(typeof value==="string" || typeof value==="number") return String(value);
  return value.id??value.name??value.wrestler??value.wrestlerId??value.player??null;
}

function sideOf(value) {
  return Array.isArray(value)?value.map(participant).filter(Boolean):[];
}

function sidesOf(match) {
  const keys=Object.keys(match||{})
    .filter(k=>/^side[A-Z]$/i.test(k)&&Array.isArray(match[k]))
    .sort((a,b)=>a.localeCompare(b));

  if(keys.length) return keys.map(k=>sideOf(match[k])).filter(x=>x.length);

  if(Array.isArray(match?.sides))
    return match.sides.map(x=>sideOf(
      Array.isArray(x)?x:x.members||x.participants||x.wrestlers||[]
    )).filter(x=>x.length);

  if(Array.isArray(match?.team1)||Array.isArray(match?.team2))
    return [sideOf(match.team1||[]),sideOf(match.team2||[])].filter(x=>x.length);

  if(Array.isArray(match?.participants)) {
    const grouped=match.participants.some(x=>x && typeof x==="object" &&
      (x.side!=null || x.teamId!=null));

    if(grouped) {
      const groups=new Map();
      match.participants.forEach(x=>{
        const key=String(x.side??x.teamId);
        if(!groups.has(key)) groups.set(key,[]);
        groups.get(key).push(participant(x));
      });
      return [...groups.values()].map(x=>x.filter(Boolean)).filter(x=>x.length);
    }

    return match.participants.map(x=>{
      const p=participant(x);
      return p?[p]:[];
    }).filter(x=>x.length);
  }

  if(Array.isArray(match?.wrestlers))
    return match.wrestlers.map(x=>{
      const p=participant(x);
      return p?[p]:[];
    }).filter(x=>x.length);

  return [];
}

/* Resultados: scores tienen prioridad sobre winner */

function resultsOf(match,sides) {
  const results=new Map();
  if(!sides.length) return results;

  const parseScores=value=>{
    if(!Array.isArray(value)||value.length!==sides.length) return null;
    const scores=value.map(Number);
    return scores.every(Number.isFinite)?scores:null;
  };

  const scores=parseScores(match.scores)||parseScores(match.sideScores);

  if(scores) {
    const max=Math.max(...scores);
    const ties=scores.filter(x=>x===max).length;

    sides.forEach((side,index)=>{
      const result=scores[index]===max?(ties>1?"draw":"win"):"loss";
      side.forEach(name=>{
        const id=canonical(name);
        if(id) results.set(id,result);
      });
    });
    return results;
  }

  if(match.winner!=null && match.winner!=="") {
    const winners=new Set((Array.isArray(match.winner)?match.winner:[match.winner])
      .map(canonical).filter(Boolean));

    sides.flat().forEach(name=>{
      const id=canonical(name);
      if(id) results.set(id,winners.has(id)?"win":"loss");
    });
  }

  return results;
}

function buildHistory() {
  historyMap=new Map();

  events.forEach(event=>{
    event.matches.forEach((match,index)=>{
      const sides=sidesOf(match);
      const ids=[...new Set(sides.flat().map(canonical).filter(Boolean))];
      if(!ids.length) return;

      const item={
        eventId:event.id,eventName:event.name,eventDate:event.date,
        eventSource:event.source,index,brand:event.brand,
        type:match.type||"MATCH",
        stipulation:match.match||match.stipulation||"",
        championship:match.championship||"",
        position:match.position||"",
        sides:sides.map(side=>side.map(canonical).filter(Boolean)),
        ids,results:resultsOf(match,sides),raw:match
      };

      ids.forEach(id=>{
        if(!historyMap.has(id)) historyMap.set(id,[]);
        historyMap.get(id).push(item);
      });
    });
  });

  historyMap.forEach(list=>list.sort((a,b)=>dateValue(b.eventDate)-dateValue(a.eventDate)));
}

/* Campeonatos: activos exclusivamente con endDate === null */

function championNames(reign) {
  const value=reign.champion??reign.champions??reign.wrestlers??"";
  return Array.isArray(value)
    ? value.map(participant).filter(Boolean)
    : String(value).split(/\s*&\s*|\s*,\s*|\s*\+\s*/)
      .map(x=>x.trim()).filter(Boolean);
}

function buildReigns() {
  reignMap=new Map();

  titles.forEach(title=>{
    title.reigns.forEach(reign=>{
      championNames(reign).forEach(name=>{
        const id=canonical(name);
        if(!id) return;

        if(!reignMap.has(id)) reignMap.set(id,[]);
        reignMap.get(id).push({
          ...reign,titleId:title.id,titleName:title.name||title.id,
          titleImage:reign.image||""
        });
      });
    });
  });

  reignMap.forEach(list=>list.sort((a,b)=>dateValue(b.startDate)-dateValue(a.startDate)));
}

function buildRecords() {
  records.wrestlers=wrestlers.map(w=>{
    const history=historyMap.get(w.id)||[];
    return {
      kind:"wrestler",id:w.id,name:w.name||w.id,
      image:renderOf(w),status:w.brand==="Alumni"?"ALUMNI":"ROSTER",
      brand:w.brand||"",type:"SUPERSTAR",source:w,history,
      stats:statsFor(history,w.id)
    };
  });

  records.players=players.map(p=>{
    const linked=(p.wrestlers||[]).map(x=>({...x,wrestler:getWrestler(x.id)}))
      .filter(x=>x.wrestler);

    const history=uniqueHistory(linked.flatMap(link=>
      (historyMap.get(link.wrestler.id)||[])
        .filter(m=>between(m.eventDate,link.from,link.to))
        .map(m=>({...m,recordResult:m.results.get(link.wrestler.id)||null}))
    ));

    const active=[...linked].reverse().find(x=>x.to===null);
    const imageW=active?.wrestler||linked.at(-1)?.wrestler;

    return {
      kind:"player",id:p.id,name:p.name||p.id,
      image:renderOf(imageW),status:p.status||"",brand:"",
      type:"PLAYER",source:p,linked,history,
      stats:statsFor(history,p.id)
    };
  });

  records.teams=teams.map(team=>{
    const ids=(team.id||[]).map(canonical).filter(Boolean);
    const members=ids.map(id=>wrestlerMap.get(norm(id))).filter(Boolean);

    const history=uniqueHistory(members.flatMap(member=>
      (historyMap.get(member.id)||[]).filter(match=>{
        const era=(team.timeline||[]).find(x=>between(match.eventDate,x.from,x.to));
        const active=(era?.members||ids.map(id=>({id,from:"",to:null})))
          .filter(x=>between(match.eventDate,x.from,x.to))
          .map(x=>canonical(x.id)).filter(Boolean);

        const side=match.sides.find(s=>
          s.length===active.length && active.every(id=>s.includes(id))
        );
        return Boolean(side);
      }).map(match=>{
        const era=(team.timeline||[]).find(x=>between(match.eventDate,x.from,x.to));
        const active=(era?.members||ids.map(id=>({id,from:"",to:null})))
          .filter(x=>between(match.eventDate,x.from,x.to))
          .map(x=>canonical(x.id)).filter(Boolean);
        const side=match.sides.find(s=>s.length===active.length&&active.every(id=>s.includes(id)));
        const result=side?.length?match.results.get(side[0]):null;
        return {...match,recordResult:result};
      })
    ));

    return {
      kind:"team",id:team.name,name:team.name,
      image:team.image||renderOf(members[0]),
      status:team.status||"",brand:"",type:team.type||"TEAM",
      source:team,members,history,stats:statsFor(history,team.name)
    };
  });

  const holders=new Map();
  titles.forEach(title=>title.reigns.filter(r=>r.endDate===null).forEach(reign=>{
    championNames(reign).forEach(name=>{
      const w=getWrestler(name);
      if(!w) return;
      if(!holders.has(w.id)) holders.set(w.id,{
        kind:"champion",id:w.id,name:w.name,image:renderOf(w),
        status:"CHAMPION",brand:w.brand||"",type:"CURRENT CHAMPION",
        titles:[],source:w,history:historyMap.get(w.id)||[],
        stats:statsFor(historyMap.get(w.id)||[],w.id)
      });
      holders.get(w.id).titles.push({
        name:title.name||title.id,
        startDate:reign.startDate,
        reignNumber:reign.reignNumber,
        image:reign.image
      });
    });
  }));
  records.championships=[...holders.values()];
}

function between(date,from,to) {
  const value=dateValue(date);
  if(!value) return false;
  return (!from||value>=dateValue(from)) &&
    (to===null||!to||value<=dateValue(to));
}

function uniqueHistory(list) {
  const map=new Map();
  list.forEach(x=>{
    if(x) map.set(`${x.eventSource}:${x.eventId}:${x.index}`,x);
  });
  return [...map.values()].sort((a,b)=>dateValue(b.eventDate)-dateValue(a.eventDate));
}

function statsFor(list,id) {
  const stats={matches:list.length,wins:0,losses:0,draws:0,titleMatches:0};
  list.forEach(m=>{
    const result=m.results?.get(id)??m.recordResult??null;
    if(result==="win") stats.wins++;
    if(result==="loss") stats.losses++;
    if(result==="draw") stats.draws++;
    if(m.championship) stats.titleMatches++;
  });
  const total=stats.wins+stats.losses+stats.draws;
  stats.rate=total?Math.round(stats.wins/total*100):0;
  return stats;
}

/* Catálogo */

function listForCategory() { return records[state.category]||[]; }

function filterRecords() {
  const q=norm(state.search);
  return listForCategory().filter(r=>{
    const text=norm([
      r.name,r.id,r.status,r.brand,r.type,
      ...(r.members||[]).map(x=>x.name),
      ...(r.linked||[]).map(x=>x.wrestler?.name),
      ...(r.titles||[]).map(x=>x.name)
    ].join(" "));

    return (!q||text.includes(q)) &&
      (state.status==="all"||r.status===state.status) &&
      (state.brand==="all"||r.brand===state.brand) &&
      (state.type==="all"||norm(r.type)===norm(state.type));
  }).sort((a,b)=>{
    if(state.sort==="name") return a.name.localeCompare(b.name,"es");
    return Number(b.stats?.[state.sort]||0)-Number(a.stats?.[state.sort]||0);
  });
}

function card(r,index) {
  const subtitle=r.kind==="wrestler"
    ? `${r.brand||"—"} · ${r.stats.matches} COMBATES`
    : r.kind==="player"
      ? `${r.source.country||""} · ${r.linked.length} PERSONAJES`
      : r.kind==="team"
        ? `${String(r.type).toUpperCase()} · ${r.members.length} MIEMBROS`
        : `${r.titles.length} CAMPEONATOS`;

  return `
    <button class="rec-card" type="button" data-card="${index}">
      <span class="rec-card__image">
        <img src="${esc(r.image||FALLBACK)}" alt="${esc(r.name)}" loading="lazy">
        <i>↗</i><small>${esc(r.kind.toUpperCase())}</small>
      </span>
      <span class="rec-card__foot">
        <b>${esc(r.name)}</b><small>${esc(subtitle)}</small>
      </span>
    </button>`;
}

function renderFilters() {
  const list=listForCategory();
  ["status","brand","type"].forEach(key=>{
    const box=$(`[data-filter="${key}"]`);
    const values=[...new Set(list.map(x=>x[key]).filter(Boolean))].sort();
    box.hidden=!values.length;
    box.innerHTML=["all",...values].map(v=>`
      <button type="button" data-filter-key="${key}"
        data-filter-value="${esc(v)}"
        class="${state[key]===v?"is-active":""}">
        ${v==="all"?"ALL":esc(v)}
      </button>`).join("");
  });
  $("[data-sort]").value=state.sort;
}

function renderCatalog() {
  const list=filterRecords();
  state.filtered=list;

  const pages=Math.max(1,Math.min(MAX_PAGES,Math.ceil(list.length/24)));
  state.page=Math.max(1,Math.min(state.page,pages));

  const start=(state.page-1)*24;
  const grid=$("[data-record-grid]");
  grid.innerHTML=list.slice(start,start+24)
    .map((r,i)=>card(r,start+i)).join("");

  $("[data-record-count]").textContent=list.length;
  $("[data-category-heading]").textContent=({
    wrestlers:"SUPERSTARS",players:"PLAYERS",teams:"TEAMS",championships:"CHAMPIONS"
  })[state.category];

  $("[data-record-empty]").hidden=list.length>0;
  $("[data-record-page]").textContent=`${state.page} / ${pages}`;
  $("[data-prev]").disabled=state.page===1;
  $("[data-next]").disabled=state.page===pages;
  $("[data-record-pagination]").hidden=list.length<=24;

  grid.querySelectorAll("img").forEach(img=>img.addEventListener("error",()=>{
    img.onerror=null;img.src=FALLBACK;
  },{once:true}));
}

/* Ficha */

function renderProfile(r) {
  const w=r.source;
  const list=imagesOf(w);
  state.imageIndex=currentImageIndex(list);

  $("[data-profile-name]").textContent=r.name;
  $("[data-profile-kicker]").textContent="SUPERSTAR";
  $("[data-profile-subtitle]").textContent=[w.nickname,w.stable].filter(Boolean).join(" · ");
  $("[data-profile-status]").textContent=r.status;
  $("[data-profile-brand]").textContent=w.brand||"—";
  $("[data-profile-finisher]").textContent=w.finisher||"—";

  $("[data-profile-stats]").innerHTML=[
    ["MATCHES",r.stats.matches],["W",r.stats.wins],["L",r.stats.losses],
    ["D",r.stats.draws],["WIN %",`${r.stats.rate}%`],["TITLES",r.stats.titleMatches]
  ].map(([k,v])=>`<article><small>${k}</small><strong>${v}</strong></article>`).join("");

  const attrs=w.attributes||{};
  $("[data-profile-attributes]").innerHTML=["power","charisma","micro"].map(k=>{
    const value=Math.max(0,Math.min(100,Number(attrs[k]||0)));
    return `<div><span>${k.toUpperCase()}</span><b>${value}</b>
      <i><em style="width:${value}%"></em></i></div>`;
  }).join("");

  renderImage(w,state.imageIndex,false);
}

function renderImage(w,index,animate=true) {
  const list=imagesOf(w);
  if(!list.length) list.push({name:w.name,image:FALLBACK,from:"",to:null});

  state.imageIndex=Math.max(0,Math.min(index,list.length-1));
  const item=list[state.imageIndex];
  const frame=$("[data-image-frame]");
  const img=$("[data-profile-image]");

  const update=()=>{
    img.onerror=()=>{img.onerror=null;img.src=FALLBACK;};
    img.src=item.image||FALLBACK;
    img.alt=item.name||w.name;
    $("[data-image-name]").textContent=item.name||w.name;
    $("[data-image-period]").textContent=`${item.from||"—"} / ${item.to===null?"ACTUAL":item.to||"—"}`;
    $("[data-image-count]").textContent=`${state.imageIndex+1} / ${list.length}`;
    $("[data-profile-badge]").hidden=item.to!==null;
    frame.classList.remove("is-changing");
    $$("[data-image-dot]").forEach((x,i)=>x.classList.toggle("is-active",i===state.imageIndex));
  };

  if(animate){
    frame.classList.add("is-changing");
    setTimeout(update,100);
  } else update();

  $("[data-image-prev]").disabled=state.imageIndex===0;
  $("[data-image-next]").disabled=state.imageIndex===list.length-1;

  $("[data-image-dots]").innerHTML=list.map((x,i)=>`
    <button type="button" data-image-dot="${i}"
      class="${i===state.imageIndex?"is-active":""}"
      aria-label="Imagen ${i+1}"></button>`).join("");
}

function renderGeneric(r) {
  const w=r.source;
  $("[data-generic-kicker]").textContent=r.kind.toUpperCase();
  $("[data-generic-name]").textContent=r.name;
  $("[data-generic-subtitle]").textContent=r.status||r.type||"";

  let description="";
  let stats=[];

  if(r.kind==="player"){
    description=r.linked.map(x=>`
      <div class="rec-linked-item"><b>${esc(x.wrestler.name)}</b>
      <small>${esc(x.from||"—")} / ${esc(x.to===null?"ACTUAL":x.to||"—")}</small></div>`).join("");
    stats=[["PERSONAJES",r.linked.length],["COMBATES",r.history.length],["VICTORIAS",r.stats.wins]];
  } else if(r.kind==="team"){
    description=r.members.map(x=>`
      <div class="rec-linked-item"><b>${esc(x.name)}</b><small>${esc(x.brand||"—")}</small></div>`).join("");
    stats=[["MIEMBROS",r.members.length],["COMBATES",r.history.length],["VICTORIAS",r.stats.wins]];
  } else {
    description=r.titles.map(x=>`
      <div class="rec-linked-item"><b>${esc(x.name)}</b>
      <small>${esc(dateLabel(x.startDate))} · #${esc(x.reignNumber||"—")}</small></div>`).join("");
    stats=[["TÍTULOS",r.titles.length],["COMBATES",r.history.length],["MARCA",r.brand||"—"]];
  }

  $("[data-generic-description]").innerHTML=description||'<p class="rec-empty">SIN INFORMACIÓN.</p>';
  $("[data-generic-stats]").innerHTML=stats.map(([k,v])=>
    `<article><small>${esc(k)}</small><b>${esc(v)}</b></article>`).join("");

  const img=$("[data-profile-image]");
  img.src=r.image||FALLBACK;
  img.onerror=()=>{img.onerror=null;img.src=FALLBACK;};
  img.alt=r.name;
  $("[data-profile-badge]").hidden=true;
  $("[data-image-name]").textContent=r.name;
  $("[data-image-period]").textContent=r.kind.toUpperCase();
  $("[data-image-count]").textContent="—";
  $("[data-image-prev]").hidden=true;
  $("[data-image-next]").hidden=true;
  $("[data-image-dots]").innerHTML="";
}

/* Historial: 15 luchas por página, hasta 1000 páginas */

function resultOf(match,id) {
  return match.results?.get(id)??match.recordResult??"unknown";
}

function eventURL(match) {
  const params=new URLSearchParams({
    event:match.eventId,
    source:match.eventSource,
    match:String(match.index)
  });
  return `events.html?${params.toString()}`;
}

function historyCard(match,id) {
  const result=resultOf(match,id);
  const label=result==="win"?"WIN":result==="loss"?"LOSS":result==="draw"?"DRAW":"—";
  const sides=match.sides.map(side=>side.map(wrestlerName).join(" / "));
  const rivals=sides.filter(side=>!side.split(" / ").some(name=>
    norm(name)===norm(wrestlerName(id))
  ));

  const rivalText=sides.join("  VS  ");
  return `
    <a class="rec-history-card result-${result}" href="${esc(eventURL(match))}">
      <span class="rec-history-top">
        <b>${esc(match.eventName)}</b>
        <time>${esc(dateLabel(match.eventDate))}</time>
      </span>
      <small class="rec-history-type">${esc(match.brand||"EVENT")} · ${esc(match.type)}
        ${match.stipulation?" · "+esc(match.stipulation):""}</small>
      <span class="rec-history-rival">
        <small>RIVAL / COMBATE</small>
        <b>${esc(rivalText||"PARTICIPANTES NO DISPONIBLES")}</b>
      </span>
      <strong class="rec-history-result">${label}</strong>
    </a>`;
}

function renderHistory(r) {
  const list=r.history||[];
  const pages=Math.max(1,Math.min(MAX_PAGES,Math.ceil(list.length/PAGE_SIZE)));
  const page=Math.max(1,Math.min(state.historyPage||1,pages));
  state.historyPage=page;

  const start=(page-1)*PAGE_SIZE;
  const slice=list.slice(start,start+PAGE_SIZE);

  $("[data-phase-history]").innerHTML=`
    <div class="rec-history-head">
      <label class="rec-history-search">
        <span>⌕</span>
        <input type="search" data-history-search placeholder="SEARCH MATCH HISTORY..." value="${esc(state.historySearch||"")}">
      </label>
      <div class="rec-history-parts">
        <button type="button" data-history-prev ${page===1?"disabled":""}>‹</button>
        <strong>PART ${page}</strong>
        <button type="button" data-history-next ${page===pages?"disabled":""}>›</button>
      </div>
      <small>${list.length} COMBATES · ${PAGE_SIZE} POR PARTE</small>
    </div>
    <div class="rec-history-grid">
      ${slice.length?slice.map(m=>historyCard(m,r.id)).join(""):'<p class="rec-empty">NO HAY COMBATES REGISTRADOS.</p>'}
    </div>
    <nav class="rec-history-pagination">
      <button type="button" data-history-prev ${page===1?"disabled":""}>ANTERIOR</button>
      <span>PART ${page} / ${pages}</span>
      <button type="button" data-history-next ${page===pages?"disabled":""}>SIGUIENTE</button>
    </nav>`;

  const input=$("[data-history-search]");
  input.addEventListener("input",()=>{
    state.historySearch=input.value;
    const q=norm(input.value);
    const filtered=list.filter(m=>norm([
      m.eventName,m.brand,m.type,m.stipulation,
      ...m.sides.flat().map(wrestlerName)
    ].join(" ")).includes(q));

    const cards=$("[data-phase-history] .rec-history-grid");
    cards.innerHTML=filtered.slice(0,PAGE_SIZE)
      .map(m=>historyCard(m,r.id)).join("") ||
      '<p class="rec-empty">NO HAY RESULTADOS.</p>';
  });
}

function renderAlteregos(r) {
  const list=imagesOf(r.source);
  $("[data-phase-alteregos]").innerHTML=list.length?list.map((x,i)=>`
    <button class="rec-era" type="button" data-era="${i}">
      <img src="${esc(x.image||FALLBACK)}" alt="">
      <span><b>${esc(x.name||r.name)}</b>
      <small>${esc(x.from||"—")} / ${esc(x.to===null?"ACTUAL":x.to||"—")}</small></span>
    </button>`).join(""):'<p class="rec-empty">SIN CRONOLOGÍA.</p>';
}

function renderTitles(r) {
  const list=reignMap.get(r.id)||[];
  $("[data-phase-titles]").innerHTML=list.length?`
    <div class="rec-reign-list">${list.map((x,i)=>`
      <button class="rec-reign" type="button" data-reign="${i}">
        <img src="${esc(x.image||FALLBACK)}" alt="">
        <span><b>${esc(x.titleName)}</b>
        <small>REINADO #${esc(x.reignNumber||"—")}</small>
        <small>${esc(dateLabel(x.startDate))} — ${x.endDate===null?"ACTUAL":esc(dateLabel(x.endDate))}</small></span>
      </button>`).join("")}</div>
    <div class="rec-reign-detail" data-reign-detail>SELECCIONÁ UN REINADO.</div>`
    :'<p class="rec-empty">SIN REINADOS REGISTRADOS.</p>';
}

function showReign(reign) {
  const target=$("[data-reign-detail]");
  if(!target) return;

  const event=events.find(e=>e.id===reign.event);
  const eventLink=event
    ? `events.html?${new URLSearchParams({event:event.id,source:event.source,match:"0"})}`
    : "";

  target.innerHTML=`
    <div class="rec-reign-hero">
      <img src="${esc(reign.image||FALLBACK)}" alt="">
      <div><small>REIGN #${esc(reign.reignNumber||"—")}</small>
      <h3>${esc(reign.titleName)}</h3>
      <b>${esc(championNames(reign).join(" & "))}</b>
      <p>${esc(dateLabel(reign.startDate))} — ${reign.endDate===null?"ACTUAL":esc(dateLabel(reign.endDate))}</p>
      <p>${esc(reign.description||"")}</p><p>${esc(reign.notes||"")}</p>
      ${eventLink?`<a href="${esc(eventLink)}">VER EVENTO DE INICIO ↗</a>`:""}</div>
    </div>`;
}

function renderPhase(phase) {
  state.phase=phase;
  $$(".rec-tab").forEach(x=>x.classList.toggle("is-active",x.dataset.phase===phase));
  $$("[data-phase-panel]").forEach(x=>x.hidden=x.dataset.phasePanel!==phase);

  const r=state.current;
  if(!r) return;

  if(phase==="history") renderHistory(r);
  if(phase==="alteregos") {
    if(r.kind==="wrestler") renderAlteregos(r);
    else $("[data-phase-alteregos]").innerHTML='<p class="rec-empty">NO DISPONIBLE.</p>';
  }
  if(phase==="titles") {
    if(r.kind==="wrestler") renderTitles(r);
    else $("[data-phase-titles]").innerHTML='<p class="rec-empty">NO HAY REINADOS.</p>';
  }
  if(phase==="achievements") {
    const s=r.stats||{};
    $("[data-phase-achievements]").innerHTML=`
      <div class="rec-achievement-grid">
        <article><b>${s.matches||0}</b><small>COMBATES</small></article>
        <article><b>${s.wins||0}</b><small>VICTORIAS</small></article>
        <article><b>${s.rate||0}%</b><small>WIN RATE</small></article>
      </div>`;
  }
}

function openRecord(index) {
  const r=state.filtered[index];
  if(!r) return;

  state.current=r;
  state.historyPage=1;
  state.historySearch="";
  lastFocus=document.activeElement;

  detail.classList.add("is-open");
  detail.setAttribute("aria-hidden","false");
  document.body.classList.add("rec-detail-open");

  $("[data-detail-scroll]").scrollTop=0;

  const isWrestler=r.kind==="wrestler";
  $$("[data-profile-panel]").forEach(x=>x.hidden=!isWrestler);
  $("[data-generic-panel]").hidden=isWrestler;
  $("[data-image-prev]").hidden=!isWrestler;
  $("[data-image-next]").hidden=!isWrestler;

  if(isWrestler) renderProfile(r);
  else renderGeneric(r);

  renderPhase("profile");
}

function closeRecord() {
  if(!detail.classList.contains("is-open")) return;
  detail.classList.remove("is-open");
  detail.setAttribute("aria-hidden","true");
  document.body.classList.remove("rec-detail-open");
  state.current=null;
  lastFocus?.focus?.();
}

function setTheme(theme) {
  const value=theme==="light"?"light":"dark";
  document.documentElement.dataset.recordsTheme=value;
  try {localStorage.setItem("tw-records-theme",value);} catch(_){}
  $$("[data-theme-icon]").forEach(x=>x.textContent=value==="light"?"☾":"☼");
}

/* Eventos del catálogo */

root.addEventListener("click",event=>{
  const category=event.target.closest("[data-category]");
  if(category) {
    state.category=category.dataset.category;
    state.page=1;state.status="all";state.brand="all";state.type="all";
    state.sort="name";state.search="";
    $$("[data-category]").forEach(x=>x.classList.toggle("is-active",x===category));
    $("[data-search]").value="";
    renderFilters();renderCatalog();return;
  }

  const filter=event.target.closest("[data-filter-key]");
  if(filter) {
    state[filter.dataset.filterKey]=filter.dataset.filterValue;
    state.page=1;renderFilters();renderCatalog();return;
  }

  const card=event.target.closest("[data-card]");
  if(card) openRecord(Number(card.dataset.card));
});

/* Eventos del panel: el listener está en detail, no en root */

detail.addEventListener("click",event=>{
  if(event.target.closest("[data-detail-close]")) {closeRecord();return;}

  const tab=event.target.closest("[data-phase]");
  if(tab) {renderPhase(tab.dataset.phase);return;}

  const era=event.target.closest("[data-era]");
  if(era && state.current?.kind==="wrestler") {
    renderImage(state.current.source,Number(era.dataset.era));return;
  }

  const reign=event.target.closest("[data-reign]");
  if(reign && state.current?.kind==="wrestler") {
    showReign((reignMap.get(state.current.id)||[])[Number(reign.dataset.reign)]);
    return;
  }

  if(event.target.closest("[data-image-prev]") && state.current?.kind==="wrestler") {
    renderImage(state.current.source,state.imageIndex-1);return;
  }
  if(event.target.closest("[data-image-next]") && state.current?.kind==="wrestler") {
    renderImage(state.current.source,state.imageIndex+1);return;
  }

  const dot=event.target.closest("[data-image-dot]");
  if(dot && state.current?.kind==="wrestler")
    renderImage(state.current.source,Number(dot.dataset.imageDot));

  if(event.target.closest("[data-history-prev]")) {
    state.historyPage=Math.max(1,(state.historyPage||1)-1);
    renderHistory(state.current);
  }
  if(event.target.closest("[data-history-next]")) {
    state.historyPage=Math.min(MAX_PAGES,(state.historyPage||1)+1);
    renderHistory(state.current);
  }
});

$("[data-search]").addEventListener("input",e=>{
  state.search=e.target.value;state.page=1;renderCatalog();
});

$("[data-search-clear]").addEventListener("click",()=>{
  state.search="";$("[data-search]").value="";state.page=1;
  renderCatalog();$("[data-search]").focus();
});

$("[data-sort]").addEventListener("change",e=>{
  state.sort=e.target.value;state.page=1;renderCatalog();
});

$("[data-prev]").addEventListener("click",()=>{
  state.page=Math.max(1,state.page-1);renderCatalog();
});
$("[data-next]").addEventListener("click",()=>{
  state.page++;renderCatalog();
});

$$("[data-theme-toggle]").forEach(button=>{
  button.addEventListener("click",()=>{
    const current=document.documentElement.dataset.recordsTheme||"dark";
    setTheme(current==="dark"?"light":"dark");
  });
});

document.addEventListener("keydown",e=>{
  if(e.key==="Escape") closeRecord();
  if(detail.classList.contains("is-open") && state.current?.kind==="wrestler") {
    if(e.key==="ArrowLeft") renderImage(state.current.source,state.imageIndex-1);
    if(e.key==="ArrowRight") renderImage(state.current.source,state.imageIndex+1);
  }
});

async function init() {
  try {
    let theme="dark";
    try {theme=localStorage.getItem("tw-records-theme")||"dark";} catch(_){}
    setTheme(theme);

    $("[data-record-grid]").innerHTML='<p class="rec-loading">CARGANDO ARCHIVO...</p>';

    await loadDatabase();
    buildHistory();
    buildReigns();
    buildRecords();

    $("[data-total-records]").textContent=
      records.wrestlers.length+records.players.length+
      records.teams.length+records.championships.length;

    $("[data-total-events]").textContent=events.length;
    $("[data-total-matches]").textContent=
      events.reduce((n,e)=>n+e.matches.length,0);

    const params=new URLSearchParams(location.search);
    const category=params.get("category");
    const id=params.get("id");

    if(["wrestlers","players"].includes(category)&&id) {
      state.category=category;
      $$("[data-category]").forEach(x=>
        x.classList.toggle("is-active",x.dataset.category===category)
      );
    }

    renderFilters();
    renderCatalog();

    if(id&&["wrestlers","players"].includes(category)) {
      const index=state.filtered.findIndex(x=>String(x.id)===String(id));
      if(index!==-1) openRecord(index);
    }
  } catch(error) {
    console.error("[Records]",error);
    $("[data-record-grid]").innerHTML=
      '<p class="rec-empty">ERROR AL CARGAR RECORDS. REVISÁ LA CONSOLA.</p>';
  }
}

init();
