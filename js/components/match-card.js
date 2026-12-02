
/* ==========================================================
   TRIVIAS WRESTLING — MATCH CARD UNIVERSAL
   Fondos por marca/época + marcador independiente.
   ========================================================== */

import { wrestlers } from "../luchadores.js";
import { teams } from "../equipos.js";
import { players } from "../../data/jugadores.js";

const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm = v => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const arr = v => Array.isArray(v) ? v : [];

/* ==========================================================
   IDENTIDAD VISUAL
   Agregá períodos e imágenes acá. No hace falta otro JS.
   Fechas DD/MM/YYYY. "to:null" significa hasta hoy.
   ========================================================== */

const MARKER_THEMES = {
  RAW: { accent:"#d62828", ink:"#fff", background:"#160909", border:"#d62828", label:"RAW" },
  SMACKDOWN: { accent:"#3989db", ink:"#fff", background:"#071321", border:"#3989db", label:"SMACKDOWN" },
  NXT: { accent:"#e5c66f", ink:"#fff", background:"#17140b", border:"#e5c66f", label:"NXT" },
  AAA: { accent:"#d9b65c", ink:"#fff", background:"#17130a", border:"#d9b65c", label:"AAA" },
  SPEED: { accent:"#f2e500", ink:"#fff", background:"#111100", border:"#f2e500", label:"SPEED" },
  PLE: { accent:"#e5c66f", ink:"#fff", background:"#111", border:"#e5c66f", label:"PLE" },
  DEFAULT: { accent:"#c7cbd1", ink:"#fff", background:"#111318", border:"#8c929c", label:"EVENT" }
};

const BRAND_ERAS = {
  RAW: [
    {
      from:"01/01/2023",
      to:"07/06/2023",
      backgroundDesktop:"",
      backgroundMobile:"",
      positionDesktop:"center center",
      positionMobile:"center center",
      marker:"RAW"
    }
    // Agregá acá los siguientes períodos de RAW.
  ],
  SMACKDOWN: [],
  NXT: [],
  AAA: [],
  SPEED: []
};

function dateValue(value) {
  if (!value) return 0;
  const raw = String(value).trim();
  let d, m, y;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    [d,m,y] = raw.split("/").map(Number);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    [y,m,d] = raw.split("-").map(Number);
  } else {
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
  }
  const date = new Date(Date.UTC(y,m-1,d));
  return date.getUTCFullYear()===y && date.getUTCMonth()===m-1 && date.getUTCDate()===d ? date.getTime() : 0;
}

function identityFor(event = {}) {
  const brand = String(event.brand || event.promotion || "DEFAULT").toUpperCase();
  const isPLE = event.category === "ple" || event.type === "PLE" || event.isPLE === true;
  const eventMarker = event.markerTheme || event.marker || "";
  const eventBackground = event.cardBackground || event.background || "";

  if (isPLE) {
    return {
      brand:"PLE",
      marker:MARKER_THEMES[eventMarker] || MARKER_THEMES.PLE,
      desktop:eventBackground,
      mobile:event.cardBackgroundMobile || event.backgroundMobile || eventBackground,
      positionDesktop:event.backgroundPositionDesktop || "center center",
      positionMobile:event.backgroundPositionMobile || "center center"
    };
  }

  const date = dateValue(event.date);
  const eras = arr(BRAND_ERAS[brand]);
  const era = eras.find(item => {
    const from = dateValue(item.from);
    const to = item.to == null ? Infinity : dateValue(item.to);
    return date && from && date >= from && date <= to;
  });

  const markerKey = eventMarker || era?.marker || brand;
  return {
    brand,
    marker:MARKER_THEMES[markerKey] || MARKER_THEMES.DEFAULT,
    desktop:eventBackground || era?.backgroundDesktop || "",
    mobile:event.cardBackgroundMobile || era?.backgroundMobile || eventBackground || era?.backgroundDesktop || "",
    positionDesktop:event.backgroundPositionDesktop || era?.positionDesktop || "center center",
    positionMobile:event.backgroundPositionMobile || era?.positionMobile || "center center"
  };
}

/* ==========================================================
   FECHAS
   ========================================================== */

function formatDate(value) {
  if (!value) return "FECHA NO REGISTRADA";
  const raw = String(value).trim();
  let date;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    const [d,m,y] = raw.split("/").map(Number);
    date = new Date(Date.UTC(y,m-1,d));
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    date = new Date(`${raw}T00:00:00Z`);
  } else {
    date = new Date(raw);
  }
  if (Number.isNaN(date.getTime())) return raw;
  return new Intl.DateTimeFormat("es-AR", {
    day:"2-digit", month:"short", year:"numeric", timeZone:"UTC"
  }).format(date).toUpperCase();
}

/* ==========================================================
   NORMALIZACIÓN DE COMBATES
   ========================================================== */

export function normalizeMatchData(raw) {
  if (Array.isArray(raw)) {
    const metadata = raw[4] && typeof raw[4] === "object" ? raw[4] : {};
    return {
      ...metadata,
      type:"SINGLES",
      participants:[
        {name:raw[0],score:raw[2],side:"side-a"},
        {name:raw[1],score:raw[3],side:"side-b"}
      ],
      sideScores:[raw[2],raw[3]]
    };
  }

  const match = raw && typeof raw === "object" ? raw : {};

  if (Array.isArray(match.team1) || Array.isArray(match.team2)) {
    const team1 = arr(match.team1);
    const team2 = arr(match.team2);
    return {
      ...match,
      type:match.type || "TAG TEAM",
      participants:[
        ...team1.map(item => ({
          name:typeof item === "string" ? item : item.name,
          wrestlerId:typeof item === "object" ? item.id : undefined,
          side:"side-a"
        })),
        ...team2.map(item => ({
          name:typeof item === "string" ? item : item.name,
          wrestlerId:typeof item === "object" ? item.id : undefined,
          side:"side-b"
        }))
      ],
      sideScores:[match.score1,match.score2]
    };
  }

  if (match.wrestler1 || match.wrestler2) {
    return {
      ...match,
      participants:[
        {name:match.wrestler1,wrestlerId:match.wrestler1Id,score:match.score1,side:"side-a"},
        {name:match.wrestler2,wrestlerId:match.wrestler2Id,score:match.score2,side:"side-b"}
      ],
      sideScores:[match.score1,match.score2],
      stipulation:match.stipulation || match.match || ""
    };
  }

  return {
    ...match,
    participants:arr(match.participants).map((item,index) => {
      if (typeof item === "string") {
        return {name:item,score:arr(match.scores)[index]};
      }
      return {
        ...item,
        score:item.score ?? arr(match.scores)[index]
      };
    })
  };
}

/* ==========================================================
   BASES DE DATOS
   ========================================================== */

function findWrestler(id,name) {
  const keys = [norm(id),norm(name)].filter(Boolean);
  return wrestlers.find(w => [
    w.id,w.name,w.nickname
  ].map(norm).some(key => keys.includes(key))) || null;
}

function findPlayer(id) {
  const key = norm(id);
  if (!key) return null;
  return players.find(p => [p.id,p.name].some(v => norm(v)===key)) || null;
}

function currentRender(wrestler) {
  if (!wrestler) return "images/renders/Vacante.webp";
  const timeline = arr(wrestler.timeline);
  const current = [...timeline].reverse().find(x => x && x.to == null && x.image);
  const latest = [...timeline].reverse().find(x => x && x.image);
  const alteregos = arr(wrestler.alteregos);
  const alternate = [...alteregos].reverse().find(x => x && x.to == null && x.image)
    || [...alteregos].reverse().find(x => x && x.image);
  return current?.image || latest?.image || alternate?.image || "images/renders/Vacante.webp";
}

function getTeamName(id) {
  const key = norm(id);
  if (!key) return "";
  return teams.find(t => norm(t.name)===key || arr(t.id).some(x=>norm(x)===key))?.name || "";
}

/* ==========================================================
   FORMATO
   ========================================================== */

const TYPE_LABELS = {
  singles:"ONE ON ONE",
  team:"TAG TEAM",
  "triple-threat":"TRIPLE THREAT",
  "fatal-four-way":"FATAL 4-WAY",
  "five-way":"FIVE WAY",
  "six-way":"SIX WAY",
  "seven-way":"SEVEN WAY",
  "multi-way":"MULTI-PERSON MATCH",
  ladder:"LADDER MATCH",
  "multi-ladder":"LADDER MATCH",
  "elimination-chamber":"ELIMINATION CHAMBER",
  "tag-team-chamber":"TAG TEAM ELIMINATION CHAMBER",
  "battle-royal":"BATTLE ROYAL",
  "royal-rumble":"ROYAL RUMBLE",
  unknown:"MATCH"
};

export function inferMatchType(raw = {},event = {}) {
  const match = normalizeMatchData(raw);
  const text = norm([
    match.type,match.format,match.stipulation,match.match,event.name,event.title
  ].filter(Boolean).join(" "));
  const count = arr(match.participants).length;
  const explicit = norm(match.type);

  if (text.includes("royalrumble")) return "royal-rumble";
  if (text.includes("battleroyal")) return "battle-royal";
  if (text.includes("eliminationchamber") && count>=10) return "tag-team-chamber";
  if (text.includes("eliminationchamber")) return "elimination-chamber";
  if (text.includes("ladder")) return count>2 ? "multi-ladder" : "ladder";
  if (explicit.includes("tag") || explicit.includes("team") || explicit.includes("trios")) return "team";
  if (count===2) return "singles";
  if (count===3) return "triple-threat";
  if (count===4) return "fatal-four-way";
  if (count===5) return "five-way";
  if (count===6) return "six-way";
  if (count===7) return "seven-way";
  return count>7 ? "multi-way" : "unknown";
}

/* ==========================================================
   EQUIPOS Y PARTICIPANTES
   ========================================================== */

function getSides(participants,type) {
  const groups = new Map();
  participants.forEach((p,index) => {
    const key = p.side || p.teamId;
    if (!key) return;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push({participant:p,index});
  });

  if (groups.size>1) {
    return [...groups.entries()].map(([key,members],i)=>({
      key,label:getTeamName(key) || `EQUIPO ${i+1}`,members
    }));
  }

  if (type==="team" && participants.length>2) {
    const half = Math.ceil(participants.length/2);
    return [
      {key:"side-a",label:"EQUIPO 1",members:participants.slice(0,half).map((p,i)=>({participant:p,index:i}))},
      {key:"side-b",label:"EQUIPO 2",members:participants.slice(half).map((p,i)=>({participant:p,index:i+half}))}
    ];
  }

  return [{
    key:"individual",
    label:"",
    members:participants.map((p,i)=>({participant:p,index:i}))
  }];
}

function participantMarkup(participant,index,total) {
  const wrestler = findWrestler(participant.wrestlerId,participant.name);
  const name = wrestler?.name || participant.name || participant.wrestlerName || participant.wrestlerId || "SUPERSTRELLA";
  const image = currentRender(wrestler);
  const player = findPlayer(participant.interpreterId);
  return `
    <article class="tw-match-person" style="--person-index:${index};--person-total:${total}">
      <div class="tw-match-person__portrait">
        <img src="${esc(image)}" alt="${esc(name)}" loading="lazy"
          onerror="this.onerror=null;this.src='images/renders/Vacante.webp'">
      </div>
      <div class="tw-match-person__name">${esc(name)}</div>
      ${player ? `<span class="tw-match-person__interpreter">${esc(player.name)}</span>` : ""}
    </article>`;
}

/* ==========================================================
   MARCADOR ÚNICO
   No se imprimen puntuaciones individuales sobre los retratos.
   ========================================================== */

function scoreMarkup(match,type,participants) {
  if (type==="battle-royal" || type==="royal-rumble") return "";
  let scores = null;

  if (Array.isArray(match.scores)) scores = match.scores;
  else if (Array.isArray(match.sideScores)) scores = match.sideScores;
  else if (match.score1!==undefined || match.score2!==undefined) scores = [match.score1,match.score2];
  else if (participants.some(p=>p.score!==undefined && p.score!==null)) {
    scores = participants.map(p=>p.score);
  }

  if (!scores || !scores.length || scores.every(v=>v==null)) return "";
  return `<div class="tw-match-score-marker">
    <span class="tw-match-score-marker__label">RESULTADO</span>
    <strong>${esc(scores.map(v=>v ?? "—").join(" – "))}</strong>
  </div>`;
}

/* ==========================================================
   RENDER PRINCIPAL
   ========================================================== */

export function renderMatchCard(rawMatch,event = {}) {
  const match = normalizeMatchData(rawMatch);
  const participants = arr(match.participants);
  const type = inferMatchType(match,event);
  const label = TYPE_LABELS[type] || "MATCH";
  const sides = getSides(participants,type);
  const identity = identityFor(event);
  const marker = identity.marker;

  const backgroundStyle = [
    identity.desktop ? `--mc-bg-desktop:url("${esc(identity.desktop)}")` : "",
    identity.mobile ? `--mc-bg-mobile:url("${esc(identity.mobile)}")` : "",
    `--mc-bg-position-desktop:${identity.positionDesktop}`,
    `--mc-bg-position-mobile:${identity.positionMobile}`,
    `--mc-accent:${marker.accent}`,
    `--mc-marker-bg:${marker.background}`,
    `--mc-marker-border:${marker.border}`,
    `--mc-marker-ink:${marker.ink}`
  ].filter(Boolean).join(";");

  const championship = match.championship || match.championshipName || "";
  const stipulation = match.stipulation || match.match || "";

  const sideMarkup = sides.map((side,sideIndex)=>`
    <section class="tw-match-side" data-side="${esc(side.key)}" data-side-index="${sideIndex}">
      ${side.label ? `<h4 class="tw-match-side__title">${esc(side.label)}</h4>` : ""}
      <div class="tw-match-portraits">
        ${side.members.map(item=>participantMarkup(item.participant,item.index,participants.length)).join("")}
      </div>
    </section>`).join("");

  const details = participants.map(p=>{
    const wrestler = findWrestler(p.wrestlerId,p.name);
    const player = findPlayer(p.interpreterId);
    return `<li><strong>${esc(wrestler?.name || p.name || "Luchador")}</strong>${player ? `<span>Intérprete: ${esc(player.name)}</span>` : ""}</li>`;
  }).join("");

  return `
    <article class="tw-match-card is-${type}" data-match-type="${type}"
      data-brand="${esc(identity.brand)}" data-marker="${esc(marker.label)}"
      data-participant-count="${participants.length}" style="${backgroundStyle}">
      <header class="tw-match-card__header">
        <div>
          <span class="tw-match-card__eyebrow">${esc(match.position || label)}</span>
          <span class="tw-match-card__format">${esc(match.type || label)}</span>
        </div>
        <time>${esc(formatDate(match.date || event.date))}</time>
      </header>
      ${championship ? `<div class="tw-match-card__championship">${esc(championship)}</div>` : ""}
      <div class="tw-match-card__visual">
        <div class="tw-match-card__participants">${sideMarkup}</div>
        ${sides.length>1 ? `<span class="tw-match-card__versus">VS</span>` : ""}
        ${scoreMarkup(match,type,participants)}
      </div>
      <footer class="tw-match-card__footer">
        <span>${esc(event.name || event.title || "EVENTO")}</span>
        ${stipulation ? `<span>${esc(stipulation)}</span>` : ""}
      </footer>
      <details class="tw-match-details">
        <summary><span>DETALLES DEL COMBATE</span><span class="tw-match-details__arrow">⌄</span></summary>
        <div class="tw-match-details__content">
          <p><strong>Formato:</strong> ${esc(label)}</p>
          <p><strong>Participantes:</strong> ${participants.length}</p>
          ${stipulation ? `<p><strong>Estipulación:</strong> ${esc(stipulation)}</p>` : ""}
          ${championship ? `<p><strong>Campeonato:</strong> ${esc(championship)}</p>` : ""}
          <h5>PARTICIPANTES</h5><ul>${details}</ul>
        </div>
      </details>
    </article>`;
}
