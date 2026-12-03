
/* ============================================================
   TRIVIAS WRESTLING — RANKING ENGINE
   Actual / Histórico / Marca
   ============================================================ */

(async function () {
"use strict";

const root = document.querySelector("[data-page-content]");
if (!root) return;

const $ = (s, p = root) => p.querySelector(s);

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;",
  "<":"&lt;",
  ">":"&gt;",
  '"':"&quot;",
  "'":"&#39;"
}[c]));

const WIN = 3;
const DRAW = 1;
const RUMBLE = 10;
const MAIN_MONTHS = 6;
const TIE_MONTHS = 12;
const VISIBLE_POSITIONS = 8;

const SOURCES = [
  {id:"raw", name:"RAW", path:"data/weekly/raw.json"},
  {id:"smackdown", name:"SmackDown", path:"data/weekly/smackdown.json"},
  {id:"nxt", name:"NXT", path:"data/weekly/nxt.json"},
  {id:"speed", name:"Speed", path:"data/weekly/speed.json"},
  {id:"aaa", name:"AAA", path:"data/weekly/AAA.json"},
  {id:"ple", name:"PLE", path:"data/events/PLE.json"},
  {id:"lives", name:"Lives", path:"data/events/lives.json"},
  {id:"speciales", name:"Especiales", path:"data/events/speciales.json"},
  {id:"takeovers", name:"TakeOvers", path:"data/events/takeovers.json"}
];

const BRAND_TOWERS = [
  {id:"RAW", name:"RAW"},
  {id:"Smackdown", name:"SMACKDOWN"},
  {id:"NXT", name:"NXT"},
  {id:"AAA", name:"AAA"}
];

const now = new Date();

function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;

  const s = String(value).trim();

  let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (m) return new Date(+m[3], +m[2]-1, +m[1]);

  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (m) return new Date(+m[1], +m[2]-1, +m[3]);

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

function isDraw(a, b) {
  return Number(a) === Number(b);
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

function resultPoints(match, scoreA, scoreB, eventName) {
  if (
    match?.noContest ||
    normalize(match?.result) === "no contest"
  ) {
    return [0, 0];
  }

  if (isRumble(match, eventName)) {
    return [0, 0];
  }

  const a = Number(scoreA);
  const b = Number(scoreB);

  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return [0, 0];
  }

  if (a === b) return [DRAW, DRAW];

  return a > b ? [WIN, 0] : [0, WIN];
}

function getRosterId(name, rosterMap) {
  const key = normalize(name);
  return rosterMap.get(key) || cleanName(name);
}

/* ------------------------------------------------------------
   CARGA DE BASES
------------------------------------------------------------ */

let wrestlers = [];
let teams = [];

try {
  const [rosterModule, teamsModule] = await Promise.all([
    import("../luchadores.js"),
    import("../equipos.js")
  ]);

  wrestlers = rosterModule.wrestlers || [];
  teams = teamsModule.teams || [];

} catch (error) {
  console.error(
    "Ranking: error cargando roster/equipos",
    error
  );
}

const rosterMap = new Map();

wrestlers.forEach(w => {
  rosterMap.set(normalize(w.id), w.id);
  rosterMap.set(normalize(w.name), w.id);
});

const wrestlerById = new Map(
  wrestlers.map(w => [normalize(w.id), w])
);

/* ------------------------------------------------------------
   CARGA DE JSON
------------------------------------------------------------ */

async function loadSource(source) {
  try {
    const response = await fetch(source.path);

    if (!response.ok) {
      console.warn("Ranking: JSON no disponible:", source.path);
      return {...source, data:null};
    }

    const data = await response.json();

    return {...source, data};

  } catch (error) {
    console.warn("Ranking: fuente no disponible:", source.path);

    return {...source, data:null};
  }
}

const loadedSources = await Promise.all(
  SOURCES.map(loadSource)
);

/* ------------------------------------------------------------
   ESTADÍSTICAS
------------------------------------------------------------ */

function createStat(id, name, image = "") {
  return {
    id,
    name,
    image,
    points:0,
    recentPoints:0,
    wins:0,
    draws:0,
    losses:0,
    matches:0,
    dates:[]
  };
}

const individualStats = new Map();
const collectiveStats = new Map();

function getIndividual(id) {
  if (!individualStats.has(id)) {
    const w = wrestlerById.get(normalize(id));

    individualStats.set(
      id,
      createStat(
        id,
        w?.name || id,
        w?.timeline?.find(t => t.image)?.image || ""
      )
    );
  }

  return individualStats.get(id);
}

function teamMembersAt(team, date) {
  if (team.timeline?.length) {
    const timeline = team.timeline.find(t => {
      const from = parseDate(t.from);
      const to = parseDate(t.to);

      return (!from || !date || date >= from) &&
        (!to || !date || date <= to);
    });

    if (timeline?.members?.length) {
      return timeline.members.map(m => cleanName(m.id));
    }
  }

  return (Array.isArray(team.id) ? team.id : [])
    .map(cleanName);
}

function findTeam(members, date) {
  if (!members?.length) return null;

  const wanted = members
    .map(normalize)
    .sort()
    .join("|");

  return teams.find(team => {
    const actual = teamMembersAt(team, date)
      .map(normalize)
      .sort()
      .join("|");

    return actual === wanted;
  }) || null;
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

function addResult(stat, points, date) {
  stat.points += points;
  stat.matches++;

  if (points === WIN || points === RUMBLE) {
    stat.wins++;
  } else if (points === DRAW) {
    stat.draws++;
  } else {
    stat.losses++;
  }

  if (date) {
    stat.dates.push(date);

    if (date >= monthsAgo(MAIN_MONTHS)) {
      stat.recentPoints += points;
    }
  }
}

/* ------------------------------------------------------------
   NORMALIZAR COMBATES
------------------------------------------------------------ */

function extractMatches(data) {
  const result = [];

  if (!data || typeof data !== "object") {
    return result;
  }

  // FORMATO WEEKLY:
  // { shows: { "raw-13": {date, matches:[]} } }

  if (data.shows && typeof data.shows === "object") {
    Object.entries(data.shows).forEach(([eventId, event]) => {
      (event.matches || []).forEach(match => {
        result.push({
          match,
          date:parseDate(event.date),
          eventName:event.name || event.title || eventId,
          eventId
        });
      });
    });

    return result;
  }

  // FORMATO EVENTOS:
  // { "event-id": {date, name, matches:[]} }

  Object.entries(data).forEach(([eventId, event]) => {
    if (!event || typeof event !== "object") return;
    if (!Array.isArray(event.matches)) return;

    event.matches.forEach(match => {
      result.push({
        match,
        date:parseDate(event.date),
        eventName:event.name || event.title || eventId,
        eventId
      });
    });
  });

  return result;
}

/* ------------------------------------------------------------
   PROCESAR RESULTADO INDIVIDUAL
------------------------------------------------------------ */

function processIndividual(names, points, date) {
  names.forEach((name, index) => {
    const id = getRosterId(name, rosterMap);
    const stat = getIndividual(id);

    addResult(stat, points[index] || 0, date);
  });
}

/* ------------------------------------------------------------
   PROCESAR RESULTADO COLECTIVO
------------------------------------------------------------ */

function processCollective(membersA, membersB, points, date) {
  const teamA = findTeam(membersA, date);
  const teamB = findTeam(membersB, date);

  if (teamA) {
    addResult(getCollective(teamA), points[0], date);
  }

  if (teamB) {
    addResult(getCollective(teamB), points[1], date);
  }
}

/* ------------------------------------------------------------
   LEER CADA COMBATE
------------------------------------------------------------ */

function processMatch(entry) {
  const match = entry.match;
  const date = entry.date;
  const eventName = entry.eventName;

  // FORMATO ARRAY:
  // ["Bryan Danielson","John Cena",4,0]

  if (Array.isArray(match)) {
    if (match.length < 4) return;

    const a = cleanName(match[0]);
    const b = cleanName(match[1]);

    const points = resultPoints(
      {},
      match[2],
      match[3],
      eventName
    );

    processIndividual([a, b], points, date);
    return;
  }

  if (!match || typeof match !== "object") return;

  // FATAL 4-WAY / MULTI-PERSON

  if (Array.isArray(match.participants)) {
    const participants = match.participants.map(cleanName);
    const scores = (match.scores || []).map(Number);

    if (
      participants.length &&
      scores.length === participants.length
    ) {
      const highest = Math.max(...scores);
      const lowest = Math.min(...scores);
      const tied = scores.filter(s => s === highest).length;

      const points = scores.map(score => {
        if (highest === lowest) return DRAW;
        if (score === highest) return tied > 1 ? DRAW : WIN;
        return 0;
      });

      processIndividual(participants, points, date);
    }

    return;
  }

  // TAG TEAM / TRIOS / MULTI-TAG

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

    processIndividual(
      [...match.team1, ...match.team2],
      [
        ...match.team1.map(() => points[0]),
        ...match.team2.map(() => points[1])
      ],
      date
    );

    processCollective(
      match.team1,
      match.team2,
      points,
      date
    );

    return;
  }

  // SINGLES

  if (match.wrestler1 && match.wrestler2) {
    const a = cleanName(match.wrestler1);
    const b = cleanName(match.wrestler2);

    let points = resultPoints(
      match,
      match.score1,
      match.score2,
      eventName
    );

    // ROYAL RUMBLE: GANADOR +10

    if (isRumble(match, eventName)) {
      const winner = normalize(
        match.winner ||
        match.winnerId ||
        match.winningWrestler
      );

      if (winner) {
        points = [
          normalize(a) === winner ? RUMBLE : 0,
          normalize(b) === winner ? RUMBLE : 0
        ];
      }
    }

    processIndividual([a, b], points, date);
    return;
  }

  // OTROS FORMATOS CON WINNER / LOSER

  const winner = match.winner || match.winnerId;
  const loser = match.loser || match.loserId;

  if (winner) {
    const winPoints = isRumble(match, eventName)
      ? RUMBLE
      : WIN;

    processIndividual([winner], [winPoints], date);

    if (loser) {
      processIndividual([loser], [0], date);
    }
  }
}

/* ------------------------------------------------------------
   CALCULAR TODAS LAS FUENTES
------------------------------------------------------------ */

loadedSources.forEach(source => {
  if (!source.data) return;

  extractMatches(source.data).forEach(processMatch);
});

/* ------------------------------------------------------------
   UTILIDADES DE CLASIFICACIÓN
------------------------------------------------------------ */

function getBrand(w) {
  const brand = normalize(w?.brand);

  if (brand === "smackdown") return "Smackdown";
  if (brand === "raw") return "RAW";
  if (brand === "nxt") return "NXT";
  if (brand === "aaa") return "AAA";

  return null;
}

function rankSort(a, b, mode = "current") {
  if (mode === "current") {
    return b.points - a.points ||
      b.recentPoints - a.recentPoints ||
      b.wins - a.wins ||
      a.name.localeCompare(b.name, "es");
  }

  return b.points - a.points ||
    b.wins - a.wins ||
    b.draws - a.draws ||
    a.name.localeCompare(b.name, "es");
}

function getAllIndividual() {
  return [...individualStats.values()];
}

function getAllCollective() {
  return [...collectiveStats.values()];
}

/* ------------------------------------------------------------
   ESTADÍSTICAS POR AÑO
------------------------------------------------------------ */

const yearlyIndividuals = new Map();

function yearBucket(map, year) {
  if (!map.has(year)) {
    map.set(year, new Map());
  }

  return map.get(year);
}

function buildYearly() {
  loadedSources.forEach(source => {
    if (!source.data) return;

    extractMatches(source.data).forEach(entry => {
      if (!entry.date) return;

      const year = entry.date.getFullYear();
      const bucket = yearBucket(yearlyIndividuals, year);

      function addYear(id, name, points) {
        if (!bucket.has(id)) {
          const wrestler = wrestlerById.get(normalize(id));

          bucket.set(
            id,
            createStat(
              id,
              wrestler?.name || name,
              wrestler?.timeline?.find(t => t.image)?.image || ""
            )
          );
        }

        addResult(bucket.get(id), points, entry.date);
      }

      const m = entry.match;

      // ARRAY

      if (Array.isArray(m)) {
        const pts = resultPoints(
          {},
          m[2],
          m[3],
          entry.eventName
        );

        addYear(getRosterId(m[0], rosterMap), m[0], pts[0]);
        addYear(getRosterId(m[1], rosterMap), m[1], pts[1]);

        return;
      }

      // MULTI-PERSON

      if (Array.isArray(m?.participants)) {
        const names = m.participants;
        const scores = (m.scores || []).map(Number);

        if (names.length !== scores.length || !scores.length) {
          return;
        }

        const high = Math.max(...scores);
        const low = Math.min(...scores);
        const tied = scores.filter(s => s === high).length;

        names.forEach((name, i) => {
          const pts = high === low
            ? DRAW
            : scores[i] === high
              ? (tied > 1 ? DRAW : WIN)
              : 0;

          addYear(getRosterId(name, rosterMap), name, pts);
        });

        return;
      }

      // EQUIPOS / TRIOS

      if (
        Array.isArray(m?.team1) &&
        Array.isArray(m?.team2)
      ) {
        const pts = resultPoints(
          m,
          m.score1,
          m.score2,
          entry.eventName
        );

        m.team1.forEach(n => {
          addYear(getRosterId(n, rosterMap), n, pts[0]);
        });

        m.team2.forEach(n => {
          addYear(getRosterId(n, rosterMap), n, pts[1]);
        });

        return;
      }

      // INDIVIDUALES

      if (m?.wrestler1 && m?.wrestler2) {
        let pts = resultPoints(
          m,
          m.score1,
          m.score2,
          entry.eventName
        );

        if (isRumble(m, entry.eventName)) {
          const winner = normalize(
            m.winner ||
            m.winnerId ||
            m.winningWrestler
          );

          if (winner) {
            pts = [
              normalize(m.wrestler1) === winner ? RUMBLE : 0,
              normalize(m.wrestler2) === winner ? RUMBLE : 0
            ];
          }
        }

        addYear(
          getRosterId(m.wrestler1, rosterMap),
          m.wrestler1,
          pts[0]
        );

        addYear(
          getRosterId(m.wrestler2, rosterMap),
          m.wrestler2,
          pts[1]
        );
      }
    });
  });
}

buildYearly();

/* ------------------------------------------------------------
   DISEÑO
------------------------------------------------------------ */

const style = document.createElement("style");

style.textContent = `
body[data-page="ranking"] {
  background:#080808;
  color:#eee;
}

.rk-tabs,
.rk-subcontrols {
  display:flex;
  gap:8px;
  flex-wrap:wrap;
  padding:14px 16px;
  background:#101010;
  border-bottom:1px solid #333;
}

.rk-tab,
.rk-select {
  background:#171717;
  color:#bbb;
  border:1px solid #555;
  padding:10px 17px;
  font:800 12px Inter,sans-serif;
  letter-spacing:.1em;
  cursor:pointer;
}

.rk-tab.active {
  background:#ddd;
  color:#111;
  border-color:#ddd;
}

.rk-select {
  max-width:100%;
  min-width:180px;
}

.rk-info {
  padding:12px 16px;
  color:#999;
  font-size:11px;
  line-height:1.5;
}

/* CARRUSEL HORIZONTAL */

.rk-carousel {
  display:flex;
  flex-flow:row nowrap;
  align-items:flex-start;
  gap:16px;
  width:100%;
  overflow-x:auto;
  overflow-y:hidden;
  scroll-snap-type:x mandatory;
  padding:16px;
  scrollbar-width:thin;
  -webkit-overflow-scrolling:touch;
}

.rk-tower {
  flex:0 0 min(86vw,390px);
  width:min(86vw,390px);
  max-width:390px;
  scroll-snap-align:start;
  background:#111;
  border:1px solid #393939;
  min-width:0;
  overflow:hidden;
  height:fit-content;
}

.rk-tower-head {
  padding:12px 14px;
  background:linear-gradient(110deg,#252525,#101010);
  border-bottom:2px solid #b9a56b;
}

.rk-tower-head small {
  color:#aaa;
  font-size:9px;
  letter-spacing:.2em;
  font-weight:800;
}

.rk-tower-head h2 {
  font:900 25px "Barlow Condensed",sans-serif;
  margin:3px 0;
  text-transform:uppercase;
}

.rk-leader {
  position:relative;
  min-height:220px;
  display:flex;
  align-items:flex-end;
  overflow:hidden;
  background:linear-gradient(
    0deg,
    #080808 0%,
    rgba(0,0,0,.3) 65%,
    #222 100%
  );
}

.rk-leader img {
  position:absolute;
  right:0;
  bottom:0;
  height:100%;
  max-width:72%;
  object-fit:contain;
  object-position:bottom right;
}

.rk-leader-shade {
  position:absolute;
  inset:0;
  background:linear-gradient(
    90deg,
    #080808 0%,
    rgba(8,8,8,.9) 35%,
    transparent 100%
  );
}

.rk-leader-info {
  position:relative;
  z-index:1;
  padding:18px 14px;
  width:72%;
  text-shadow:0 2px 5px #000;
}

.rk-number-one {
  font:900 12px Inter,sans-serif;
  color:#e5c66f;
  letter-spacing:.2em;
}

.rk-leader-info h3 {
  font:900 32px/.95 "Barlow Condensed",sans-serif;
  text-transform:uppercase;
  margin:8px 0;
  overflow-wrap:anywhere;
}

.rk-leader-info b {
  font:900 24px "Barlow Condensed",sans-serif;
  color:#e5c66f;
}

.rk-leader-info small {
  display:block;
  color:#aaa;
  font-size:10px;
  margin-top:4px;
}

.rk-row {
  display:grid;
  grid-template-columns:32px minmax(0,1fr) auto 48px;
  align-items:center;
  gap:8px;
  padding:9px 12px;
  border-top:1px solid #292929;
  min-height:57px;
  opacity:0;
  transform:translateX(22px);
  transition:
    opacity .35s ease,
    transform .35s ease;
}

.rk-row.visible {
  opacity:1;
  transform:translateX(0);
}

.rk-pos {
  font:900 21px "Barlow Condensed",sans-serif;
  color:#888;
}

.rk-row:nth-child(-n+3) .rk-pos {
  color:#e5c66f;
}

.rk-row-name {
  font:800 15px "Barlow Condensed",sans-serif;
  text-transform:uppercase;
  overflow-wrap:anywhere;
}

.rk-row small {
  display:block;
  color:#888;
  font-size:9px;
  margin-top:3px;
}

.rk-points {
  font:900 19px "Barlow Condensed",sans-serif;
  color:#e5c66f;
  text-align:right;
}

.rk-row img {
  width:38px;
  height:43px;
  object-fit:contain;
  object-position:center;
  background:#191919;
}

/* EXPANSIÓN */

.rk-more {
  display:block;
  width:calc(100% - 24px);
  margin:12px;
  padding:11px;
  background:#202020;
  color:#ddd;
  border:1px solid #555;
  font:800 10px Inter,sans-serif;
  letter-spacing:.12em;
  cursor:pointer;
}

.rk-more:hover {
  background:#333;
}

.rk-hidden {
  display:none!important;
}

.rk-extra {
  display:block;
  width:100%;
  overflow:hidden;
}

.rk-extra .rk-row {
  opacity:1;
  transform:none;
}

.rk-empty {
  padding:24px;
  color:#888;
  text-align:center;
  font-size:12px;
}

.rk-carousel::-webkit-scrollbar {
  height:5px;
}

.rk-carousel::-webkit-scrollbar-thumb {
  background:#555;
}

/* COLORES DE TORRES */

body[data-page="ranking"] .rk-tower.rk-tone-silver {
  --tower-color:#bfc3c8;
}

body[data-page="ranking"] .rk-tower.rk-tone-gold {
  --tower-color:#e5c66f;
}

body[data-page="ranking"] .rk-tower.rk-tone-green {
  --tower-color:#42a86b;
}

/* APLICACIÓN DEL COLOR */

body[data-page="ranking"] .rk-tower {
  border-top:3px solid var(--tower-color,#bfc3c8);
}

body[data-page="ranking"] .rk-tower .rk-tower-head {
  border-bottom-color:var(--tower-color,#bfc3c8);
}

body[data-page="ranking"] .rk-tower .rk-number-one,
body[data-page="ranking"] .rk-tower .rk-leader-info b,
body[data-page="ranking"] .rk-tower .rk-points {
  color:var(--tower-color,#bfc3c8);
}

body[data-page="ranking"] .rk-tower .rk-row:nth-child(-n+3) .rk-pos {
  color:var(--tower-color,#bfc3c8);
}

@media(min-width:900px) {
  .rk-tower {
    flex-basis:min(31vw,390px);
  }
}

@media(max-width:520px) {
  .rk-tower {
    flex-basis:86vw;
  }

  .rk-leader {
    min-height:205px;
  }

  .rk-leader-info h3 {
    font-size:28px;
  }
}
`;

document.head.appendChild(style);

/* ------------------------------------------------------------
   INTERFAZ
------------------------------------------------------------ */

root.innerHTML = `
<section class="page-hero">
  <div class="eyebrow">TRIVIAS WRESTLING / POWER INDEX</div>
  <h1>RANKINGS</h1>
  <p class="lead">
    La clasificación de poder del universo Trivias Wrestling.
  </p>
</section>

<nav class="rk-tabs">
  <button class="rk-tab active" data-mode="current">
    ACTUAL
  </button>

  <button class="rk-tab" data-mode="history">
    HISTÓRICO
  </button>

  <button class="rk-tab" data-mode="brand">
    MARCA
  </button>
</nav>

<div class="rk-subcontrols" id="rk-subcontrols"></div>

<p class="rk-info" id="rk-info"></p>

<section class="rk-carousel" id="rk-carousel"></section>
`;

const tabs = [...root.querySelectorAll(".rk-tab")];
const controls = $("#rk-subcontrols");
const info = $("#rk-info");
const carousel = $("#rk-carousel");

let mode = "current";

/* ------------------------------------------------------------
   FILAS
------------------------------------------------------------ */

function makeRow(stat, position) {
  const empty = stat._placeholder === true;

  const image = !empty && stat.image
    ? `<img src="${esc(stat.image)}" alt="" loading="lazy">`
    : `<span></span>`;

  return `
    <div class="rk-row">
      <span class="rk-pos">#${position}</span>

      <span class="rk-row-name">
        ${empty ? "SIN CLASIFICAR" : esc(stat.name)}

        <small>
          ${empty
            ? "SIN RESULTADOS REGISTRADOS"
            : `${stat.wins}V · ${stat.draws}E · ${stat.losses}D`}
        </small>
      </span>

      <span class="rk-points">
        ${empty ? "—" : stat.points}
      </span>

      ${image}
    </div>`;
}

/* ------------------------------------------------------------
   TORRES
------------------------------------------------------------ */

function makeTower(
  title,
  subtitle,
  stats,
  type = "individual",
  tone = "silver"
) {
  const sorted = stats
    .slice()
    .sort((a,b) => rankSort(
      a,
      b,
      mode === "current" ? "current" : "history"
    ));

  while (sorted.length < VISIBLE_POSITIONS) {
    sorted.push({
      id:`empty-${sorted.length}`,
      name:"SIN CLASIFICAR",
      points:0,
      wins:0,
      draws:0,
      losses:0,
      matches:0,
      image:"",
      _placeholder:true
    });
  }

  const top = sorted[0];
  const firstRows = sorted.slice(1, VISIBLE_POSITIONS);
  const extraRows = sorted.slice(VISIBLE_POSITIONS);

  const leaderImage = !top._placeholder && top.image
    ? `<img src="${esc(top.image)}" alt="" loading="lazy">`
    : "";

  return `
  <article class="rk-tower rk-tone-${esc(tone)}">

    <header class="rk-tower-head">
      <small>${esc(subtitle)}</small>
      <h2>${esc(title)}</h2>
    </header>

    <div class="rk-leader">
      ${leaderImage}

      <div class="rk-leader-shade"></div>

      <div class="rk-leader-info">
        <span class="rk-number-one">
          #1 / RANKING LEADER
        </span>

        <h3>
          ${top._placeholder ? "SIN CLASIFICAR" : esc(top.name)}
        </h3>

        <b>
          ${top._placeholder ? "—" : `${top.points} PTS`}
        </b>

        <small>
          ${top._placeholder
            ? "SIN RESULTADOS REGISTRADOS"
            : `${top.wins} victorias · ${top.draws} empates · ${top.losses} derrotas`}
        </small>
      </div>
    </div>

    ${firstRows.map((s,i) => makeRow(s,i+2)).join("")}

    ${extraRows.length ? `
      <div class="rk-extra rk-hidden">
        ${extraRows.map((s,i) =>
          makeRow(s,i+VISIBLE_POSITIONS+1)
        ).join("")}
      </div>

      <button class="rk-more" type="button">
        VER CLASIFICACIÓN COMPLETA (${sorted.length})
      </button>
    ` : ""}

  </article>`;
}

/* ------------------------------------------------------------
   RENDERIZAR TORRES Y EXPANDIR
------------------------------------------------------------ */

function renderTowers(towers) {
  carousel.innerHTML = towers.length
    ? towers.map(t =>
        makeTower(
          t.title,
          t.subtitle,
          t.stats,
          t.type,
          t.tone || "silver"
        )
      ).join("")
    : `
      <p class="rk-empty">
        No hay datos suficientes para esta clasificación.
      </p>
    `;

  carousel.querySelectorAll(".rk-more").forEach(button => {
    button.addEventListener("click", () => {
      const tower = button.closest(".rk-tower");
      const extra = tower?.querySelector(".rk-extra");

      if (!extra) return;

      const opening = extra.classList.contains("rk-hidden");

      extra.classList.toggle("rk-hidden", !opening);

      if (opening) {
        extra.querySelectorAll(".rk-row").forEach(row => {
          row.classList.add("visible");
        });

        button.textContent = "OCULTAR CLASIFICACIÓN";

      } else {
        button.textContent =
          `VER CLASIFICACIÓN COMPLETA (${tower.querySelectorAll(".rk-row").length + 1})`;
      }
    });
  });

  observeRows(carousel);
}

function observeRows(container) {
  container.querySelectorAll(".rk-row").forEach(row => {
    row.classList.add("visible");
  });
}

/* ------------------------------------------------------------
   ACTUAL
------------------------------------------------------------ */

function currentStats(stats) {
  const cutoff = monthsAgo(MAIN_MONTHS);
  const tieCutoff = monthsAgo(TIE_MONTHS);

  return stats.map(stat => {
    const recent = stat.dates.filter(d => d >= cutoff);
    const tiePoints = stat.dates.filter(d => d >= tieCutoff).length;

    return {
      ...stat,
      points:stat.recentPoints,
      recentPoints:stat.recentPoints,
      tiePoints
    };
  });
}

function renderCurrent() {
  const individual = getAllIndividual();
  const collective = getAllCollective();

  const towers = BRAND_TOWERS.map(brand => {
    const stats = individual
      .filter(stat => {
        const wrestler = wrestlerById.get(normalize(stat.id));
        return getBrand(wrestler) === brand.id;
      })
      .map(stat => ({
        ...stat,
        points:stat.recentPoints,
        tiePoints:stat.points
      }));

    return {
      title:brand.name,
      subtitle:"ACTUAL / ÚLTIMOS 6 MESES",
      stats,
      tone:"silver"
    };
  });

  towers.push({
    title:"TEAMS & STABLES",
    subtitle:"ACTUAL / CLASIFICACIÓN COLECTIVA",
    stats:collective.map(s => ({
      ...s,
      points:s.recentPoints,
      tiePoints:s.points
    })),
    tone:"silver"
  });

  info.textContent =
    "Puntos de los últimos 6 meses. En caso de empate, se utiliza el acumulado de los últimos 12 meses. Se incluyen todas las fuentes de combates.";

  renderTowers(towers);
}

/* ------------------------------------------------------------
   HISTÓRICO GLOBAL
------------------------------------------------------------ */

function renderHistory() {
  const towers = [];

  // HISTÓRICO GLOBAL INDIVIDUAL

  towers.push({
    title:"HISTÓRICO GLOBAL",
    subtitle:"TODOS LOS AÑOS / INDIVIDUAL",
    stats:getAllIndividual(),
    tone:"silver"
  });

  // HISTÓRICO GLOBAL COLECTIVO

  towers.push({
    title:"TEAMS & STABLES",
    subtitle:"TODOS LOS AÑOS / COLECTIVO",
    stats:getAllCollective(),
    tone:"silver"
  });

  // AÑOS DEL MÁS RECIENTE AL MÁS ANTIGUO

  const years = [...yearlyIndividuals.keys()]
    .sort((a,b) => b-a);

  years.forEach(year => {
    const bucket = yearlyIndividuals.get(year);

    towers.push({
      title:String(year),
      subtitle:`HISTÓRICO INDIVIDUAL / ${year}`,
      stats:bucket ? [...bucket.values()] : [],
      tone:"silver"
    });
  });

  info.textContent =
    "Histórico global acumulado de todas las fuentes canon. Después, clasificaciones individuales por año, desde el más reciente al más antiguo.";

  renderTowers(towers);
}

/* ------------------------------------------------------------
   ESTADÍSTICAS POR FUENTE
------------------------------------------------------------ */

function sourceStats(sourceOrSources) {
  const sources = Array.isArray(sourceOrSources)
    ? sourceOrSources
    : [sourceOrSources];

  const local = new Map();
  const localTeams = new Map();

  function add(id, name, points) {
    if (!local.has(id)) {
      const wrestler = wrestlerById.get(normalize(id));

      local.set(id, createStat(
        id,
        wrestler?.name || name,
        wrestler?.timeline?.find(t => t.image)?.image || ""
      ));
    }

    addResult(local.get(id),points,null);
  }

  function addTeam(team, points) {
    if (!team) return;

    const key = normalize(team.name);

    if (!localTeams.has(key)) {
      localTeams.set(key,createStat(
        key,
        team.name,
        team.image || ""
      ));
    }

    addResult(localTeams.get(key),points,null);
  }

  sources.filter(source => source?.data).forEach(source => {
    extractMatches(source.data).forEach(entry => {
      const m = entry.match;

      // FORMATO ARRAY

      if (Array.isArray(m)) {
        const pts = resultPoints(
          {},
          m[2],
          m[3],
          entry.eventName
        );

        add(getRosterId(m[0],rosterMap),m[0],pts[0]);
        add(getRosterId(m[1],rosterMap),m[1],pts[1]);

        return;
      }

      // MULTI-PERSON

      if (Array.isArray(m?.participants)) {
        const names = m.participants;
        const scores = (m.scores || []).map(Number);

        if (names.length !== scores.length || !scores.length) {
          return;
        }

        const high = Math.max(...scores);
        const low = Math.min(...scores);
        const tied = scores.filter(s => s === high).length;

        names.forEach((name,i) => {
          const pts = high === low
            ? DRAW
            : scores[i] === high
              ? (tied > 1 ? DRAW : WIN)
              : 0;

          add(getRosterId(name,rosterMap),name,pts);
        });

        return;
      }

      // EQUIPOS / TRIOS

      if (
        Array.isArray(m?.team1) &&
        Array.isArray(m?.team2)
      ) {
        const pts = resultPoints(
          m,
          m.score1,
          m.score2,
          entry.eventName
        );

        m.team1.forEach(n =>
          add(getRosterId(n,rosterMap),n,pts[0])
        );

        m.team2.forEach(n =>
          add(getRosterId(n,rosterMap),n,pts[1])
        );

        addTeam(findTeam(m.team1,entry.date),pts[0]);
        addTeam(findTeam(m.team2,entry.date),pts[1]);

        return;
      }

      // INDIVIDUALES

      if (m?.wrestler1 && m?.wrestler2) {
        let pts = resultPoints(
          m,
          m.score1,
          m.score2,
          entry.eventName
        );

        if (isRumble(m,entry.eventName)) {
          const winner = normalize(
            m.winner || m.winnerId || m.winningWrestler
          );

          if (winner) {
            pts = [
              normalize(m.wrestler1) === winner ? RUMBLE : 0,
              normalize(m.wrestler2) === winner ? RUMBLE : 0
            ];
          }
        }

        add(getRosterId(m.wrestler1,rosterMap),m.wrestler1,pts[0]);
        add(getRosterId(m.wrestler2,rosterMap),m.wrestler2,pts[1]);
      }
    });
  });

  return {
    individual:[...local.values()],
    collective:[...localTeams.values()]
  };
}

/* ------------------------------------------------------------
   MARCA — TORRES POR FUENTE
------------------------------------------------------------ */

function renderBrand() {
  const findSource = id =>
    loadedSources.find(source => source.id === id);

  const towers = [];

  // PLE INDIVIDUAL

  const ple = findSource("ple");
  const pleData = sourceStats(ple);

  towers.push({
    title:"PLE",
    subtitle:"RANKING INDIVIDUAL / PLE",
    stats:pleData.individual,
    tone:"gold"
  });

  // EQUIPOS PLE

  towers.push({
    title:"EQUIPOS PLE",
    subtitle:"RANKING COLECTIVO / PLE",
    stats:pleData.collective,
    tone:"gold"
  });

  // RAW

  const raw = findSource("raw");

  towers.push({
    title:"RAW",
    subtitle:"RANKING INDIVIDUAL / RAW",
    stats:sourceStats(raw).individual,
    tone:"silver"
  });

  // SMACKDOWN

  const smackdown = findSource("smackdown");

  towers.push({
    title:"SMACKDOWN",
    subtitle:"RANKING INDIVIDUAL / SMACKDOWN",
    stats:sourceStats(smackdown).individual,
    tone:"silver"
  });

  // NXT + TAKEOVERS

  const nxt = findSource("nxt");
  const takeovers = findSource("takeovers");

  towers.push({
    title:"NXT",
    subtitle:"RANKING INDIVIDUAL / NXT + TAKEOVERS",
    stats:sourceStats([nxt,takeovers]).individual,
    tone:"silver"
  });

  // AAA

  const aaa = findSource("aaa");

  towers.push({
    title:"AAA",
    subtitle:"RANKING INDIVIDUAL / AAA",
    stats:sourceStats(aaa).individual,
    tone:"green"
  });

  // SPEED

  const speed = findSource("speed");

  towers.push({
    title:"SPEED",
    subtitle:"RANKING INDIVIDUAL / SPEED",
    stats:sourceStats(speed).individual,
    tone:"silver"
  });

  // ESPECIALES

  const especiales = findSource("speciales");

  towers.push({
    title:"ESPECIALES",
    subtitle:"RANKING INDIVIDUAL / ESPECIALES",
    stats:sourceStats(especiales).individual,
    tone:"silver"
  });

  // LIVES

  const lives = findSource("lives");

  towers.push({
    title:"LIVES",
    subtitle:"RANKING INDIVIDUAL / LIVES",
    stats:sourceStats(lives).individual,
    tone:"silver"
  });

  info.textContent =
    "Clasificaciones independientes por JSON canon. NXT combina nxt.json y takeovers.json. Equipos PLE utiliza exclusivamente los combates registrados en PLE.json.";

  renderTowers(towers);
}

/* ------------------------------------------------------------
   CONTROLES Y NAVEGACIÓN
------------------------------------------------------------ */

function renderControls() {
  controls.innerHTML = "";
}

function setMode(next) {
  mode = next;

  tabs.forEach(tab => {
    tab.classList.toggle(
      "active",
      tab.dataset.mode === mode
    );
  });

  renderControls();

  if (mode === "current") renderCurrent();
  if (mode === "history") renderHistory();
  if (mode === "brand") renderBrand();
}

tabs.forEach(tab => {
  tab.addEventListener("click",() => {
    setMode(tab.dataset.mode);
  });
});

setMode("current");

console.info("Trivias Wrestling Ranking listo.", {
  wrestlers:wrestlers.length,
  teams:teams.length,
  sources:loadedSources
    .filter(s => s.data)
    .map(s => s.name)
});

})();
