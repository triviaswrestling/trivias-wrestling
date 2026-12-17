/* =========================================================
   TRIVIAS WRESTLING — TOURNAMENT ENGINE
   WCW NITRO INSPIRED · RESPONSIVE · DATA DRIVEN
   Reutiliza components/match-card.js
   Soporte para:
   - Tablas y drafts independientes ilimitados.
   - Zonas independientes dentro de una misma fase.
   - Ligas con enfrentamientos interzonales opcionales.
   - Brackets individuales y multiway.
   - Equipos como participantes individuales opcionales.
========================================================= */

import { wrestlers } from "../luchadores.js";
import { teams } from "../equipos.js";
import { renderMatchCard } from "../components/match-card.js";

const $ = (s,p=document) => p.querySelector(s);
const $$ = (s,p=document) => [...p.querySelectorAll(s)];
const list = v => Array.isArray(v) ? v : [];
const unique = v => [...new Set(v)];

const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));

const norm = v => String(v ?? "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .toLowerCase().trim();

const slug = v => norm(v)
  .replace(/[^a-z0-9]+/g,"-")
  .replace(/^-|-$/g,"");

const root = $("[data-page='tournaments']");
if (!root) throw new Error("Tournament: página no encontrada.");

const grid = $("[data-tournament-grid]");
const detail = $("[data-tournament-detail]");
const detailPanel = $(".tw-tournament-detail-panel",detail);
const detailScroll = $("[data-detail-scroll]");

const state = {
  tournaments:[],
  events:new Map(),
  seasons:new Map(),
  brand:"all",
  formats:new Set(),
  years:new Set(),
  current:null,
  previousFocus:null,
  theme:"dark"
};

/* =========================================================
   ARCHIVOS
========================================================= */

const TOURNAMENT_FILES = [
  {path:"data/torneos/torneosWWE.json",brand:"WWE"},
  {path:"data/torneos/torneosRaw.json",brand:"RAW"},
  {path:"data/torneos/torneosSmackdown.json",brand:"SMACKDOWN"},
  {path:"data/torneos/torneosNXT.json",brand:"NXT"},
  {path:"data/torneos/torneosSpeed.json",brand:"SPEED"},
  {path:"data/torneos/torneosAAA.json",brand:"AAA"},
  {path:"data/torneos/torneosAEW.json",brand:"AEW",optional:true}
];

const EVENT_FILES = [
  ["data/weekly/raw.json","RAW"],
  ["data/weekly/smackdown.json","SMACKDOWN"],
  ["data/weekly/nxt.json","NXT"],
  ["data/weekly/speed.json","SPEED"],
  ["data/weekly/AAA.json","AAA"],
  ["data/events/PLE.json","WWE"],
  ["data/events/lives.json","WWE"],
  ["data/events/speciales.json","WWE"],
  ["data/events/takeovers.json","NXT"],
  ["data/events/AEW.json","AEW",true]
];

/* =========================================================
   PARTICIPANTES
========================================================= */

const wrestlerById = new Map();
const wrestlerByName = new Map();

wrestlers.forEach(w=>{
  wrestlerById.set(String(w.id),w);

  [w.id,w.name,w.nickname].filter(Boolean).forEach(v=>{
    wrestlerByName.set(norm(v),w);
  });
});

function findWrestler(value) {
  return wrestlerById.get(String(value)) ||
    wrestlerByName.get(norm(value)) || null;
}

function wrestlerImage(w) {
  if (!w) return "";

  const timeline = list(w.timeline);

  const current = [...timeline].reverse()
    .find(x=>x?.image && x.to == null);

  if (current) return current.image;

  const alterego = [...list(w.alteregos)].reverse()
    .find(x=>x?.image && x.to == null);

  return alterego?.image ||
    [...timeline].reverse().find(x=>x?.image)?.image ||
    [...list(w.alteregos)].reverse().find(x=>x?.image)?.image ||
    "images/renders/Vacante.webp";
}

function resolveParticipant(raw) {
  const ids = Array.isArray(raw)
    ? raw.map(String)
    : [String(raw ?? "")];

  const members = ids.map(findWrestler).filter(Boolean);

  const canonical = members.length
    ? members.map(w=>String(w.id))
    : ids;

  const sorted = [...canonical].sort();

  const team = teams.find(t=>{
    const teamIds = list(t.id).map(String).sort();

    return teamIds.length===sorted.length &&
      teamIds.every((id,i)=>id===sorted[i]);
  });

  const isTeam = ids.length>1;

  const key = isTeam
    ? `team:${sorted.join("|")}`
    : `wrestler:${canonical[0] || ids[0] || "unknown"}`;

  return {
    key,
    ids:canonical,
    isTeam,
    members,
    name:team?.name ||
      members.map(w=>w.name).join(" & ") ||
      ids.filter(Boolean).join(" & ") ||
      "Participante",
    image:team?.image ||
      (members.length===1 ? wrestlerImage(members[0]) : "")
  };
}

function participantSide(raw) {
  return resolveParticipant(
    Array.isArray(raw) ? raw : raw ? [raw] : []
  );
}

/* =========================================================
   IDENTIDAD DE MARCAS Y ZONAS
========================================================= */

function brandAccent(brand) {
  const key = norm(brand).replace(/[^a-z0-9]/g,"");

  return ({
    raw:"#df3038",
    smackdown:"#3989e8",
    sd:"#3989e8",
    nxt:"#c4c8ce",
    speed:"#25c9b5",
    aaa:"#34a96a",
    aew:"#dedede",
    wwe:"#d0d0d0"
  })[key] || "#d0a84f";
}

function zoneBrand(zone,tournamentBrand="WWE") {
  if (zone?.brand) return String(zone.brand).toUpperCase();

  const name = norm(zone?.name || "");

  const brands = [
    "SMACKDOWN",
    "RAW",
    "NXT",
    "SPEED",
    "AAA",
    "AEW",
    "WWE"
  ];

  const detected = brands.find(brand=>
    name.includes(norm(brand))
  );

  return detected || String(tournamentBrand || "WWE").toUpperCase();
}

function zoneAttributes(zone,tournamentBrand="WWE") {
  const brand = zoneBrand(zone,tournamentBrand);

  return `
    data-zone-brand="${esc(norm(brand))}"
    style="--tw-zone-accent:${esc(brandAccent(brand))}"
  `;
}

/* =========================================================
   FECHAS
========================================================= */

function dateValue(value) {
  if (!value) return 0;

  const s = String(value);
  let date;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [d,m,y] = s.split("/").map(Number);
    date = new Date(Date.UTC(y,m-1,d));
  } else {
    date = new Date(s);
  }

  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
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

/* =========================================================
   LECTURA DE EVENTOS
========================================================= */

function recordsFrom(data,path,brand) {
  if (!data || typeof data!=="object") return [];

  if (data.shows && typeof data.shows==="object") {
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
      ![
        "year","season","metadata","config",
        "seasonImages","temporadas"
      ].includes(key) &&
      item &&
      typeof item==="object" &&
      !Array.isArray(item)
    )
    .map(([id,item])=>({
      ...item,
      id:item.id || id,
      brand:item.brand || brand
    }));
}

async function loadEvents() {
  const results = await Promise.all(
    EVENT_FILES.map(async ([path,brand,optional])=>{
      try {
        const response = await fetch(path,{cache:"no-cache"});

        if (!response.ok) {
          throw new Error(`${path}: ${response.status}`);
        }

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
        if (!optional) console.warn("[Tournament event]",error);
        return [];
      }
    })
  );

  state.events.clear();

  results.flat().forEach(event=>{
    if (state.events.has(event.id)) {
      console.warn(`[Tournament] ID duplicado: ${event.id}`);
      return;
    }

    state.events.set(event.id,event);
  });
}

function getEvent(id) {
  return state.events.get(String(id)) || null;
}

/* =========================================================
   LECTURA DE TORNEOS
========================================================= */

async function loadTournaments() {
  const files = await Promise.all(
    TOURNAMENT_FILES.map(async file=>{
      try {
        const response = await fetch(file.path,{cache:"no-cache"});

        if (!response.ok) {
          throw new Error(`${file.path}: ${response.status}`);
        }

        const data = await response.json();

        return {...file,data};

      } catch(error) {
        if (file.optional) {
          return {...file,data:{torneos:{}}};
        }

        throw error;
      }
    })
  );

  const tournaments = [];
  const ids = new Set();

  state.seasons.clear();

  files.forEach(({brand,data,path})=>{
    const seasons = data.seasonImages || data.temporadas || {};

    Object.entries(seasons).forEach(([year,value])=>{
      const image = typeof value==="string"
        ? value
        : value?.image || value?.logo || "";

      if (image) {
        state.seasons.set(`${norm(brand)}:${year}`,image);
      }
    });

    const source = data.torneos || data.tournaments || {};

    if (
      !source ||
      typeof source!=="object" ||
      Array.isArray(source)
    ) {
      throw new Error(`Formato incorrecto en ${path}`);
    }

    Object.entries(source).forEach(([key,record])=>{
      if (
        !record ||
        typeof record!=="object" ||
        Array.isArray(record)
      ) {
        throw new Error(`Registro inválido: ${key}`);
      }

      const id = String(record.id || key);

      if (ids.has(id)) {
        throw new Error(`ID duplicado: ${id}`);
      }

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
   FASES Y ZONAS
========================================================= */

const phasesOf = t => list(t.phases);

function phaseEntries(phase) {
  const zones = list(phase.zones);

  if (!zones.length) return [phase];

  return zones.map((zone,index)=>({
    ...zone,
    format:zone.format || phase.format,
    tagTeamAsIndividuals:
      zone.tagTeamAsIndividuals ??
      phase.tagTeamAsIndividuals,
    name:zone.name || `ZONA ${index+1}`
  }));
}

/* =========================================================
   EQUIPOS COMO PARTICIPANTES INDIVIDUALES
========================================================= */

function tagTeamMode(t,entry) {
  return entry?.tagTeamAsIndividuals ??
    t?.tagTeamAsIndividuals ??
    false;
}

function individualParticipants(participant) {
  if (!participant?.isTeam) return [participant];

  const ids = participant.members.length
    ? participant.members.map(w=>String(w.id))
    : participant.ids.map(String);

  return unique(ids)
    .map(id=>resolveParticipant(id))
    .filter(p=>p.ids.length);
}

function expandParticipant(participant,enabled=false) {
  return enabled
    ? individualParticipants(participant)
    : [participant];
}

function yearOf(t) {
  const direct = Number(t.year);
  if (direct>1900) return direct;

  const dates = phasesOf(t).flatMap(phase=>
    phaseEntries(phase).flatMap(entry=>
      list(entry.shows).map(show=>{
        const id = typeof show==="string" ? show : show?.id;
        return dateValue(getEvent(id)?.date);
      })
    )
  ).filter(Boolean);

  return dates.length
    ? new Date(Math.max(...dates)).getUTCFullYear()
    : null;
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

function formatsOf(t) {
  return unique(phasesOf(t).map(p=>norm(p.format)));
}

/* =========================================================
   COMBATES DE UNA FASE O ZONA
========================================================= */

function phaseMatches(phase) {
  const result = [];

  list(phase.shows).forEach(show=>{
    const id = typeof show==="string" ? show : show?.id;
    const event = getEvent(id);

    if (!event) {
      console.warn(`[Tournament] Show inexistente: ${id}`);
      return;
    }

    const selected = typeof show==="string"
      ? event.matches.map((_,i)=>i+1)
      : Array.isArray(show.matches)
        ? show.matches.map(Number)
        : event.matches.map((_,i)=>i+1);

    selected.forEach(number=>{
      if (!Number.isInteger(number) || number<1) return;

      const match = event.matches[number-1];

      if (!match) {
        console.warn(
          `[Tournament] Combate inexistente: ${id} #${number}`
        );
        return;
      }

      result.push({
        event,
        match,
        index:number-1,
        number,
        phase,
        round:show?.round || match.round || match.stage || ""
      });
    });
  });

  return result;
}

function allMatches(t) {
  const map = new Map();

  phasesOf(t).forEach(phase=>{
    phaseEntries(phase).forEach(entry=>{
      phaseMatches(entry).forEach(item=>{
        const key = `${item.event.id}:${item.index}`;

        if (!map.has(key)) map.set(key,item);
      });
    });
  });

  return [...map.values()];
}

function linkedEvents(t) {
  const ids = [];

  phasesOf(t).forEach(phase=>{
    phaseEntries(phase).forEach(entry=>{
      list(entry.shows).forEach(show=>{
        const id = typeof show==="string" ? show : show?.id;
        if (id) ids.push(String(id));
      });
    });
  });

  list(t.extraShows).forEach(show=>{
    const id = typeof show==="string" ? show : show?.id;
    if (id) ids.push(String(id));
  });

  return unique(ids).map(getEvent).filter(Boolean);
}

function extraEventMatches(t) {
  const selected = new Set(
    allMatches(t).map(item=>`${item.event.id}:${item.index}`)
  );

  const output = [];

  list(t.extraShows).forEach(show=>{
    const id = typeof show==="string" ? show : show?.id;
    const event = getEvent(id);

    if (!event) return;

    const numbers = typeof show==="string" ||
      !Array.isArray(show.matches)
        ? event.matches.map((_,i)=>i+1)
        : show.matches.map(Number);

    numbers.forEach(number=>{
      const index = number-1;
      const match = event.matches[index];
      const key = `${event.id}:${index}`;

      if (match && !selected.has(key)) {
        output.push({event,match,index,number});
      }
    });
  });

  return output;
}

/* =========================================================
   MARCADORES Y PARTICIPANTES
========================================================= */

function sidesOf(match) {
  return [
    participantSide(match.sideA),
    participantSide(match.sideB)
  ];
}

function allSidesOf(match) {
  return Object.keys(match)
    .filter(key=>/^side[A-Z]$/.test(key))
    .sort((a,b)=>a.localeCompare(b))
    .map(key=>({
      key,
      participant:participantSide(match[key])
    }))
    .filter(side=>side.participant.ids.length);
}

function outcome(match) {
  const scores = Array.isArray(match.scores)
    ? match.scores
    : Array.isArray(match.sideScores)
      ? match.sideScores
      : null;

  if (!scores || scores.length!==2) return null;

  const a = Number(scores[0]);
  const b = Number(scores[1]);

  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  return {
    a,b,
    winner:a>b ? 0 : b>a ? 1 : -1
  };
}

function resultText(match) {
  const result = outcome(match);

  if (result) {
    return result.winner===-1
      ? `${result.a}–${result.b} · EMPATE`
      : `${result.a}–${result.b}`;
  }

  return match.winner
    ? `GANADOR: ${Array.isArray(match.winner)
      ? match.winner.join(" & ")
      : match.winner}`
    : "PENDIENTE";
}

function bracketWinner(match,sides) {
  if (!sides.length) return -1;

  const scores = Array.isArray(match.scores)
    ? match.scores
    : Array.isArray(match.sideScores)
      ? match.sideScores
      : null;

  if (scores && scores.length===sides.length) {
    const values = scores.map(Number);

    if (values.every(Number.isFinite)) {
      const max = Math.max(...values);

      const winners = values
        .map((value,index)=>value===max ? index : -1)
        .filter(index=>index>=0);

      return winners.length===1 ? winners[0] : -1;
    }
  }

  if (match.winner == null) return -1;

  if (
    typeof match.winner==="number" &&
    Number.isInteger(match.winner)
  ) {
    return match.winner>=0 && match.winner<sides.length
      ? match.winner
      : -1;
  }

  const winnerValues = Array.isArray(match.winner)
    ? match.winner.map(String)
    : [String(match.winner)];

  const winnerNames = winnerValues.map(norm);

  return sides.findIndex(side=>{
    const p = side.participant;

    return (
      winnerNames.includes(norm(p.name)) ||
      p.ids.some(id=>winnerValues.includes(String(id))) ||
      p.members.some(w=>
        winnerNames.includes(norm(w.name)) ||
        winnerNames.includes(norm(w.nickname))
      )
    );
  });
}

function bracketScore(match,index) {
  const scores = Array.isArray(match.scores)
    ? match.scores
    : Array.isArray(match.sideScores)
      ? match.sideScores
      : [];

  const value = scores[index];

  return value == null || value===""
    ? ""
    : String(value);
}

function participantsOf(
  t,
  matches,
  draft=t.draft,
  includeMatchParticipants=true,
  tagTeamAsIndividuals=false
) {
  const participants = new Map();

  const add = participant => {
    expandParticipant(participant,tagTeamAsIndividuals)
      .forEach(person=>{
        if (person?.ids.length) {
          participants.set(person.key,person);
        }
      });
  };

  list(draft).forEach(raw=>{
    add(resolveParticipant(raw));
  });

  if (includeMatchParticipants) {
    matches.forEach(({match})=>{
      allSidesOf(match).forEach(({participant})=>{
        add(participant);
      });
    });
  }

  return [...participants.values()];
}

function participantsFromMatches(
  matches,
  tagTeamAsIndividuals=false
) {
  const participants = new Map();

  matches.forEach(({match,tagTeamAsIndividuals:matchMode})=>{
    allSidesOf(match).forEach(({participant})=>{
      expandParticipant(
        participant,
        matchMode ?? tagTeamAsIndividuals
      ).forEach(person=>{
        if (person?.ids.length) {
          participants.set(person.key,person);
        }
      });
    });
  });

  return [...participants.values()];
}

/* =========================================================
   TABLA DE POSICIONES
========================================================= */

function buildStandings(
  participants,
  matches,
  strictRoster=false,
  tagTeamAsIndividuals=false
) {
  const table = new Map();

  const createRow = p => ({
    ...p,
    played:0,
    wins:0,
    draws:0,
    losses:0,
    scored:0,
    conceded:0,
    points:0
  });

  participants.forEach(p=>{
    table.set(p.key,createRow(p));
  });

  const update = (p,scored,conceded,winner)=>{
    p.played++;
    p.scored+=scored;
    p.conceded+=conceded;

    if (winner===0) {
      p.wins++;
      p.points+=3;
    } else if (winner===1) {
      p.losses++;
    } else {
      p.draws++;
      p.points++;
    }
  };

  matches.forEach(item=>{
    const {match} = item;
    const [rawA,rawB] = sidesOf(match);
    const result = outcome(match);

    if (
      !result ||
      !rawA.ids.length ||
      !rawB.ids.length ||
      rawA.key===rawB.key
    ) return;

    const mode =
      item.tagTeamAsIndividuals ??
      match.tagTeamAsIndividuals ??
      tagTeamAsIndividuals;

    const sideA = expandParticipant(rawA,mode);
    const sideB = expandParticipant(rawB,mode);

    const reverseWinner =
      result.winner===0 ? 1 :
      result.winner===1 ? 0 : -1;

    sideA.forEach(a=>{
      let row = table.get(a.key);

      if (!row && !strictRoster) {
        row = createRow(a);
        table.set(a.key,row);
      }

      if (row) {
        update(row,result.a,result.b,result.winner);
      }
    });

    sideB.forEach(b=>{
      let row = table.get(b.key);

      if (!row && !strictRoster) {
        row = createRow(b);
        table.set(b.key,row);
      }

      if (row) {
        update(row,result.b,result.a,reverseWinner);
      }
    });
  });

  return [...table.values()].sort((a,b)=>
    b.points-a.points ||
    (b.scored-b.conceded)-(a.scored-a.conceded) ||
    b.scored-a.scored ||
    a.name.localeCompare(b.name,"es")
  );
}

/* =========================================================
   ESTILO DE POSICIONES
========================================================= */

function standingsConfig(t) {
  const config = t.standingsStyle || {};

  return {
    zones:list(config.zones)
      .filter(zone=>
        Number(zone.from)>0 &&
        Number(zone.to)>=Number(zone.from) &&
        typeof zone.color==="string" &&
        zone.color.trim()
      )
      .map(zone=>({
        from:Number(zone.from),
        to:Number(zone.to),
        color:zone.color.trim()
      })),
    relegation:{
      last:Math.max(0,Number(config.relegation?.last)||0),
      color:typeof config.relegation?.color==="string"
        ? config.relegation.color.trim()
        : ""
    }
  };
}

function standingsPositionStyle(position,total,config) {
  const relegation = config.relegation;

  if (
    relegation.last>0 &&
    relegation.color &&
    position>total-relegation.last
  ) {
    return relegation.color;
  }

  const zone = config.zones.find(item=>
    position>=item.from && position<=item.to
  );

  return zone?.color || "";
}

/* =========================================================
   MATRIX — ENFRENTAMIENTOS DIRECTOS
========================================================= */

function buildMatrix(participants,matches) {
  const matrix = new Map();

  matches.forEach(item=>{
    const [rawA,rawB] = sidesOf(item.match);
    const result = outcome(item.match);

    if (!result || !rawA.ids.length || !rawB.ids.length) return;

    const mode =
      item.tagTeamAsIndividuals ??
      item.match.tagTeamAsIndividuals ??
      false;

    const sideA = expandParticipant(rawA,mode);
    const sideB = expandParticipant(rawB,mode);

    sideA.forEach(a=>{
      sideB.forEach(b=>{
        if (a.key===b.key) return;

        const key = `${a.key}|${b.key}`;
        const reverse = `${b.key}|${a.key}`;

        if (!matrix.has(key)) matrix.set(key,[]);
        if (!matrix.has(reverse)) matrix.set(reverse,[]);

        matrix.get(key).push({
          text:`${result.a}–${result.b}`,
          item,
          reverse:false
        });

        matrix.get(reverse).push({
          text:`${result.b}–${result.a}`,
          item,
          reverse:true
        });
      });
    });
  });

  return matrix;
}

function renderMatrix(participants,matches) {
  const section = $("[data-matrix-section]");
  const container = $("[data-detail-matrix]");

  const matrixMatches = matches.filter(({phase})=>
    ["league","liguilla"].includes(norm(phase.format))
  );

  const people = participants;

  section.hidden = !people.length || !matrixMatches.length;

  if (section.hidden) {
    container.innerHTML="";
    return;
  }

  const matrix = buildMatrix(people,matrixMatches);

  const head = people.map(p=>`
    <th title="${esc(p.name)}">${esc(p.name)}</th>
  `).join("");

  const rows = people.map(a=>`
    <tr>
      <th class="tw-matrix-name" scope="row">
        ${esc(a.name)}
      </th>

      ${people.map(b=>{
        if (a.key===b.key) {
          return '<td class="is-diagonal">—</td>';
        }

        const entries = matrix.get(`${a.key}|${b.key}`) || [];

        return `<td>
          ${entries.length
            ? entries.map(entry=>`
              <button class="tw-matrix-result"
                type="button"
                data-jump-match="${esc(entry.item.event.id)}:${entry.item.index}"
                title="Ver ${esc(entry.item.event.name)}">
                ${esc(entry.text)}
              </button>
            `).join("")
            : '<span class="tw-matrix-empty">·</span>'}
        </td>`;
      }).join("")}
    </tr>
  `).join("");

  container.innerHTML = `
    <div class="tw-matrix-scroll">
      <table class="tw-matrix-table">
        <thead>
          <tr>
            <th class="tw-matrix-corner">VS</th>
            ${head}
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>

    <p class="tw-table-note">
      TOCÁ UN RESULTADO PARA LOCALIZAR SU COMBATE.
    </p>
  `;
}

/* =========================================================
   IDENTIDAD DEL TORNEO
========================================================= */

function catalogImage(t) {
  const year = yearOf(t);

  return t.catalogImage ||
    t.image ||
    state.seasons.get(`${norm(t.brand)}:${year}`) ||
    "";
}

function cardMarkup(t) {
  const image = catalogImage(t);
  const matches = allMatches(t);
  const events = linkedEvents(t);
  const brand = t.brand || "WWE";

  const participantCount = unique(
    phasesOf(t).flatMap(phase=>
      phaseEntries(phase).flatMap(entry=>{
        const zoneMatches = phaseMatches(entry);
        const ownDraft = Array.isArray(entry.draft);
        const individualMode = tagTeamMode(t,entry);

        const participants = ownDraft
          ? participantsOf(
              t,
              zoneMatches,
              entry.draft,
              false,
              individualMode
            )
          : list(phase.zones).length
            ? participantsFromMatches(
                zoneMatches.map(item=>({
                  ...item,
                  tagTeamAsIndividuals:individualMode
                })),
                individualMode
              )
            : participantsOf(
                t,
                zoneMatches,
                t.draft,
                true,
                individualMode
              );

        return participants.map(p=>p.key);
      })
    )
  ).length || list(t.draft).length;

  return `
    <button class="tw-tournament-card"
      type="button"
      data-open-tournament="${esc(t.id)}"
      data-brand="${esc(norm(brand))}">

      <span class="tw-card-visual">
        ${image
          ? `<img src="${esc(image)}" alt="" loading="lazy">`
          : `<span class="tw-card-watermark">${esc(brand)}</span>`}

        <span class="tw-card-overlay"></span>
        <span class="tw-card-brand">${esc(brand)}</span>
        <span class="tw-card-year">${yearOf(t)||"ARCHIVE"}</span>

        <span class="tw-card-format">
          ${formatsOf(t).map(formatLabel).join(" / ")}
        </span>
      </span>

      <span class="tw-card-footer">
        <span>
          <strong>${esc(t.name)}</strong>
          <small>${events.length} SHOWS · ${phasesOf(t).length} FASES</small>
        </span>

        <span class="tw-card-arrow">›</span>
      </span>

      <span class="tw-card-metrics">
        <span><b>${matches.length}</b> COMBATES</span>
        <span><b>${participantCount}</b> PARTICIPANTES</span>
      </span>
    </button>
  `;
}

function filteredTournaments() {
  return state.tournaments.filter(t=>{
    const brand = norm(t.brand);
    const formats = formatsOf(t);
    const year = String(yearOf(t)||"");

    return (
      (state.brand==="all" || brand===norm(state.brand)) &&
      (!state.formats.size ||
        [...state.formats].some(f=>formats.includes(f))) &&
      (!state.years.size || state.years.has(year))
    );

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
  grid.hidden = !visible.length;

  $("[data-tournament-empty]").hidden = !!visible.length;

  $("[data-results-count]").textContent =
    `${visible.length} TORNEOS`;

  const summary = [
    state.brand==="all" ? "UNIVERSAL" : state.brand,
    ...state.formats,
    ...state.years
  ];

  $("[data-filter-summary]").textContent =
    state.brand==="all" &&
    !state.formats.size &&
    !state.years.size
      ? "TODAS LAS COMPETENCIAS"
      : summary.join(" · ");
}

function renderFilters() {
  const years = unique(
    state.tournaments
      .map(t=>String(yearOf(t)||""))
      .filter(Boolean)
  ).sort((a,b)=>Number(b)-Number(a));

  $("[data-year-filters]").innerHTML = years.map(year=>`
    <button type="button"
      data-year="${esc(year)}"
      aria-pressed="${state.years.has(year)}"
      class="${state.years.has(year)?"is-active":""}">
      ${esc(year)}
    </button>
  `).join("") || "<span>SIN TEMPORADAS</span>";
}

/* =========================================================
   HERO Y DRAFT
========================================================= */

function renderHero(t) {
  const image = catalogImage(t);
  const brand = String(t.brand || "WWE").toUpperCase();

  detail.dataset.brand = norm(brand);
  detail.style.setProperty("--tw-accent",brandAccent(brand));

  $("[data-detail-image]").innerHTML = image
    ? `<img src="${esc(image)}" alt="${esc(t.name)}" loading="eager">
       <span class="tw-detail-watermark">TW</span>`
    : '<span class="tw-detail-watermark">TW</span>';

  $("[data-detail-kicker]").textContent =
    `${brand} / COMPETITION SERIES`;

  $("[data-detail-title]").textContent = t.name || "TOURNAMENT";
  $("[data-detail-description]").textContent = t.description || "";
  $("[data-detail-brand]").textContent = brand;
  $("[data-detail-year]").textContent = yearOf(t) || "ARCHIVE";
  $("[data-detail-status]").textContent = t.status || "EN CURSO";

  const matches = allMatches(t);
  const events = linkedEvents(t);

  const participantCount = unique(
    phasesOf(t).flatMap(phase=>
      phaseEntries(phase).flatMap(entry=>{
        const zoneMatches = phaseMatches(entry);
        const individualMode = tagTeamMode(t,entry);

        const participants = Array.isArray(entry.draft)
          ? participantsOf(
              t,
              zoneMatches,
              entry.draft,
              false,
              individualMode
            )
          : list(phase.zones).length
            ? participantsFromMatches(
                zoneMatches.map(item=>({
                  ...item,
                  tagTeamAsIndividuals:individualMode
                })),
                individualMode
              )
            : participantsOf(
                t,
                zoneMatches,
                t.draft,
                true,
                individualMode
              );

        return participants.map(p=>p.key);
      })
    )
  ).length || list(t.draft).length;

  $("[data-detail-overview]").innerHTML = `
    <article>
      <strong>${participantCount}</strong>
      <span>PARTICIPANTES</span>
    </article>

    <article>
      <strong>${matches.length}</strong>
      <span>COMBATES</span>
    </article>

    <article>
      <strong>${events.length}</strong>
      <span>SHOWS</span>
    </article>

    <article>
      <strong>${phasesOf(t).length}</strong>
      <span>FASES</span>
    </article>
  `;
}

function renderDraft(t) {
  const section = $("[data-participants-section]");
  const container = $("[data-detail-participants]");

  const draftGroups = [];

  phasesOf(t).forEach(phase=>{
    const zones = list(phase.zones);

    if (!zones.length) return;

    zones.forEach((zone,index)=>{
      if (!Array.isArray(zone.draft)) return;

      draftGroups.push({
        name:zone.name || `ZONA ${index+1}`,
        brand:zoneBrand(zone,t.brand),
        draft:zone.draft
      });
    });
  });

  if (draftGroups.length) {
    const total = draftGroups.reduce(
      (sum,group)=>sum+group.draft.length,
      0
    );

    section.hidden = !total;

    $("[data-participants-count]").textContent =
      `${total} PARTICIPANTES`;

    container.classList.add("is-zoned-draft");

    container.innerHTML = draftGroups.map(group=>{
      const participants = group.draft.map(resolveParticipant);

      return `
        <section class="tw-draft-zone"
          data-zone-brand="${esc(norm(group.brand))}"
          style="--tw-zone-accent:${esc(brandAccent(group.brand))}">

          <header class="tw-standings-zone-header">
            <h4>${esc(group.name)}</h4>
            <span>${participants.length} PARTICIPANTES</span>
          </header>

          <div class="tw-draft-zone-grid">
            ${participants.map((p,i)=>`
              <article class="tw-participant-card">
                <span class="tw-participant-number">
                  ${String(i+1).padStart(2,"0")}
                </span>

                <span class="tw-participant-image">
                  ${p.image
                    ? `<img src="${esc(p.image)}" alt="" loading="lazy">`
                    : `<b>${esc(p.name.slice(0,2).toUpperCase())}</b>`}
                </span>

                <strong title="${esc(p.name)}">${esc(p.name)}</strong>

                <small>${p.isTeam?"EQUIPO":"INDIVIDUAL"}</small>
              </article>
            `).join("")}
          </div>
        </section>
      `;
    }).join("");

    return;
  }

  container.classList.remove("is-zoned-draft");

  const participants = list(t.draft).map(resolveParticipant);

  section.hidden = !participants.length;

  $("[data-participants-count]").textContent =
    `${participants.length} PARTICIPANTES`;

  container.innerHTML =
    participants.map((p,i)=>`
      <article class="tw-participant-card">
        <span class="tw-participant-number">
          ${String(i+1).padStart(2,"0")}
        </span>

        <span class="tw-participant-image">
          ${p.image
            ? `<img src="${esc(p.image)}" alt="" loading="lazy">`
            : `<b>${esc(p.name.slice(0,2).toUpperCase())}</b>`}
        </span>

        <strong title="${esc(p.name)}">${esc(p.name)}</strong>

        <small>${p.isTeam?"EQUIPO":"INDIVIDUAL"}</small>
      </article>
    `).join("");
}

/* =========================================================
   TABLA DE LIGA
========================================================= */

function setupStandingsStatsToggle() {
  const wrapper = $("[data-detail-standings]");
  if (!wrapper) return;

  const toolbar = $(".tw-standings-toolbar",wrapper);
  const tables = $$(".tw-standings-table",wrapper);

  if (!toolbar || !tables.length) return;

  const button = document.createElement("button");

  button.type = "button";
  button.className = "tw-standings-stats-toggle";
  button.setAttribute("aria-expanded","false");

  button.innerHTML = `
    <span>VER ESTADÍSTICAS</span>
    <span aria-hidden="true">＋</span>
  `;

  button.addEventListener("click",()=>{
    const expanded =
      button.getAttribute("aria-expanded")==="true";

    const next = !expanded;

    button.setAttribute("aria-expanded",String(next));

    tables.forEach(table=>{
      table.classList.toggle("is-stats-expanded",next);
    });

    const label = $("span:first-child",button);
    const icon = $("span:last-child",button);

    if (label) {
      label.textContent = next
        ? "OCULTAR ESTADÍSTICAS"
        : "VER ESTADÍSTICAS";
    }

    if (icon) icon.textContent = next ? "−" : "＋";
  });

  toolbar.appendChild(button);
}

function renderLeague(t) {
  const phases = phasesOf(t).filter(p=>
    ["league","liguilla"].includes(norm(p.format))
  );

  const section = $("[data-standings-section]");
  const matrixSection = $("[data-matrix-section]");
  const wrapper = $("[data-detail-standings]");

  section.hidden = !phases.length;

  if (!phases.length) {
    wrapper.innerHTML="";
    matrixSection.hidden=true;
    $("[data-detail-matrix]").innerHTML="";
    return [];
  }

  const allLeagueMatches = [];
  const allLeagueParticipants = [];
  const tables = [];

  const config = standingsConfig(t);

  phases.forEach(phase=>{
    const entries = phaseEntries(phase);
    const hasZones = list(phase.zones).length>0;

    const interzonal = hasZones && (
      phase.interzonal===true ||
      phase.interzonal?.enabled===true
    );

    const allZoneMatches = interzonal
      ? [
          ...new Map(
            entries.flatMap(entry=>
              phaseMatches(entry).map(item=>({
                ...item,
                tagTeamAsIndividuals:tagTeamMode(t,entry)
              }))
            ).map(item=>[
              `${item.event.id}:${item.index}`,
              item
            ])
          ).values()
        ]
      : [];

    if (interzonal) {
      allLeagueMatches.push(...allZoneMatches);
    }

    entries.forEach(entry=>{
      const tagTeamAsIndividuals = tagTeamMode(t,entry);

      const matches = phaseMatches(entry).map(item=>({
        ...item,
        tagTeamAsIndividuals
      }));

      const tableMatches = interzonal
        ? allZoneMatches
        : matches;

      if (!interzonal) {
        allLeagueMatches.push(...matches);
      }

      const hasOwnDraft =
        hasZones &&
        Array.isArray(entry.draft);

      const participants = hasOwnDraft
        ? participantsOf(
            t,
            matches,
            entry.draft,
            false,
            tagTeamAsIndividuals
          )
        : hasZones
          ? participantsFromMatches(
              matches,
              tagTeamAsIndividuals
            )
          : participantsOf(
              t,
              matches,
              t.draft,
              true,
              tagTeamAsIndividuals
            );

      allLeagueParticipants.push(...participants);

      const strictRoster = hasOwnDraft || interzonal;

      const standings = buildStandings(
        participants,
        tableMatches,
        strictRoster,
        tagTeamAsIndividuals
      );

      const total = standings.length;

      const rows = standings.map((p,i)=>{
        const position = i+1;

        const zoneColor = standingsPositionStyle(
          position,total,config
        );

        const colorStyle = zoneColor
          ? `--tw-position-color:${esc(zoneColor)};`
          : "";

        return `
          <tr style="--row-index:${i};${colorStyle}"
            data-standing-position="${position}"
            ${zoneColor
              ? `data-position-color="${esc(zoneColor)}"`
              : ""}>

            <td class="tw-standing-rank">
              <span class="tw-standing-position">
                ${String(position).padStart(2,"0")}
              </span>
            </td>

            <td class="tw-standing-name">
              ${esc(p.name)}
            </td>

            <td>${p.played}</td>
            <td class="tw-standing-extra">${p.wins}</td>
            <td class="tw-standing-extra">${p.draws}</td>
            <td class="tw-standing-extra">${p.losses}</td>
            <td class="tw-standing-extra">
              ${p.scored-p.conceded}
            </td>

            <td class="tw-standing-points">${p.points}</td>
          </tr>
        `;
      }).join("");

      const tableName = entry.name ||
        (hasZones ? "ZONA" : "CLASIFICACIÓN GENERAL");

      const brand = zoneBrand(entry,t.brand);

      tables.push(`
        <section class="tw-standings-zone"
          data-zone-brand="${esc(norm(brand))}"
          style="--tw-zone-accent:${esc(brandAccent(brand))}">

          <header class="tw-standings-zone-header">
            <h4>${esc(tableName)}</h4>
            <span>${total} PARTICIPANTES</span>
          </header>

          ${total ? `
            <div class="tw-table-scroll">
              <table class="tw-standings-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>PARTICIPANTE</th>
                    <th>PJ</th>
                    <th class="tw-standing-extra">PG</th>
                    <th class="tw-standing-extra">PE</th>
                    <th class="tw-standing-extra">PP</th>
                    <th class="tw-standing-extra">DF</th>
                    <th>PTS</th>
                  </tr>
                </thead>

                <tbody>${rows}</tbody>
              </table>
            </div>
          ` : `
            <p class="tw-no-data">
              SIN PARTICIPANTES REGISTRADOS
            </p>
          `}
        </section>
      `);
    });
  });

  const uniqueParticipants = [
    ...new Map(
      allLeagueParticipants.map(p=>[p.key,p])
    ).values()
  ];

  $("[data-standings-count]").textContent =
    `${uniqueParticipants.length} PARTICIPANTES`;

  wrapper.innerHTML = `
    <div class="tw-standings-toolbar">
      <span class="tw-standings-caption">
        TABLAS DE POSICIONES
      </span>

      <button type="button"
        class="tw-standings-expand"
        data-standings-expand
        aria-expanded="false">
        <span>VER TABLA COMPLETA</span>
        <span aria-hidden="true">＋</span>
      </button>
    </div>

    ${tables.join("")}

    <p class="tw-table-note">
      VICTORIA: 3 PTS · EMPATE: 1 PT · DERROTA: 0 PTS
    </p>
  `;

  setupStandingsStatsToggle();

  renderMatrix(uniqueParticipants,allLeagueMatches);

  return allLeagueMatches;
}

/* =========================================================
   BRACKET
========================================================= */

function renderBrackets(t) {
  const phases = phasesOf(t).filter(p=>
    norm(p.format)==="bracket"
  );

  const section = $("[data-brackets-section]");
  const container = $("[data-detail-brackets]");

  section.hidden = !phases.length;

  if (!phases.length) {
    container.innerHTML="";
    return;
  }

  container.innerHTML = phases.map(phase=>{
    const matches = phaseMatches(phase);
    const size = Number(phase.size)||0;
    const rounds = [];

    const explicit = new Map();

    matches.forEach(item=>{
      const round = item.round;

      if (round) {
        const key = String(round);

        if (!explicit.has(key)) {
          explicit.set(key,[]);
        }

        explicit.get(key).push(item);
      }
    });

    if (explicit.size) {
      explicit.forEach((items,label)=>{
        rounds.push({label,items});
      });

    } else if (size>1) {
      let remaining = Math.ceil(size/2);
      let offset = 0;
      let roundNumber = 1;

      while (remaining>0 && offset<matches.length) {
        const chunk = matches.slice(offset,offset+remaining);

        if (!chunk.length) break;

        rounds.push({
          label:chunk.length===1
            ? "FINAL"
            : `RONDA ${roundNumber}`,
          items:chunk
        });

        offset+=chunk.length;
        remaining=Math.floor(remaining/2);
        roundNumber++;
      }

      if (offset<matches.length) {
        rounds.push({
          label:"RONDA FINAL",
          items:matches.slice(offset)
        });
      }

    } else {
      rounds.push({
        label:"ELIMINACIÓN DIRECTA",
        items:matches
      });
    }

    const directNames = list(phase.directToFinal);

    return `
      <article class="tw-bracket-phase">
        <header class="tw-bracket-title">
          <div>
            <small>ELIMINATION</small>
            <h4>${esc(phase.name||"BRACKET")}</h4>
          </div>

          <span>${size||"—"} PLAZAS</span>
        </header>

        <div class="tw-bracket-scroll">
          ${rounds.map(round=>`
            <div class="tw-bracket-round">
              <h5>${esc(round.label)}</h5>

              ${round.items.map(item=>{
                const sides = allSidesOf(item.match);
                const winner = bracketWinner(item.match,sides);

                const scores = Array.isArray(item.match.scores)
                  ? item.match.scores
                  : Array.isArray(item.match.sideScores)
                    ? item.match.sideScores
                    : [];

                const hasScores =
                  scores.length===sides.length &&
                  scores.length>0;

                const isFinal = norm(round.label).includes("final");

                const rows = sides.map((side,index)=>{
                  const participant = side.participant;
                  const isWinner = winner===index;
                  const score = bracketScore(item.match,index);

                  const direct = isFinal && directNames.some(name=>
                    norm(name)===norm(participant.name) ||
                    participant.ids.some(id=>
                      String(id)===String(name)
                    ) ||
                    participant.members.some(w=>
                      norm(name)===norm(w.name) ||
                      norm(name)===norm(w.nickname)
                    )
                  );

                  return `
                    <span class="tw-bracket-side
                      ${isWinner?"is-winner":""}
                      ${direct?"is-direct-entrant":""}">

                      <strong title="${esc(participant.name)}">
                        ${esc(participant.name)}

                        ${direct ? `
                          <small class="tw-bracket-direct-label">
                            CLASIFICADO DIRECTO
                          </small>
                        ` : ""}
                      </strong>

                      <b class="tw-bracket-score">
                        ${esc(score)}
                      </b>
                    </span>
                  `;
                }).join("");

                const resultLabel = !hasScores && winner>=0
                  ? "GANADOR DEFINIDO"
                  : !hasScores
                    ? "PENDIENTE"
                    : winner<0
                      ? "RESULTADO EMPATADO"
                      : "";

                const multiwayClass = sides.length===3
                  ? "is-triple-threat"
                  : sides.length>3
                    ? "is-multiway"
                    : "";

                return `
                  <button type="button"
                    class="tw-bracket-match ${multiwayClass}"
                    data-jump-match="${esc(item.event.id)}:${item.index}"
                    aria-label="Ver combate del bracket">

                    <span class="tw-bracket-sides">
                      ${rows}
                    </span>

                    ${resultLabel ? `
                      <small class="tw-bracket-status">
                        ${resultLabel}
                      </small>
                    ` : ""}
                  </button>
                `;
              }).join("")}
            </div>
          `).join("")}
        </div>
      </article>
    `;
  }).join("");
}

/* =========================================================
   MATCH CARDS REALES — POR SHOW
========================================================= */

function matchAnchor(event,index) {
  return `tw-match-${slug(event.id)}-${index}`;
}

function renderCard(item) {
  const {event,match,index} = item;

  const card = renderMatchCard(match,{
    ...event,
    date:event.date,
    brand:event.brand,
    name:event.name
  });

  return `
    <div class="tw-tournament-match"
      id="${esc(matchAnchor(event,index))}"
      data-match-ref="${esc(`${event.id}:${index}`)}">
      ${card}
    </div>
  `;
}

function renderEvents(t) {
  const map = new Map();

  phasesOf(t).forEach(phase=>{
    phaseEntries(phase).forEach(entry=>{
      phaseMatches(entry).forEach(item=>{
        const id = item.event.id;

        if (!map.has(id)) {
          map.set(id,{
            event:item.event,
            matches:[],
            phases:new Set()
          });
        }

        const group = map.get(id);

        group.matches.push(item);

        group.phases.add(
          list(phase.zones).length
            ? entry.name
            : formatLabel(phase.format)
        );
      });
    });
  });

  const events = [...map.values()].sort((a,b)=>
    dateValue(a.event.date)-dateValue(b.event.date)
  );

  $("[data-events-count]").textContent =
    `${events.length} SHOWS`;

  $("[data-detail-events]").innerHTML = events.map((group,i)=>{
    const {event,matches,phases} = group;

    return `
      <details class="tw-event-accordion">
        <summary>
          <span class="tw-event-index">
            ${String(i+1).padStart(2,"0")}
          </span>

          <span class="tw-event-info">
            <strong>${esc(event.name)}</strong>
            <small>
              ${esc(dateLabel(event.date))} · ${esc(event.brand)}
            </small>
          </span>

          <span class="tw-event-tags">
            ${[...phases].map(p=>`<i>${esc(p)}</i>`).join("")}
          </span>

          <span class="tw-event-match-count">
            ${matches.length} COMBATES
          </span>

          <span class="tw-event-arrow">⌄</span>
        </summary>

        <div class="tw-event-content">
          <div class="tw-event-cards">
            ${matches.map(renderCard).join("")}
          </div>
        </div>
      </details>
    `;
  }).join("") || '<p class="tw-no-data">SIN RESULTADOS VINCULADOS</p>';
}

/* =========================================================
   EVENTOS EXTRA — ROAD Y CAMPEONATOS
========================================================= */

function renderExtras(t) {
  const groups = new Map();

  extraEventMatches(t).forEach(item=>{
    if (!groups.has(item.event.id)) {
      groups.set(item.event.id,{
        event:item.event,
        matches:[]
      });
    }

    groups.get(item.event.id).matches.push(item);
  });

  const events = [...groups.values()];
  const section = $("[data-extras-section]");
  const container = $("[data-detail-extras]");

  section.hidden = !events.length;

  container.innerHTML = events.map((group,i)=>{
    const {event,matches} = group;

    const championships = unique(
      matches.map(x=>x.match.championship).filter(Boolean)
    );

    return `
      <details class="tw-extra-event">
        <summary>
          <span class="tw-event-index">
            ${String(i+1).padStart(2,"0")}
          </span>

          <span class="tw-event-info">
            <strong>${esc(event.name)}</strong>
            <small>
              ${esc(dateLabel(event.date))} ·
              ${esc(event.road||"EVENTO ESPECIAL")}
            </small>
          </span>

          <span class="tw-event-match-count">
            ${matches.length} COMBATES
          </span>

          <span class="tw-event-arrow">⌄</span>
        </summary>

        <div class="tw-extra-context">
          <div class="tw-extra-meta">
            <span>
              ROAD: <b>${esc(event.road||"INDEPENDIENTE")}</b>
            </span>

            <span>
              MARCA: <b>${esc(event.brand)}</b>
            </span>
          </div>

          ${championships.length ? `
            <div class="tw-extra-championships">
              <small>CAMPEONATOS INVOLUCRADOS</small>

              <div>
                ${championships.map(c=>
                  `<span>${esc(c)}</span>`
                ).join("")}
              </div>
            </div>
          `:""}

          <div class="tw-event-cards">
            ${matches.map(renderCard).join("")}
          </div>
        </div>
      </details>
    `;
  }).join("");
}

/* =========================================================
   NAVEGACIÓN INTERNA DE LA MATRIZ Y BRACKET
========================================================= */

function jumpToMatch(reference) {
  const [eventId,index] = reference.split(":");

  const anchor = $(`#${CSS.escape(matchAnchor(
    {id:eventId},
    Number(index)
  ))}`);

  if (!anchor) return;

  const accordion = anchor.closest("details");

  if (accordion) accordion.open = true;

  requestAnimationFrame(()=>{
    anchor.scrollIntoView({
      behavior:"smooth",
      block:"center"
    });
  });
}

/* =========================================================
   ABRIR / CERRAR FICHA
========================================================= */

function openTournament(id) {
  const t = state.tournaments.find(x=>
    String(x.id)===String(id)
  );

  if (!t) return;

  state.current = t;
  state.previousFocus = document.activeElement;

  document.body.classList.add("tw-tournament-open");

  renderHero(t);
  renderDraft(t);
  renderLeague(t);
  renderBrackets(t);
  renderEvents(t);
  renderExtras(t);

  detail.classList.add("is-open");
  detail.setAttribute("aria-hidden","false");

  detailScroll.scrollTop=0;

  requestAnimationFrame(()=>{
    detailPanel.focus({preventScroll:true});
  });

  history.replaceState(null,"",
    `tournaments.html?id=${encodeURIComponent(t.id)}`
  );
}

function closeTournament() {
  detail.classList.remove("is-open");
  detail.setAttribute("aria-hidden","true");

  document.body.classList.remove("tw-tournament-open");

  state.current=null;

  history.replaceState(null,"","tournaments.html");

  if (state.previousFocus?.isConnected) {
    state.previousFocus.focus({preventScroll:true});
  }
}

/* =========================================================
   TEMA
========================================================= */

function applyTheme(theme) {
  state.theme=theme==="light"?"light":"dark";

  document.documentElement.dataset.tournamentsTheme=state.theme;

  const light=state.theme==="light";

  $$("[data-theme-icon]").forEach(x=>{
    x.textContent=light?"☾":"☼";
  });

  $$("[data-theme-label]").forEach(x=>{
    x.textContent=light?"OSCURO":"CLARO";
  });

  try {
    localStorage.setItem("tw-tournaments-theme",state.theme);
  } catch(_) {}
}

/* =========================================================
   FILTROS
========================================================= */

function clearFilters() {
  state.brand="all";
  state.formats.clear();
  state.years.clear();

  $$("[data-brand-filters] [data-brand]").forEach(b=>{
    const active=b.dataset.brand==="all";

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

/* =========================================================
   EVENTOS DE INTERFAZ
========================================================= */

root.addEventListener("click",event=>{
  const target = event.target;

  const brand = target.closest(
    "[data-brand-filters] [data-brand]"
  );

  const format = target.closest(
    "[data-format-filters] [data-format]"
  );

  const year = target.closest(
    "[data-year-filters] [data-year]"
  );

  const open = target.closest("[data-open-tournament]");
  const jump = target.closest("[data-jump-match]");

  if (jump) {
    jumpToMatch(jump.dataset.jumpMatch);
    return;
  }

  /* =======================================================
     SELECCIÓN FIJA DE FILA — TABLA DE POSICIONES
     Activa la clase CSS is-selected al tocar una fila.
     Solo permite una fila seleccionada por tabla.
  ======================================================= */

  const standingRow = target.closest(
    ".tw-standings-table tbody tr"
  );

  if (standingRow) {
    const table = standingRow.closest(
      ".tw-standings-table"
    );

    const wasSelected =
      standingRow.classList.contains("is-selected");

    table.querySelectorAll("tbody tr").forEach(row=>{
      row.classList.remove("is-selected");
    });

    if (!wasSelected) {
      standingRow.classList.add("is-selected");
    }

    return;
  }

  const expand = target.closest("[data-standings-expand]");

  if (expand) {
    const wrapper = expand.closest("[data-detail-standings]");
    const tables = $$(".tw-standings-table",wrapper);

    const expanded =
      expand.getAttribute("aria-expanded")==="true";

    const next = !expanded;

    expand.setAttribute("aria-expanded",String(next));

    tables.forEach(table=>{
      table.classList.toggle("is-expanded",next);
    });

    const label = $("span:first-child",expand);
    const icon = $("span:last-child",expand);

    if (label) {
      label.textContent = next
        ? "TABLAS COMPACTAS"
        : "VER TABLA COMPLETA";
    }

    if (icon) {
      icon.textContent = next ? "−" : "＋";
    }

    return;
  }

  if (brand) {
    state.brand=brand.dataset.brand;

    $$("[data-brand-filters] [data-brand]").forEach(b=>{
      const active=b===brand;

      b.classList.toggle("is-active",active);
      b.setAttribute("aria-pressed",String(active));
    });

    renderCatalog();
    return;
  }

  if (format) {
    const value=norm(format.dataset.format);

    state.formats.has(value)
      ? state.formats.delete(value)
      : state.formats.add(value);

    const active=state.formats.has(value);

    format.classList.toggle("is-active",active);
    format.setAttribute("aria-pressed",String(active));

    renderCatalog();
    return;
  }

  if (year) {
    const value=year.dataset.year;

    state.years.has(value)
      ? state.years.delete(value)
      : state.years.add(value);

    const active=state.years.has(value);

    year.classList.toggle("is-active",active);
    year.setAttribute("aria-pressed",String(active));

    renderCatalog();
    return;
  }

  if (open) {
    openTournament(open.dataset.openTournament);
    return;
  }

  if (target.closest("[data-clear-filters]")) {
    clearFilters();
    return;
  }

  if (target.closest("[data-detail-back]")) {
    closeTournament();
    return;
  }

  if (target.closest("[data-theme-toggle]")) {
    applyTheme(state.theme==="dark"?"light":"dark");
  }
});

document.addEventListener("keydown",event=>{
  if (
    event.key==="Escape" &&
    detail.classList.contains("is-open")
  ) {
    closeTournament();
  }
});

/* =========================================================
   INICIO
========================================================= */

async function init() {
  try {
    let saved="dark";

    try {
      saved=localStorage.getItem("tw-tournaments-theme") || "dark";
    } catch(_) {}

    applyTheme(saved);

    await Promise.all([
      loadEvents(),
      loadTournaments()
    ]);

    $("[data-stat-tournaments]").textContent =
      state.tournaments.length;

    $("[data-stat-participants]").textContent=unique(
      state.tournaments.flatMap(t=>{
        const zonedParticipants = phasesOf(t).flatMap(phase=>
          phaseEntries(phase).flatMap(entry=>{
            const matches = phaseMatches(entry);
            const individualMode = tagTeamMode(t,entry);

            const participants = Array.isArray(entry.draft)
              ? participantsOf(
                  t,
                  matches,
                  entry.draft,
                  false,
                  individualMode
                )
              : list(phase.zones).length
                ? participantsFromMatches(
                    matches.map(item=>({
                      ...item,
                      tagTeamAsIndividuals:individualMode
                    })),
                    individualMode
                  )
                : participantsOf(
                    t,
                    matches,
                    t.draft,
                    true,
                    individualMode
                  );

            return participants.map(p=>p.key);
          })
        );

        return zonedParticipants.length
          ? zonedParticipants
          : list(t.draft).map(p=>resolveParticipant(p).key);
      })
    ).length;

    $("[data-stat-matches]").textContent=
      state.tournaments.reduce(
        (total,t)=>total+allMatches(t).length,
        0
      );

    $("[data-stat-events]").textContent=unique(
      state.tournaments.flatMap(t=>
        linkedEvents(t).map(e=>e.id)
      )
    ).length;

    renderFilters();
    renderCatalog();

    const requested=new URLSearchParams(location.search).get("id");

    if (requested) openTournament(requested);

  } catch(error) {
    console.error("[Tournament Engine]",error);

    grid.innerHTML=`
      <div class="tw-tournaments-error">
        <strong>NO SE PUDO CARGAR EL ARCHIVO</strong>
        <p>${esc(error.message)}</p>
        <small>
          Revisá los JSON de data/torneos y las fuentes de eventos.
        </small>
      </div>`;
  }
}

init();
