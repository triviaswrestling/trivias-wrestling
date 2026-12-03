
/* ============================================================
   TRIVIAS WRESTLING — RANKING ENGINE
   ACTUAL / HISTÓRICO / MARCA
   Individual + Teams & Stables
   ============================================================ */

(async function () {
"use strict";

/* ============================================================
   01. CONFIGURACIÓN
============================================================ */

const root = document.querySelector("[data-page-content]");
if (!root) return;

const $ = (s, p = root) => p.querySelector(s);

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;",
  "<":"&lt;",
  ">":"&gt;",
  '"':"&quot;",
  "'":"&#39;"
}[c]));

const CONFIG = {
  WIN: 3,
  DRAW: 1,
  RUMBLE: 10,
  MAIN_MONTHS: 6,
  TIE_MONTHS: 12,
  VISIBLE_POSITIONS: 8
};

const SOURCES = [
  {id:"raw", name:"RAW", path:"data/weekly/raw.json"},
  {id:"smackdown", name:"SMACKDOWN", path:"data/weekly/smackdown.json"},
  {id:"nxt", name:"NXT", path:"data/weekly/nxt.json"},
  {id:"speed", name:"SPEED", path:"data/weekly/speed.json"},
  {id:"aaa", name:"AAA", path:"data/weekly/AAA.json"},
  {id:"aew", name:"AEW", path:"data/weekly/AEW.json"},
  {id:"tna", name:"TNA", path:"data/weekly/TNA.json"},
  {id:"ple", name:"PLE", path:"data/events/PLE.json"},
  {id:"lives", name:"LIVE SHOWS", path:"data/events/lives.json"},
  {id:"speciales", name:"ESPECIALES", path:"data/events/speciales.json"},
  {id:"takeovers", name:"TAKEOVERS", path:"data/events/takeovers.json"}
];

const BRANDS = [
  {id:"RAW", name:"RAW"},
  {id:"Smackdown", name:"SMACKDOWN"},
  {id:"NXT", name:"NXT"},
  {id:"AAA", name:"AAA"}
];

const now = new Date();

/* ============================================================
   02. FECHAS Y UTILIDADES
============================================================ */

function parseDate(value) {
  if (!value) return null;

  if (value instanceof Date) return value;

  const s = String(value).trim();

  let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (m) {
    return new Date(+m[3], +m[2]-1, +m[1]);
  }

  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (m) {
    return new Date(+m[1], +m[2]-1, +m[3]);
  }

  const d = new Date(s);

  return Number.isNaN(d.getTime()) ? null : d;
}

function monthsAgo(months) {
  const d = new Date(now);
  d.setMonth(d.getMonth() - months);
  return d;
}

function cleanName(value) {
  return String(value ?? "").trim();
}

function normalize(value) {
  return cleanName(value).toLocaleLowerCase("es");
}

function isRumble(match, eventName) {
  const text = normalize([
    match?.type,
    match?.match,
    match?.name,
    match?.stipulation,
    eventName
  ].join(" "));

  return text.includes("royal rumble");
}

function getWinner(match) {
  return normalize(
    match?.winner ||
    match?.winnerId ||
    match?.winningWrestler ||
    ""
  );
}

/* ============================================================
   03. SISTEMA DE PUNTUACIÓN
============================================================ */

function resultPoints(match, scoreA, scoreB, eventName) {

  if (
    match?.noContest ||
    normalize(match?.result) === "no contest"
  ) {
    return [0,0];
  }

  if (isRumble(match,eventName)) {
    return [0,0];
  }

  const a = Number(scoreA);
  const b = Number(scoreB);

  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return [0,0];
  }

  if (a === b) {
    return [CONFIG.DRAW,CONFIG.DRAW];
  }

  return a > b
    ? [CONFIG.WIN,0]
    : [0,CONFIG.WIN];
}

function rumblePoints(names, match) {

  const winner = getWinner(match);

  if (!winner) {
    return names.map(() => 0);
  }

  return names.map(name =>
    normalize(name) === winner
      ? CONFIG.RUMBLE
      : 0
  );
}

/* ============================================================
   04. CARGA DEL ROSTER Y TEAMS
============================================================ */

let wrestlers = [];
let teams = [];

try {

  const [rosterModule,teamsModule] = await Promise.all([
    import("../luchadores.js"),
    import("../equipos.js")
  ]);

  wrestlers = rosterModule.wrestlers || [];
  teams = teamsModule.teams || [];

} catch(error) {

  console.error(
    "Ranking: error cargando roster/equipos",
    error
  );

}

/* ============================================================
   05. IDENTIFICACIÓN
============================================================ */

const rosterMap = new Map();

wrestlers.forEach(w => {

  rosterMap.set(normalize(w.id),w.id);
  rosterMap.set(normalize(w.name),w.id);

});

const wrestlerById = new Map(
  wrestlers.map(w => [normalize(w.id),w])
);

function getRosterId(name) {

  const key = normalize(name);

  return rosterMap.get(key) || cleanName(name);

}

function getWrestlerImage(id) {

  const wrestler = wrestlerById.get(normalize(id));

  if (!wrestler) return "";

  const timeline = wrestler.timeline || [];

  const actual = timeline.find(t => !t.to && t.image);

  return (
    actual?.image ||
    timeline.find(t => t.image)?.image ||
    ""
  );

}

/* ============================================================
   06. CARGA DE JSON
============================================================ */

async function loadSource(source) {

  try {

    const response = await fetch(source.path);

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const data = await response.json();

    return {
      ...source,
      data,
      available:true
    };

  } catch(error) {

    console.warn(
      "Ranking: fuente no disponible:",
      source.path,
      error
    );

    return {
      ...source,
      data:null,
      available:false
    };

  }

}

const loadedSources = await Promise.all(
  SOURCES.map(loadSource)
);

/* ============================================================
   07. ESTADÍSTICAS
============================================================ */

function createStat(id,name,image="") {

  return {
    id,
    name,
    image,

    points:0,
    recentPoints:0,
    tiePoints:0,

    wins:0,
    draws:0,
    losses:0,

    recentWins:0,
    recentDraws:0,
    recentLosses:0,

    matches:0,
    dates:[]
  };

}

const individualStats = new Map();
const collectiveStats = new Map();

function getIndividual(id) {

  if (!individualStats.has(id)) {

    const wrestler = wrestlerById.get(normalize(id));

    individualStats.set(
      id,
      createStat(
        id,
        wrestler?.name || id,
        getWrestlerImage(id)
      )
    );

  }

  return individualStats.get(id);

}

function getCollective(team) {

  const key = normalize(team.name);

  if (!collectiveStats.has(key)) {

    collectiveStats.set(
      key,
      createStat(
        key,
        team.name,
        team.image || ""
      )
    );

  }

  return collectiveStats.get(key);

}

/* ============================================================
   08. IDENTIFICACIÓN HISTÓRICA DE TEAMS
============================================================ */

function teamMembersAt(team,date) {

  if (team.timeline?.length) {

    const timeline = team.timeline.find(t => {

      const from = parseDate(t.from);
      const to = parseDate(t.to);

      return (
        (!from || !date || date >= from) &&
        (!to || !date || date <= to)
      );

    });

    if (timeline?.members?.length) {

      return timeline.members.map(member =>
        cleanName(
          typeof member === "string"
            ? member
            : member.id || member.name
        )
      );

    }

  }

  return (
    Array.isArray(team.id)
      ? team.id.map(cleanName)
      : []
  );

}

function findTeam(members,date) {

  if (!members?.length) return null;

  const wanted = members
    .map(normalize)
    .sort()
    .join("|");

  return teams.find(team => {

    const actual = teamMembersAt(team,date)
      .map(normalize)
      .sort()
      .join("|");

    return actual === wanted;

  }) || null;

}

/* ============================================================
   09. REGISTRAR RESULTADOS
============================================================ */

function addResult(stat,points,date) {

  points = Number(points) || 0;

  stat.points += points;
  stat.matches++;

  if (points === CONFIG.WIN ||
      points === CONFIG.RUMBLE) {

    stat.wins++;

  } else if (points === CONFIG.DRAW) {

    stat.draws++;

  } else {

    stat.losses++;

  }

  if (!date) return;

  stat.dates.push(date);

  const recentCutoff = monthsAgo(CONFIG.MAIN_MONTHS);
  const tieCutoff = monthsAgo(CONFIG.TIE_MONTHS);

  if (date >= recentCutoff) {

    stat.recentPoints += points;

    if (points === CONFIG.WIN ||
        points === CONFIG.RUMBLE) {

      stat.recentWins++;

    } else if (points === CONFIG.DRAW) {

      stat.recentDraws++;

    } else {

      stat.recentLosses++;

    }

  }

  if (date >= tieCutoff) {
    stat.tiePoints += points;
  }

}

/* ============================================================
   10. NORMALIZAR EVENTOS
============================================================ */

function extractMatches(data) {

  const result = [];

  if (!data || typeof data !== "object") {
    return result;
  }

  function addEvent(eventId,event) {

    if (!event || typeof event !== "object") return;

    if (!Array.isArray(event.matches)) return;

    event.matches.forEach(match => {

      result.push({

        match,

        date:parseDate(event.date),

        eventName:
          event.name ||
          event.title ||
          eventId,

        eventId

      });

    });

  }

  if (data.shows && typeof data.shows === "object") {

    Object.entries(data.shows).forEach(
      ([id,event]) => addEvent(id,event)
    );

    return result;

  }

  Object.entries(data).forEach(([id,event]) => {

    addEvent(id,event);

  });

  return result;

}

/* ============================================================
   11. PROCESAMIENTO UNIFICADO
============================================================ */

function processEntry(
  entry,
  addIndividual,
  addCollective
) {

  const match = entry.match;
  const date = entry.date;
  const eventName = entry.eventName;

  if (!match) return;

  /* ----------------------------------------------------------
     ARRAY SIMPLE

     ["Bryan Danielson","John Cena",4,0]
  ---------------------------------------------------------- */

  if (Array.isArray(match)) {

    if (match.length < 4) return;

    const names = [
      cleanName(match[0]),
      cleanName(match[1])
    ];

    const points = resultPoints(
      {},
      match[2],
      match[3],
      eventName
    );

    names.forEach((name,i) => {
      addIndividual(name,points[i],date);
    });

    return;

  }

  if (typeof match !== "object") return;

  /* ----------------------------------------------------------
     FATAL 4-WAY / MULTI-PERSON
  ---------------------------------------------------------- */

  if (Array.isArray(match.participants)) {

    const names = match.participants.map(cleanName);

    if (isRumble(match,eventName)) {

      const points = rumblePoints(names,match);

      names.forEach((name,i) => {
        addIndividual(name,points[i],date);
      });

      return;

    }

    const scores = (match.scores || []).map(Number);

    if (
      !names.length ||
      scores.length !== names.length ||
      scores.some(s => !Number.isFinite(s))
    ) return;

    const highest = Math.max(...scores);
    const tied = scores.filter(s => s === highest).length;

    names.forEach((name,i) => {

      let points = 0;

      if (scores.every(s => s === highest)) {
        points = CONFIG.DRAW;
      } else if (scores[i] === highest) {
        points = tied > 1
          ? CONFIG.DRAW
          : CONFIG.WIN;
      }

      addIndividual(name,points,date);

    });

    return;

  }

  /* ----------------------------------------------------------
     TAG TEAM / TRIOS / MULTI-TAG
  ---------------------------------------------------------- */

  if (
    Array.isArray(match.team1) &&
    Array.isArray(match.team2)
  ) {

    const points = resultPoints(
      match,
      match.score1,
      match.score2,
      eventName
    );

    match.team1.forEach(name => {
      addIndividual(name,points[0],date);
    });

    match.team2.forEach(name => {
      addIndividual(name,points[1],date);
    });

    const teamA = findTeam(match.team1,date);
    const teamB = findTeam(match.team2,date);

    if (teamA) addCollective(teamA,points[0],date);
    if (teamB) addCollective(teamB,points[1],date);

    return;

  }

  /* ----------------------------------------------------------
     SINGLES
  ---------------------------------------------------------- */

  if (match.wrestler1 && match.wrestler2) {

    const a = cleanName(match.wrestler1);
    const b = cleanName(match.wrestler2);

    let points;

    if (isRumble(match,eventName)) {

      points = rumblePoints([a,b],match);

    } else {

      points = resultPoints(
        match,
        match.score1,
        match.score2,
        eventName
      );

    }

    addIndividual(a,points[0],date);
    addIndividual(b,points[1],date);

    return;

  }

  /* ----------------------------------------------------------
     WINNER / LOSER
  ---------------------------------------------------------- */

  const winner = cleanName(
    match.winner || match.winnerId
  );

  const loser = cleanName(
    match.loser || match.loserId
  );

  if (winner) {

    const points = isRumble(match,eventName)
      ? CONFIG.RUMBLE
      : CONFIG.WIN;

    addIndividual(winner,points,date);

    if (loser) {
      addIndividual(loser,0,date);
    }

  }

}

/* ============================================================
   12. PROCESAR TODAS LAS FUENTES
============================================================ */

loadedSources.forEach(source => {

  if (!source.data) return;

  extractMatches(source.data).forEach(entry => {

    processEntry(
      entry,

      (name,points,date) => {
        const id = getRosterId(name);
        addResult(getIndividual(id),points,date);
      },

      (team,points,date) => {
        addResult(getCollective(team),points,date);
      }

    );

  });

});

/* ============================================================
   13. CLASIFICACIONES POR AÑO
============================================================ */

const yearlyIndividuals = new Map();
const yearlyCollectives = new Map();

function getYearBucket(map,year) {

  if (!map.has(year)) {
    map.set(year,new Map());
  }

  return map.get(year);

}

function buildYearly() {

  loadedSources.forEach(source => {

    if (!source.data) return;

    extractMatches(source.data).forEach(entry => {

      if (!entry.date) return;

      const year = entry.date.getFullYear();

      const individualBucket = getYearBucket(
        yearlyIndividuals,
        year
      );

      const collectiveBucket = getYearBucket(
        yearlyCollectives,
        year
      );

      function addYearIndividual(name,points) {

        const id = getRosterId(name);

        if (!individualBucket.has(id)) {

          const wrestler = wrestlerById.get(normalize(id));

          individualBucket.set(
            id,
            createStat(
              id,
              wrestler?.name || name,
              getWrestlerImage(id)
            )
          );

        }

        addResult(
          individualBucket.get(id),
          points,
          entry.date
        );

      }

      function addYearCollective(team,points) {

        if (!team) return;

        const key = normalize(team.name);

        if (!collectiveBucket.has(key)) {

          collectiveBucket.set(
            key,
            createStat(
              key,
              team.name,
              team.image || ""
            )
          );

        }

        addResult(
          collectiveBucket.get(key),
          points,
          entry.date
        );

      }

      processEntry(
        entry,
        addYearIndividual,
        addYearCollective
      );

    });

  });

}

buildYearly();

/* ============================================================
   14. CLASIFICACIONES POR FUENTE
============================================================ */

function sourceStats(source) {

  const individual = new Map();
  const collective = new Map();

  function addIndividual(name,points) {

    const id = getRosterId(name);

    if (!individual.has(id)) {

      const wrestler = wrestlerById.get(normalize(id));

      individual.set(
        id,
        createStat(
          id,
          wrestler?.name || name,
          getWrestlerImage(id)
        )
      );

    }

    addResult(individual.get(id),points,null);

  }

  function addCollective(team,points) {

    if (!team) return;

    const key = normalize(team.name);

    if (!collective.has(key)) {

      collective.set(
        key,
        createStat(
          key,
          team.name,
          team.image || ""
        )
      );

    }

    addResult(collective.get(key),points,null);

  }

  if (source?.data) {

    extractMatches(source.data).forEach(entry => {

      processEntry(
        entry,
        addIndividual,
        addCollective
      );

    });

  }

  return {
    individual:[...individual.values()],
    collective:[...collective.values()]
  };

}

/* ============================================================
   15. MARCAS
============================================================ */

function getBrand(wrestler) {

  const brand = normalize(wrestler?.brand);

  if (brand === "raw") return "RAW";
  if (brand === "smackdown") return "Smackdown";
  if (brand === "nxt") return "NXT";
  if (brand === "aaa") return "AAA";

  return null;

}

/* ============================================================
   16. ORDEN DE CLASIFICACIÓN
============================================================ */

function rankSort(a,b,mode="current") {

  if (mode === "current") {

    return (
      b.points - a.points ||
      b.tiePoints - a.tiePoints ||
      b.wins - a.wins ||
      b.draws - a.draws ||
      a.name.localeCompare(b.name,"es")
    );

  }

  return (
    b.points - a.points ||
    b.wins - a.wins ||
    b.draws - a.draws ||
    a.name.localeCompare(b.name,"es")
  );

}

function getAllIndividual() {
  return [...individualStats.values()];
}

function getAllCollective() {
  return [...collectiveStats.values()];
}

/* ============================================================
   17. ESTILOS
============================================================ */

const style = document.createElement("style");

style.textContent = `

body[data-page="ranking"] {
  --rk-bg:#090909;
  --rk-panel:#111;
  --rk-card:#171717;
  --rk-border:#383838;
  --rk-text:#f0f0f0;
  --rk-muted:#999;
  --rk-metal:#c5c5c5;
  --rk-gold:#e5c66f;
  --rk-red:#d74436;
  --rk-orange:#ed813b;

  background:var(--rk-bg);
  color:var(--rk-text);
}

/* MODO CLARO */

html[data-theme="light"] body[data-page="ranking"],
body[data-theme="light"][data-page="ranking"],
body.light-mode[data-page="ranking"] {

  --rk-bg:#ededed;
  --rk-panel:#fff;
  --rk-card:#e2e2e2;
  --rk-border:#aaa;
  --rk-text:#151515;
  --rk-muted:#626262;
  --rk-metal:#555;
  --rk-gold:#a47b25;
  --rk-red:#bd382d;
  --rk-orange:#bd612b;

}

/* CONTENEDOR */

.rk-page {
  width:100%;
  overflow:hidden;
}

.rk-section {
  padding:24px 0 38px;
  border-bottom:3px solid var(--rk-border);
}

.rk-section-heading {
  padding:22px 16px;
  position:relative;
  background:linear-gradient(
    110deg,
    var(--rk-card),
    var(--rk-panel)
  );
  border-top:1px solid var(--rk-border);
  border-bottom:2px solid var(--rk-gold);
}

.rk-section-heading .eyebrow {
  color:var(--rk-orange);
  font:900 10px Inter,sans-serif;
  letter-spacing:.22em;
}

.rk-section-heading h2 {
  margin:5px 0;
  color:var(--rk-text);
  font:900 clamp(32px,7vw,48px)/.95 "Barlow Condensed",sans-serif;
  text-transform:uppercase;
}

.rk-section-heading p {
  margin:7px 0 0;
  color:var(--rk-muted);
  font:500 11px Inter,sans-serif;
  line-height:1.5;
}

.rk-section-content {
  padding-top:16px;
}

.rk-group-heading {
  padding:17px 16px 10px;
  display:flex;
  align-items:center;
  gap:10px;
}

.rk-group-heading::before {
  content:"";
  width:4px;
  height:24px;
  background:var(--rk-orange);
}

.rk-group-heading h3 {
  margin:0;
  font:900 24px "Barlow Condensed",sans-serif;
  text-transform:uppercase;
  color:var(--rk-text);
}

.rk-group-heading small {
  display:block;
  margin-top:3px;
  color:var(--rk-muted);
  font:800 9px Inter,sans-serif;
  letter-spacing:.12em;
}

/* TORRES */

.rk-carousel {
  display:flex;
  gap:15px;
  overflow-x:auto;
  padding:12px 16px 20px;
  scroll-snap-type:x mandatory;
  scrollbar-width:thin;
  scrollbar-color:#777 transparent;
}

.rk-tower {
  flex:0 0 min(87vw,390px);
  max-width:390px;
  min-width:0;
  height:fit-content;
  overflow:hidden;
  scroll-snap-align:start;
  background:var(--rk-panel);
  border:1px solid var(--rk-border);
  box-shadow:0 7px 20px rgba(0,0,0,.15);
}

/* CABECERA */

.rk-tower-head {
  padding:13px 14px;
  background:linear-gradient(
    115deg,
    var(--rk-card),
    var(--rk-panel)
  );
  border-bottom:2px solid var(--rk-gold);
}

.rk-tower-head small {
  color:var(--rk-muted);
  font:900 9px Inter,sans-serif;
  letter-spacing:.18em;
}

.rk-tower-head h4 {
  margin:4px 0 0;
  color:var(--rk-text);
  font:900 26px "Barlow Condensed",sans-serif;
  text-transform:uppercase;
}

/* LÍDER */

.rk-leader {
  position:relative;
  min-height:225px;
  display:flex;
  align-items:flex-end;
  overflow:hidden;
  background:
    linear-gradient(
      0deg,
      #080808 0%,
      rgba(0,0,0,.65) 48%,
      #292929 100%
    );
}

.rk-leader img {
  position:absolute;
  right:0;
  bottom:0;
  height:100%;
  width:72%;
  object-fit:contain;
  object-position:bottom right;
}

.rk-leader-shade {
  position:absolute;
  inset:0;
  background:linear-gradient(
    90deg,
    rgba(0,0,0,.98),
    rgba(0,0,0,.78) 43%,
    transparent 100%
  );
}

.rk-leader-info {
  position:relative;
  z-index:1;
  width:78%;
  padding:17px 14px;
  color:#fff;
  text-shadow:0 2px 6px #000;
}

.rk-number-one {
  color:#e5c66f;
  font:900 10px Inter,sans-serif;
  letter-spacing:.18em;
}

.rk-leader-info h5 {
  margin:8px 0;
  font:900 clamp(27px,7vw,34px)/.95 "Barlow Condensed",sans-serif;
  text-transform:uppercase;
  overflow-wrap:anywhere;
}

.rk-leader-info b {
  display:block;
  color:#e5c66f;
  font:900 25px "Barlow Condensed",sans-serif;
}

.rk-leader-info small {
  display:block;
  margin-top:5px;
  color:#ccc;
  font:700 9px Inter,sans-serif;
  line-height:1.5;
}

/* RESTO DE POSICIONES */

.rk-row {
  display:grid;
  grid-template-columns:32px minmax(0,1fr) auto 44px;
  gap:8px;
  align-items:center;
  min-height:59px;
  padding:8px 11px;
  border-top:1px solid var(--rk-border);
  opacity:0;
  transform:translateY(10px);
  animation:rk-enter .4s ease forwards;
}

.rk-pos {
  color:var(--rk-muted);
  font:900 21px "Barlow Condensed",sans-serif;
}

.rk-row:nth-child(2) .rk-pos,
.rk-row:nth-child(3) .rk-pos,
.rk-row:nth-child(4) .rk-pos {
  color:var(--rk-gold);
}

.rk-row-name {
  min-width:0;
  color:var(--rk-text);
  font:900 15px "Barlow Condensed",sans-serif;
  text-transform:uppercase;
  overflow-wrap:anywhere;
}

.rk-row-name small {
  display:block;
  margin-top:3px;
  color:var(--rk-muted);
  font:700 9px Inter,sans-serif;
}

.rk-points {
  color:var(--rk-gold);
  text-align:right;
  font:900 20px "Barlow Condensed",sans-serif;
}

.rk-row img {
  width:38px;
  height:44px;
  object-fit:contain;
  object-position:center;
  background:var(--rk-card);
}

.rk-row-placeholder {
  width:38px;
  height:44px;
  display:block;
}

/* ESTADOS */

.rk-empty {
  padding:25px 16px;
  color:var(--rk-muted);
  font:700 12px Inter,sans-serif;
  text-align:center;
}

.rk-source-status {
  padding:10px 16px;
  color:var(--rk-muted);
  font:700 10px Inter,sans-serif;
}

.rk-source-status span {
  color:var(--rk-gold);
}

/* ANIMACIONES */

@keyframes rk-enter {
  to {
    opacity:1;
    transform:translateY(0);
  }
}

/* SCROLL */

.rk-carousel::-webkit-scrollbar {
  height:5px;
}

.rk-carousel::-webkit-scrollbar-thumb {
  background:#777;
  border-radius:5px;
}

/* PC */

@media(min-width:900px) {

  .rk-carousel {
    gap:18px;
  }

  .rk-tower {
    flex-basis:min(31vw,390px);
  }

  .rk-section-heading {
    padding:28px 24px;
  }

}

/* MÓVIL */

@media(max-width:520px) {

  .rk-tower {
    flex-basis:87vw;
  }

  .rk-leader {
    min-height:205px;
  }

  .rk-leader-info h5 {
    font-size:29px;
  }

}

`;

document.head.appendChild(style);

/* ============================================================
   18. INTERFAZ HTML
============================================================ */

root.innerHTML = `

<div class="rk-page">

  <section class="page-hero">
    <div class="eyebrow">
      TRIVIAS WRESTLING / POWER INDEX
    </div>

    <h1>RANKINGS</h1>

    <p class="lead">
      La escala de poder del universo Trivias Wrestling.
    </p>
  </section>

  <!-- ACTUAL -->

  <section class="rk-section" id="ranking-actual">

    <header class="rk-section-heading">

      <div class="eyebrow">
        POWER INDEX / 01
      </div>

      <h2>ACTUAL</h2>

      <p>
        Rendimiento competitivo de los últimos seis meses.
        El desempate utiliza el acumulado de los últimos doce meses.
      </p>

    </header>

    <div class="rk-section-content" id="rk-current"></div>

  </section>

  <!-- HISTÓRICO -->

  <section class="rk-section" id="ranking-historico">

    <header class="rk-section-heading">

      <div class="eyebrow">
        RECORDS / 02
      </div>

      <h2>HISTÓRICO</h2>

      <p>
        Clasificaciones anuales individuales y colectivas.
        Cada temporada conserva sus propios resultados.
      </p>

    </header>

    <div class="rk-section-content" id="rk-history"></div>

  </section>

  <!-- MARCA -->

  <section class="rk-section" id="ranking-marcas">

    <header class="rk-section-heading">

      <div class="eyebrow">
        BRAND INDEX / 03
      </div>

      <h2>MARCA</h2>

      <p>
        Clasificaciones independientes según los combates
        registrados en cada fuente.
      </p>

    </header>

    <div class="rk-section-content" id="rk-brands"></div>

  </section>

  <div class="rk-source-status" id="rk-status"></div>

</div>

`;

/* ============================================================
   19. CONSTRUIR FILAS
============================================================ */

function makeRow(stat,position,index) {

  const image = stat.image
    ? `
      <img
        src="${esc(stat.image)}"
        alt=""
        loading="lazy"
      >
    `
    : `<span class="rk-row-placeholder"></span>`;

  return `

    <div class="rk-row" style="animation-delay:${Math.min(index*35,500)}ms">

      <span class="rk-pos">
        #${position}
      </span>

      <span class="rk-row-name">

        ${esc(stat.name)}

        <small>
          ${stat.wins}V · ${stat.draws}E · ${stat.losses}D
        </small>

      </span>

      <span class="rk-points">
        ${stat.points}
      </span>

      ${image}

    </div>

  `;

}

/* ============================================================
   20. CONSTRUIR TORRES
============================================================ */

function makeTower(title,subtitle,stats,mode="history") {

  const sorted = stats
    .filter(stat => stat.matches > 0)
    .slice()
    .sort((a,b) => rankSort(a,b,mode));

  if (!sorted.length) {

    return `

      <article class="rk-tower">

        <header class="rk-tower-head">
          <small>${esc(subtitle)}</small>
          <h4>${esc(title)}</h4>
        </header>

        <div class="rk-empty">
          SIN RESULTADOS REGISTRADOS
        </div>

      </article>

    `;

  }

  const top = sorted[0];

  const leaderImage = top.image
    ? `
      <img
        src="${esc(top.image)}"
        alt=""
        loading="lazy"
      >
    `
    : "";

  const rows = sorted.slice(1).map((stat,index) =>
    makeRow(stat,index+2,index)
  ).join("");

  return `

    <article class="rk-tower">

      <header class="rk-tower-head">

        <small>
          ${esc(subtitle)}
        </small>

        <h4>
          ${esc(title)}
        </h4>

      </header>

      <div class="rk-leader">

        ${leaderImage}

        <div class="rk-leader-shade"></div>

        <div class="rk-leader-info">

          <span class="rk-number-one">
            #1 / RANKING LEADER
          </span>

          <h5>
            ${esc(top.name)}
          </h5>

          <b>
            ${top.points} PTS
          </b>

          <small>
            ${top.wins} victorias ·
            ${top.draws} empates ·
            ${top.losses} derrotas
          </small>

        </div>

      </div>

      ${rows}

    </article>

  `;

}

/* ============================================================
   21. RENDERIZAR GRUPOS
============================================================ */

function renderGroup(container,title,subtitle,towers,mode="history") {

  const html = `

    <div class="rk-group">

      <header class="rk-group-heading">

        <div>
          <h3>${esc(title)}</h3>
          <small>${esc(subtitle)}</small>
        </div>

      </header>

      <div class="rk-carousel">

        ${
          towers.length
            ? towers.map(t =>
                makeTower(
                  t.title,
                  t.subtitle,
                  t.stats,
                  mode
                )
              ).join("")
            : `<p class="rk-empty">NO HAY DATOS DISPONIBLES</p>`
        }

      </div>

    </div>

  `;

  container.insertAdjacentHTML("beforeend",html);

}

/* ============================================================
   22. ACTUAL
============================================================ */

function renderCurrent() {

  const container = $("#rk-current");

  container.innerHTML = "";

  const individual = getAllIndividual();
  const collective = getAllCollective();

  /* MARCAS */

  const brandTowers = BRANDS.map(brand => {

    const stats = individual
      .filter(stat => {

        const wrestler = wrestlerById.get(
          normalize(stat.id)
        );

        return getBrand(wrestler) === brand.id;

      })
      .map(stat => ({

        ...stat,

        points:stat.recentPoints,

        tiePoints:stat.tiePoints

      }));

    return {

      title:brand.name,

      subtitle:"ÚLTIMOS 6 MESES",

      stats

    };

  });

  renderGroup(
    container,
    "INDIVIDUAL",
    "CLASIFICACIÓN POR MARCA",
    brandTowers,
    "current"
  );

  /* COLECTIVO */

  renderGroup(
    container,
    "TEAMS & STABLES",
    "CLASIFICACIÓN COLECTIVA / ÚLTIMOS 6 MESES",
    [{
      title:"TEAMS & STABLES",
      subtitle:"POWER INDEX COLECTIVO",
      stats:collective.map(stat => ({
        ...stat,
        points:stat.recentPoints,
        tiePoints:stat.tiePoints
      }))
    }],
    "current"
  );

}

/* ============================================================
   23. HISTÓRICO
============================================================ */

function renderHistory() {

  const container = $("#rk-history");

  container.innerHTML = "";

  const years = [...yearlyIndividuals.keys()]
    .sort((a,b) => b-a);

  if (!years.length) {

    container.innerHTML = `
      <p class="rk-empty">
        TODAVÍA NO HAY RESULTADOS CON FECHAS VÁLIDAS.
      </p>
    `;

    return;

  }

  years.forEach(year => {

    const individuals = [
      ...(yearlyIndividuals.get(year)?.values() || [])
    ];

    const collectives = [
      ...(yearlyCollectives.get(year)?.values() || [])
    ];

    renderGroup(
      container,
      String(year),
      "RANKING INDIVIDUAL / TEMPORADA",
      [{
        title:"GLOBAL",
        subtitle:`TODAS LAS MARCAS / ${year}`,
        stats:individuals
      }],
      "history"
    );

    renderGroup(
      container,
      "TEAMS & STABLES",
      `CLASIFICACIÓN COLECTIVA / ${year}`,
      [{
        title:"GLOBAL",
        subtitle:`TEAMS & STABLES / ${year}`,
        stats:collectives
      }],
      "history"
    );

  });

}

/* ============================================================
   24. MARCA / FUENTES
============================================================ */

function renderBrands() {

  const container = $("#rk-brands");

  container.innerHTML = "";

  loadedSources.forEach(source => {

    if (!source.data) return;

    const data = sourceStats(source);

    renderGroup(
      container,
      source.name,
      "RANKING INDIVIDUAL / FUENTE EXCLUSIVA",
      [{
        title:source.name,
        subtitle:"INDIVIDUAL",
        stats:data.individual
      }],
      "history"
    );

    renderGroup(
      container,
      "TEAMS & STABLES",
      `RANKING COLECTIVO / ${source.name}`,
      [{
        title:source.name,
        subtitle:"COLECTIVO",
        stats:data.collective
      }],
      "history"
    );

  });

}

/* ============================================================
   25. INICIALIZACIÓN
============================================================ */

renderCurrent();

renderHistory();

renderBrands();

const available = loadedSources.filter(
  source => source.available
).length;

$("#rk-status").innerHTML = `

  FUENTES DISPONIBLES:
  <span>${available}/${SOURCES.length}</span>

  ·

  WRESTLERS:
  <span>${wrestlers.length}</span>

  ·

  TEAMS:
  <span>${teams.length}</span>

`;

console.info(
  "Trivias Wrestling / Ranking Engine listo.",
  {
    wrestlers:wrestlers.length,
    teams:teams.length,
    sources:available,
    years:[...yearlyIndividuals.keys()].sort()
  }
);

})();
