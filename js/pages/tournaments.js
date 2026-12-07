
/* TRIVIAS WRESTLING — TOURNAMENT ENGINE */
import { wrestlers } from "../luchadores.js";
import { teams } from "../equipos.js";

const $ = (s,p=document) => p.querySelector(s);
const $$ = (s,p=document) => [...p.querySelectorAll(s)];
const root = $("[data-page='tournaments']");
if (!root) throw new Error("Tournament: página no encontrada.");

const grid = $("[data-tournament-grid]");
const detail = $("[data-tournament-detail]");
const detailPanel = $(".tw-tournament-detail-panel",detail);
const detailScroll = $("[data-detail-scroll]");

const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));

const norm = v => String(v ?? "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .toLowerCase().trim();

const list = v => Array.isArray(v) ? v : [];
const unique = v => [...new Set(v)];
const slug = v => norm(v).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

const state = {
  tournaments:[],
  events:new Map(),
  seasonImages:new Map(),
  brand:"all",
  formats:new Set(),
  years:new Set(),
  current:null,
  previousFocus:null,
  theme:"dark"
};

const TOURNAMENT_FILES = [
  {path:"data/torneos/torneosWWE.json",brand:"WWE"},
  {path:"data/torneos/torneosRaw.json",brand:"RAW"},
  {path:"data/torneos/torneosSmackdown.json",brand:"SMACKDOWN"},
  {path:"data/torneos/torneosNXT.json",brand:"NXT"},
  {path:"data/torneos/torneosSpeed.json",brand:"SPEED"},
  {path:"data/torneos/torneosAAA.json",brand:"AAA"}
];

const SOURCES = [
  ["data/weekly/raw.json","RAW"],
  ["data/weekly/smackdown.json","SMACKDOWN"],
  ["data/weekly/nxt.json","NXT"],
  ["data/weekly/speed.json","SPEED"],
  ["data/weekly/AAA.json","AAA"],
  ["data/events/PLE.json","WWE"],
  ["data/events/lives.json","WWE"],
  ["data/events/speciales.json","WWE"],
  ["data/events/takeovers.json","NXT"]
];

/* =========================================================
   LUCHADORES Y EQUIPOS
========================================================= */

const byWrestler = new Map();
const byWrestlerName = new Map();

wrestlers.forEach(w=>{
  byWrestler.set(String(w.id),w);
  [w.id,w.name].filter(Boolean).forEach(n=>{
    byWrestlerName.set(norm(n),w);
  });
});

function findWrestler(value) {
  return byWrestler.get(String(value)) ||
    byWrestlerName.get(norm(value)) || null;
}

function wrestlerName(value) {
  return findWrestler(value)?.name || String(value ?? "Participante");
}

function currentImage(w) {
  if (!w) return "";

  const timeline = list(w.timeline);
  const current = [...timeline].reverse().find(x=>x && x.to == null && x.image);
  if (current) return current.image;

  const previous = [...timeline].reverse().find(x=>x?.image);
  if (previous) return previous.image;

  const alteregos = list(w.alteregos);
  return [...alteregos].reverse().find(x=>x?.to == null && x.image)?.image ||
    [...alteregos].reverse().find(x=>x?.image)?.image || "";
}

function resolveParticipant(raw) {
  const ids = Array.isArray(raw) ? raw.map(String) : [String(raw ?? "")];
  const members = ids.map(findWrestler).filter(Boolean);
  const canonicalIds = members.length ? members.map(w=>String(w.id)) : ids;
  const sorted = [...canonicalIds].sort();

  const team = teams.find(t=>
    list(t.id).length === sorted.length &&
    [...t.id].map(String).sort().every((id,i)=>id===sorted[i])
  );

  const isTeam = ids.length > 1;
  const key = isTeam
    ? `team:${sorted.join("|")}`
    : `wrestler:${canonicalIds[0] || ids[0] || "unknown"}`;

  return {
    key,
    ids:canonicalIds,
    isTeam,
    name:team?.name || members.map(w=>w.name).join(" & ") || ids.join(" & ") || "Participante",
    image:team?.image || (members.length===1 ? currentImage(members[0]) : ""),
    members
  };
}

function participantFromSide(side) {
  return resolveParticipant(list(side));
}

/* =========================================================
   FECHAS Y FORMATOS
========================================================= */

function dateValue(value) {
  if (!value) return 0;
  const s = String(value);
  let d;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [day,month,year] = s.split("/").map(Number);
    d = new Date(Date.UTC(year,month-1,day));
  } else {
    d = new Date(s);
  }

  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

function dateLabel(value) {
  const time = dateValue(value);
  if (!time) return value || "FECHA PENDIENTE";

  return new Intl.DateTimeFormat("es-AR",{
    day:"2-digit",
    month:"long",
    year:"numeric",
    timeZone:"UTC"
  }).format(time).toUpperCase();
}

function formatLabel(format) {
  const key = norm(format);
  return ({
    league:"LEAGUE",
    bracket:"BRACKET",
    liguilla:"LIGUILLA",
    "play-in":"PLAY-IN",
    playin:"PLAY-IN"
  })[key] || String(format || "FORMATO").toUpperCase();
}

/* =========================================================
   LECTURA DE SHOWS Y EVENTOS
========================================================= */

function recordsFrom(data,path,brand) {
  if (!data || typeof data !== "object") return [];

  if (data.shows && typeof data.shows === "object") {
    return Object.entries(data.shows).map(([id,item])=>({
      ...item,
      id:item.id || id,
      brand:item.brand || brand
    }));
  }

  if (Array.isArray(data.events)) {
    return data.events.map((item,i)=>({
      ...item,
      id:item.id || `${slug(path)}-${i+1}`,
      brand:item.brand || brand
    }));
  }

  return Object.entries(data)
    .filter(([key,item])=>
      !["year","season","metadata","config"].includes(key) &&
      item && typeof item === "object" && !Array.isArray(item)
    )
    .map(([id,item])=>({
      ...item,
      id:item.id || id,
      brand:item.brand || brand
    }));
}

async function loadEvents() {
  const results = await Promise.all(SOURCES.map(async ([path,brand])=>{
    try {
      const response = await fetch(path,{cache:"no-cache"});
      if (!response.ok) throw new Error(`${path}: ${response.status}`);

      const data = await response.json();

      return recordsFrom(data,path,brand).map(event=>({
        ...event,
        id:String(event.id),
        name:event.name || event.title || event.id,
        date:event.date || "",
        brand:event.brand || brand,
        matches:list(event.matches),
        source:path
      }));
    } catch(error) {
      console.warn("[Tournament source]",error);
      return [];
    }
  }));

  state.events.clear();

  results.flat().forEach(event=>{
    if (state.events.has(event.id)) {
      console.warn(`[Tournament] ID de show duplicado: ${event.id}`);
    }
    state.events.set(event.id,event);
  });
}

function getEvent(id) {
  return state.events.get(String(id)) || null;
}

/* =========================================================
   LECTURA DE LOS SEIS JSON DE TORNEOS
========================================================= */

async function loadTournaments() {
  const files = await Promise.all(TOURNAMENT_FILES.map(async file=>{
    const response = await fetch(file.path,{cache:"no-cache"});
    if (!response.ok) {
      throw new Error(`No se pudo cargar ${file.path}: ${response.status}`);
    }

    const data = await response.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error(`JSON inválido: ${file.path}`);
    }

    return {...file,data};
  }));

  const tournaments = [];
  const ids = new Set();
  state.seasonImages.clear();

  files.forEach(({brand,data,path})=>{
    const seasons = data.seasonImages || data.temporadas || {};

    Object.entries(seasons).forEach(([year,value])=>{
      const image = typeof value === "string"
        ? value
        : value?.image || value?.logo || "";

      if (image) state.seasonImages.set(`${norm(brand)}:${year}`,image);
    });

    const source = data.torneos || data.tournaments || {};

    if (!source || typeof source !== "object" || Array.isArray(source)) {
      throw new Error(`Falta el objeto "torneos" en ${path}`);
    }

    Object.entries(source).forEach(([key,record])=>{
      if (!record || typeof record !== "object" || Array.isArray(record)) {
        throw new Error(`Registro inválido: ${key} (${path})`);
      }

      const id = String(record.id || key);
      if (ids.has(id)) throw new Error(`ID de torneo duplicado: ${id}`);
      ids.add(id);

      tournaments.push({
        ...record,
        id,
        brand:record.brand || brand
      });
    });
  });

  state.tournaments = tournaments;
}

/* =========================================================
   TORNEOS, FASES Y CONEXIONES
========================================================= */

function tournamentPhases(t) {
  return list(t.phases);
}

function getYear(t) {
  const direct = Number(t.year);
  if (direct > 1900) return direct;

  const dates = tournamentPhases(t).flatMap(phase=>
    list(phase.shows).map(show=>{
      const id = typeof show === "string" ? show : show?.id;
      return dateValue(getEvent(id)?.date);
    })
  ).filter(Boolean);

  return dates.length
    ? new Date(Math.max(...dates)).getUTCFullYear()
    : null;
}

function getFormatSet(t) {
  return unique(tournamentPhases(t).map(p=>norm(p.format)));
}

function phaseMatches(phase) {
  const result = [];

  list(phase.shows).forEach(show=>{
    const id = typeof show === "string" ? show : show?.id;
    const event = getEvent(id);
    if (!event) {
      console.warn(`[Tournament] No se encontró el show: ${id}`);
      return;
    }

    const selected = typeof show === "string"
      ? event.matches.map((_,i)=>i+1)
      : Array.isArray(show.matches)
        ? show.matches.map(Number)
        : event.matches.map((_,i)=>i+1);

    selected.forEach(number=>{
      if (!Number.isInteger(number) || number < 1) return;

      const match = event.matches[number-1];
      if (!match) {
        console.warn(`[Tournament] Combate ${number} inexistente en ${id}`);
        return;
      }

      result.push({
        event,
        match,
        index:number-1,
        number,
        phase
      });
    });
  });

  return result;
}

function allTournamentMatches(t) {
  const uniqueMatches = new Map();

  tournamentPhases(t).forEach(phase=>{
    phaseMatches(phase).forEach(item=>{
      const key = `${item.event.id}:${item.index}`;
      if (!uniqueMatches.has(key)) uniqueMatches.set(key,item);
    });
  });

  return [...uniqueMatches.values()];
}

function linkedEvents(t) {
  const ids = [];

  tournamentPhases(t).forEach(phase=>{
    list(phase.shows).forEach(show=>{
      const id = typeof show === "string" ? show : show?.id;
      if (id) ids.push(String(id));
    });
  });

  list(t.extraShows).forEach(show=>{
    const id = typeof show === "string" ? show : show?.id;
    if (id) ids.push(String(id));
  });

  return unique(ids).map(getEvent).filter(Boolean);
}

function extraMatches(t) {
  const selected = new Set();

  tournamentPhases(t).forEach(phase=>{
    phaseMatches(phase).forEach(item=>{
      selected.add(`${item.event.id}:${item.index}`);
    });
  });

  const extras = [];

  linkedEvents(t).forEach(event=>{
    event.matches.forEach((match,index)=>{
      if (!selected.has(`${event.id}:${index}`)) {
        extras.push({event,match,index});
      }
    });
  });

  return extras;
}

/* =========================================================
   RESULTADOS Y TABLA DE LIGA
========================================================= */

function matchSides(match) {
  return [
    participantFromSide(match.sideA),
    participantFromSide(match.sideB)
  ];
}

function matchOutcome(match) {
  const scores = list(match.scores);
  if (scores.length !== 2) return null;

  const a = Number(scores[0]);
  const b = Number(scores[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  return {
    a,b,
    winner:a>b ? 0 : b>a ? 1 : -1,
    difference:a-b
  };
}

function emptyStanding(participant) {
  return {
    ...participant,
    played:0,
    wins:0,
    draws:0,
    losses:0,
    scored:0,
    conceded:0,
    points:0
  };
}

function buildStandings(participants,matches) {
  const table = new Map();

  participants.forEach(raw=>{
    const p = resolveParticipant(raw);
    if (p.ids.length) table.set(p.key,emptyStanding(p));
  });

  matches.forEach(({match})=>{
    if (!list(match.sideA).length || !list(match.sideB).length) return;

    const [a,b] = matchSides(match);
    if (!a.ids.length || !b.ids.length || a.key===b.key) return;

    const result = matchOutcome(match);
    if (!result) return;

    if (!table.has(a.key)) table.set(a.key,emptyStanding(a));
    if (!table.has(b.key)) table.set(b.key,emptyStanding(b));

    const A = table.get(a.key);
    const B = table.get(b.key);

    A.played++;
    B.played++;
    A.scored += result.a;
    A.conceded += result.b;
    B.scored += result.b;
    B.conceded += result.a;

    if (result.winner===0) {
      A.wins++;
      B.losses++;
      A.points+=3;
    } else if (result.winner===1) {
      B.wins++;
      A.losses++;
      B.points+=3;
    } else {
      A.draws++;
      B.draws++;
      A.points++;
      B.points++;
    }
  });

  return [...table.values()].sort((a,b)=>
    b.points-a.points ||
    (b.scored-b.conceded)-(a.scored-a.conceded) ||
    b.scored-a.scored ||
    a.name.localeCompare(b.name,"es")
  );
}

/* =========================================================
   ENLACES Y TARJETAS DE COMBATES
========================================================= */

function eventURL(event,index) {
  const params = new URLSearchParams({
    event:event.id,
    source:event.source,
    match:String(index)
  });

  return `events.html?${params.toString()}`;
}

function matchLabel(match) {
  return match.match || match.type || "COMBATE";
}

function resultLabel(match) {
  const result = matchOutcome(match);
  if (!result) return match.winner
    ? `GANADOR: ${list(match.winner).join(" & ") || match.winner}`
    : "RESULTADO PENDIENTE";

  if (result.winner===-1) return `${result.a} — ${result.b} · EMPATE`;
  return `${result.a} — ${result.b}`;
}

function matchMarkup(item,extra=false) {
  const {event,match,index} = item;
  const [a,b] = matchSides(match);
  const result = matchOutcome(match);

  return `
    <a class="tw-match-row ${extra?"is-extra":""}"
       href="${esc(eventURL(event,index))}">
      <span class="tw-match-number">${String(index+1).padStart(2,"0")}</span>
      <span class="tw-match-main">
        <strong>${esc(a.name)} <i>VS</i> ${esc(b.name)}</strong>
        <small>${esc(event.name)} · ${esc(matchLabel(match))}</small>
      </span>
      <span class="tw-match-result ${result?"has-result":""}">
        ${esc(resultLabel(match))}
      </span>
      <span class="tw-match-arrow">↗</span>
    </a>`;
}

/* =========================================================
   CATÁLOGO E IMÁGENES POR TEMPORADA
========================================================= */

function tournamentFormats(t) {
  return getFormatSet(t);
}

function catalogImage(t) {
  const year = getYear(t);
  const brand = norm(t.brand || "WWE");

  return t.catalogImage ||
    state.seasonImages.get(`${brand}:${year}`) ||
    "";
}

function cardMarkup(t) {
  const phases = tournamentPhases(t);
  const events = linkedEvents(t);
  const matches = allTournamentMatches(t);
  const year = getYear(t) || "ARCHIVE";
  const formats = tournamentFormats(t);
  const brand = t.brand || "WWE";
  const image = catalogImage(t);

  const visual = image
    ? `<img src="${esc(image)}" alt="${esc(brand)} ${esc(year)}" loading="lazy">`
    : `<span class="tw-card-watermark">${esc(brand)}</span>`;

  return `
    <button class="tw-tournament-card"
  type="button" data-brand="${esc(norm(brand))}"
  data-open-tournament="${esc(t.id)}">
      <span class="tw-card-visual">
        ${visual}
        <span class="tw-card-overlay"></span>
        <span class="tw-card-brand">${esc(brand)}</span>
        <span class="tw-card-year">${esc(year)}</span>
        <span class="tw-card-format">
          ${formats.map(f=>esc(formatLabel(f))).join(" / ")}
        </span>
      </span>
      <span class="tw-card-footer">
        <span>
          <strong>${esc(t.name)}</strong>
          <small>${phases.length} FASES · ${events.length} SHOWS</small>
        </span>
        <span class="tw-card-arrow">›</span>
      </span>
      <span class="tw-card-metrics">
        <span><b>${matches.length}</b> COMBATES</span>
        <span><b>${list(t.draft).length}</b> PARTICIPANTES</span>
      </span>
    </button>`;
}

function filteredTournaments() {
  return state.tournaments.filter(t=>{
    const brand = norm(t.brand || "WWE");
    const formats = tournamentFormats(t);
    const year = String(getYear(t) || "");

    const brandOK = state.brand==="all" || brand===norm(state.brand);
    const formatOK = !state.formats.size ||
      [...state.formats].some(f=>formats.includes(f));
    const yearOK = !state.years.size || state.years.has(year);

    return brandOK && formatOK && yearOK;
  }).sort((a,b)=>{
    const latest = t=>Math.max(
      0,...linkedEvents(t).map(e=>dateValue(e.date))
    );
    return latest(b)-latest(a) ||
      String(a.name).localeCompare(String(b.name),"es");
  });
}

function renderCatalog() {
  const visible = filteredTournaments();

  grid.innerHTML = visible.map(cardMarkup).join("");
  $("[data-tournament-empty]").hidden = visible.length>0;
  grid.hidden = visible.length===0;

  $("[data-results-count]").textContent =
    `${visible.length} TORNEO${visible.length===1?"":"S"}`;

  const summary = [
    state.brand==="all" ? "UNIVERSAL" : state.brand,
    ...state.formats,
    ...state.years
  ];

  $("[data-filter-summary]").textContent =
    state.brand==="all" && !state.formats.size && !state.years.size
      ? "TODAS LAS COMPETENCIAS"
      : summary.join(" · ");
}

function renderFilters() {
  const years = unique(
    state.tournaments.map(t=>String(getYear(t)||"")).filter(Boolean)
  ).sort((a,b)=>Number(b)-Number(a));

  $("[data-year-filters]").innerHTML = years.map(year=>`
    <button type="button" data-year="${esc(year)}"
      aria-pressed="${state.years.has(year)}"
      class="${state.years.has(year)?"is-active":""}">
      ${esc(year)}
    </button>
  `).join("") || "<span>SIN TEMPORADAS</span>";
}

/* =========================================================
   FICHA DEL TORNEO
========================================================= */

function renderOverview(t) {
  const events = linkedEvents(t);
  const matches = allTournamentMatches(t);

  $("[data-detail-overview]").innerHTML = `
    <article><strong>${events.length}</strong><span>SHOWS</span></article>
    <article><strong>${matches.length}</strong><span>COMBATES</span></article>
    <article><strong>${list(t.draft).length}</strong><span>PARTICIPANTES</span></article>
    <article><strong>${tournamentPhases(t).length}</strong><span>FASES</span></article>`;
}

function renderParticipants(t) {
  const participants = list(t.draft).map(resolveParticipant);

  $("[data-participants-count]").textContent =
    `${participants.length} PARTICIPANTES`;

  $("[data-detail-participants]").innerHTML = participants.map((p,i)=>`
    <article class="tw-participant-card">
      <span class="tw-participant-number">${String(i+1).padStart(2,"0")}</span>
      <span class="tw-participant-image">
        ${p.image
          ? `<img src="${esc(p.image)}" alt="" loading="lazy">`
          : `<b>${esc(p.name.slice(0,2).toUpperCase())}</b>`}
      </span>
      <strong>${esc(p.name)}</strong>
      <small>${p.isTeam?"EQUIPO":"INDIVIDUAL"}</small>
    </article>
  `).join("");

  $("[data-participants-section]").hidden = !participants.length;
}

function renderStages(t) {
  const phases = tournamentPhases(t);
  $("[data-phases-count]").textContent = `${phases.length} FASES`;

  $("[data-detail-stages]").innerHTML = phases.map((phase,index)=>{
    const matches = phaseMatches(phase);
    const events = linkedEvents({phases:[phase]});

    return `
      <article class="tw-stage-card">
        <header class="tw-stage-header">
          <span class="tw-stage-number">${String(index+1).padStart(2,"0")}</span>
          <div>
            <small>${esc(formatLabel(phase.format))}</small>
            <h4>${esc(phase.name || `FASE ${index+1}`)}</h4>
          </div>
          <span class="tw-stage-count">${matches.length} COMBATES</span>
        </header>

        ${norm(phase.format)==="bracket"
          ? `<p class="tw-stage-size">${Number(phase.size)||"—"} PLAZAS</p>`
          : ""}

        <div class="tw-stage-shows">
          ${events.map(event=>{
            const selected = matches.filter(m=>m.event.id===event.id);
            return `
              <div class="tw-stage-show">
                <div class="tw-show-heading">
                  <strong>${esc(event.name)}</strong>
                  <span>${selected.length}/${event.matches.length} SELECCIONADOS</span>
                </div>
                ${selected.map(m=>matchMarkup(m)).join("")}
              </div>`;
          }).join("")}
          ${!matches.length
            ? '<p class="tw-no-data">SIN COMBATES VINCULADOS</p>'
            : ""}
        </div>
      </article>`;
  }).join("");

  if (!phases.length) {
    $("[data-detail-stages]").innerHTML =
      '<p class="tw-no-data">TODAVÍA NO HAY FASES REGISTRADAS.</p>';
  }
}

function renderLeague(t) {
  const phases = tournamentPhases(t).filter(p=>
    ["league","liguilla"].includes(norm(p.format))
  );

  const matches = phases.flatMap(phaseMatches);
  const standings = buildStandings(list(t.draft),matches);
  const section = $("[data-standings-section]");

  section.hidden = !phases.length;
  if (!phases.length) return;

  $("[data-detail-standings]").innerHTML = `
    <div class="tw-table-scroll">
      <table class="tw-standings-table">
        <thead>
          <tr>
            <th>#</th><th>PARTICIPANTE</th>
            <th>PJ</th><th>PG</th><th>PE</th><th>PP</th>
            <th>DF</th><th>PTS</th>
          </tr>
        </thead>
        <tbody>
          ${standings.map((p,i)=>`
            <tr>
              <td>${i+1}</td>
              <td class="tw-standing-name">${esc(p.name)}</td>
              <td>${p.played}</td>
              <td>${p.wins}</td>
              <td>${p.draws}</td>
              <td>${p.losses}</td>
              <td>${p.scored-p.conceded}</td>
              <td class="tw-standing-points">${p.points}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
    <p class="tw-table-note">VICTORIA: 3 PTS · EMPATE: 1 PT · DERROTA: 0 PTS</p>`;
}

/* =========================================================
   BRACKET
========================================================= */

function renderBrackets(t) {
  const phases = tournamentPhases(t).filter(p=>norm(p.format)==="bracket");
  const section = $("[data-brackets-section]");

  section.hidden = !phases.length;
  if (!phases.length) return;

  $("[data-detail-brackets]").innerHTML = phases.map(phase=>{
    const matches = phaseMatches(phase);
    const size = Number(phase.size)||0;
    const rounds = [];

    if (size>1) {
      let remaining = Math.ceil(size/2);
      let offset = 0;

      while (remaining>0 && offset<matches.length) {
        const chunk = matches.slice(offset,offset+remaining);
        if (!chunk.length) break;

        rounds.push(chunk);
        offset += chunk.length;
        remaining = Math.floor(remaining/2);
      }

      if (offset<matches.length) rounds.push(matches.slice(offset));
    } else {
      rounds.push(matches);
    }

    return `
      <article class="tw-bracket-phase">
        <header>
          <strong>${esc(phase.name||"BRACKET")}</strong>
          <span>${size||"—"} PLAZAS</span>
        </header>
        <div class="tw-bracket-scroll">
          ${rounds.map((round,i)=>`
            <div class="tw-bracket-round">
              <h4>${round.length===1?"FINAL":`RONDA ${i+1}`}</h4>
              ${round.map(item=>{
                const [a,b] = matchSides(item.match);
                const result = matchOutcome(item.match);
                const winner = result?.winner===0 ? a.name :
                  result?.winner===1 ? b.name : "";

                return `
                  <a class="tw-bracket-match"
                    href="${esc(eventURL(item.event,item.index))}">
                    <span class="${winner===a.name?"is-winner":""}">
                      ${esc(a.name)}
                    </span>
                    <span class="${winner===b.name?"is-winner":""}">
                      ${esc(b.name)}
                    </span>
                    <small>${esc(resultLabel(item.match))}</small>
                  </a>`;
              }).join("")}
            </div>
          `).join("")}
        </div>
      </article>`;
  }).join("");
}

function renderEvents(t) {
  const events = linkedEvents(t);

  $("[data-detail-events]").innerHTML = events.map(event=>`
    <a class="tw-event-row"
      href="events.html?event=${encodeURIComponent(event.id)}&source=${encodeURIComponent(event.source)}">
      <span class="tw-event-brand">${esc(event.brand)}</span>
      <span>
        <strong>${esc(event.name)}</strong>
        <small>${esc(dateLabel(event.date))}</small>
      </span>
      <span>${event.matches.length} COMBATES</span>
      <b>↗</b>
    </a>
  `).join("") || '<p class="tw-no-data">SIN SHOWS VINCULADOS</p>';
}

function renderExtras(t) {
  const extras = extraMatches(t);
  const section = $("[data-extras-section]");

  section.hidden = !extras.length;
  $("[data-detail-extras]").innerHTML =
    extras.map(item=>matchMarkup(item,true)).join("");
}

/* =========================================================
   ABRIR Y CERRAR FICHA
========================================================= */

function openTournament(id) {
  const t = state.tournaments.find(x=>String(x.id)===String(id));
  if (!t) return;

  state.current = t;
  detail.dataset.brand = norm(t.brand || "WWE");
  state.previousFocus = document.activeElement;
  document.body.classList.add("tw-tournament-open");

  const image = $("[data-detail-image]");
  image.innerHTML = t.image
    ? `<img src="${esc(t.image)}" alt="${esc(t.name)}"><span class="tw-detail-watermark">TW</span>`
    : '<span class="tw-detail-watermark">TW</span>';

  $("[data-detail-kicker]").textContent =
    `${t.brand||"WWE"} / COMPETITION SERIES`;

  $("[data-detail-title]").textContent = t.name||"TOURNAMENT";
  $("[data-detail-description]").textContent = t.description||"";
  $("[data-detail-brand]").textContent = t.brand||"WWE";
  $("[data-detail-year]").textContent = getYear(t)||"ARCHIVE";
  $("[data-detail-status]").textContent = t.status||"EN CURSO";

  renderOverview(t);
  renderParticipants(t);
  renderStages(t);
  renderLeague(t);
  renderBrackets(t);
  renderEvents(t);
  renderExtras(t);

  detail.classList.add("is-open");
  detail.setAttribute("aria-hidden","false");
  detailScroll.scrollTop = 0;

  requestAnimationFrame(()=>detailPanel.focus({preventScroll:true}));
  history.replaceState(null,"",`tournaments.html?id=${encodeURIComponent(t.id)}`);
}

function closeTournament() {
  detail.classList.remove("is-open");
  detail.setAttribute("aria-hidden","true");
  document.body.classList.remove("tw-tournament-open");

  state.current = null;
  history.replaceState(null,"","tournaments.html");

  if (state.previousFocus?.isConnected) {
    state.previousFocus.focus({preventScroll:true});
  }
}

/* =========================================================
   FILTROS, TEMA Y NAVEGACIÓN
========================================================= */

function applyTheme(theme) {
  state.theme = theme==="light" ? "light" : "dark";
  document.documentElement.dataset.tournamentsTheme = state.theme;

  const light = state.theme==="light";
  $$("[data-theme-icon]").forEach(x=>x.textContent=light?"☾":"☼");
  $$("[data-theme-label]").forEach(x=>x.textContent=light?"OSCURO":"CLARO");

  try {
    localStorage.setItem("tw-tournaments-theme",state.theme);
  } catch(_) {}
}

function clearFilters() {
  state.brand = "all";
  state.formats.clear();
  state.years.clear();

  $$("[data-brand-filters] [data-brand]").forEach(b=>{
    const active = b.dataset.brand==="all";
    b.classList.toggle("is-active",active);
    b.setAttribute("aria-pressed",String(active));
  });

  $$("[data-format-filters] [data-format]").forEach(b=>{
    b.classList.remove("is-active");
    b.setAttribute("aria-pressed","false");
  });

  $$("[data-year-filters] [data-year]").forEach(b=>{
    b.classList.remove("is-active");
    b.setAttribute("aria-pressed","false");
  });

  renderCatalog();
}

root.addEventListener("click",event=>{
  const brand = event.target.closest("[data-brand-filters] [data-brand]");
  const format = event.target.closest("[data-format-filters] [data-format]");
  const year = event.target.closest("[data-year-filters] [data-year]");
  const open = event.target.closest("[data-open-tournament]");

  if (brand) {
    state.brand = brand.dataset.brand;

    $$("[data-brand-filters] [data-brand]").forEach(button=>{
      const active = button===brand;
      button.classList.toggle("is-active",active);
      button.setAttribute("aria-pressed",String(active));
    });

    renderCatalog();
    return;
  }

  if (format) {
    const value = norm(format.dataset.format);

    state.formats.has(value)
      ? state.formats.delete(value)
      : state.formats.add(value);

    format.classList.toggle("is-active",state.formats.has(value));
    format.setAttribute("aria-pressed",String(state.formats.has(value)));
    renderCatalog();
    return;
  }

  if (year) {
    const value = year.dataset.year;

    state.years.has(value)
      ? state.years.delete(value)
      : state.years.add(value);

    formatYearButton(year);
    renderCatalog();
    return;
  }

  if (open) {
    openTournament(open.dataset.openTournament);
    return;
  }

  if (event.target.closest("[data-clear-filters]")) {
    clearFilters();
    return;
  }

  if (event.target.closest("[data-detail-back]")) {
    closeTournament();
    return;
  }

  if (event.target.closest("[data-theme-toggle]")) {
    applyTheme(state.theme==="dark"?"light":"dark");
  }
});

  

function formatYearButton(button) {
  const active = state.years.has(button.dataset.year);
  button.classList.toggle("is-active",active);
  button.setAttribute("aria-pressed",String(active));
}

document.addEventListener("keydown",event=>{
  if (event.key==="Escape" && detail.classList.contains("is-open")) {
    closeTournament();
  }
});

/* =========================================================
   INICIO
========================================================= */

async function init() {
  try {
    let saved = "dark";

    try {
      saved = localStorage.getItem("tw-tournaments-theme") || "dark";
    } catch(_) {}

    applyTheme(saved);

    await Promise.all([
      loadEvents(),
      loadTournaments()
    ]);

    $("[data-stat-tournaments]").textContent =
      state.tournaments.length;

    $("[data-stat-participants]").textContent = unique(
      state.tournaments.flatMap(t=>
        list(t.draft).map(p=>resolveParticipant(p).key)
      )
    ).length;

    $("[data-stat-matches]").textContent =
      state.tournaments.reduce(
        (total,t)=>total+allTournamentMatches(t).length,0
      );

    $("[data-stat-events]").textContent = unique(
      state.tournaments.flatMap(t=>
        linkedEvents(t).map(e=>e.id)
      )
    ).length;

    renderFilters();
    renderCatalog();

    const requested = new URLSearchParams(location.search).get("id");
    if (requested) openTournament(requested);

  } catch(error) {
    console.error("[Tournament Engine]",error);

    grid.innerHTML = `
      <div class="tw-tournaments-error">
        <strong>NO SE PUDO CARGAR EL ARCHIVO</strong>
        <p>${esc(error.message)}</p>
        <small>Revisá los JSON de data/torneos/ y las fuentes de eventos.</small>
      </div>`;
  }
}

init();
