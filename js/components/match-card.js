
/* ==========================================================
   TRIVIAS WRESTLING — MATCH CARD
   PC 16:9 | MOBILE 4:5
   ========================================================== */

import { wrestlers } from "../luchadores.js";
import { teams } from "../equipos.js";
import { players } from "../../data/jugadores.js";

const CONFIG = {
  fallbackImage: "images/renders/Vacante.webp",
  routes: {
    wrestler: "superstar.html",
    player: "persona.html",
    team: "teams.html"
  }
};

const arr = value => Array.isArray(value) ? value : [];

const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[char]));

const norm = value => String(value ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]/g, "");

const cssUrl = value => value
  ? `url("${String(value).replace(/["\\\n\r]/g, "")}")`
  : "none";

/* ==========================================================
   MARCAS Y COLORES
   ========================================================== */

const BRAND_THEMES = {
  RAW: {
    accent: "#d62828",
    dark: "#111111",
    label: "RAW"
  },
  SMACKDOWN: {
    accent: "#287bd1",
    dark: "#10151e",
    label: "SMACKDOWN"
  },
  NXT: {
    accent: "#c4c8ce",
    dark: "#111111",
    label: "NXT"
  },
  SPEED: {
    accent: "#25c9b5",
    dark: "#071b1a",
    label: "SPEED"
  },
  AAA: {
    accent: "#d9b65c",
    dark: "#15110a",
    label: "AAA"
  },
  AEW: {
    accent: "#eeeeee",
    dark: "#111111",
    label: "AEW"
  },
  TNA: {
    accent: "#d7d7d7",
    dark: "#111111",
    label: "TNA"
  },
  PLE: {
    accent: "#e5c66f",
    dark: "#111111",
    label: "PLE"
  },
  DEFAULT: {
    accent: "#d0d0d0",
    dark: "#111111",
    label: "EVENT"
  }
};

/* ==========================================================
   FONDOS, OVERLAYS Y LOGOS
   EDITÁ TUS IMÁGENES ACÁ
   ========================================================== */

const BRAND_ERAS = {
  RAW: [
    {
      from: "01/01/2023",
      to: "07/06/2025",

      backgroundDesktop: "images/RAW_Netflix.jpg",
      backgroundMobile: "images/RAW_Netflix.jpg",

      /* ENCUADRE DEL JPG */
      positionDesktop: "center center",
      positionMobile: "center center",

      /* ZOOM / RECORTE */
      sizeDesktop: "cover",
      sizeMobile: "cover",

      /* CAPAS TRANSPARENTES */
      overlayDesktop: "",
      overlayMobile: "",

      /* LOGO INTEGRADO EN EL OVERLAY */
      logo: "",
      overlayIncludesLogo: true
    }
  ],

  SMACKDOWN: [],
  NXT: [],
  SPEED: [],
  AAA: [],
  AEW: [],
  TNA: [],
  PLE: []
};

/* ==========================================================
   FECHAS
   ========================================================== */

function dateValue(value) {
  if (!value) return 0;

  const raw = String(value).trim();
  let day, month, year;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    [day, month, year] = raw.split("/").map(Number);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    [year, month, day] = raw.split("-").map(Number);
  } else {
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
      ? date.getTime()
      : 0;
}

function dateIncludes(from, to, date) {
  const current = dateValue(date);
  if (!current) return false;

  return current >= (from ? dateValue(from) : 0) &&
    current <= (to ? dateValue(to) : Infinity);
}

function formatDate(value) {
  if (!value) return "FECHA NO REGISTRADA";

  const raw = String(value).trim();
  let date;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    const [d, m, y] = raw.split("/").map(Number);
    date = new Date(Date.UTC(y, m - 1, d));
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    date = new Date(`${raw}T00:00:00Z`);
  } else {
    date = new Date(raw);
  }

  if (Number.isNaN(date.getTime())) return raw;

  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  }).format(date).toUpperCase();
}

/* ==========================================================
   IDENTIDAD DEL EVENTO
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

  const era = arr(BRAND_ERAS[brand]).find(item =>
    dateIncludes(item.from, item.to, event.date)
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

    overlayIncludesLogo:
      event.overlayIncludesLogo ??
      era?.overlayIncludesLogo ??
      false,

    positionDesktop:
      event.backgroundPositionDesktop ||
      era?.positionDesktop ||
      "center center",

    positionMobile:
      event.backgroundPositionMobile ||
      era?.positionMobile ||
      "center center",

    sizeDesktop:
      event.backgroundSizeDesktop ||
      era?.sizeDesktop ||
      "cover",

    sizeMobile:
      event.backgroundSizeMobile ||
      era?.sizeMobile ||
      "cover"
  };
}

/* ==========================================================
   NORMALIZACIÓN DE COMBATES
   ========================================================== */

export function normalizeMatchData(raw) {
  if (Array.isArray(raw)) {
    const metadata =
      raw[4] && typeof raw[4] === "object" ? raw[4] : {};

    if (Array.isArray(raw[0]) && Array.isArray(raw[1])) {
      return {
        ...metadata,
        type: metadata.type || "TAG TEAM",
        participants: [
          ...raw[0].map(name => ({ name, side: "side-a" })),
          ...raw[1].map(name => ({ name, side: "side-b" }))
        ],
        sideScores: [raw[2], raw[3]]
      };
    }

    return {
      ...metadata,
      type: metadata.type || metadata.format || "SINGLES",
      participants: [
        { name: raw[0], score: raw[2], side: "side-a" },
        { name: raw[1], score: raw[3], side: "side-b" }
      ],
      sideScores: [raw[2], raw[3]]
    };
  }

  const match = raw && typeof raw === "object" ? raw : {};

  if (Array.isArray(match.team1) || Array.isArray(match.team2)) {
    return {
      ...match,
      type: match.type || "TAG TEAM",
      participants: [
        ...arr(match.team1).map(item => ({
          name: typeof item === "string" ? item : item.name,
          wrestlerId: typeof item === "object" ? item.id : undefined,
          side: "side-a"
        })),
        ...arr(match.team2).map(item => ({
          name: typeof item === "string" ? item : item.name,
          wrestlerId: typeof item === "object" ? item.id : undefined,
          side: "side-b"
        }))
      ],
      sideScores: [match.score1, match.score2]
    };
  }

  if (match.wrestler1 || match.wrestler2) {
    return {
      ...match,
      participants: [
        {
          name: match.wrestler1,
          wrestlerId: match.wrestler1Id,
          score: match.score1,
          side: "side-a"
        },
        {
          name: match.wrestler2,
          wrestlerId: match.wrestler2Id,
          score: match.score2,
          side: "side-b"
        }
      ],
      sideScores: [match.score1, match.score2]
    };
  }

  return {
    ...match,
    participants: arr(match.participants).map((item, index) => {
      if (typeof item === "string") {
        return {
          name: item,
          score: arr(match.scores)[index]
        };
      }

      return {
        ...item,
        score: item.score ?? arr(match.scores)[index]
      };
    })
  };
}

/* ==========================================================
   FORMATOS
   ========================================================== */

const TYPE_LABELS = {
  singles: "ONE ON ONE",
  team: "TAG TEAM",
  "triple-threat": "TRIPLE THREAT",
  "fatal-four-way": "FATAL 4-WAY",
  "five-way": "FIVE WAY",
  "six-way": "SIX WAY",
  "seven-way": "SEVEN WAY",
  "multi-way": "MULTI-PERSON MATCH",
  ladder: "LADDER MATCH",
  "multi-ladder": "LADDER MATCH",
  "elimination-chamber": "ELIMINATION CHAMBER",
  "tag-team-chamber": "TAG TEAM ELIMINATION CHAMBER",
  "battle-royal": "BATTLE ROYAL",
  "royal-rumble": "ROYAL RUMBLE",
  unknown: "MATCH"
};

export function inferMatchType(raw = {}) {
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

  if (description.includes("eliminationchamber")) {
    return count >= 10 ? "tag-team-chamber" : "elimination-chamber";
  }

  if (description.includes("ladder")) {
    return count > 2 ? "multi-ladder" : "ladder";
  }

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
   LUCHADORES Y RENDERS HISTÓRICOS
   ========================================================== */

function findWrestler(id, name) {
  const keys = [norm(id), norm(name)].filter(Boolean);

  return wrestlers.find(w =>
    [w.id, w.name, w.nickname].some(value =>
      keys.includes(norm(value))
    )
  ) || null;
}

function historicalRender(wrestler, date) {
  if (!wrestler) return CONFIG.fallbackImage;

  const timeline = arr(wrestler.timeline);

  const historical = timeline.find(item =>
    item.image && dateIncludes(item.from, item.to, date)
  );

  if (historical) return historical.image;

  const alternate = arr(wrestler.alteregos).find(item =>
    item.image && dateIncludes(item.from, item.to, date)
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
   JUGADORES DE ESA NOCHE
   ========================================================== */

function findPlayerByWrestler(wrestler, date, interpreterId) {
  if (interpreterId) {
    const explicit = players.find(p =>
      norm(p.id) === norm(interpreterId) ||
      norm(p.name) === norm(interpreterId)
    );

    if (explicit) return explicit;
  }

  if (!wrestler) return null;

  const keys = [wrestler.id, wrestler.name]
    .map(norm)
    .filter(Boolean);

  for (const player of players) {
    const assignment = arr(player.wrestlers).find(item =>
      keys.includes(norm(item.id)) &&
      dateIncludes(item.from, item.to, date)
    );

    if (assignment) return player;
  }

  return null;
}

/* ==========================================================
   LINKS
   ========================================================== */

function profileLink(type, id, label, className = "") {
  const route = CONFIG.routes[type];

  if (!route || !id) return esc(label);

  return `<a class="${className}"
    href="${route}?id=${encodeURIComponent(id)}"
    title="Ver ficha de ${esc(label)}">${esc(label)}</a>`;
}

/* ==========================================================
   EQUIPOS Y STABLES
   IDENTIFICACIÓN POR ID COMBINADO
   ========================================================== */

function teamByMembers(members) {
  const keys = arr(members)
    .map(p => norm(p.wrestlerId || p.name))
    .filter(Boolean)
    .sort();

  if (!keys.length) return null;

  return teams.find(team => {
    const ids = arr(team.id).map(norm).sort();

    return ids.length === keys.length &&
      ids.every((id, index) => id === keys[index]);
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

function getSides(participants, type) {
  if (type !== "team") return [];

  const groups = new Map();

  participants.forEach((participant, index) => {
    const key = participant.side || participant.teamId;
    if (!key) return;

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ participant, index });
  });

  if (groups.size === 2) {
    return [...groups.entries()].map(([key, members]) => {
      const team = teamById(key) ||
        teamByMembers(members.map(item => item.participant));

      return {
        key,
        team,
        label: team?.name || members
          .map(item => item.participant.name).join(" & "),
        members
      };
    });
  }

  const half = Math.ceil(participants.length / 2);
  const first = participants.slice(0, half);
  const second = participants.slice(half);

  const firstTeam = teamByMembers(first);
  const secondTeam = teamByMembers(second);

  return [
    {
      team: firstTeam,
      label: firstTeam?.name || first.map(p => p.name).join(" & "),
      members: first.map((participant, index) => ({ participant, index }))
    },
    {
      team: secondTeam,
      label: secondTeam?.name || second.map(p => p.name).join(" & "),
      members: second.map((participant, index) => ({
        participant,
        index: index + half
      }))
    }
  ];
}

/* ==========================================================
   PARTICIPANTES
   ========================================================== */

function participantMarkup(participant, index, total, date) {
  const wrestler = findWrestler(
    participant.wrestlerId,
    participant.name
  );

  const name = wrestler?.name ||
    participant.name ||
    participant.wrestlerName ||
    participant.wrestlerId ||
    "SUPERSTAR";

  const image = historicalRender(wrestler, date);

  return `
    <article class="tw-match-person"
      style="--person-index:${index};--person-total:${total}">

      <div class="tw-match-person__portrait">
        <img
          src="${esc(image)}"
          alt="${esc(name)}"
          loading="lazy"
          onerror="this.onerror=null;this.src='${esc(CONFIG.fallbackImage)}'">
      </div>
    </article>`;
}

/* ==========================================================
   PLACAS DE NOMBRES Y MARCADOR
   ========================================================== */

function scoreValues(match, participants) {
  if (Array.isArray(match.scores)) return match.scores;
  if (Array.isArray(match.sideScores)) return match.sideScores;

  if (match.score1 !== undefined || match.score2 !== undefined) {
    return [match.score1, match.score2];
  }

  if (participants.some(p => p.score != null)) {
    return participants.map(p => p.score);
  }

  return [];
}

function nameplatesMarkup(match, participants, type, sides) {
  if (type === "battle-royal" || type === "royal-rumble") return "";

  const isTeam = type === "team" && sides.length === 2;

  const names = isTeam
    ? sides.map(side => side.label)
    : participants.slice(0, 2).map(p => {
        const wrestler = findWrestler(p.wrestlerId, p.name);
        return wrestler?.name || p.name || "SUPERSTAR";
      });

  if (names.length < 2) return "";

  const scores = scoreValues(match, participants);
  const score = scores.length && scores.some(v => v != null)
    ? scores.map(v => v ?? "—").join(" - ")
    : "";

  return `
    <div class="tw-match-nameplates">
      <div class="tw-match-nameplate is-left">
        ${esc(names[0])}
      </div>

      ${score ? `
        <div class="tw-match-nameplate-score">
          ${esc(score)}
        </div>
      ` : ""}

      <div class="tw-match-nameplate is-right">
        ${esc(names[1])}
      </div>
    </div>`;
}

/* ==========================================================
   LOGO Y OVERLAY
   ========================================================== */

function logoMarkup(identity) {
  if (!identity.logo) return "";

  return `
    <div class="tw-match-brand-logo-wrap">
      <img
        class="tw-match-brand-logo"
        src="${esc(identity.logo)}"
        alt="${esc(identity.theme.label)}"
        loading="lazy">
    </div>`;
}

function overlayMarkup(identity) {
  if (!identity.overlayDesktop && !identity.overlayMobile) return "";

  return `
    <picture class="tw-match-overlay">
      ${identity.overlayMobile ? `
        <source media="(max-width:700px)"
          srcset="${esc(identity.overlayMobile)}">
      ` : ""}

      <img
        src="${esc(identity.overlayDesktop || identity.overlayMobile)}"
        alt=""
        aria-hidden="true">
    </picture>`;
}

/* ==========================================================
   DETALLES Y VÍNCULOS
   ========================================================== */

function participantDetails(participant, date) {
  const wrestler = findWrestler(
    participant.wrestlerId,
    participant.name
  );

  const name = wrestler?.name ||
    participant.name ||
    participant.wrestlerId ||
    "Luchador";

  const player = findPlayerByWrestler(
    wrestler || {
      id: participant.wrestlerId,
      name: participant.name
    },
    date,
    participant.interpreterId
  );

  const wrestlerLink = wrestler
    ? profileLink("wrestler", wrestler.id, name, "tw-profile-link")
    : esc(name);

  const playerLink = player
    ? profileLink("player", player.id, player.name, "tw-profile-link")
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

export function renderMatchCard(rawMatch, event = {}) {
  const match = normalizeMatchData(rawMatch);
  const participants = arr(match.participants);

  const date = match.date || event.date;
  const type = inferMatchType(match);
  const label = TYPE_LABELS[type] || "MATCH";

  const identity = identityFor({
    ...event,
    date
  });

  const sides = getSides(participants, type);
  const isTeam = type === "team" && sides.length === 2;
  const isMulti = participants.length >= 3;

  const backgroundStyle = [
    `--mc-bg-desktop:${cssUrl(identity.desktop)}`,
    `--mc-bg-mobile:${cssUrl(identity.mobile)}`,
    `--mc-bg-position-desktop:${identity.positionDesktop}`,
    `--mc-bg-position-mobile:${identity.positionMobile}`,
    `--mc-bg-size-desktop:${identity.sizeDesktop}`,
    `--mc-bg-size-mobile:${identity.sizeMobile}`,
    `--mc-accent:${identity.theme.accent}`,
    `--mc-dark:${identity.theme.dark}`
  ].join(";");

  const championship =
    match.championship ||
    match.championshipName ||
    "";

  const stipulation =
    match.stipulation ||
    match.match ||
    "";

  const people = participants.map((p, i) =>
    participantMarkup(p, i, participants.length, date)
  ).join("");

  const teamLabels = isTeam ? sides.map((side, index) => `
    ${side.team ? `
      <span class="tw-match-team-label"
        style="--team-index:${index}">
        ${profileLink("team", side.team.name, side.label, "tw-profile-link")}
      </span>
    ` : ""}
  `).join("") : "";

  const details = participants.map(p =>
    participantDetails(p, date)
  ).join("");

  const nameplates = nameplatesMarkup(
    match,
    participants,
    type,
    sides
  );

  return `
    <article class="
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

        ${overlayMarkup(identity)}

        ${!identity.overlayIncludesLogo ? logoMarkup(identity) : ""}

        ${nameplates}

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
