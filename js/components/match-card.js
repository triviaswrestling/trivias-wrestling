
/* ==========================================================
   TRIVIAS WRESTLING — UNIVERSAL MATCH CARD
   PC 16:9 | MOBILE 4:5
   RAW / SMACKDOWN / NXT / SPEED / PLE / AAA / AEW / TNA
   ========================================================== */

import { wrestlers } from "../js/luchadores.js";
import { teams } from "../js/equipos.js";
import { players } from "../data/jugadores.js";

/* ==========================================================
   UTILIDADES
   ========================================================== */

const arr = value => Array.isArray(value) ? value : [];

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;",
  "<":"&lt;",
  ">":"&gt;",
  '"':"&quot;",
  "'":"&#39;"
}[c]));

const norm = value => String(value ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g,"")
  .toLowerCase()
  .replace(/[^a-z0-9]/g,"");

const cssUrl = value => {
  if (!value) return "";
  return `url("${String(value).replace(/["\\\n\r]/g,"")}")`;
};

/* ==========================================================
   IDENTIDAD VISUAL UNIVERSAL

   MISMA COMPOSICIÓN PARA TODAS LAS MARCAS.
   SOLO CAMBIAN COLORES, LOGO Y FONDO.

   Completá los logos cuando tengas los WEBP.
   ========================================================== */

const BRAND_THEMES = {

  RAW: {
    accent:"#d62828",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    logo:"",
    label:"RAW"
  },

  SMACKDOWN: {
    accent:"#287bd1",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#10151e",
    logo:"",
    label:"SMACKDOWN"
  },

  NXT: {
    accent:"#e5c66f",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    logo:"",
    label:"NXT"
  },

  SPEED: {
    accent:"#25c9b5",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#071b1a",
    logo:"",
    label:"SPEED"
  },

  AAA: {
    accent:"#d9b65c",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#15110a",
    logo:"",
    label:"AAA"
  },

  AEW: {
    accent:"#eeeeee",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    logo:"",
    label:"AEW"
  },

  TNA: {
    accent:"#d7d7d7",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    logo:"",
    label:"TNA"
  },

  PLE: {
    accent:"#e5c66f",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    logo:"",
    label:"PLE"
  },

  DEFAULT: {
    accent:"#d0d0d0",
    secondary:"#ffffff",
    gray:"#a9aaad",
    dark:"#111111",
    logo:"",
    label:"EVENT"
  }
};

/* ==========================================================
   FONDOS POR ÉPOCAS

   PC: backgroundDesktop
   MOBILE: backgroundMobile

   Fechas DD/MM/YYYY.
   to:null = sin fecha final.

   También podés colocar el logo específico de esa época.
   ========================================================== */

const BRAND_ERAS = {

  RAW: [
    {
      from:"01/01/2023",
      to:"07/06/2023",

      backgroundDesktop:"",
      backgroundMobile:"",

      logo:"",
      positionDesktop:"center center",
      positionMobile:"center center"
    }

    // Agregar aquí las siguientes épocas de RAW.
  ],

  SMACKDOWN: [
    // Agregar épocas de SmackDown.
  ],

  NXT: [
    // Agregar épocas de NXT.
  ],

  SPEED: [
    // Agregar épocas de Speed.
  ],

  AAA: [
    // Agregar épocas de AAA.
  ],

  AEW: [
    // Agregar épocas de AEW.
  ],

  TNA: [
    // Agregar épocas de TNA.
  ]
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

  return new Intl.DateTimeFormat("es-AR",{
    day:"2-digit",
    month:"short",
    year:"numeric",
    timeZone:"UTC"
  }).format(date).toUpperCase();
}

/* ==========================================================
   IDENTIDAD DEL COMBATE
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

  const date = dateValue(event.date);
  const eras = arr(BRAND_ERAS[brand]);

  const era = eras.find(item => {
    const from = dateValue(item.from);
    const to = item.to == null ? Infinity : dateValue(item.to);

    return date && from && date >= from && date <= to;
  });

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

  const logo =
    event.cardLogo ||
    event.showLogo ||
    era?.logo ||
    theme.logo ||
    "";

  return {
    brand,
    theme,
    desktop,
    mobile,
    logo,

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
   NORMALIZACIÓN DE COMBATES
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
        {
          name:raw[0],
          score:raw[2]
        },
        {
          name:raw[1],
          score:raw[3]
        }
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
          score:match.score1
        },
        {
          name:match.wrestler2,
          wrestlerId:match.wrestler2Id,
          score:match.score2
        }
      ],

      sideScores:[match.score1,match.score2],
      stipulation:match.stipulation || match.match || ""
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
   TIPOS DE COMBATE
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
  const participants = arr(match.participants);
  const count = participants.length;

  const explicit = norm(match.type);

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
    explicit.includes("tag") ||
    explicit.includes("team") ||
    explicit.includes("trios")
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
  ].map(norm).some(key => keys.includes(key))) || null;
}

function findPlayer(id) {

  const key = norm(id);
  if (!key) return null;

  return players.find(p =>
    [p.id,p.name].some(value => norm(value) === key)
  ) || null;
}

function currentRender(wrestler) {

  if (!wrestler) return "images/renders/Vacante.webp";

  const timeline = arr(wrestler.timeline);

  const current = [...timeline].reverse().find(item =>
    item && item.to == null && item.image
  );

  const latest = [...timeline].reverse().find(item =>
    item && item.image
  );

  const alternate = [...arr(wrestler.alteregos)].reverse().find(item =>
    item && item.to == null && item.image
  ) || [...arr(wrestler.alteregos)].reverse().find(item =>
    item && item.image
  );

  return current?.image ||
    latest?.image ||
    alternate?.image ||
    "images/renders/Vacante.webp";
}

function getTeamName(id) {

  const key = norm(id);
  if (!key) return "";

  return teams.find(team =>
    norm(team.name) === key ||
    norm(team.id) === key
  )?.name || "";
}

/* ==========================================================
   PARTICIPANTES
   ========================================================== */

function participantMarkup(participant,index,total) {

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

  const image = currentRender(wrestler);
  const player = findPlayer(participant.interpreterId);

  return `
    <article
      class="tw-match-person"
      style="--person-index:${index};--person-total:${total}">

      <div class="tw-match-person__portrait">
        <img
          src="${esc(image)}"
          alt="${esc(name)}"
          loading="lazy"
          onerror="this.onerror=null;this.src='images/renders/Vacante.webp'">
      </div>

      <div class="tw-match-person__name">
        ${esc(name)}
      </div>

      ${player ? `
        <span class="tw-match-person__interpreter">
          ${esc(player.name)}
        </span>
      ` : ""}

    </article>`;
}

/* ==========================================================
   EQUIPOS

   SOLO TAG TEAM.
   Nunca mostrar EQUIPO 1 / EQUIPO 2 en singles.
   ========================================================== */

function getSides(participants,type) {

  if (type !== "team") return [];

  const groups = new Map();

  participants.forEach((participant,index) => {

    const key = participant.side || participant.teamId;

    if (!key) return;

    if (!groups.has(key)) groups.set(key,[]);

    groups.get(key).push({
      participant,
      index
    });
  });

  if (groups.size === 2) {

    return [...groups.entries()].map(([key,members],index) => ({
      key,
      label:getTeamName(key) || `EQUIPO ${index+1}`,
      members
    }));
  }

  if (groups.size > 2) return [];

  if (participants.length >= 2) {

    const half = Math.ceil(participants.length / 2);

    return [
      {
        key:"side-a",
        label:"EQUIPO 1",
        members:participants.slice(0,half).map((p,i) => ({
          participant:p,
          index:i
        }))
      },
      {
        key:"side-b",
        label:"EQUIPO 2",
        members:participants.slice(half).map((p,i) => ({
          participant:p,
          index:i+half
        }))
      }
    ];
  }

  return [];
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
      <span class="tw-match-score-marker__label">RESULTADO</span>
      <strong>${esc(scores.map(v => v ?? "—").join(" - "))}</strong>
    </div>`;
}

/* ==========================================================
   LOGO DE MARCA
   ========================================================== */

function logoMarkup(identity) {

  if (identity.logo) {
    return `
      <img
        class="tw-match-brand-logo"
        src="${esc(identity.logo)}"
        alt="${esc(identity.theme.label)}"
        loading="lazy"
        onerror="this.style.display='none';this.nextElementSibling.hidden=false">

      <span class="tw-match-brand-fallback" hidden>
        ${esc(identity.theme.label)}
      </span>`;
  }

  return `
    <span class="tw-match-brand-fallback">
      ${esc(identity.theme.label)}
    </span>`;
}

/* ==========================================================
   RENDER PRINCIPAL
   ========================================================== */

export function renderMatchCard(rawMatch,event = {}) {

  const match = normalizeMatchData(rawMatch);
  const participants = arr(match.participants);

  const type = inferMatchType(match,event);
  const label = TYPE_LABELS[type] || "MATCH";

  const identity = identityFor({
    ...event,
    date:match.date || event.date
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
    participantMarkup(p,i,participants.length)
  ).join("");

  const teamLabels = isTeam
    ? sides.map((side,index) => `
        <span
          class="tw-match-team-label"
          style="--team-index:${index}">
          ${esc(side.label)}
        </span>
      `).join("")
    : "";

  const details = participants.map(p => {

    const wrestler = findWrestler(
      p.wrestlerId,
      p.name
    );

    const player = findPlayer(p.interpreterId);

    return `
      <li>
        <strong>${esc(wrestler?.name || p.name || "Luchador")}</strong>
        ${player ? `<span>Intérprete: ${esc(player.name)}</span>` : ""}
      </li>`;
  }).join("");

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

      <header class="tw-match-card__header">

        <div class="tw-match-card__heading">
          <span class="tw-match-card__eyebrow">
            ${esc(match.position || label)}
          </span>

          <span class="tw-match-card__format">
            ${esc(label)}
          </span>
        </div>

        <time>${esc(formatDate(match.date || event.date))}</time>

      </header>

      ${championship ? `
        <div class="tw-match-card__championship">
          ${esc(championship)}
        </div>
      ` : ""}

      <div class="tw-match-card__visual">

        <div class="tw-match-card__participants">
          ${teamLabels}
          ${people}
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
          <p><strong>Participantes:</strong> ${participants.length}</p>

          ${stipulation ? `
            <p><strong>Estipulación:</strong> ${esc(stipulation)}</p>
          ` : ""}

          ${championship ? `
            <p><strong>Campeonato:</strong> ${esc(championship)}</p>
          ` : ""}

          <h5>PARTICIPANTES</h5>

          <ul>${details}</ul>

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
