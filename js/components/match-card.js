
/* ==========================================================
   TRIVIAS WRESTLING — UNIVERSAL MATCH CARD
   PC 16:9 | MOBILE 4:5
   ========================================================== */

import { wrestlers } from "../luchadores.js";
import { teams } from "../equipos.js";
import { players } from "../../data/jugadores.js";

/* ==========================================================
   CONFIGURACIÓN GENERAL
   ========================================================== */

const CONFIG = {
  fallbackImage: "images/renders/Vacante.webp",

  routes: {
    wrestler: "wrestlers.html",
    player: "players.html",
    team: "teams.html"
  },

  // Modificá estas rutas si tus fichas usan otras direcciones.
  imageFallback: "images/renders/Vacante.webp"
};

const arr = v => Array.isArray(v) ? v : [];

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;",
  '"':"&quot;", "'":"&#39;"
}[c]));

const norm = v => String(v ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g,"")
  .toLowerCase()
  .replace(/[^a-z0-9]/g,"");

const cssUrl = v => v
  ? `url("${String(v).replace(/["\\\n\r]/g,"")}")`
  : "";

/* ==========================================================
   IDENTIDAD VISUAL
   NXT: PLATEADO
   ========================================================== */

const BRAND_THEMES = {
  RAW: {
    accent:"#d62828",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    label:"RAW"
  },

  SMACKDOWN: {
    accent:"#287bd1",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#10151e",
    label:"SMACKDOWN"
  },

  NXT: {
    accent:"#c4c8ce",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    label:"NXT"
  },

  SPEED: {
    accent:"#25c9b5",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#071b1a",
    label:"SPEED"
  },

  AAA: {
    accent:"#d9b65c",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#15110a",
    label:"AAA"
  },

  AEW: {
    accent:"#eeeeee",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    label:"AEW"
  },

  TNA: {
    accent:"#d7d7d7",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    label:"TNA"
  },

  PLE: {
    accent:"#e5c66f",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    label:"PLE"
  },

  DEFAULT: {
    accent:"#d0d0d0",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    label:"EVENT"
  }
};

/* ==========================================================
   FONDOS Y CAPAS POR ÉPOCAS

   PC:
   backgroundDesktop
   overlayDesktop

   MOBILE:
   backgroundMobile
   overlayMobile

   Fechas DD/MM/YYYY.
   to:null = sin fecha final.

   ACÁ PONÉS TUS WEBP.
   ========================================================== */

const BRAND_ERAS = {

  RAW: [
    {
      from:"01/01/2023",
      to:"07/06/2023",

      backgroundDesktop:"images/RAW_Netflix.jpg",
      backgroundMobile:"images/RAW_Netflix.jpg",

      overlayDesktop:"images/RAW_Netflix.jpg",
      overlayMobile:"images/RAW_Netflix.jpg",

      logo:"images/RAW_Netflix.jpg",

      positionDesktop:"center center",
      positionMobile:"center center"
    }
  ],

  SMACKDOWN: [],

  NXT: [],

  SPEED: [],

  AAA: [],

  AEW: [],

  TNA: []
};

/* ==========================================================
   FECHAS
   ========================================================== */

function dateValue(value) {
  if (!value) return 0;

  const raw = String(value).trim();
  let d,m,y;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    [d,m,y] = raw.split("/").map(Number);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    [y,m,d] = raw.split("-").map(Number);
  } else {
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
  }

  const date = new Date(Date.UTC(y,m-1,d));

  return date.getUTCFullYear() === y &&
    date.getUTCMonth() === m-1 &&
    date.getUTCDate() === d
      ? date.getTime()
      : 0;
}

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
    day:"2-digit",
    month:"long",
    year:"numeric",
    timeZone:"UTC"
  }).format(date).toUpperCase();
}

function dateIncludes(from,to,date) {
  const current = dateValue(date);
  if (!current) return false;

  const start = from ? dateValue(from) : 0;
  const end = to == null || to === "" ? Infinity : dateValue(to);

  return current >= start && current <= end;
}

/* ==========================================================
   IDENTIDAD VISUAL DEL EVENTO
   ========================================================== */

function identityFor(event = {}) {

  const rawBrand = String(
    event.brand || event.promotion || "DEFAULT"
  ).toUpperCase();

  const isPLE =
    String(event.category || "").toLowerCase() === "ple" ||
    String(event.type || "").toUpperCase() === "PLE" ||
    event.isPLE === true;

  const brand = isPLE ? "PLE" : rawBrand;
  const theme = BRAND_THEMES[brand] || BRAND_THEMES.DEFAULT;

  const date = event.date;
  const eras = arr(BRAND_ERAS[brand]);

  const era = eras.find(item =>
    dateIncludes(item.from,item.to,date)
  );

  const desktop =
    event.cardBackground ||
    event.background ||
    era?.backgroundDesktop ||
    "";

  const mobile =
    event.cardBackgroundMobile ||
    event.backgroundMobile ||
    era?.backgroundMobile ||
    desktop;

  const overlayDesktop =
    event.cardOverlayDesktop ||
    era?.overlayDesktop ||
    "";

  const overlayMobile =
    event.cardOverlayMobile ||
    era?.overlayMobile ||
    overlayDesktop;

  return {
    brand,
    theme,
    desktop,
    mobile,
    overlayDesktop,
    overlayMobile,

    logo:
      event.cardLogo ||
      event.showLogo ||
      era?.logo ||
      "",

    positionDesktop:
      event.backgroundPositionDesktop ||
      era?.positionDesktop ||
      "center center",

    positionMobile:
      event.backgroundPositionMobile ||
      era?.positionMobile ||
      "center center"
  };
}

/* ==========================================================
   NORMALIZACIÓN
   ========================================================== */

export function normalizeMatchData(raw) {

  if (Array.isArray(raw)) {
    const metadata =
      raw[4] && typeof raw[4] === "object"
        ? raw[4]
        : {};

    return {
      ...metadata,
      type:metadata.type || metadata.format || "SINGLES",

      participants:[
        { name:raw[0], score:raw[2] },
        { name:raw[1], score:raw[3] }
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
        {
          name:match.wrestler1,
          wrestlerId:match.wrestler1Id,
          score:match.score1,
          side:"side-a"
        },
        {
          name:match.wrestler2,
          wrestlerId:match.wrestler2Id,
          score:match.score2,
          side:"side-b"
        }
      ],

      sideScores:[match.score1,match.score2]
    };
  }

  return {
    ...match,

    participants:arr(match.participants).map((item,index) => {
      if (typeof item === "string") {
        return {
          name:item,
          score:arr(match.scores)[index]
        };
      }

      return {
        ...item,
        score:item.score ?? arr(match.scores)[index]
      };
    })
  };
}

/* ==========================================================
   TIPOS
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
  const count = arr(match.participants).length;

  const description = norm([
    match.type,
    match.format,
    match.stipulation,
    match.match
  ].filter(Boolean).join(" "));

  if (description.includes("royalrumble")) return "royal-rumble";
  if (description.includes("battleroyal")) return "battle-royal";

  if (description.includes("eliminationchamber") && count >= 10)
    return "tag-team-chamber";

  if (description.includes("eliminationchamber"))
    return "elimination-chamber";

  if (description.includes("ladder"))
    return count > 2 ? "multi-ladder" : "ladder";

  if (
    description.includes("tagteam") ||
    description.includes("trios") ||
    description === "team"
  ) return "team";

  if (count === 2) return "singles";
  if (count === 3) return "triple-threat";
  if (count === 4) return "fatal-four-way";
  if (count === 5) return "five-way";
  if (count === 6) return "six-way";
  if (count === 7) return "seven-way";

  return count > 7 ? "multi-way" : "unknown";
}

/* ==========================================================
   BASES DE DATOS
   ========================================================== */

function findWrestler(id,name) {
  const keys = [norm(id),norm(name)].filter(Boolean);

  return wrestlers.find(w => [
    w.id,
    w.name,
    w.nickname
  ].some(value => keys.includes(norm(value)))) || null;
}

function findPlayerByWrestler(wrestler,date,interpreterId) {

  // Primero respetar una asignación explícita si existe.
  if (interpreterId) {
    const explicit = players.find(p =>
      norm(p.id) === norm(interpreterId) ||
      norm(p.name) === norm(interpreterId)
    );

    if (explicit) return explicit;
  }

  if (!wrestler) return null;

  const wrestlerKeys = [
    wrestler.id,
    wrestler.name
  ].map(norm).filter(Boolean);

  for (const player of players) {
    const assignment = arr(player.wrestlers).find(item => {
      const assignedId = norm(item.id);

      return wrestlerKeys.includes(assignedId) &&
        dateIncludes(item.from,item.to,date);
    });

    if (assignment) return player;
  }

  return null;
}

/* ==========================================================
   RENDER HISTÓRICO
   ========================================================== */

function historicalRender(wrestler,date) {

  if (!wrestler) return CONFIG.fallbackImage;

  const timeline = arr(wrestler.timeline);

  const historical = timeline.find(item =>
    item.image && dateIncludes(item.from,item.to,date)
  );

  if (historical) return historical.image;

  const alternate = arr(wrestler.alteregos).find(item =>
    item.image && dateIncludes(item.from,item.to,date)
  );

  if (alternate) return alternate.image;

  const current = [...timeline].reverse().find(item =>
    item.image && item.to == null
  );

  return current?.image ||
    [...timeline].reverse().find(item => item.image)?.image ||
    CONFIG.fallbackImage;
}

/* ==========================================================
   URLS DE FICHAS
   ========================================================== */

function profileUrl(type,id) {
  const route = CONFIG.routes[type];
  if (!route || !id) return "";

  return `${route}?id=${encodeURIComponent(id)}`;
}

function profileLink(type,id,label,className = "") {
  const url = profileUrl(type,id);

  if (!url) return esc(label);

  return `
    <a class="${className}"
       href="${esc(url)}"
       title="Ver ficha de ${esc(label)}">
      ${esc(label)}
    </a>`;
}

/* ==========================================================
   EQUIPOS: IDs COMBINADOS
   ========================================================== */

function teamByMembers(members) {

  const keys = arr(members).map(p =>
    norm(p.wrestlerId || p.name)
  ).filter(Boolean).sort();

  if (!keys.length) return null;

  return teams.find(team => {
    const ids = arr(team.id).map(norm).sort();

    return ids.length === keys.length &&
      ids.every((id,index) => id === keys[index]);
  }) || null;
}

function teamById(id) {
  const key = norm(id);
  if (!key) return null;

  return teams.find(team =>
    norm(team.name) === key ||
    (!Array.isArray(team.id) && norm(team.id) === key)
  ) || null;
}

function getSides(participants,type) {

  if (type !== "team") return [];

  const groups = new Map();

  participants.forEach((participant,index) => {
    const key = participant.side || participant.teamId;
    if (!key) return;

    if (!groups.has(key)) groups.set(key,[]);

    groups.get(key).push({ participant,index });
  });

  if (groups.size === 2) {
    return [...groups.entries()].map(([key,members]) => {
      const team = teamById(key) ||
        teamByMembers(members.map(item => item.participant));

      return {
        key,
        team,
        label:team?.name || "",
        members
      };
    });
  }

  if (participants.length >= 2) {
    const half = Math.ceil(participants.length / 2);

    const first = participants.slice(0,half);
    const second = participants.slice(half);

    return [
      {
        key:"side-a",
        team:teamByMembers(first),
        label:teamByMembers(first)?.name || "",
        members:first.map((p,i) => ({participant:p,index:i}))
      },
      {
        key:"side-b",
        team:teamByMembers(second),
        label:teamByMembers(second)?.name || "",
        members:second.map((p,i) => ({
          participant:p,
          index:i+half
        }))
      }
    ];
  }

  return [];
}

/* ==========================================================
   PARTICIPANTES
   ========================================================== */

function participantMarkup(participant,index,total,date) {

  const wrestler = findWrestler(
    participant.wrestlerId,
    participant.name
  );

  const name =
    wrestler?.name ||
    participant.name ||
    participant.wrestlerName ||
    participant.wrestlerId ||
    "SUPERSTRELLA";

  const image = historicalRender(wrestler,date);

  return `
    <article
      class="tw-match-person"
      style="--person-index:${index};--person-total:${total}">

      <div class="tw-match-person__portrait">
        <img
          src="${esc(image)}"
          alt="${esc(name)}"
          loading="lazy"
          onerror="this.onerror=null;this.src='${CONFIG.fallbackImage}'">
      </div>

      <div class="tw-match-person__name">
        ${esc(name)}
      </div>

    </article>`;
}

/* ==========================================================
   MARCADOR ÚNICO
   ========================================================== */

function scoreMarkup(match,type,participants) {

  if (
    type === "battle-royal" ||
    type === "royal-rumble"
  ) return "";

  let scores = null;

  if (Array.isArray(match.scores)) {
    scores = match.scores;
  } else if (Array.isArray(match.sideScores)) {
    scores = match.sideScores;
  } else if (
    match.score1 !== undefined ||
    match.score2 !== undefined
  ) {
    scores = [match.score1,match.score2];
  } else if (
    participants.some(p => p.score !== undefined && p.score !== null)
  ) {
    scores = participants.map(p => p.score);
  }

  if (!scores || !scores.length || scores.every(v => v == null))
    return "";

  return `
    <div class="tw-match-score-marker">
      <strong>${esc(scores.map(v => v ?? "—").join(" - "))}</strong>
    </div>`;
}

/* ==========================================================
   LOGO / OVERLAY
   ========================================================== */

function logoMarkup(identity) {

  if (identity.logo) {
    return `
      <img class="tw-match-brand-logo"
           src="${esc(identity.logo)}"
           alt="${esc(identity.theme.label)}"
           loading="lazy">`;
  }

  return `
    <span class="tw-match-brand-fallback">
      ${esc(identity.theme.label)}
    </span>`;
}

function overlayMarkup(identity) {

  if (!identity.overlayDesktop && !identity.overlayMobile)
    return "";

  return `
    <picture class="tw-match-overlay">
      ${identity.overlayMobile
        ? `<source media="(max-width:700px)" srcset="${esc(identity.overlayMobile)}">`
        : ""}
      <img src="${esc(identity.overlayDesktop || identity.overlayMobile)}"
           alt=""
           aria-hidden="true">
    </picture>`;
}

/* ==========================================================
   DETALLES HISTÓRICOS CON ENLACES
   ========================================================== */

function participantDetails(participant,date) {

  const wrestler = findWrestler(
    participant.wrestlerId,
    participant.name
  );

  const name =
    wrestler?.name ||
    participant.name ||
    participant.wrestlerId ||
    "Luchador";

  const player = findPlayerByWrestler(
    wrestler || {id:participant.wrestlerId,name:participant.name},
    date,
    participant.interpreterId
  );

  const wrestlerLink = wrestler
    ? profileLink("wrestler",wrestler.id,name,"tw-profile-link")
    : esc(name);

  const playerLink = player
    ? profileLink("player",player.id,player.name,"tw-profile-link")
    : `<span class="tw-unassigned">SIN ASIGNAR</span>`;

  return `
    <li class="tw-match-details__person">
      <div>
        <span class="tw-detail-label">LUCHADOR</span>
        <strong>${wrestlerLink}</strong>
      </div>

      <div>
        <span class="tw-detail-label">JUGADOR</span>
        ${playerLink}
      </div>
    </li>`;
}

/* ==========================================================
   RENDER PRINCIPAL
   ========================================================== */

export function renderMatchCard(rawMatch,event = {}) {

  const match = normalizeMatchData(rawMatch);
  const participants = arr(match.participants);

  const date = match.date || event.date;
  const type = inferMatchType(match,event);
  const label = TYPE_LABELS[type] || "MATCH";

  const identity = identityFor({
    ...event,
    date
  });

  const theme = identity.theme;

  const sides = getSides(participants,type);
  const isTeam = type === "team" && sides.length === 2;
  const isSingles = type === "singles";
  const hasVS = isSingles || isTeam;
  const isMulti = participants.length >= 3;

  const backgroundStyle = [
    identity.desktop
      ? `--mc-bg-desktop:${cssUrl(identity.desktop)}`
      : "",

    identity.mobile
      ? `--mc-bg-mobile:${cssUrl(identity.mobile)}`
      : "",

    `--mc-bg-position-desktop:${identity.positionDesktop}`,
    `--mc-bg-position-mobile:${identity.positionMobile}`,

    `--mc-accent:${theme.accent}`,
    `--mc-secondary:${theme.secondary}`,
    `--mc-gray:${theme.gray}`,
    `--mc-dark:${theme.dark}`
  ].filter(Boolean).join(";");

  const championship =
    match.championship ||
    match.championshipName ||
    "";

  const stipulation =
    match.stipulation ||
    match.match ||
    "";

  const people = participants.map((p,i) =>
    participantMarkup(p,i,participants.length,date)
  ).join("");

  const teamLabels = isTeam
    ? sides.map((side,index) => `
        <span class="tw-match-team-label"
              style="--team-index:${index}">
          ${side.team
            ? profileLink("team",side.team.name,side.label,"tw-profile-link")
            : esc(side.label || `EQUIPO ${index+1}`)}
        </span>
      `).join("")
    : "";

  const details = participants.map(p =>
    participantDetails(p,date)
  ).join("");

  return `
    <article
      class="
        tw-match-card
        is-${type}
        ${isMulti ? "is-multi-participant" : ""}
        ${isTeam ? "is-tag-team" : ""}
      "
      data-match-type="${esc(type)}"
      data-brand="${esc(identity.brand)}"
      data-participant-count="${participants.length}"
      style="${backgroundStyle}">

      <div class="tw-match-card__visual">

        <header class="tw-match-card__header">
          <div class="tw-match-card__heading">
            <span class="tw-match-card__eyebrow">
              ${esc(match.position || label)}
            </span>

            <span class="tw-match-card__format">
              ${esc(label)}
            </span>
          </div>

          <time>${esc(formatDate(date))}</time>
        </header>

        ${championship ? `
          <div class="tw-match-card__championship">
            ${esc(championship)}
          </div>
        ` : ""}

        <div class="tw-match-card__participants">
          ${people}
          ${teamLabels}
        </div>

        ${hasVS ? `
          <span class="tw-match-card__versus">VS</span>
        ` : ""}

        <div class="tw-match-brand-panel">
          <div class="tw-match-brand-logo-wrap">
            ${logoMarkup(identity)}
          </div>

          ${scoreMarkup(match,type,participants)}
        </div>

        ${overlayMarkup(identity)}

      </div>

      <footer class="tw-match-card__footer">
        <span>${esc(event.name || event.title || "EVENTO")}</span>
        <span>${esc(stipulation || identity.theme.label)}</span>
      </footer>

      <details class="tw-match-details">
        <summary>
          <span>DETALLES DEL COMBATE</span>
          <span class="tw-match-details__arrow">⌄</span>
        </summary>

        <div class="tw-match-details__content">

          <p><strong>Formato:</strong> ${esc(label)}</p>
          <p><strong>Fecha:</strong> ${esc(formatDate(date))}</p>
          <p><strong>Participantes:</strong> ${participants.length}</p>

          ${stipulation ? `
            <p><strong>Estipulación:</strong> ${esc(stipulation)}</p>
          ` : ""}

          ${championship ? `
            <p><strong>Campeonato:</strong> ${esc(championship)}</p>
          ` : ""}

          <h5>PARTICIPANTES Y JUGADORES</h5>

          <ul class="tw-match-details__list">
            ${details}
          </ul>

        </div>
      </details>

    </article>`;
}

/* ==========================================================
   COMPATIBILIDAD
   ========================================================== */

window.TriviasMatchCard = {
  renderMatchCard,
  normalizeMatchData,
  inferMatchType
};
